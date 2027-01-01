import {canReportActionTriggerUnreadMarker, isReportActionFromCurrentUser, wasMessageReceivedWhileOffline} from '@libs/ReportActionsUtils';
import Visibility from '@libs/Visibility';

import {getUnreadMarkerReportAction} from '@pages/inbox/report/shouldDisplayNewMarkerOnReportAction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import {useEffect, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useIsAnonymousUser from './useIsAnonymousUser';
import useLocalize from './useLocalize';
import useNetworkWithOfflineStatus from './useNetworkWithOfflineStatus';
import useOnyx from './useOnyx';
import usePrevious from './usePrevious';

type UseUnreadMarkerParams = {
    /** The report whose unread marker is being computed */
    reportID: string;

    /** The visible actions (FlatList `data` domain) that the marker scan runs over. Newest-first, or oldest-first when `isReversed`. */
    sortedVisibleReportActions: OnyxTypes.ReportAction[];

    /** Whether `sortedVisibleReportActions` is oldest-first (non-inverted list, e.g. the money-request report view) */
    isReversed?: boolean;

    /** All sorted actions (the full chain); used to find the earliest-received-while-offline message index */
    sortedReportActions: OnyxTypes.ReportAction[];

    /** The oldest unread action id used as the pagination anchor for marker placement before actions have fully loaded */
    oldestUnreadReportActionID: string | undefined;

    /** Whether the list is scrolled past the threshold where incoming actions are treated as out of view */
    isScrolledOverThreshold: boolean;

    /** Whether report actions have loaded at least once; once true, the pagination anchor is ignored in favor of the scan */
    hasOnceLoadedReportActions: boolean;

    /** Whether the report is shown before its first successful load, which can bring comments and a newer read time */
    shouldWaitForFirstLoad?: boolean;

    /** Whether the read time or unread comments are not stored, so the marker can't be placed on opening and waits for the first load */
    isMissingUnreadState?: boolean;
};

type UseUnreadMarkerResult = {
    /** The reportActionID the unread marker should render above, or `null` if none qualifies */
    unreadMarkerReportActionID: string | null;

    /** Index of that action within `sortedVisibleReportActions`, or `-1` if none */
    unreadMarkerReportActionIndex: number;
};

const lastReadTimeSelector = (report: OnyxTypes.Report | undefined) => report?.lastReadTime ?? '';
const manuallyMarkedUnreadReportActionIDSelector = (report: OnyxTypes.Report | undefined) => report?.manuallyMarkedUnreadReportActionID ?? null;

function useUnreadMarker({
    reportID,
    sortedVisibleReportActions,
    isReversed = false,
    sortedReportActions,
    oldestUnreadReportActionID,
    isScrolledOverThreshold,
    hasOnceLoadedReportActions,
    shouldWaitForFirstLoad = false,
    isMissingUnreadState = false,
}: UseUnreadMarkerParams): UseUnreadMarkerResult {
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const isAnonymousUser = useIsAnonymousUser();
    const {getLocalDateFromDatetime} = useLocalize();
    const {isOffline, lastOfflineAt, lastOnlineAt} = useNetworkWithOfflineStatus();

    const [reportLastReadTimeValue] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        selector: lastReadTimeSelector,
    });
    const reportLastReadTime = reportLastReadTimeValue ?? '';

    const [manuallyMarkedUnreadReportActionID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        selector: manuallyMarkedUnreadReportActionIDSelector,
    });

    const [unreadMarkerTime, setUnreadMarkerTime] = useState(reportLastReadTime);
    // A report opened before its first load without a marker follows its read time until that load is done, because a comment the load
    // brings can be read already, for example on another device. A marker that is there on opening stays. Undefined on the opening render.
    const [isFollowingReadTime, setIsFollowingReadTime] = useState(shouldWaitForFirstLoad ? undefined : false);
    if (isFollowingReadTime && unreadMarkerTime !== reportLastReadTime) {
        setUnreadMarkerTime(reportLastReadTime);
    }
    if (isFollowingReadTime && !shouldWaitForFirstLoad) {
        setIsFollowingReadTime(false);
    }
    // Messages up to this time were read by "Mark all as read", so they no longer get the offline "New" line.
    const [markedAllAsReadUpToTime, setMarkedAllAsReadUpToTime] = useState('');

    useEffect(() => {
        if (isAnonymousUser) {
            return;
        }

        const unreadActionSubscription = DeviceEventEmitter.addListener(`unreadAction_${reportID}`, (newLastReadTime: string) => {
            setUnreadMarkerTime(newLastReadTime);
        });
        const readNewestActionSubscription = DeviceEventEmitter.addListener(`readNewestAction_${reportID}`, (newLastReadTime: string) => {
            setUnreadMarkerTime(newLastReadTime);
        });
        // "Mark all as read" only moves the marker forward, so a message that arrives later still shows the "New" line.
        const markAllAsReadSubscription = DeviceEventEmitter.addListener(CONST.EVENTS.MARK_ALL_AS_READ, (readUpToTimes: Record<string, string>) => {
            const readUpToTime = readUpToTimes[reportID];
            if (!readUpToTime) {
                return;
            }
            setUnreadMarkerTime((currentTime) => (readUpToTime > currentTime ? readUpToTime : currentTime));
            setMarkedAllAsReadUpToTime(readUpToTime);
        });

        return () => {
            unreadActionSubscription.remove();
            readNewestActionSubscription.remove();
            markAllAsReadSubscription.remove();
        };
    }, [reportID, isAnonymousUser]);

    const sortedVisibleReportActionsObjects: OnyxTypes.ReportActions = sortedVisibleReportActions.reduce<OnyxTypes.ReportActions>((actions, action) => {
        // eslint-disable-next-line no-param-reassign
        actions[action.reportActionID] = action;
        return actions;
    }, {});
    const prevSortedVisibleReportActionsObjects = usePrevious(sortedVisibleReportActionsObjects);
    const [prevUnreadMarkerReportActionID, setPrevUnreadMarkerReportActionID] = useState<string | null>(null);

    let earliestReceivedOfflineMessageIndex: number | undefined;
    // The money-report list is oldest-first and excludes hidden rows. Its offline boundary must use that same visible index domain.
    const offlineBoundaryActions = isReversed ? sortedVisibleReportActions : sortedReportActions;
    const offlineScanStartIndex = isReversed ? 0 : offlineBoundaryActions.length - 1;
    const offlineScanStep = isReversed ? 1 : -1;
    for (let i = offlineScanStartIndex; i >= 0 && i < offlineBoundaryActions.length; i += offlineScanStep) {
        const message = offlineBoundaryActions.at(i);
        if (
            message &&
            message.created > markedAllAsReadUpToTime &&
            canReportActionTriggerUnreadMarker(message, currentUserAccountID) &&
            wasMessageReceivedWhileOffline(message, isOffline, lastOfflineAt.current, lastOnlineAt.current, getLocalDateFromDatetime, currentUserAccountID)
        ) {
            earliestReceivedOfflineMessageIndex = i;
            break;
        }
    }

    // Index must be in the same domain as FlatList `data` (sortedVisibleReportActions), not the paginated full chain.
    let oldestUnreadReportActionMarker: [string, number] | undefined;
    if (oldestUnreadReportActionID && !hasOnceLoadedReportActions) {
        const visibleIndex = sortedVisibleReportActions.findIndex((action) => action.reportActionID === oldestUnreadReportActionID);
        const visibleAction = visibleIndex >= 0 ? sortedVisibleReportActions.at(visibleIndex) : undefined;
        // Pagination must not bypass the current-user or informational-message checks, and a message that
        // "Mark all as read" covered no longer gets the "New" line from this stale anchor.
        if (
            visibleIndex >= 0 &&
            visibleAction &&
            visibleAction.created > markedAllAsReadUpToTime &&
            !isReportActionFromCurrentUser(visibleAction, currentUserAccountID) &&
            canReportActionTriggerUnreadMarker(visibleAction, currentUserAccountID)
        ) {
            oldestUnreadReportActionMarker = [oldestUnreadReportActionID, visibleIndex];
        }
    }

    const scanned = getUnreadMarkerReportAction({
        visibleReportActions: sortedVisibleReportActions,
        earliestReceivedOfflineMessageIndex,
        currentUserAccountID,
        prevSortedVisibleReportActionsObjects,
        unreadMarkerTime,
        isScrolledOverThreshold,
        isOffline,
        isReversed,
        isAnonymousUser,
        prevUnreadMarkerReportActionID,
        manuallyMarkedUnreadReportActionID,
        hasWindowFocus: Visibility.hasFocus(),
    });
    // Pagination is anchored to the oldest unread on first open; that anchor does not change when the user
    // marks read or unread, or when messages are deleted. Prefer the scan when it does not match that stale id.
    const unreadMarker: [string | null, number] =
        oldestUnreadReportActionMarker && (scanned[0] === null || scanned[0] === oldestUnreadReportActionMarker[0]) ? oldestUnreadReportActionMarker : scanned;
    // Without the read time every action would look unread. A line the user set with "Mark as unread" needs no read time from the server.
    const [unreadMarkerReportActionID, unreadMarkerReportActionIndex]: [string | null, number] =
        isFollowingReadTime !== false && isMissingUnreadState && !manuallyMarkedUnreadReportActionID ? [null, -1] : unreadMarker;
    if (isFollowingReadTime === undefined) {
        setIsFollowingReadTime(!unreadMarkerReportActionID);
    }

    if (prevUnreadMarkerReportActionID !== unreadMarkerReportActionID) {
        setPrevUnreadMarkerReportActionID(unreadMarkerReportActionID);
    }

    // When the user reads a new message as it arrives, advance the watermark so that only actions
    // arriving after it count as unread. Only push when the newest visible `created` has advanced:
    // a bulk history reveal (Concierge "View chat history") also scans to a null marker, and pushing then
    // would move the watermark past the unread message and permanently hide the New divider.
    const newestVisibleReportActionCreated = sortedVisibleReportActions.at(isReversed ? -1 : 0)?.created ?? '';
    const prevNewestVisibleReportActionCreated = usePrevious(newestVisibleReportActionCreated);
    if (
        !isAnonymousUser &&
        isFollowingReadTime === false &&
        !unreadMarkerReportActionID &&
        newestVisibleReportActionCreated > unreadMarkerTime &&
        newestVisibleReportActionCreated > prevNewestVisibleReportActionCreated
    ) {
        setUnreadMarkerTime(newestVisibleReportActionCreated);
    }

    return {
        unreadMarkerReportActionID,
        unreadMarkerReportActionIndex,
    };
}

export default useUnreadMarker;
