import {setInboxTab} from '@libs/actions/User';
import getReportAttributesUpdates from '@libs/getReportAttributesUpdates';
import Log from '@libs/Log';
import SidebarUtils from '@libs/SidebarUtils';
import type {BrickRoad} from '@libs/WorkspacesSettingsUtils';
import {getChatTabBrickRoad} from '@libs/WorkspacesSettingsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import arraysEqual from '@src/utils/arraysEqual';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';

import useCollectionDelta from './useCollectionDelta';
import {useCurrentReportIDState} from './useCurrentReportID';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useGuideAccountIDs from './useGuideAccountIDs';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePrevious from './usePrevious';
import useReportAttributes from './useReportAttributes';
import useResponsiveLayout from './useResponsiveLayout';
import useSingleExpenseReportView from './useSingleExpenseReportView';
import useStableArrayReference from './useStableArrayReference';

type SidebarOrderedReportsContextProviderProps = {
    children: React.ReactNode;
    currentReportIDForTests?: string;
};

type SidebarOrderedReportsStateContextValue = {
    /** The report IDs rendered in the LHN for the active Inbox tab (a filtered subset of orderedReportIDs). Keeps its reference while the list is unchanged. */
    filteredReportIDs: string[];
    /** All ordered LHN report IDs, unfiltered by the active Inbox tab. Used for total counts (e.g. focus-mode switch) and brick road. */
    orderedReportIDs: string[];
    /** An empty list is provisional while startup defers computing it. */
    isReportListPending: boolean;
    currentReportID: string | undefined;
    chatTabBrickRoad: BrickRoad;
    activeTab: ValueOf<typeof CONST.INBOX_TAB>;
    inboxTabCounts: Record<typeof CONST.INBOX_TAB.TODO | typeof CONST.INBOX_TAB.UNREAD, number>;
    /** Whether the Unread tab holds a report the user participates in whose newest message is older than CONST.INBOX_TAB_STALE_UNREAD_MONTHS. */
    hasStaleUnreadReport: boolean;
};

type SidebarOrderedReportsActionsContextValue = {
    clearLHNCache: () => void;
    setActiveTab: (tab: ValueOf<typeof CONST.INBOX_TAB>) => void;
    setStickyReportID: (reportID: string) => void;
    /** The report IDs listed under the given Inbox tab, read on demand by bulk tab actions (e.g. "Mark all as read"). */
    getReportIDsForTab: (tab: ValueOf<typeof CONST.INBOX_TAB>) => string[];
};

type ReportsToDisplayInLHN = Record<
    string,
    OnyxTypes.Report & {
        hasErrorsOtherThanFailedReceipt?: boolean;
        requiresAttention?: boolean;
        isUnreadReport?: boolean;

        /** The newest visible message time, counting the hidden one-transaction thread of a single-expense report */
        lastVisibleActionCreatedForInboxTab?: string;
    }
>;

const EMPTY_REPORTS_TO_DISPLAY: ReportsToDisplayInLHN = {};

const SidebarOrderedReportsStateContext = createContext<SidebarOrderedReportsStateContextValue>({
    filteredReportIDs: [],
    orderedReportIDs: [],
    isReportListPending: false,
    currentReportID: '',
    chatTabBrickRoad: undefined,
    activeTab: CONST.INBOX_TAB.ALL,
    inboxTabCounts: {
        [CONST.INBOX_TAB.TODO]: 0,
        [CONST.INBOX_TAB.UNREAD]: 0,
    },
    hasStaleUnreadReport: false,
});

/** The Inbox tab's status alone, so tab bars re-render only when it changes, not on every LHN update. */
const SidebarChatTabBrickRoadContext = createContext<BrickRoad>(undefined);

const SidebarOrderedReportsActionsContext = createContext<SidebarOrderedReportsActionsContextValue>({
    clearLHNCache: () => {},
    setActiveTab: () => {},
    setStickyReportID: () => {},
    getReportIDsForTab: () => [],
});

/** The IDs of the archived reports, sorted so two lists can be compared between renders */
function getArchivedReportIDs(reportNameValuePairs: OnyxCollection<OnyxTypes.ReportNameValuePairs>): string[] {
    const archivedReportIDs: string[] = [];
    for (const [key, reportNameValuePair] of Object.entries(reportNameValuePairs ?? {})) {
        if (!reportNameValuePair?.private_isArchived) {
            continue;
        }
        archivedReportIDs.push(key.slice(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS.length));
    }
    return archivedReportIDs.sort();
}

// This file does not compile with React Compiler (render-time ref cache below keeps referential
// stability), so the manual useMemo/useCallback in this provider are load-bearing and must stay.
function SidebarOrderedReportsContextProvider({
    children,
    /**
     * Only required to make unit tests work, since we
     * explicitly pass the currentReportID in LHNTestUtils
     * to SidebarLinksData, so this context doesn't have
     * access to currentReportID in that case.
     *
     * This is a workaround to have currentReportID available in testing environment.
     */
    currentReportIDForTests,
}: SidebarOrderedReportsContextProviderProps) {
    const {localeCompare} = useLocalize();
    const [priorityMode = CONST.PRIORITY_MODE.DEFAULT] = useOnyx(ONYXKEYS.NVP_PRIORITY_MODE);
    const [inboxTab = CONST.INBOX_TAB.ALL] = useOnyx(ONYXKEYS.NVP_INBOX_TAB);
    const activeTab = inboxTab ?? CONST.INBOX_TAB.ALL;
    const [chatReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const reportUpdates = useCollectionDelta(chatReports);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const policiesUpdates = useCollectionDelta(allPolicies);
    const [transactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const transactionsUpdates = useCollectionDelta(transactions);
    const prevTransactions = usePrevious(transactions);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const transactionViolationsUpdates = useCollectionDelta(transactionViolations);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const reportNameValuePairsUpdates = useCollectionDelta(reportNameValuePairs);
    // The sort only needs the archived state from the name value pairs, so it reads a set of archived report IDs that
    // keeps its reference while that set is unchanged
    const archivedReportIDList = useStableArrayReference(useMemo(() => getArchivedReportIDs(reportNameValuePairs), [reportNameValuePairs]));
    const archivedReportIDs = useMemo(() => new Set(archivedReportIDList), [archivedReportIDList]);
    const [reportsDrafts] = useOnyx(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT);
    const reportsDraftsUpdates = useCollectionDelta(reportsDrafts);
    const {isBetaEnabled} = usePermissions();
    const isDefaultRoomsBetaEnabled = isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS);
    const isBillPayBetaEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    // useOnyx only gives us a new reference when the guide set actually differs, so comparing references
    // below is enough to detect late guide hydration.
    const guideAccountIDs = useGuideAccountIDs();
    const prevGuideAccountIDs = usePrevious(guideAccountIDs);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [isReportAttributesComputeDeferred] = useOnyx(ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED);
    const reportAttributes = useReportAttributes();
    const prevReportAttributes = usePrevious(reportAttributes);
    const reportAttributesUpdates = useMemo(() => getReportAttributesUpdates(reportAttributes, prevReportAttributes), [reportAttributes, prevReportAttributes]);
    const oneTransactionThreadUpdates = useMemo(() => {
        const threadReportIDs = new Set<string>();
        for (const reportID of reportAttributesUpdates ?? []) {
            const previousThreadReportID = prevReportAttributes?.[reportID]?.oneTransactionThreadReportID;
            const threadReportID = reportAttributes?.[reportID]?.oneTransactionThreadReportID;
            if (previousThreadReportID === threadReportID) {
                continue;
            }
            for (const changedThreadReportID of [previousThreadReportID, threadReportID]) {
                if (changedThreadReportID) {
                    threadReportIDs.add(changedThreadReportID);
                }
            }
        }
        return threadReportIDs.size > 0 ? Array.from(threadReportIDs) : undefined;
    }, [reportAttributesUpdates, reportAttributes, prevReportAttributes]);
    // REPORT_ATTRIBUTES is rewritten with a new object whenever a recompute processes a report, even if nothing changed, so
    // the LHN reads a reference that only advances when the value diff above reports a change (kept in state during render)
    const [rememberedReportAttributes, setRememberedReportAttributes] = useState(reportAttributes);
    const hasReportAttributesContentChanged = reportAttributesUpdates !== undefined || reportAttributes === undefined || rememberedReportAttributes === undefined;
    const lhnReportAttributes = hasReportAttributesContentChanged ? reportAttributes : rememberedReportAttributes;
    if (hasReportAttributesContentChanged && rememberedReportAttributes !== reportAttributes) {
        setRememberedReportAttributes(reportAttributes);
    }
    const [currentReportsToDisplay, setCurrentReportsToDisplay] = useState<ReportsToDisplayInLHN>({});
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isOffline} = useNetwork();
    const {accountID, login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {currentReportID: currentReportIDValue} = useCurrentReportIDState();
    const derivedCurrentReportID = currentReportIDForTests ?? currentReportIDValue;
    const prevDerivedCurrentReportID = usePrevious(derivedCurrentReportID);

    // we need to force reportsToDisplayInLHN to re-compute when we clear currentReportsToDisplay, but the way it currently works relies on not having currentReportsToDisplay as a memo dependency, so we just need something we can change to trigger it
    // I don't like it either, but clearing the cache is only a hack for the debug modal and I will endeavor to make it better as I work to improve the cache correctness of the LHN more broadly
    const [clearCacheDummyCounter, setClearCacheDummyCounter] = useState(0);

    const prevIsDefaultRoomsBetaEnabled = usePrevious(isDefaultRoomsBetaEnabled);
    const prevIsBillPayBetaEnabled = usePrevious(isBillPayBetaEnabled);
    const prevShouldUseSingleExpenseTableView = usePrevious(shouldUseSingleExpenseTableView);
    const prevPriorityMode = usePrevious(priorityMode);
    const prevIsOffline = usePrevious(isOffline);
    const prevConciergeReportID = usePrevious(conciergeReportID);
    const prevCurrentUserLogin = usePrevious(currentUserLogin);
    const prevAccountID = usePrevious(accountID);
    const prevSession = usePrevious(session);

    /**
     * Find the reports that need to be updated in the LHN
     */
    const getUpdatedReports = useCallback(() => {
        const reportsToUpdate = new Set<string>();

        // These decide whether and how every report shows, so recheck all of them
        if (
            isDefaultRoomsBetaEnabled !== prevIsDefaultRoomsBetaEnabled ||
            isBillPayBetaEnabled !== prevIsBillPayBetaEnabled ||
            shouldUseSingleExpenseTableView !== prevShouldUseSingleExpenseTableView ||
            priorityMode !== prevPriorityMode ||
            isOffline !== prevIsOffline ||
            conciergeReportID !== prevConciergeReportID ||
            currentUserLogin !== prevCurrentUserLogin ||
            accountID !== prevAccountID ||
            session !== prevSession
        ) {
            for (const key of Object.keys(chatReports ?? {})) {
                reportsToUpdate.add(key);
            }
        }
        if (reportUpdates) {
            for (const key of Object.keys(reportUpdates ?? {})) {
                reportsToUpdate.add(key);
            }
        }
        if (reportNameValuePairsUpdates) {
            for (const key of Object.keys(reportNameValuePairsUpdates ?? {}).map((reportKey) => reportKey.replace(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, ONYXKEYS.COLLECTION.REPORT))) {
                reportsToUpdate.add(key);
            }
        }
        if (reportAttributesUpdates) {
            for (const reportID of reportAttributesUpdates) {
                reportsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            }
        }
        if (transactionsUpdates) {
            for (const [transactionKey, transaction] of Object.entries(transactionsUpdates)) {
                reportsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);

                // A moved or deleted expense also changes the report it left
                const previousReportID = prevTransactions?.[transactionKey]?.reportID;
                if (previousReportID && previousReportID !== transaction?.reportID) {
                    reportsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${previousReportID}`);
                }
            }
        }
        if (transactionViolationsUpdates) {
            for (const key of Object.keys(transactionViolationsUpdates ?? {})
                .map((violationKey) => violationKey.replace(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, ONYXKEYS.COLLECTION.TRANSACTION))
                .map((transactionKey) => `${ONYXKEYS.COLLECTION.REPORT}${transactions?.[transactionKey]?.reportID}`)) {
                reportsToUpdate.add(key);
            }
        }
        if (reportsDraftsUpdates) {
            for (const key of Object.keys(reportsDraftsUpdates).map((draftKey) => draftKey.replace(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT, ONYXKEYS.COLLECTION.REPORT))) {
                reportsToUpdate.add(key);
            }
        }
        if (policiesUpdates) {
            const updatedPolicies = new Set(Object.keys(policiesUpdates).map((policyKey) => policyKey.replace(ONYXKEYS.COLLECTION.POLICY, '')));
            for (const key of Object.entries(chatReports ?? {})
                .filter(([, value]) => {
                    if (!value?.policyID) {
                        return;
                    }

                    return updatedPolicies.has(value.policyID);
                })
                .map(([reportKey]) => reportKey)) {
                reportsToUpdate.add(key);
            }
        }

        // Make sure the previous and current reports are always included in the updates when we switch reports.
        if (prevDerivedCurrentReportID !== derivedCurrentReportID) {
            for (const reportID of [prevDerivedCurrentReportID, derivedCurrentReportID]) {
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}`;
                reportsToUpdate.add(reportKey);

                // A thread's parent stays in the LHN only while the thread is open (see shouldHideReport), so recheck it too
                const parentReportID = chatReports?.[reportKey]?.parentReportID;
                if (parentReportID) {
                    reportsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`);
                }
            }
        }

        // The LHN hides the transaction thread of a single-expense report and shows the expense report instead, whose
        // unread state also depends on the thread. So when the thread changes (e.g. a new comment), recheck its parent too.
        for (const key of Array.from(reportsToUpdate)) {
            const parentReportID = chatReports?.[key]?.parentReportID;
            if (!parentReportID || lhnReportAttributes?.[parentReportID]?.oneTransactionThreadReportID !== chatReports?.[key]?.reportID) {
                continue;
            }
            reportsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`);
        }

        // The thread of a report's only expense is hidden, so recheck the thread a report gained or lost as its only one
        for (const threadReportID of oneTransactionThreadUpdates ?? []) {
            reportsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`);
        }

        // An expense report's violations and to-dos also show on its workspace chat, so recheck the chat too
        for (const key of Array.from(reportsToUpdate)) {
            const chatReportID = chatReports?.[key]?.chatReportID;
            if (!chatReportID) {
                continue;
            }
            reportsToUpdate.add(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);
        }

        return Array.from(reportsToUpdate);
    }, [
        reportUpdates,
        reportNameValuePairsUpdates,
        oneTransactionThreadUpdates,
        reportAttributesUpdates,
        transactionsUpdates,
        transactionViolationsUpdates,
        reportsDraftsUpdates,
        policiesUpdates,
        chatReports,
        transactions,
        prevTransactions,
        lhnReportAttributes,
        isDefaultRoomsBetaEnabled,
        isBillPayBetaEnabled,
        shouldUseSingleExpenseTableView,
        priorityMode,
        prevIsDefaultRoomsBetaEnabled,
        prevIsBillPayBetaEnabled,
        prevShouldUseSingleExpenseTableView,
        prevPriorityMode,
        isOffline,
        prevIsOffline,
        conciergeReportID,
        prevConciergeReportID,
        currentUserLogin,
        prevCurrentUserLogin,
        accountID,
        prevAccountID,
        session,
        prevSession,
        prevDerivedCurrentReportID,
        derivedCurrentReportID,
    ]);

    const reportsToDisplayInLHN = useMemo(() => {
        if (isReportAttributesComputeDeferred) {
            return EMPTY_REPORTS_TO_DISPLAY;
        }
        const updatedReports = getUpdatedReports();
        const hasCachedReports = Object.keys(currentReportsToDisplay).length > 0;

        let effectiveUpdatedReports = updatedReports;

        // When guide personal details hydrate after the reports collection, guideAccountIDs changes but
        // getUpdatedReports() returns no report keys. Re-evaluate all reports so domain rooms previously
        // filtered out can appear in the LHN.
        if (hasCachedReports && prevGuideAccountIDs !== undefined && guideAccountIDs !== prevGuideAccountIDs) {
            effectiveUpdatedReports = Object.keys(chatReports ?? {});
        }

        // No report changed, so the reports kept from the last run are still the ones to show
        if (hasCachedReports && effectiveUpdatedReports.length === 0) {
            return currentReportsToDisplay;
        }
        const shouldDoIncrementalUpdate = effectiveUpdatedReports.length > 0 && hasCachedReports;
        let reportsToDisplay: ReportsToDisplayInLHN = {};
        if (shouldDoIncrementalUpdate) {
            reportsToDisplay = SidebarUtils.updateReportsToDisplayInLHN({
                displayedReports: currentReportsToDisplay,
                reports: chatReports,
                policies: allPolicies,
                updatedReportsKeys: effectiveUpdatedReports,
                currentReportId: derivedCurrentReportID,
                isInFocusMode: priorityMode === CONST.PRIORITY_MODE.GSD,
                isDefaultRoomsBetaEnabled,
                isBillPayBetaEnabled,
                transactionViolations,
                reportNameValuePairs,
                reportAttributes: lhnReportAttributes,
                draftComments: reportsDrafts,
                transactions,
                isOffline,
                currentUserLogin: currentUserLogin ?? '',
                currentUserAccountID: accountID,
                conciergeReportID,
                guideAccountIDs,
                session,
                shouldUseSingleExpenseTableView,
            });
        } else {
            Log.info('[useSidebarOrderedReports] building reportsToDisplay from scratch');
            reportsToDisplay = SidebarUtils.getReportsToDisplayInLHN({
                currentReportId: derivedCurrentReportID,
                reports: chatReports,
                policies: allPolicies,
                isDefaultRoomsBetaEnabled,
                isBillPayBetaEnabled,
                priorityMode,
                draftComments: reportsDrafts,
                transactionViolations,
                transactions,
                isOffline,
                currentUserLogin: currentUserLogin ?? '',
                currentUserAccountID: accountID,
                reportNameValuePairs,
                reportAttributes: lhnReportAttributes,
                conciergeReportID,
                guideAccountIDs,
                session,
                shouldUseSingleExpenseTableView,
            });
        }

        return reportsToDisplay;
        // Rule disabled intentionally — currentReportsToDisplay is this memo's previous result, not an input
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        getUpdatedReports,
        chatReports,
        derivedCurrentReportID,
        priorityMode,
        isDefaultRoomsBetaEnabled,
        isBillPayBetaEnabled,
        shouldUseSingleExpenseTableView,
        transactionViolations,
        reportNameValuePairs,
        lhnReportAttributes,
        reportsDrafts,
        isOffline,
        clearCacheDummyCounter,
        currentUserLogin,
        accountID,
        conciergeReportID,
        guideAccountIDs,
        prevGuideAccountIDs,
        session,
        allPolicies,
        isReportAttributesComputeDeferred,
    ]);

    // Derive a stable boolean map indicating which reports have drafts.
    const hasDraftByReportIDRef = useRef<Record<string, boolean>>({});
    const hasDraftByReportID = useMemo(() => {
        const result: Record<string, boolean> = {};
        if (reportsDrafts) {
            for (const [key, value] of Object.entries(reportsDrafts)) {
                if (value) {
                    result[key.replace(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT, '')] = true;
                }
            }
        }
        const prev = hasDraftByReportIDRef.current;
        const prevKeys = Object.keys(prev);
        const newKeys = Object.keys(result);
        if (prevKeys.length === newKeys.length && newKeys.every((k) => k in prev)) {
            return prev;
        }
        hasDraftByReportIDRef.current = result;
        return result;
    }, [reportsDrafts]);

    // Stored during render, not in an effect: a setState in a passive effect leaves an update pending after every
    // Onyx-driven commit, which is what React's nested-update counter counts (React #185 after 50 in a row).
    if (currentReportsToDisplay !== reportsToDisplayInLHN) {
        setCurrentReportsToDisplay(reportsToDisplayInLHN);
    }

    const getOrderedReportIDs = useCallback(
        () => SidebarUtils.sortReportsToDisplayInLHN(reportsToDisplayInLHN, priorityMode, localeCompare, hasDraftByReportID, archivedReportIDs, lhnReportAttributes),
        [reportsToDisplayInLHN, priorityMode, localeCompare, hasDraftByReportID, archivedReportIDs, lhnReportAttributes],
    );

    const orderedReportIDs = useMemo(() => getOrderedReportIDs(), [getOrderedReportIDs]);

    // When a report is opened from the To-do/Unread tab (see setStickyReportID), we remember it so it
    // stays visible after viewing it removes it from the tab (e.g. it gets read). It's only set on a
    // non-All tab, so opening a chat from the All tab never makes it appear under Unread/To-do.
    const [stickyReport, setStickyReport] = useState<{reportID: string; tab: ValueOf<typeof CONST.INBOX_TAB>} | undefined>(undefined);

    // The reports for the active tab, plus the sticky report opened from it (kept visible even after it's read).
    const stickyReportID = stickyReport?.reportID;
    const stickyReportTab = stickyReport?.tab;

    // The sticky report only stays while it's open. On narrow layouts going back to the list navigates away from it.
    if (stickyReportID && derivedCurrentReportID !== prevDerivedCurrentReportID && derivedCurrentReportID !== stickyReportID) {
        setStickyReport(undefined);
    }

    const computedFilteredReportIDs = useMemo(() => {
        const baseFilteredReportIDs = SidebarUtils.filterReportsForInboxTab(orderedReportIDs, reportsToDisplayInLHN, activeTab);
        if (activeTab === CONST.INBOX_TAB.ALL || !stickyReportID || stickyReportTab !== activeTab || baseFilteredReportIDs.includes(stickyReportID)) {
            return baseFilteredReportIDs;
        }
        if (!orderedReportIDs.includes(stickyReportID)) {
            // While opening the report, reading it can briefly drop it from the LHN set entirely (before
            // navigation marks it as the focused report). Keep it at the top so the list doesn't flash empty.
            if (!chatReports?.[`${ONYXKEYS.COLLECTION.REPORT}${stickyReportID}`]) {
                return baseFilteredReportIDs;
            }
            return [stickyReportID, ...baseFilteredReportIDs];
        }
        const baseSet = new Set(baseFilteredReportIDs);
        return orderedReportIDs.filter((reportID) => baseSet.has(reportID) || reportID === stickyReportID);
    }, [orderedReportIDs, reportsToDisplayInLHN, activeTab, stickyReportTab, stickyReportID, chatReports]);
    const filteredReportIDs = useStableArrayReference(computedFilteredReportIDs);

    // Derived from the full "All" set (not the currently filtered view).
    const {counts: inboxTabCounts, hasStaleUnreadReport} = useMemo(
        () => SidebarUtils.getInboxTabSummary(orderedReportIDs, reportsToDisplayInLHN, accountID),
        [orderedReportIDs, reportsToDisplayInLHN, accountID],
    );

    // Held in a ref so getReportIDsForTab stays referentially stable (keeping the actions context stable) and only
    // filters when a bulk tab action actually asks for a tab's reports, rather than on every LHN update.
    const inboxTabSourcesRef = useRef({orderedReportIDs, reportsToDisplayInLHN, stickyReport});
    useEffect(() => {
        inboxTabSourcesRef.current = {orderedReportIDs, reportsToDisplayInLHN, stickyReport};
    }, [orderedReportIDs, reportsToDisplayInLHN, stickyReport]);
    const getReportIDsForTab = useCallback((tab: ValueOf<typeof CONST.INBOX_TAB>) => {
        const sources = inboxTabSourcesRef.current;
        const reportIDs = SidebarUtils.filterReportsForInboxTab(sources.orderedReportIDs, sources.reportsToDisplayInLHN, tab);
        // The sticky report is still listed under the tab it was opened from, even though it no longer matches the filter.
        const sticky = sources.stickyReport;
        if (sticky?.tab === tab && !reportIDs.includes(sticky.reportID)) {
            return [...reportIDs, sticky.reportID];
        }
        return reportIDs;
    }, []);

    // "Mark all as read" (from a tab or the keyboard shortcut) also reads the sticky report, so stop keeping it in the list.
    useEffect(() => {
        const subscription = DeviceEventEmitter.addListener(CONST.EVENTS.MARK_ALL_AS_READ, (readUpToTimes: Record<string, string>) => {
            setStickyReport((current) => (current && readUpToTimes[current.reportID] ? undefined : current));
        });
        return () => subscription.remove();
    }, []);

    const clearLHNCache = useCallback(() => {
        Log.info('[useSidebarOrderedReports] Clearing sidebar cache manually via debug modal');
        setCurrentReportsToDisplay({});
        setClearCacheDummyCounter((current) => current + 1);
    }, []);

    const setActiveTab = useCallback((tab: ValueOf<typeof CONST.INBOX_TAB>) => {
        setInboxTab(tab);

        // The sticky report is scoped to the tab it was opened from, so reset it when switching tabs.
        setStickyReport(undefined);
    }, []);

    // Called when a report is opened from the LHN. On the To-do/Unread tabs we remember it so it stays
    // visible after viewing it removes it from the tab. On the All tab we keep nothing sticky.
    const setStickyReportID = useCallback(
        (reportID: string) => {
            if (activeTab === CONST.INBOX_TAB.ALL) {
                return;
            }
            setStickyReport({reportID, tab: activeTab});
        },
        [activeTab],
    );

    const stateValue: SidebarOrderedReportsStateContextValue = useMemo(() => {
        const isReportListPending = isReportAttributesComputeDeferred === true;
        // We need to make sure the current report is in the list of reports, but we do not want
        // to have to re-generate the list every time the currentReportID changes. To do that
        // we first generate the list as if there was no current report, then we check if
        // the current report is missing from the list, which should very rarely happen. In this
        // case we re-generate the list a 2nd time with the current report included.

        // We also execute the following logic if `shouldUseNarrowLayout` is false because this is
        // requirement for web. Consider a case, where we have report with expenses and we click on
        // any expense, a new LHN item is added in the list and is visible on web. But on mobile, we
        // just navigate to the screen with expense details, so there seems no point to execute this logic on mobile.
        // Only the "All" tab force-regenerates to surface the current report. On the To-do/Unread tabs the
        // sticky-aware filteredReportIDs already keeps the opened report visible, and re-filtering here
        // (without the sticky report) would briefly empty the list while opening it.
        if (
            activeTab === CONST.INBOX_TAB.ALL &&
            (!shouldUseNarrowLayout || filteredReportIDs.length === 0) &&
            derivedCurrentReportID &&
            derivedCurrentReportID !== '-1' &&
            filteredReportIDs.indexOf(derivedCurrentReportID) === -1
        ) {
            const updatedReportIDs = getOrderedReportIDs();
            const updatedFilteredIDs = SidebarUtils.filterReportsForInboxTab(updatedReportIDs, reportsToDisplayInLHN, activeTab);
            return {
                filteredReportIDs: arraysEqual(updatedFilteredIDs, filteredReportIDs) ? filteredReportIDs : updatedFilteredIDs,
                orderedReportIDs: updatedReportIDs,
                isReportListPending,
                currentReportID: derivedCurrentReportID,
                chatTabBrickRoad: getChatTabBrickRoad(updatedReportIDs, lhnReportAttributes),
                activeTab,
                inboxTabCounts,
                hasStaleUnreadReport,
            };
        }

        return {
            filteredReportIDs,
            orderedReportIDs,
            isReportListPending,
            currentReportID: derivedCurrentReportID,
            chatTabBrickRoad: getChatTabBrickRoad(orderedReportIDs, lhnReportAttributes),
            activeTab,
            inboxTabCounts,
            hasStaleUnreadReport,
        };
    }, [
        getOrderedReportIDs,
        orderedReportIDs,
        filteredReportIDs,
        derivedCurrentReportID,
        shouldUseNarrowLayout,
        lhnReportAttributes,
        activeTab,
        inboxTabCounts,
        hasStaleUnreadReport,
        reportsToDisplayInLHN,
        isReportAttributesComputeDeferred,
    ]);

    const actionsValue: SidebarOrderedReportsActionsContextValue = useMemo(
        () => ({clearLHNCache, setActiveTab, setStickyReportID, getReportIDsForTab}),
        [clearLHNCache, setActiveTab, setStickyReportID, getReportIDsForTab],
    );

    return (
        <SidebarOrderedReportsStateContext.Provider value={stateValue}>
            <SidebarChatTabBrickRoadContext.Provider value={stateValue.chatTabBrickRoad}>
                <SidebarOrderedReportsActionsContext.Provider value={actionsValue}>{children}</SidebarOrderedReportsActionsContext.Provider>
            </SidebarChatTabBrickRoadContext.Provider>
        </SidebarOrderedReportsStateContext.Provider>
    );
}

function useSidebarOrderedReportsState() {
    return useContext(SidebarOrderedReportsStateContext);
}

function useChatTabBrickRoad() {
    return useContext(SidebarChatTabBrickRoadContext);
}

function useSidebarOrderedReportsActions() {
    return useContext(SidebarOrderedReportsActionsContext);
}

function useSidebarOrderedReports() {
    const state = useSidebarOrderedReportsState();
    const actions = useSidebarOrderedReportsActions();
    // Memoize the merged result: OXC's React Compiler bails on this file, so without this the returned
    // object would be a fresh reference every render on web.
    return useMemo(() => ({...state, ...actions}), [state, actions]);
}

export {SidebarOrderedReportsContextProvider, useChatTabBrickRoad, useSidebarOrderedReports, useSidebarOrderedReportsState, useSidebarOrderedReportsActions};
export type {ReportsToDisplayInLHN};
