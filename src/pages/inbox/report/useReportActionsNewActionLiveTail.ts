import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useOnyx from '@hooks/useOnyx';
import type useReportScrollManager from '@hooks/useReportScrollManager';

import {openReport, pruneReportActionPagesToNewestWindow} from '@libs/actions/Report';
import {subscribeToNewActionEvent} from '@libs/actions/Report/reportActionSubscribers';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getIsOffline} from '@libs/NetworkState';
import {rand64} from '@libs/NumberUtils';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';

import {useNavigation} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {getReportPolicyID} from '@selectors/Report';
import {useEffect, useEffectEvent, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

// In the component we are subscribing to the arrival of new actions.
// As there is the possibility that there are multiple instances of a ReportScreen
// for the same report, we only ever want one subscription to be active, as
// the subscriptions could otherwise be conflicting.
const newActionUnsubscribeMap: Record<string, () => void> = {};

type ReportScrollManager = ReturnType<typeof useReportScrollManager>;

type UseReportActionsNewActionLiveTailParams = {
    reportID: string;
    reportScrollManager: ReportScrollManager;
    setIsFloatingMessageCounterVisible: (visible: boolean) => void;
    unreadMarkerReportActionID: string | null;
    hasNewerActions: boolean;
    linkedReportActionID: string | undefined;
    hasNewestReportAction: boolean;
    /** Actions rendered by the list in chronological order. */
    renderedVisibleReportActions: OnyxTypes.ReportAction[];
    sortedAllReportActionsForPagination: OnyxTypes.ReportAction[];
    setTreatAsNoPaginationAnchor: (value: boolean) => void;
    treatAsNoPaginationAnchor: boolean;
};

type LiveTailJumpStage = 'idle' | 'open_report' | 'await_scroll' | 'await_prune';
const PENDING_SENT_ACTION_TIMEOUT_MS = 5000;

/**
 * Owns subscribe-to-new-action scrolling, live-tail jump (openReport → scroll → prune), and the
 * deferred scroll + pagination prune after the data render. The prune callback completes the explicit scroll request in the caller.
 */
function useReportActionsNewActionLiveTail({
    reportID,
    reportScrollManager,
    setIsFloatingMessageCounterVisible,
    unreadMarkerReportActionID,
    hasNewerActions,
    linkedReportActionID,
    hasNewestReportAction,
    renderedVisibleReportActions,
    sortedAllReportActionsForPagination,
    setTreatAsNoPaginationAnchor,
    treatAsNoPaginationAnchor,
}: UseReportActionsNewActionLiveTailParams) {
    const navigation = useNavigation<PlatformStackNavigationProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const isInSidePanel = useIsInSidePanel();
    const [policyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getReportPolicyID});
    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${getNonEmptyStringOnyxID(reportID)}`);
    const isReportLoadPending = useIsReportLoadPending(reportID);
    // The loading flag is not enough to tell that the newest page arrived. It can clear while the OpenReport for that page is still queued,
    // or while its response waits for the queue to drain or for missed updates. The result is recorded once the response is stored.
    const [newestPageResultID, setNewestPageResultID] = useState<string>();
    const [newestPageResult] = useOnyx(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${getNonEmptyStringOnyxID(newestPageResultID)}`);
    const liveTailJumpRef = useRef<{stage: LiveTailJumpStage}>({stage: 'idle'});
    const [isScrollToBottomEnabled, setIsScrollToBottomEnabled] = useState(false);
    const [pendingScrollActionID, setPendingScrollActionID] = useState<string>();
    const [scrollRequestReportID, setScrollRequestReportID] = useState(reportID);
    if (scrollRequestReportID !== reportID) {
        setScrollRequestReportID(reportID);
        setIsScrollToBottomEnabled(false);
        setPendingScrollActionID(undefined);
    }

    const setShouldScrollToBottom = (enabled: boolean) => {
        setIsScrollToBottomEnabled(enabled);
        if (!enabled) {
            setPendingScrollActionID(undefined);
        }
    };

    const isPendingScrollActionRendered = !!pendingScrollActionID && renderedVisibleReportActions.some((item) => item.reportActionID === pendingScrollActionID);

    const openReportAtLiveTail = async (openReportResultID?: string) => {
        const [conciergeReportID, introSelected, onboarding, session, fullPolicySnapshotData] = await Onyx.multiGet([
            ONYXKEYS.CONCIERGE_REPORT_ID,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
            ONYXKEYS.SESSION,
            `${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(policyID)}`,
        ]);
        const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
        const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
        const fullPolicySnapshotLastModified = fullPolicySnapshotLastModifiedSelector(fullPolicySnapshotData);
        openReport({
            reportID,
            introSelected,
            conciergeChat,
            hasReportActions: true,
            currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            fullPolicySnapshot: policyID && fullPolicySnapshotLastModified ? {policyID, lastModified: fullPolicySnapshotLastModified} : undefined,
            openReportResultID,
        });
    };

    useEffect(() => {
        if (!pendingScrollActionID) {
            return;
        }

        // The optimistic row normally arrives immediately. A filtered or failed row must not
        // scroll the reader much later when pagination or reconnecting makes it visible.
        const timeout = setTimeout(() => setPendingScrollActionID(undefined), PENDING_SENT_ACTION_TIMEOUT_MS);
        return () => clearTimeout(timeout);
    }, [pendingScrollActionID]);

    const scrollToBottomForCurrentUserAction = useEffectEvent<Parameters<typeof subscribeToNewActionEvent>[1]>((isFromCurrentUser, action, source = 'local') => {
        TransitionTracker.runAfterTransitions({
            callback: () => {
                // If a new comment is added and it's from the current user scroll to the bottom otherwise leave the user positioned where
                // they are now in the list.
                if (!isFromCurrentUser || (!isReportTopmostSplitNavigator() && !Navigation.getReportRHPActiveRoute())) {
                    return;
                }
                // A realtime echo can represent an edit or deletion, whereas local payload-less
                // notifications from money requests still need the usual live-tail behavior.
                const isRealtimeEventWithoutAction = !action && source === 'realtime';
                if (isRealtimeEventWithoutAction) {
                    return;
                }

                const isOffline = getIsOffline();
                // An unread marker only needs openReport when the newest actions are not loaded yet. When they are, they are
                // just off-screen, so scroll to them directly instead of waiting on a network round trip.
                const shouldJumpToLiveTail =
                    !isOffline &&
                    action?.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW &&
                    (hasNewerActions || !!linkedReportActionID || (!!unreadMarkerReportActionID && !hasNewestReportAction));

                if (shouldJumpToLiveTail) {
                    // A cancelled or replaced request never records a result, so request the page again when nothing is pending anymore.
                    if (liveTailJumpRef.current.stage === 'idle' || (liveTailJumpRef.current.stage === 'open_report' && !isReportLoadPending)) {
                        const resultID = rand64();
                        liveTailJumpRef.current = {stage: 'open_report'};
                        setNewestPageResultID(resultID);
                        openReportAtLiveTail(resultID);
                    }
                    return;
                }

                // Release the old pagination anchor so offline sends appear without waiting for openReport.
                if (isOffline && linkedReportActionID && action?.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                    liveTailJumpRef.current = {stage: 'await_prune'};
                    setTreatAsNoPaginationAnchor(true);
                    navigation.setParams({reportActionID: ''});
                }
                if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                    const index = renderedVisibleReportActions.findIndex((item) => item.reportActionID === action.reportActionID);
                    setIsFloatingMessageCounterVisible(false);
                    const isPreviewBeforeNewestAction = index >= 0 && index < renderedVisibleReportActions.length - 1;
                    if (isPreviewBeforeNewestAction) {
                        setTimeout(() => {
                            reportScrollManager.scrollToIndex(index);
                        }, 100);
                    } else {
                        reportScrollManager.scrollToBottom();
                    }
                } else {
                    setIsFloatingMessageCounterVisible(false);
                    if (action?.reportActionID) {
                        setPendingScrollActionID(action.reportActionID);
                    } else {
                        setShouldScrollToBottom(true);
                    }
                }
            },
        });
    });

    const completeLiveTailPruneAfterScrollToBottom = () => {
        if (liveTailJumpRef.current.stage !== 'await_prune') {
            return;
        }
        pruneReportActionPagesToNewestWindow(reportID, sortedAllReportActionsForPagination, reportActionPages);
        setTreatAsNoPaginationAnchor(false);
        liveTailJumpRef.current = {stage: 'idle'};
    };

    useEffect(() => {
        liveTailJumpRef.current = {stage: 'idle'};
    }, [reportID]);

    // Screen-scoped, so it clears this report route's param rather than the focused route's (e.g. an open RHP).
    // In the side panel there is no navigator screen: the route is synthetic and carries no reportActionID, and
    // `navigation` is the withNavigationFallback stub, so the call would only be a logged no-op.
    // An effect event so `navigation` / `isInSidePanel` stay out of the caller's dependency list - neither triggers the jump.
    const clearLinkedActionParam = useEffectEvent(() => {
        if (isInSidePanel) {
            return;
        }
        navigation.setParams({reportActionID: ''});
    });

    useEffect(() => {
        if (liveTailJumpRef.current.stage !== 'open_report' || !newestPageResult) {
            return;
        }

        // The newest page never arrived, so stay on the linked message and let the next send request it again.
        if (newestPageResult.hasFailed) {
            liveTailJumpRef.current = {stage: 'idle'};
            return;
        }

        setTreatAsNoPaginationAnchor(true);
        clearLinkedActionParam();
        liveTailJumpRef.current = {stage: 'await_scroll'};
    }, [newestPageResult, setTreatAsNoPaginationAnchor]);

    useEffect(() => {
        if (liveTailJumpRef.current.stage !== 'await_scroll') {
            return;
        }
        if (!hasNewestReportAction) {
            return;
        }

        liveTailJumpRef.current = {stage: 'await_prune'};
        setIsFloatingMessageCounterVisible(false);
        // Defer so this effect does not synchronously chain a second render from setState (eslint react-hooks/set-state-in-effect).
        queueMicrotask(() => {
            setShouldScrollToBottom(true);
        });
    }, [hasNewestReportAction, treatAsNoPaginationAnchor, setIsFloatingMessageCounterVisible, setShouldScrollToBottom]);

    useEffect(() => {
        // Why are we doing this, when in the cleanup of the useEffect we are already calling the unsubscribe function?
        // Answer: On web, when navigating to another report screen, the previous report screen doesn't get unmounted,
        //         meaning that the cleanup might not get called. When we then open a report we had open already previously, a new
        //         ReportScreen will get created. Thus, we have to cancel the earlier subscription of the previous screen,
        //         because the two subscriptions could conflict!
        //         In case we return to the previous screen (e.g. by web back navigation) the useEffect for that screen would
        //         fire again, as the focus has changed and will set up the subscription correctly again.
        const previousSubUnsubscribe = newActionUnsubscribeMap[reportID];
        if (previousSubUnsubscribe) {
            previousSubUnsubscribe();
        }

        const unsubscribe = subscribeToNewActionEvent(reportID, scrollToBottomForCurrentUserAction);

        const cleanup = () => {
            if (!unsubscribe) {
                return;
            }
            unsubscribe();
        };

        newActionUnsubscribeMap[reportID] = cleanup;

        return cleanup;
    }, [reportID]);

    return {
        isScrollToBottomEnabled: isScrollToBottomEnabled || isPendingScrollActionRendered,
        setIsScrollToBottomEnabled: setShouldScrollToBottom,
        completeLiveTailPruneAfterScrollToBottom,
        openReportAtLiveTail,
    };
}

export default useReportActionsNewActionLiveTail;
