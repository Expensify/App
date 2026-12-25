/**
 * Every automatic scroll to the newest message: when a message arrives, when a new errored action appears, and after
 * a new track-expense whisper on Safari. LegendList keeps the list at its end on mount and while a streamed draft grows.
 */
import usePrevious from '@hooks/usePrevious';
import type {ReportScrollManagerData} from '@hooks/useReportScrollManager/types';
import useScrollToEndOnNewMessageReceived from '@hooks/useScrollToEndOnNewMessageReceived';

import {isSafari} from '@libs/Browser';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getVisibleReportActionErrors} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyValueObject} from '@src/types/utils/EmptyObject';

import type {RefObject} from 'react';

import {useEffect, useEffectEvent} from 'react';

import type {UseReportActionsScrollBehaviorParams, UseReportActionsScrollBehaviorResult} from './types';

type UseReportActionsAutoScrollParams = Pick<UseReportActionsScrollBehaviorParams, 'reportID' | 'sortedVisibleReportActions'> &
    Pick<UseReportActionsScrollBehaviorResult, 'stopLinkedMessagePositioning'> & {
        linkedReportActionID: string | undefined;

        reportScrollManager: ReportScrollManagerData;

        scrollOffsetRef: RefObject<number>;

        /** The newest visible action */
        newestAction: OnyxTypes.ReportAction | undefined;

        /** Whether the loaded actions reach the newest action of the report */
        hasNewestReportAction: boolean;

        setIsFloatingMessageCounterVisible: (isVisible: boolean) => void;
    };

function useReportActionsAutoScroll({
    reportID,
    sortedVisibleReportActions,
    stopLinkedMessagePositioning,
    linkedReportActionID,
    reportScrollManager,
    scrollOffsetRef,
    newestAction,
    hasNewestReportAction,
    setIsFloatingMessageCounterVisible,
}: UseReportActionsAutoScrollParams) {
    const previousVisibleReportActions = usePrevious(sortedVisibleReportActions);

    useScrollToEndOnNewMessageReceived({
        sizeChangeType: 'changed',
        scrollOffsetRef,
        lastActionID: newestAction?.reportActionID,
        visibleActionsLength: sortedVisibleReportActions.length,
        hasNewestReportAction,
        setIsFloatingMessageCounterVisible,
        scrollToEnd: () => {
            stopLinkedMessagePositioning();
            reportScrollManager.scrollToBottom();
        },
        // Include reportID so list-length / last-id baselines reset when the same screen instance shows another report.
        resetKey: `${reportID}:${linkedReportActionID}`,
    });

    // Fixes Safari-specific issue where the whisper option is not highlighted correctly on hover after adding new transaction.
    // https://github.com/Expensify/App/issues/54520
    const scheduleSafariWhisperScroll = useEffectEvent(() => {
        if (!isSafari() || newestAction?.actionName !== CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER) {
            return;
        }
        if (newestAction.reportActionID && previousVisibleReportActions.some((action) => action.reportActionID === newestAction.reportActionID)) {
            return;
        }
        return TransitionTracker.runAfterTransitions({
            callback: () => {
                reportScrollManager.scrollToBottom();
            },
        });
    });

    // Loading older history must not cancel a pending scroll to the newest whisper.
    useEffect(() => {
        const handle = scheduleSafariWhisperScroll();
        return () => handle?.cancel();
    }, [newestAction?.reportActionID, newestAction?.actionName]);

    // Only errors the user can actually see should pull the list down to them.
    const lastIOUActionWithError = sortedVisibleReportActions.find((action) => !isEmptyValueObject(getVisibleReportActionErrors(action)));
    const prevLastIOUActionWithError = usePrevious(lastIOUActionWithError);

    // Scroll to the bottom when a new errored action appears, so the user sees the failed money request. Re-checked
    // only when the newest action changes, so loading older history never yanks a user who has
    // scrolled up. The !lastIOUActionWithError guard keeps a cleared error (retry succeeded / dismissed) from scrolling.
    const scheduleScrollToNewError = useEffectEvent(() => {
        if (!lastIOUActionWithError || lastIOUActionWithError.reportActionID === prevLastIOUActionWithError?.reportActionID) {
            return undefined;
        }
        return TransitionTracker.runAfterTransitions({callback: () => reportScrollManager.scrollToBottom()});
    });
    useEffect(() => {
        const handle = scheduleScrollToNewError();
        return () => handle?.cancel();
    }, [newestAction]);
}

export default useReportActionsAutoScroll;
