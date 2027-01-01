/**
 * Decides where the report-actions list opens (a linked message, the unread marker, the top of an aligned-to-top
 * report, or the newest message) and how the list holds its position while content loads around it.
 */
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';
import useIsMobileWebLandscape from '@hooks/useIsMobileWebLandscape';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useWindowDimensions from '@hooks/useWindowDimensions';

import Navigation from '@libs/Navigation/Navigation';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import {getIsOffline} from '@libs/NetworkState';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import useIsKeyboardOpenForOtherInput from '@pages/inbox/report/useIsKeyboardOpenForOtherInput';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {hasOnceLoadedReportActionsSelector} from '@src/selectors/ReportMetaData';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';

import type {UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult} from './types';

type UseReportActionsOpeningPositionParams = Pick<
    UseReportActionsScrollBehaviorParams,
    | 'reportID'
    | 'sortedVisibleReportActions'
    | 'renderedVisibleReportActions'
    | 'reportActionIDToDisplayIndex'
    | 'keyExtractor'
    | 'hasScrolledOverThreshold'
    | 'unreadMarkerReportActionID'
    | 'hasNewerActions'
    | 'hasJumpedToNewestActions'
> &
    Pick<ReportsSplitNavigatorParamList[typeof SCREENS.REPORT], 'shouldScrollToLatest'> & {
        linkedReportActionID: string | undefined;
    };

type UseReportActionsOpeningPositionResult = Pick<
    UseReportActionsScrollBehaviorResult,
    'shouldFocusToTopOnMount' | 'initialScrollKey' | 'maintainVisibleContentPosition' | 'initialScrollIndex' | 'initialScrollIndexParams'
> & {
    /** Turns off the autoscroll-to-top once the list has rendered its data; call it from the list's onLoad */
    releaseAutoscrollToTop: () => void;
};

function useReportActionsOpeningPosition({
    reportID,
    sortedVisibleReportActions,
    renderedVisibleReportActions,
    reportActionIDToDisplayIndex,
    keyExtractor,
    hasScrolledOverThreshold,
    unreadMarkerReportActionID,
    hasNewerActions,
    hasJumpedToNewestActions,
    shouldScrollToLatest,
    linkedReportActionID,
}: UseReportActionsOpeningPositionParams): UseReportActionsOpeningPositionResult {
    const {windowHeight} = useWindowDimensions();
    const isMobileWebLandscape = useIsMobileWebLandscape();
    const shouldOpenAtOldestUnread = !useIsFinancialReportOrExpenseThread(reportID);
    const [hasOnceLoadedReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {selector: hasOnceLoadedReportActionsSelector});

    // A report opened from the "X Replies" link should land on the latest message, which is the opposite of the
    // align-to-top mount that money-request and invoice reports normally get. Multi-expense reports get this from
    // MoneyRequestReportActionsList. A report holding a single expense renders this list instead, so it has to honor
    // the same route param. The value is latched on mount because clearing the param below must not flip the list
    // back to the top while the user is reading.
    const [shouldScrollToLatestOnOpen] = useState(() => shouldScrollToLatest === 'true');

    const isShowingNewestActions = hasJumpedToNewestActions && !linkedReportActionID;

    // A direct link takes priority. Only reports that normally open in the conversation fall back to the unread marker.
    let initialScrollKey = linkedReportActionID;
    if (shouldOpenAtOldestUnread && linkedReportActionID === undefined && !isShowingNewestActions && unreadMarkerReportActionID) {
        initialScrollKey = unreadMarkerReportActionID;
    }

    // Use the usual start-of-report positioning for a link to the CREATED row.
    if (
        !shouldOpenAtOldestUnread &&
        initialScrollKey &&
        sortedVisibleReportActions.findLast((action) => action.reportActionID === initialScrollKey)?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED
    ) {
        initialScrollKey = undefined;
    }

    const shouldFocusToTopOnMount = !shouldOpenAtOldestUnread && !initialScrollKey && !shouldScrollToLatestOnOpen && !isShowingNewestActions;
    // While newer messages are still on the server, the bottom isn't the live tail, so keep the view in place and let each newer page load below it.
    // The last page arrives in the same update that turns hasNewerActions off, so the previous value keeps the position for that page too.
    const hadNewerActions = usePrevious(hasNewerActions);
    // After a jump to the newest messages the list stays at the bottom instead, so a newest page that lands late still comes into view.
    const isWaitingAboveNewerActions = (hasNewerActions || hadNewerActions) && !isShowingNewestActions;
    const shouldMaintainVisibleContentPosition = hasScrolledOverThreshold || shouldFocusToTopOnMount || isWaitingAboveNewerActions;
    const [shouldAutoscrollToBottom, setShouldAutoscrollToBottom] = useState(shouldFocusToTopOnMount);
    const releaseFrameRef = useRef<number | undefined>(undefined);

    // Once the mount autoscroll is released the threshold stays at 0, which still scrolls a list that sits at its very
    // top back there whenever its size or content changes. While the keyboard opens for an input in the list on
    // Android, though, the list shrinks on every frame and its content moves up with the keyboard, so each of those
    // late scrolls would throw the content back down. Without a threshold the content is left to move.
    const isKeyboardOpenForOtherInput = useIsKeyboardOpenForOtherInput();
    const releasedAutoscrollThreshold = isKeyboardOpenForOtherInput ? undefined : 0;

    const maintainVisibleContentPosition = {
        disabled: !shouldMaintainVisibleContentPosition,
        ...(shouldFocusToTopOnMount
            ? {autoscrollToBottomThreshold: shouldAutoscrollToBottom ? CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD : releasedAutoscrollThreshold, animateAutoScrollToBottom: false}
            : {}),
    };

    // Clear the shouldScrollToLatest route param once it is latched above, so a later remount of this report doesn't pull
    // the user down again. The mount scroll in useReportActionsAutoScroll reads the latched value, so clearing the param
    // can't change it. MoneyRequestReportActionsList clears it the same way for the multi-expense view.
    useEffect(() => {
        if (!shouldScrollToLatestOnOpen) {
            return;
        }
        Navigation.setParams({[REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST]: undefined});
    }, [shouldScrollToLatestOnOpen]);

    const scheduleAutoscrollRelease = () => {
        if (releaseFrameRef.current !== undefined) {
            return;
        }
        // Wait one frame so initial positioning can settle.
        releaseFrameRef.current = requestAnimationFrame(() => {
            releaseFrameRef.current = undefined;
            setShouldAutoscrollToBottom(false);
        });
    };

    // Both release triggers share the frame, which stays pending through unrelated rerenders.
    useLayoutEffect(
        () => () => {
            const frame = releaseFrameRef.current;
            if (frame === undefined) {
                return;
            }
            cancelAnimationFrame(frame);
            releaseFrameRef.current = undefined;
        },
        [reportID, shouldFocusToTopOnMount],
    );

    const releaseAutoscrollToTop = () => {
        if (!shouldFocusToTopOnMount || !shouldAutoscrollToBottom) {
            return;
        }
        if (!hasOnceLoadedReportActions && !getIsOffline()) {
            return;
        }
        scheduleAutoscrollRelease();
    };
    const prevHasOnceLoadedReportActions = usePrevious(hasOnceLoadedReportActions);

    // Data finished initial loading after the list mounted. onLoad has already fired, so we need
    // a separate trigger to turn off autoscroll-to-top.
    useEffect(() => {
        if (!shouldFocusToTopOnMount || !shouldAutoscrollToBottom) {
            return;
        }
        if (prevHasOnceLoadedReportActions || !hasOnceLoadedReportActions) {
            return;
        }
        scheduleAutoscrollRelease();
    }, [shouldFocusToTopOnMount, shouldAutoscrollToBottom, prevHasOnceLoadedReportActions, hasOnceLoadedReportActions, scheduleAutoscrollRelease]);

    // Decide where the list should be positioned on mount.
    // 1. If we're opening a linked message (initialScrollKey), find that action in the list and scroll it to the top
    //    of the viewport (viewPosition: 1) with a small offset so the message above is partly visible.
    // 2. Otherwise, if the report should be opened at top (ex: for transaction threads), scroll to the top message and offset by
    //    the window height so we land at top of the top message for sure.
    const targetIndex = initialScrollKey
        ? (reportActionIDToDisplayIndex?.get(initialScrollKey) ?? renderedVisibleReportActions.findIndex((item) => keyExtractor(item) === initialScrollKey))
        : -1;
    let initialScrollIndex: number | undefined;
    let initialScrollIndexParams: {viewPosition?: number; viewOffset?: number} | undefined;
    if (targetIndex >= 0) {
        initialScrollIndex = targetIndex;
        initialScrollIndexParams = {viewPosition: 1, viewOffset: CONST.REPORT.ACTIONS.LINKED_MESSAGE_OFFSET};
    } else if (shouldFocusToTopOnMount) {
        initialScrollIndex = renderedVisibleReportActions.length - 1;
        initialScrollIndexParams = isMobileWebLandscape ? {viewPosition: 1, viewOffset: windowHeight} : {viewOffset: windowHeight};
    }

    return {
        shouldFocusToTopOnMount,
        initialScrollKey,
        maintainVisibleContentPosition,
        initialScrollIndex,
        initialScrollIndexParams,
        releaseAutoscrollToTop,
    };
}

export default useReportActionsOpeningPosition;
