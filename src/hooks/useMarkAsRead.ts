import DateUtils from '@libs/DateUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {getDBTimeWithSkew} from '@libs/NetworkState';
import {isCurrentActionUnread, isReportPreviewAction} from '@libs/ReportActionsUtils';
import {getReportLastVisibleActionCreated, getReportNotificationPreference, isArchivedNonExpenseReport, isUnread} from '@libs/ReportUtils';
import {getLHNUnreadState} from '@libs/SidebarUtils';
import Visibility from '@libs/Visibility';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import {readNewestAction} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused, useRoute} from '@react-navigation/native';
import {useEffect, useEffectEvent, useRef, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';

import useAppFocusEvent from './useAppFocusEvent';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useIsAnonymousUser from './useIsAnonymousUser';
import useIsHiddenWideTabPreMount from './useIsHiddenWideTabPreMount';
import useIsReportActionsLoaded from './useIsReportActionsLoaded';
import useIsReportEmpty from './useIsReportEmpty';
import useIsReportOutOfSight from './useIsReportOutOfSight';
import useMarkReadAfterReveal from './useMarkReadAfterReveal';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useReportIsArchived from './useReportIsArchived';

// useRef gets reset when the reportID changes (the list reuses the same instance per report),
// so we use a module-level map to track the previous report across re-instantiations.
// Keyed by scope so two lists mounted at the same time (the chat list and the money-request
// table view) don't clobber each other's tracking. Within a scope the entries form a stack of
// hook instances, because the same scope can also be mounted twice at once (e.g. a money-request
// list in the RHP over another one in the central pane). The newest instance owns the scope and
// releases it on unmount, so the list underneath keeps working instead of being left with a
// stale report ID.
type ScopeOwner = {instanceID: number; reportID: string | null};

const scopeOwners = new Map<string, ScopeOwner[]>();

let lastInstanceID = 0;

function getScopeReportID(scopeKey: string): string | null | undefined {
    return scopeOwners.get(scopeKey)?.at(-1)?.reportID;
}

function claimScope(scopeKey: string, instanceID: number, reportID: string | null) {
    const owners = scopeOwners.get(scopeKey) ?? [];
    const owner = owners.find((entry) => entry.instanceID === instanceID);

    if (owner) {
        owner.reportID = reportID;
    } else {
        owners.push({instanceID, reportID});
    }

    scopeOwners.set(scopeKey, owners);
}

function releaseScope(scopeKey: string, instanceID: number) {
    const owners = scopeOwners.get(scopeKey)?.filter((entry) => entry.instanceID !== instanceID);

    if (!owners?.length) {
        scopeOwners.delete(scopeKey);
        return;
    }

    scopeOwners.set(scopeKey, owners);
}

/** Test-only: clears the module-level scope tracking so state doesn't leak between test cases. */
function resetMarkAsReadScopes() {
    scopeOwners.clear();
    lastInstanceID = 0;
}

type UseMarkAsReadParams = {
    reportID: string;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    sortedVisibleReportActions: OnyxTypes.ReportAction[];

    /** All sorted actions (the full chain), scanned for unread messages when the app regains focus. Defaults to the visible actions. */
    sortedReportActions?: OnyxTypes.ReportAction[];

    isScrolledToEnd: boolean;
    hasNewerActions: boolean;

    /** The oldest unread action the list opened at. */
    oldestUnreadReportActionID?: string;

    /** Whether OpenReport has finished since the report was opened, even if it finished before this list mounted */
    hasReportLoadFinished?: boolean;

    /**
     * Whether the report is shown before its first successful load of this session. That load can bring comments this device doesn't
     * know about, and a read covers everything up to now, so it waits for them.
     */
    shouldWaitForFirstLoad?: boolean;

    /** Identifies the list surface consuming the hook, so unrelated surfaces don't share previous-report tracking. */
    scopeKey?: string;

    /** Skips marking as read, on mount and on report change, while the screen is mounted but not navigation-focused (e.g. behind a modal or details screen) */
    shouldRequireScreenFocus?: boolean;
};

type UseMarkAsReadResult = {
    /** Marks the newest action as read and clears any pending skipped mark-as-read */
    markNewestActionAsRead: () => void;

    /** Completes a previously skipped mark-as-read; no-op when none is pending */
    completeSkippedMarkAsRead: () => void;
};

/** The read of an opening that waits for the first load */
type HeldOpeningRead = {
    /** When the report was opened. The read covers only what came before, so a later comment stays unread until the user reaches it. */
    openingTime: string;

    /** The read time after the load, when the load finished while the user was away */
    readTimeAfterLoad?: string;
};

function useMarkAsRead({
    reportID,
    transactionThreadReport,
    sortedVisibleReportActions,
    sortedReportActions,
    isScrolledToEnd,
    hasNewerActions,
    oldestUnreadReportActionID,
    hasReportLoadFinished = false,
    shouldWaitForFirstLoad = false,
    scopeKey = 'default',
    shouldRequireScreenFocus = false,
}: UseMarkAsReadParams): UseMarkAsReadResult {
    // Read here so callers can hold the stable report, which leaves out the read and last message fields this hook needs
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const isAnonymousUser = useIsAnonymousUser();
    const route = useRoute<PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const isFocused = useIsFocused();
    const isReportArchived = useReportIsArchived(reportID);
    const derivedIsEmptyReport = useIsReportEmpty(reportID);
    const isReportActionsLoaded = useIsReportActionsLoaded(reportID);
    // A preloaded tab or a hidden wide submit pre-mount mounts this screen before the user sees it. Marking read assumes the
    // user is looking, so hold every readNewestAction until the tab is focused or the pre-mount is revealed.
    const isHiddenFromUser = useIsReportOutOfSight();
    const isHiddenPreMount = useIsHiddenWideTabPreMount();
    const {markRead, cancelPendingRead} = useMarkReadAfterReveal(reportID, report?.lastReadTime);
    const {isOffline} = useNetwork();
    // When a saved page reaches the newest end but no saved page holds the oldest unread action, that page was cached
    // before those messages came in, so the read waits for OpenReport to bring the up-to-date page.
    const [isOldestUnreadActionOutsidePages = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: (pages) =>
            !!oldestUnreadReportActionID && !!pages?.some((page) => page.at(0) === CONST.PAGINATION_START_ID) && !pages.some((page) => page.includes(oldestUnreadReportActionID)),
    });
    const [isWaitingForUnreadPage, setIsWaitingForUnreadPage] = useState(() => !isOffline && isOldestUnreadActionOutsidePages);
    // OpenReport can fail and leave the pages as they are, so the wait also ends once it finishes
    if (isWaitingForUnreadPage && (!isOldestUnreadActionOutsidePages || hasReportLoadFinished)) {
        setIsWaitingForUnreadPage(false);
    }
    const hasUnloadedNewerActions = hasNewerActions || isWaitingForUnreadPage || shouldWaitForFirstLoad;

    const [isVisible, setIsVisible] = useState(Visibility.isVisible);
    useEffect(() => {
        const unsubscribe = Visibility.onVisibilityChange(() => {
            setIsVisible(Visibility.isVisible());
        });
        return unsubscribe;
    }, []);

    // A visible browser window can regain OS focus without any visibility change, and nothing else re-runs the
    // read catch-up in that case, so bump a counter on app focus to re-run it.
    const [appFocusCount, setAppFocusCount] = useState(0);
    useAppFocusEvent(() => setAppFocusCount((count) => count + 1));

    const readActionSkippedRef = useRef(false);
    // Set while the read of the opening waits for the first load
    const heldOpeningReadRef = useRef<HeldOpeningRead | null>(null);
    const userActiveSince = useRef<string>(DateUtils.getDBTime());
    const lastMessageTime = useRef<string | null>(null);
    const didMarkReportAsReadInitially = useRef(false);

    const lastAction = sortedVisibleReportActions.at(0);
    const isReportUnreadValue = isUnread(report, transactionThreadReport, isReportArchived, derivedIsEmptyReport) || (!!lastAction && isCurrentActionUnread(report, lastAction));

    const [instanceID] = useState(() => {
        lastInstanceID += 1;
        return lastInstanceID;
    });

    useEffect(() => {
        userActiveSince.current = DateUtils.getDBTime();
        didMarkReportAsReadInitially.current = false;
        heldOpeningReadRef.current = null;
    }, [reportID, scopeKey, instanceID]);

    useEffect(() => {
        // A hidden pre-mount must not take the scope from the visible report, so it claims it on reveal.
        if (isHiddenPreMount) {
            return;
        }
        claimScope(scopeKey, instanceID, reportID);
    }, [reportID, scopeKey, instanceID, isHiddenPreMount]);

    useEffect(() => () => releaseScope(scopeKey, instanceID), [scopeKey, instanceID]);

    useEffect(() => {
        if (isAnonymousUser) {
            return;
        }

        const subscription = DeviceEventEmitter.addListener(`unreadAction_${reportID}`, () => {
            userActiveSince.current = DateUtils.getDBTime();
            // A read skipped before the user marked a message unread must not undo that choice
            readActionSkippedRef.current = false;
            heldOpeningReadRef.current = null;
        });
        return () => subscription.remove();
    }, [reportID, isAnonymousUser]);

    // Telemetry for reports that had unread messages but the LHN did not show as unread before they were opened.
    // Runs once per opened report, before the initial mark-as-read merges a new lastReadTime, and relies only on the
    // report's own fields so a wrong derived or LHN value cannot hide the mismatch.
    useEffect(() => {
        if (isHiddenFromUser || isAnonymousUser || !report?.reportID) {
            return;
        }

        const notificationPreference = getReportNotificationPreference(report);
        const isUnreadByReportFields =
            report.type === CONST.REPORT.TYPE.CHAT &&
            !!report.lastVisibleActionCreated &&
            report.lastVisibleActionCreated > (report.lastReadTime ?? '') &&
            !!report.lastActorAccountID &&
            report.lastActorAccountID !== currentUserAccountID &&
            notificationPreference !== CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE &&
            notificationPreference !== CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN;
        if (!isUnreadByReportFields) {
            return;
        }

        const lhnUnreadState = getLHNUnreadState(report.reportID);
        if (lhnUnreadState === 'unread') {
            return;
        }

        Log.info('[LHNUnread] Opened unread report that LHN did not show as unread', false, {
            reportID: report.reportID,
            lhnUnreadState,
            derivedIsEmptyReport,
            hasLastMessageText: !!report.lastMessageText,
            lastVisibleActionCreated: report.lastVisibleActionCreated,
            lastReadTime: report.lastReadTime,
            notificationPreference,
        });
        // Only the report ID and hidden flag should re-run this. The report fields are read as of the open.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reportID, isHiddenFromUser]);

    useEffect(() => {
        // Skip while preloaded without latching, so the effect re-runs and marks read once the tab is focused.
        if (isHiddenFromUser) {
            return;
        }

        // Same for a screen left mounted under another one, it marks read once the user is back on it
        if (shouldRequireScreenFocus && !isFocused) {
            return;
        }

        if (!isReportUnreadValue || didMarkReportAsReadInitially.current) {
            didMarkReportAsReadInitially.current = true;
            return;
        }

        didMarkReportAsReadInitially.current = true;

        if (hasUnloadedNewerActions || !isScrolledToEnd) {
            // With newer pages already missing on opening, for example from a link to an older comment, only reaching the end reads the report
            if (shouldWaitForFirstLoad && !hasNewerActions && isScrolledToEnd) {
                heldOpeningReadRef.current = {openingTime: getDBTimeWithSkew()};
            }
            return;
        }

        markRead(isReportActionsLoaded);

        // `hasNewerActions` and `isScrolledToEnd` are read but intentionally left out of the deps: this effect is the
        // one-shot initial mark-as-read, and re-running it whenever the user scrolls or pagination state changes would
        // mark the report as read long after mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isHiddenFromUser, shouldRequireScreenFocus, isFocused, isReportUnreadValue, reportID, isReportActionsLoaded]);

    const didMarkOnReportChangeRef = useRef(false);

    const handleReportChangeMarkAsRead = useEffectEvent(() => {
        didMarkOnReportChangeRef.current = false;

        // Same hold as the initial pass: a preloaded tab can satisfy the visible+focus guard while hidden, and cached
        // actions make isReportActionsLoaded true, so without this it marks the report read before opening. The hold
        // sits below the reset so a held pass cannot leave a stale true behind for handleAppVisibilityMarkAsRead.
        if (isHiddenFromUser) {
            return;
        }

        if (reportID !== getScopeReportID(scopeKey)) {
            return;
        }

        if (shouldRequireScreenFocus && !isFocused) {
            return;
        }

        const isLastActionUnread = !!lastAction && isCurrentActionUnread(report, lastAction, sortedVisibleReportActions);
        if (!isUnread(report, transactionThreadReport, isReportArchived, derivedIsEmptyReport) && !isLastActionUnread) {
            // A read held back while the report looked unread is not needed once it is read, for example when OpenReport brings its read time
            readActionSkippedRef.current = false;
            heldOpeningReadRef.current = null;
            return;
        }
        const isFromNotification = route?.params?.referrer === CONST.REFERRER.NOTIFICATION;
        const shouldReadOnReportChange = ((isVisible && Visibility.hasFocus()) || isFromNotification) && !hasUnloadedNewerActions && isScrolledToEnd;

        if (shouldReadOnReportChange) {
            readActionSkippedRef.current = false;
            heldOpeningReadRef.current = null;
            markRead(isReportActionsLoaded);
            if (isFromNotification) {
                Navigation.setParams({referrer: undefined});
            }
            didMarkOnReportChangeRef.current = true;
            return;
        }

        readActionSkippedRef.current = true;
    });

    // Only re-run on newest-action changes; otherwise any report update can prematurely consume unread state.
    // isHiddenFromUser is safe to add because it flips once, when the user opens the tab or sees the revealed
    // pre-mount, and re-running there is the point: the held pass clears a notification referrer and latches a
    // skipped read.
    useEffect(() => {
        handleReportChangeMarkAsRead();
    }, [report?.lastVisibleActionCreated, transactionThreadReport?.lastVisibleActionCreated, reportID, isVisible, isReportActionsLoaded, isHiddenFromUser]);

    // Retries the read held for the unread page once the wait ends. Marking a message unread while waiting clears the skipped read,
    // so the retry can't undo that choice.
    useEffect(() => {
        if (isWaitingForUnreadPage || !readActionSkippedRef.current) {
            return;
        }
        handleReportChangeMarkAsRead();
    }, [isWaitingForUnreadPage]);

    // isFocused is passed as an arg because the Effect Event closure can be stale (stuck true) on frozen screens,
    // re-marking a just-unread report as read on report switch
    const handleAppVisibilityMarkAsRead = useEffectEvent((isFocusedArg: boolean) => {
        if (didMarkOnReportChangeRef.current) {
            didMarkOnReportChangeRef.current = false;
            return;
        }
        if (reportID !== getScopeReportID(scopeKey)) {
            return;
        }

        if (!isVisible || !Visibility.hasFocus() || !isFocusedArg) {
            if (!lastMessageTime.current) {
                lastMessageTime.current = lastAction?.created ?? '';
            }
            return;
        }

        // readNewestAction marks everything up to now as read, so newer actions outside the loaded slice would be
        // consumed without ever being seen. Mirrors the !hasNewerActions guard on the report-change path.
        if (hasUnloadedNewerActions) {
            return;
        }

        const newMessageTimeReference = lastMessageTime.current && report?.lastReadTime && lastMessageTime.current > report.lastReadTime ? userActiveSince.current : report?.lastReadTime;
        lastMessageTime.current = null;

        const isArchivedReport = isArchivedNonExpenseReport(report, isReportArchived);
        const hasNewMessagesInView = isScrolledToEnd;
        const hasUnreadReportAction = (sortedReportActions ?? sortedVisibleReportActions).some(
            (reportAction) =>
                newMessageTimeReference &&
                newMessageTimeReference < reportAction.created &&
                (isReportPreviewAction(reportAction) ? reportAction.childLastActorAccountID : reportAction.actorAccountID) !== currentUserAccountID,
        );

        if (!isArchivedReport && (!hasNewMessagesInView || !hasUnreadReportAction)) {
            return;
        }

        cancelPendingRead();
        heldOpeningReadRef.current = null;
        readNewestAction(reportID, true);
        userActiveSince.current = DateUtils.getDBTime();
    });

    // Only re-run when app visibility/focus changes, so action updates don't keep marking the report as read.
    useEffect(() => {
        handleAppVisibilityMarkAsRead(isFocused);
    }, [isVisible, isFocused, appFocusCount]);

    const markNewestActionAsRead = () => {
        readActionSkippedRef.current = false;
        heldOpeningReadRef.current = null;
        cancelPendingRead();
        readNewestAction(reportID, true);
    };

    const completeSkippedMarkAsRead = () => {
        // markNewestActionAsRead marks everything up to now as read, so complete the skipped read only once the
        // newer pages are loaded; otherwise unloaded newer actions would be marked read without being seen.
        if (!readActionSkippedRef.current || hasUnloadedNewerActions || !Visibility.hasFocus()) {
            return;
        }
        markNewestActionAsRead();
    };

    // The last newer page can land without changing anything on screen, for example when it only has messages that are already
    // shown, and then nothing else would finish a read skipped while newer pages were loading.
    const completeSkippedReadOnceNewestLoaded = useEffectEvent(() => {
        if (!isScrolledToEnd || !isVisible || !isFocused || isHiddenFromUser) {
            return;
        }
        completeSkippedMarkAsRead();
    });

    useEffect(() => {
        if (hasUnloadedNewerActions) {
            return;
        }
        completeSkippedReadOnceNewestLoaded();
    }, [hasUnloadedNewerActions]);

    const completeHeldOpeningRead = useEffectEvent(() => {
        const heldRead = heldOpeningReadRef.current;
        if (!heldRead) {
            return;
        }
        const lastReadTime = report?.lastReadTime ?? '';
        const {openingTime, readTimeAfterLoad = lastReadTime} = heldRead;
        const hasReadTimeChangedAfterLoad = readTimeAfterLoad !== lastReadTime;
        const isAway = !isVisible || !Visibility.hasFocus() || !isFocused || isHiddenFromUser;
        if (isAway && !hasReadTimeChangedAfterLoad) {
            heldOpeningReadRef.current = {openingTime, readTimeAfterLoad};
            return;
        }
        heldOpeningReadRef.current = null;
        // The load or another tab can show that the report was already read
        if (!isReportUnreadValue) {
            readActionSkippedRef.current = false;
            return;
        }
        const isNewestMessageFromBeforeOpening = getReportLastVisibleActionCreated(report, transactionThreadReport) <= openingTime;
        // A read time that changed while the user was away wins, for example a comment marked as unread in another tab
        if (hasReadTimeChangedAfterLoad) {
            if (isNewestMessageFromBeforeOpening) {
                readActionSkippedRef.current = false;
            }
            return;
        }
        if (isScrolledToEnd) {
            markNewestActionAsRead();
            return;
        }
        if (openingTime <= lastReadTime) {
            return;
        }
        if (isNewestMessageFromBeforeOpening) {
            readActionSkippedRef.current = false;
        }
        cancelPendingRead();
        readNewestAction(reportID, true, false, openingTime);
    });

    // The load can finish while the user is on another screen or in another window, so this runs again when the user is back.
    // It also runs when the read time changes, because reading the report in another tab and marking the same comment as unread again ends at the same read time.
    useEffect(() => {
        if (hasUnloadedNewerActions) {
            return;
        }
        completeHeldOpeningRead();
    }, [hasUnloadedNewerActions, isVisible, isFocused, isHiddenFromUser, appFocusCount, report?.lastReadTime]);

    return {markNewestActionAsRead, completeSkippedMarkAsRead};
}

export default useMarkAsRead;
export {resetMarkAsReadScopes};
