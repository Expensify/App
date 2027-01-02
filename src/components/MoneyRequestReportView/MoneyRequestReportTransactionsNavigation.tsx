import {useExpenseSwipeControlsRef} from '@components/ExpenseSwipe/ExpenseSwipeContext';
import type {SiblingExpense} from '@components/ExpenseSwipe/types';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import PrevNextButtons from '@components/PrevNextButtons';
import {useWideRHPActions} from '@components/WideRHPContextProvider';

import useCarouselTransactionIDs from '@hooks/useCarouselTransactionIDs';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useThemeStyles from '@hooks/useThemeStyles';

import {openReport, setOptimisticTransactionThread} from '@libs/actions/Report';
import {clearActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import getPlatform from '@libs/getPlatform';
import {getReportParamsFromRoute} from '@libs/Navigation/helpers/getFocusedReportParams';
import {isRecord} from '@libs/ObjectUtils';
import {getExpenseCreationTransactionID, isSentMoneyReportAction} from '@libs/ReportActionsUtils';
import {findSelfDMReportID, isOneTransactionReport} from '@libs/ReportUtils';
import {isReportActionEntry} from '@libs/SearchUIUtils';
import type {TransactionThreadNavigationDescriptor} from '@libs/TransactionThreadNavigationUtils';
import {getMovedSentMoneyThreadReportID, getReportIDToOpenForExpense} from '@libs/TransactionThreadNavigationUtils';

import Navigation from '@navigation/Navigation';
import navigationRef from '@navigation/navigationRef';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {findFocusedRoute, useIsFocused} from '@react-navigation/native';
import {willAlertModalBecomeVisibleSelector} from '@selectors/Modal';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedByPolicyIDSelector} from '@selectors/Policy';
import React, {startTransition, useEffect, useImperativeHandle, useRef} from 'react';
import {View} from 'react-native';

import MoneyRequestReportNavigationCounter from './MoneyRequestReportNavigationCounter';

const CAROUSEL_PRESERVING_SCREENS = [
    SCREENS.RIGHT_MODAL.SEARCH_REPORT,
    SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT,
    SCREENS.RIGHT_MODAL.EXPENSE_REPORT,
    SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW,
] as const;

// Native keydown handling doesn't skip text inputs, so the arrow keys only page between expenses on web.
const isWeb = getPlatform() === CONST.PLATFORM.WEB;

type MoneyRequestReportRHPNavigationButtonsProps = {
    currentTransactionID: string;
    shouldDisplayNarrowVersion?: boolean;
};

type PrevNextParentReportActions = {
    prevParentReportAction: OnyxTypes.ReportAction | undefined;
    nextParentReportAction: OnyxTypes.ReportAction | undefined;
};

/**
 * Only the prev/next parent actions are ever read, so resolve them while scanning instead of collecting every money
 * request action on the parent reports (fast-equals compares the resulting collection on every Onyx update).
 */
const collectParentReportActions = (
    reportActions: OnyxEntry<OnyxTypes.ReportActions>,
    prevTransactionID: string | undefined,
    nextTransactionID: string | undefined,
    parentActions: PrevNextParentReportActions,
) => {
    for (const action of Object.values(reportActions ?? {})) {
        const transactionID = getExpenseCreationTransactionID(action);
        if (!transactionID) {
            continue;
        }
        if (transactionID === prevTransactionID && !parentActions.prevParentReportAction) {
            // eslint-disable-next-line no-param-reassign -- intentionally mutates the shared accumulator so callers can resolve both actions in a single pass across multiple report-action sources
            parentActions.prevParentReportAction = action;
        }
        if (transactionID === nextTransactionID && !parentActions.nextParentReportAction) {
            // eslint-disable-next-line no-param-reassign -- intentionally mutates the shared accumulator so callers can resolve both actions in a single pass across multiple report-action sources
            parentActions.nextParentReportAction = action;
        }
    }
};

// React Compiler treats the snapshot as mutated until the scan below passes it to collectParentReportActions. Inline in
// the component that range spans the useOnyx calls, so neither selector was cached and both reran on every render.
function usePrevNextParentReportActions(
    currentTransactionReportID: string | undefined,
    prevTransactionID: string | undefined,
    nextTransactionID: string | undefined,
    prevTransactionReportID: string | undefined,
    nextTransactionReportID: string | undefined,
    snapshotData: OnyxTypes.SearchResults['data'] | undefined,
) {
    // Only the prev/next parent actions are ever read, so resolve them inside the selector instead of returning
    // a Map of every money request action on the three parent reports (fast-equals compares Maps in O(n^2)).
    const parentReportActionsSelector = (allReportActions: OnyxCollection<OnyxTypes.ReportActions>) => {
        // An unreported (self-DM) sibling's IOU action lives in the self-DM, since report "0" holds no actions
        // of its own. Looking it up there is the only way such a sibling resolves from live data at all.
        const isPrevUnreported = prevTransactionReportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        const isNextUnreported = nextTransactionReportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        const selfDMReportID = isPrevUnreported || isNextUnreported ? findSelfDMReportID() : undefined;
        const prevActionsReportID = isPrevUnreported ? selfDMReportID : prevTransactionReportID;
        const nextActionsReportID = isNextUnreported ? selfDMReportID : nextTransactionReportID;
        // Whether the sibling's parent report has any actions at all, which is what separates "not fetched yet"
        // from "fetched, but this expense has no creation action". Only the former is worth waiting for.
        const prevActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${prevActionsReportID}`];
        const nextActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${nextActionsReportID}`];
        const hasPrevParentReportActions = !!Object.keys(prevActions ?? {}).length;
        const hasNextParentReportActions = !!Object.keys(nextActions ?? {}).length;
        const parentActions: PrevNextParentReportActions = {prevParentReportAction: undefined, nextParentReportAction: undefined};
        if (!prevTransactionID && !nextTransactionID) {
            return {...parentActions, hasPrevParentReportActions, hasNextParentReportActions, isPrevSentMoneyReport: false, isNextSentMoneyReport: false};
        }
        const parentReportIDs = new Set([currentTransactionReportID, prevActionsReportID, nextActionsReportID]);
        for (const parentReportID of parentReportIDs) {
            const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}` as const;
            collectParentReportActions(allReportActions?.[key], prevTransactionID, nextTransactionID, parentActions);
        }
        // A sent-money expense only has a pay action, so its creation action never arrives. Only checked when no creation
        // action was found, since that is the only case where the replay below needs it.
        const isPrevSentMoneyReport = !parentActions.prevParentReportAction && Object.values(prevActions ?? {}).some(isSentMoneyReportAction);
        const isNextSentMoneyReport = !parentActions.nextParentReportAction && Object.values(nextActions ?? {}).some(isSentMoneyReportAction);
        return {...parentActions, hasPrevParentReportActions, hasNextParentReportActions, isPrevSentMoneyReport, isNextSentMoneyReport};
    };

    const [reportedParentReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
        selector: parentReportActionsSelector,
    });

    // The live pass above resolves a sibling from its parent report's actions (the self-DM's, for an unreported
    // one), so it only finds what has already been fetched into Onyx. Scanning the snapshot's report actions is
    // what resolves a sibling whose parent actions were never loaded in this session.
    const snapshotParentReportActions: PrevNextParentReportActions = {
        prevParentReportAction: undefined,
        nextParentReportAction: undefined,
    };
    if (snapshotData && (prevTransactionID ?? nextTransactionID)) {
        for (const key of Object.keys(snapshotData)) {
            if (isReportActionEntry(key)) {
                collectParentReportActions(snapshotData[key], prevTransactionID, nextTransactionID, snapshotParentReportActions);
            }
        }
    }

    // Live report actions win over the snapshot: the snapshot only fills in siblings the live pass couldn't resolve
    // (i.e. unreported ones). A search snapshot is a point-in-time copy, so for a reported transaction it can hold an
    // older copy of the same IOU action, for example one still missing the childReportID of a thread that has since
    // been created. Letting that stale copy win would make prev/next believe the sibling has no thread and create a
    // duplicate one instead of navigating to the existing thread.
    return {
        prevParentReportAction: reportedParentReportActions?.prevParentReportAction ?? snapshotParentReportActions.prevParentReportAction,
        nextParentReportAction: reportedParentReportActions?.nextParentReportAction ?? snapshotParentReportActions.nextParentReportAction,
        hasPrevParentReportActions: !!reportedParentReportActions?.hasPrevParentReportActions,
        hasNextParentReportActions: !!reportedParentReportActions?.hasNextParentReportActions,
        isPrevSentMoneyReport: !!reportedParentReportActions?.isPrevSentMoneyReport,
        isNextSentMoneyReport: !!reportedParentReportActions?.isNextSentMoneyReport,
    };
}

function MoneyRequestReportTransactionsNavigation({currentTransactionID, shouldDisplayNarrowVersion}: MoneyRequestReportRHPNavigationButtonsProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    // Shared with the header, which uses the same filtered list to decide whether to render this carousel at all.
    const {transactionIDs: transactionIDsList, snapshot} = useCarouselTransactionIDs();
    // Snapshot-backed flows (e.g. Home "Recently added") seed a descriptor per sibling so the carousel can
    // resolve (and lazily create) each sibling's thread on demand even when the sibling isn't in the live collection.
    const [siblingDescriptorsByTransactionID] = useOnyx(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS);
    const {markReportRHPWidth} = useWideRHPActions();
    // Values required to create a transaction thread on the fly when paging onto an expense that has no thread yet.
    const {accountID, email} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const personalDetails = usePersonalDetails();

    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();
    // The RHP itself marks the modal as visible, so only a popover or modal opened on top of it should take the arrow keys away.
    const [isModalOpenOnTop] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL, {selector: willAlertModalBecomeVisibleSelector});

    const currentTransactionIndex = transactionIDsList.findIndex((id) => id === currentTransactionID);

    // A press made before the sibling's parent action has loaded is parked here and replayed once it arrives.
    const pendingSiblingRef = useRef<{transactionID: string; originRoute: string} | null>(null);

    const hasAdjacentTransactions = transactionIDsList.length >= 2 && currentTransactionIndex !== -1;
    const prevTransactionID = hasAdjacentTransactions && currentTransactionIndex > 0 ? transactionIDsList.at(currentTransactionIndex - 1) : undefined;
    const nextTransactionID = hasAdjacentTransactions ? transactionIDsList.at(currentTransactionIndex + 1) : undefined;

    const prevNextTransactionsSelector = (allTransactions: OnyxCollection<OnyxTypes.Transaction>) =>
        [currentTransactionID, prevTransactionID, nextTransactionID].map((transactionID) => {
            const key = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
            return allTransactions?.[key] ?? snapshot?.data?.[key];
        });

    const [[currentTransaction, prevTransaction, nextTransaction] = getEmptyArray<OnyxTypes.Transaction>()] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {
        selector: prevNextTransactionsSelector,
    });

    const {prevParentReportAction, nextParentReportAction, hasPrevParentReportActions, hasNextParentReportActions, isPrevSentMoneyReport, isNextSentMoneyReport} =
        usePrevNextParentReportActions(currentTransaction?.reportID, prevTransactionID, nextTransactionID, prevTransaction?.reportID, nextTransaction?.reportID, snapshot?.data);

    const prevParentReportID = prevParentReportAction?.reportID ?? prevTransaction?.reportID;
    const nextParentReportID = nextParentReportAction?.reportID ?? nextTransaction?.reportID;

    const [livePrevThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${prevParentReportAction?.childReportID}`);
    const [liveNextThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${nextParentReportAction?.childReportID}`);
    const [livePrevTransactionParentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${prevParentReportID}`);
    const [liveNextTransactionParentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${nextParentReportID}`);

    // Fall back to the search snapshot for reports that aren't in the live collection yet.
    const prevThreadReport = livePrevThreadReport ?? snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${prevParentReportAction?.childReportID}`];
    const nextThreadReport = liveNextThreadReport ?? snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${nextParentReportAction?.childReportID}`];
    const prevTransactionParentReport = livePrevTransactionParentReport ?? snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${prevParentReportID}`];
    const nextTransactionParentReport = liveNextTransactionParentReport ?? snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${nextParentReportID}`];
    const [fullPolicySnapshotLastModifiedByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT, {selector: fullPolicySnapshotLastModifiedByPolicyIDSelector});

    /**
     * We clear the sibling transactionThreadIDs when unmounting this component
     * only when the mount actually goes to a different SCREEN (and not a different version of the same SCREEN)
     */
    useEffect(() => {
        return () => {
            const focusedRoute = findFocusedRoute(navigationRef.getRootState());
            if (focusedRoute?.name && (CAROUSEL_PRESERVING_SCREENS as readonly string[]).includes(focusedRoute.name)) {
                return;
            }
            clearActiveTransactionIDs();
        };
    }, []);

    const stageSiblingPress = (transactionID: string | undefined, parentReportID: string | undefined, parentPolicyID: string | undefined) => {
        // Offline there is no fetch to wait for, so the caller resolves the sibling with what it already has.
        // Report "0" isn't a report that can be fetched either, so an unreported sibling never waits.
        if (!transactionID || !parentReportID || parentReportID === CONST.REPORT.UNREPORTED_REPORT_ID || isOffline) {
            return false;
        }
        pendingSiblingRef.current = {transactionID, originRoute: Navigation.getActiveRoute()};
        const parentFullPolicySnapshotLastModified = parentPolicyID ? fullPolicySnapshotLastModifiedByPolicyID?.[parentPolicyID] : undefined;
        // Always true here: we are fetching this report's actions, so it must not overwrite its cached name.
        openReport({
            reportID: parentReportID,
            introSelected,
            conciergeChat,
            currentUserAccountID: accountID,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            hasReportActions: true,
            fullPolicySnapshot: parentPolicyID && parentFullPolicySnapshotLastModified ? {policyID: parentPolicyID, lastModified: parentFullPolicySnapshotLastModified} : undefined,
        });
        return true;
    };

    // Siblings replace this screen in place via setParams, so backTo must keep pointing at where the user entered the
    // carousel from. Pointing it at the current expense would make Back step to the previous sibling instead of leaving.
    const getBackTo = () => {
        const params: unknown = navigationRef.getCurrentRoute()?.params;
        return isRecord(params) ? params.backTo : undefined;
    };

    /**
     * Whether a sibling opens as its single-expense report instead of its thread. In the expense view that report shows
     * the expense itself. In the table view it shows the expense as a row, so an expense keeps opening its siblings as
     * expenses, and a report keeps opening its siblings' reports, because a report screen can't show a thread.
     */
    const shouldOpenSiblingReport = (siblingTransaction: OnyxTypes.Transaction | undefined, siblingParentReport: OnyxEntry<OnyxTypes.Report>) => {
        const isReported = !!siblingTransaction?.reportID && siblingTransaction.reportID !== CONST.REPORT.UNREPORTED_REPORT_ID;
        if (!isReported || !isOneTransactionReport(siblingParentReport)) {
            return false;
        }
        if (!shouldUseSingleExpenseTableView) {
            return true;
        }
        // The arrows only act on the focused screen, so the current route is the one they are rendered on
        const currentRouteReportID = getReportParamsFromRoute(navigationRef.getCurrentRoute())?.reportID;
        // Home opens a report before its expense loads, so only the descriptor may know which report holds it
        const currentTransactionReportID = currentTransaction?.reportID ?? siblingDescriptorsByTransactionID?.[currentTransactionID]?.reportID;
        const isShowingExpenseThread = !!currentRouteReportID && currentRouteReportID !== currentTransactionReportID;
        return !isShowingExpenseThread;
    };

    const resolveContext = {
        introSelected,
        conciergeChat,
        currentUserEmail: email,
        currentUserAccountID: accountID,
        personalDetails,
        isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
        hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
        fullPolicySnapshotLastModifiedByPolicyID,
        delegateAccountID,
        getCurrencyDecimals,
    };

    /**
     * Resolves which report shows a sibling expense, creating its transaction thread only when one doesn't exist.
     *
     * Both directions run through here so they can't drift apart: an earlier version resolved "next" and "previous"
     * with two near-identical copies of this logic, and stepping forward then back could land on a different screen
     * than the one the user started on.
     */
    const resolveSiblingReportID = (
        siblingTransactionID: string | undefined,
        siblingTransaction: OnyxTypes.Transaction | undefined,
        siblingParentReportAction: OnyxTypes.ReportAction | undefined,
        siblingParentReport: OnyxEntry<OnyxTypes.Report>,
        siblingThreadReport: OnyxEntry<OnyxTypes.Report>,
    ): string | undefined => {
        if (!siblingTransactionID) {
            return undefined;
        }

        // Snapshot-backed flows (e.g. Home "Recently added") seed a descriptor per sibling because the sibling
        // transactions may be absent from the main Onyx collections.
        const descriptor: TransactionThreadNavigationDescriptor | undefined = siblingDescriptorsByTransactionID?.[siblingTransactionID];

        // A single-expense report that shows the expense itself is that expense's view, so open it directly rather
        // than its thread (see shouldOpenSiblingReport for the table view). Home's "Review expenses" entry point applies
        // the same rule, so stepping back returns the user to the screen they came from. A sibling that isn't loaded
        // yet is checked from its descriptor, or a report in the table view would open the sibling's thread.
        const siblingTransactionToOpen = siblingTransaction ?? descriptor?.transaction;
        if (shouldOpenSiblingReport(siblingTransactionToOpen, siblingParentReport ?? descriptor?.report)) {
            return siblingTransactionToOpen?.reportID;
        }

        const liveSiblingExpense: TransactionThreadNavigationDescriptor | undefined = siblingTransaction
            ? {
                  reportID: siblingTransaction.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID,
                  transaction: siblingTransaction,
                  reportAction: siblingParentReportAction,
                  report: siblingParentReport ?? undefined,
              }
            : undefined;

        // Money sent with Pay someone has no creation action, and the shared resolver opens its report instead. Once that
        // report is moved to a workspace it shows the money as a table row, so step onto the pay action's thread.
        const siblingExpense = descriptor ?? liveSiblingExpense;
        const movedSentMoneyThreadReportID = !siblingParentReportAction && siblingExpense ? getMovedSentMoneyThreadReportID(siblingExpense) : undefined;
        if (movedSentMoneyThreadReportID) {
            return movedSentMoneyThreadReportID;
        }

        // Resolve the descriptor's sibling lazily here so we only ever create a thread for the expense the user
        // actually navigates to, then let OpenReport hydrate it on arrival.
        if (descriptor) {
            const snapshotTransaction = snapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${siblingTransactionID}`];
            // The snapshot can learn the thread ID after the carousel was seeded, when opening an expense without an IOU action.
            if (snapshotTransaction && descriptor.searchSnapshotHash !== undefined) {
                return getReportIDToOpenForExpense(
                    {...descriptor, transaction: {...descriptor.transaction, transactionThreadReportID: snapshotTransaction.transactionThreadReportID}},
                    resolveContext,
                );
            }
            return getReportIDToOpenForExpense(descriptor, resolveContext);
        }

        const threadReportID = siblingParentReportAction?.childReportID;
        if (threadReportID) {
            if (!siblingThreadReport) {
                // The thread exists server-side but hasn't been fetched, so materialize it before navigating.
                setOptimisticTransactionThread(threadReportID, siblingParentReport?.reportID, siblingParentReportAction?.reportActionID, siblingParentReport?.policyID);
            }
            return threadReportID;
        }

        if (!liveSiblingExpense) {
            return undefined;
        }

        // No thread yet. The shared resolver creates one, including for an unreported (self-DM) expense, whose IOU
        // action lives in the self-DM rather than under report "0". Those used to fall through with no target at
        // all and dump the user in their self-DM.
        return getReportIDToOpenForExpense(liveSiblingExpense, resolveContext);
    };

    /**
     * Whether a press on a sibling's arrow can land anywhere, without the side effects `resolveSiblingReportID`
     * has (it creates threads). Every resolution path there needs the sibling to be known from at least one of
     * a descriptor, an existing thread on its parent action, or its transaction.
     *
     * The arrows used to be disabled from list *position* alone, with resolvability consulted only inside the
     * handler, which bailed silently - an enabled arrow whose press did nothing, with no spinner and no error.
     */
    const canResolveSibling = (
        siblingTransactionID: string | undefined,
        siblingTransaction: OnyxTypes.Transaction | undefined,
        siblingParentReportAction: OnyxTypes.ReportAction | undefined,
    ) => {
        if (!siblingTransactionID) {
            return false;
        }
        // An existing thread or a descriptor resolves on its own, with nothing else needed.
        if (!!siblingParentReportAction?.childReportID || !!siblingDescriptorsByTransactionID?.[siblingTransactionID]) {
            return true;
        }
        // Everything else is resolved from the transaction: it is what a thread gets created from.
        if (!siblingTransaction) {
            return false;
        }
        // A reported expense can always fall back on its own report, and its parent's actions can still be fetched
        // to find (or create) its thread. An unreported one has neither: report "0" isn't a report to open or to
        // fetch actions from, and its IOU action lives in the self-DM. Unless that action is already resolved -
        // from the self-DM, the search snapshot or a descriptor - a press would have nowhere to go, so don't offer
        // an arrow that can't move.
        return siblingTransaction.reportID !== CONST.REPORT.UNREPORTED_REPORT_ID || !!siblingParentReportAction;
    };

    const navigateToSibling = (
        e: PressEvent | undefined,
        siblingTransactionID: string | undefined,
        siblingTransaction: OnyxTypes.Transaction | undefined,
        siblingParentReportAction: OnyxTypes.ReportAction | undefined,
        siblingParentReport: OnyxEntry<OnyxTypes.Report>,
        siblingThreadReport: OnyxEntry<OnyxTypes.Report>,
        hasSiblingParentReportActions: boolean,
    ) => {
        e?.preventDefault();
        const backTo = getBackTo();

        // A thread created before the parent action loads would have no parent, so wait for the fetch - but only
        // when there is a fetch that could produce it. A parent report whose actions are already loaded won't grow
        // a creation action by being re-fetched, a descriptor-backed sibling carries its own resolution, and a
        // sibling that opens as its single-expense report doesn't need its thread; all three fall through to the
        // resolver instead of waiting.
        const hasDescriptor = !!siblingTransactionID && !!siblingDescriptorsByTransactionID?.[siblingTransactionID];
        if (
            !siblingParentReportAction &&
            !hasSiblingParentReportActions &&
            !hasDescriptor &&
            !shouldOpenSiblingReport(siblingTransaction, siblingParentReport) &&
            stageSiblingPress(siblingTransactionID, siblingTransaction?.reportID, siblingParentReport?.policyID)
        ) {
            return;
        }

        const targetReportID = resolveSiblingReportID(siblingTransactionID, siblingTransaction, siblingParentReportAction, siblingParentReport, siblingThreadReport);

        // Report "0" is the unreported placeholder, not a report that can be opened. Navigating to it lands the user
        // on their self-DM (or a "not here" page), so stay put instead.
        if (!siblingTransactionID || !targetReportID || targetReportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
            return;
        }

        markReportRHPWidth(targetReportID, 'wide');
        // Wait for the next frame to ensure Onyx has processed any optimistic thread data before navigating
        requestAnimationFrame(() =>
            startTransition(() =>
                Navigation.setParams({reportID: targetReportID, reportActionID: undefined, transactionThreadReportID: undefined, anchorTransactionID: siblingTransactionID, backTo}),
            ),
        );
    };

    const onNext = (e: PressEvent | undefined) =>
        navigateToSibling(e, nextTransactionID, nextTransaction, nextParentReportAction, nextTransactionParentReport, nextThreadReport, hasNextParentReportActions);

    const onPrevious = (e: PressEvent | undefined) =>
        navigateToSibling(e, prevTransactionID, prevTransaction, prevParentReportAction, prevTransactionParentReport, prevThreadReport, hasPrevParentReportActions);

    // Replays a staged press once its parent report's actions arrive, but only if the user is still where they pressed -
    // this screen stays mounted under a pushed RHP, and resuming from there would yank them out with a stale backTo.
    // It waits for the sibling's creation action, so a thread is never created without its parent. A sent-money expense
    // only has a pay action, so its press replays once that action arrives instead, and the resolver opens its report.
    useEffect(() => {
        const pending = pendingSiblingRef.current;
        if (!pending) {
            return;
        }
        if (!isFocused || Navigation.getActiveRoute() !== pending.originRoute) {
            pendingSiblingRef.current = null;
            return;
        }
        if (pending.transactionID === nextTransactionID && (nextParentReportAction || isNextSentMoneyReport)) {
            pendingSiblingRef.current = null;
            onNext(undefined);
            return;
        }
        if (pending.transactionID === prevTransactionID && (prevParentReportAction || isPrevSentMoneyReport)) {
            pendingSiblingRef.current = null;
            onPrevious(undefined);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- onNext/onPrevious are rebuilt every render, so listing them would defeat the dependency list
    }, [isFocused, nextTransactionID, nextParentReportAction, isNextSentMoneyReport, prevTransactionID, prevParentReportAction, isPrevSentMoneyReport]);

    const canNavigateToPrevious = canResolveSibling(prevTransactionID, prevTransaction, prevParentReportAction);
    const canNavigateToNext = canResolveSibling(nextTransactionID, nextTransaction, nextParentReportAction);

    const getSwipeExpense = (
        siblingTransactionID: string | undefined,
        siblingTransaction: OnyxTypes.Transaction | undefined,
        siblingParentReportAction: OnyxTypes.ReportAction | undefined,
        siblingParentReport: OnyxEntry<OnyxTypes.Report>,
        open: () => void,
    ): SiblingExpense | undefined => {
        if (!siblingTransactionID || !canResolveSibling(siblingTransactionID, siblingTransaction, siblingParentReportAction)) {
            return undefined;
        }
        // A swipe shows one expense, so a sibling whose report opens as a table is left to its arrow.
        const descriptor = siblingDescriptorsByTransactionID?.[siblingTransactionID];
        if (shouldUseSingleExpenseTableView && shouldOpenSiblingReport(siblingTransaction ?? descriptor?.transaction, siblingParentReport ?? descriptor?.report)) {
            return undefined;
        }
        return {
            transactionID: siblingTransactionID,
            reportID: siblingParentReportAction?.reportID ?? siblingTransaction?.reportID,
            reportActionID: siblingParentReportAction?.reportActionID,
            threadReportID: siblingParentReportAction?.childReportID,
            open,
        };
    };

    const cancelOpen = () => {
        pendingSiblingRef.current = null;
    };

    const swipeControlsRef = useExpenseSwipeControlsRef();
    // No dependency list, because the handlers are rebuilt on every render.
    useImperativeHandle(swipeControlsRef, () => ({
        previousExpense: getSwipeExpense(prevTransactionID, prevTransaction, prevParentReportAction, prevTransactionParentReport, () => onPrevious(undefined)),
        nextExpense: getSwipeExpense(nextTransactionID, nextTransaction, nextParentReportAction, nextTransactionParentReport, () => onNext(undefined)),
        cancelOpen,
    }));

    const isArrowKeyNavigationActive = isWeb && isFocused && !isModalOpenOnTop && transactionIDsList.length > 1 && currentTransactionIndex !== -1;

    // The arrow keys mirror the on-screen arrows. Text inputs keep them for editing, and a key already handled by
    // whatever has focus (e.g. a menu) is left alone, so keyboard and assistive tech navigation keep working.
    // The shortcuts stay active at the first and last expense so they still swallow the key there. Otherwise the
    // browser's default arrow-key scrolling reaches whatever was focused last, such as the report table behind the RHP.
    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT,
        (event) => {
            if (event?.defaultPrevented || !canNavigateToPrevious) {
                return;
            }
            onPrevious(event);
        },
        {captureOnInputs: false, isActive: isArrowKeyNavigationActive},
    );

    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT,
        (event) => {
            if (event?.defaultPrevented || !canNavigateToNext) {
                return;
            }
            onNext(event);
        },
        {captureOnInputs: false, isActive: isArrowKeyNavigationActive},
    );

    // Two entries are the minimum for there to be anything to page between, and an anchor that isn't in the list
    // means this expense doesn't belong to the active carousel at all. The list belongs to a screen the user has
    // since left. Showing arrows then would step to an unrelated expense.
    if (transactionIDsList.length < 2 || currentTransactionIndex === -1) {
        return;
    }

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
            {!shouldDisplayNarrowVersion && (
                <MoneyRequestReportNavigationCounter
                    current={currentTransactionIndex + 1}
                    total={transactionIDsList.length}
                />
            )}
            <PrevNextButtons
                isPrevButtonDisabled={!canNavigateToPrevious}
                isNextButtonDisabled={!canNavigateToNext}
                onNext={onNext}
                onPrevious={onPrevious}
                previousAccessibilityLabel={translate('common.previousExpense')}
                nextAccessibilityLabel={translate('common.nextExpense')}
            />
        </View>
    );
}

export default MoneyRequestReportTransactionsNavigation;
