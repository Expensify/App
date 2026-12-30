import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import type useReportScrollManager from '@hooks/useReportScrollManager';
import useSidePanelActions from '@hooks/useSidePanelActions';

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

import {useActionListContext} from '@pages/inbox/ActionListContext';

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
    resetScrollOffset: () => void;
    setIsFloatingMessageCounterVisible: (visible: boolean) => void;
    unreadMarkerReportActionID: string | null;
    hasNewerActions: boolean;
    linkedReportActionID: string | undefined;
    hasNewestReportAction: boolean;
    sortedVisibleReportActions: OnyxTypes.ReportAction[];
    sortedAllReportActionsForPagination: OnyxTypes.ReportAction[];
    setTreatAsNoPaginationAnchor: (value: boolean) => void;
    treatAsNoPaginationAnchor: boolean;
};

type LiveTailJumpStage = 'idle' | 'open_report' | 'await_scroll' | 'await_prune';

/**
 * Owns subscribe-to-new-action scrolling, live-tail jump (openReport → scroll → prune), and the
 * deferred scroll and pagination prune after layout. The list calls flushPendingScrollToBottom after layout or a content size change.
 */
function useReportActionsNewActionLiveTail({
    reportID,
    reportScrollManager,
    resetScrollOffset,
    setIsFloatingMessageCounterVisible,
    unreadMarkerReportActionID,
    hasNewerActions,
    linkedReportActionID,
    hasNewestReportAction,
    sortedVisibleReportActions,
    sortedAllReportActionsForPagination,
    setTreatAsNoPaginationAnchor,
    treatAsNoPaginationAnchor,
}: UseReportActionsNewActionLiveTailParams) {
    const navigation = useNavigation<PlatformStackNavigationProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();
    const network = useNetwork();
    const {linkClearedWithNewestPageRef} = useActionListContext();
    const [policyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getReportPolicyID});
    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${getNonEmptyStringOnyxID(reportID)}`);
    const isReportLoadPending = useIsReportLoadPending(reportID);
    // The loading flag is not enough to tell that the newest page arrived. It can clear while the OpenReport for that page is still queued,
    // or while its response waits for the queue to drain or for missed updates. The result is recorded once the response is stored.
    const [newestPageResultID, setNewestPageResultID] = useState<string>();
    const [newestPageResult] = useOnyx(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${getNonEmptyStringOnyxID(newestPageResultID)}`);
    const liveTailJumpRef = useRef<{stage: LiveTailJumpStage; isFromPill?: boolean}>({stage: 'idle'});
    const [isScrollToBottomEnabled, setIsScrollToBottomEnabled] = useState(false);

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

    const startLiveTailJump = (isFromPill = false) => {
        // A cancelled or replaced request never records a result, so request the page again when nothing is pending anymore.
        const canRequestNewestPage = liveTailJumpRef.current.stage === 'idle' || (liveTailJumpRef.current.stage === 'open_report' && !isReportLoadPending);
        if (!canRequestNewestPage) {
            // A pill press while a send waits for the same page still has to show the cached messages if that request fails.
            if (isFromPill) {
                liveTailJumpRef.current = {...liveTailJumpRef.current, isFromPill};
            }
            return;
        }
        const resultID = rand64();
        liveTailJumpRef.current = {stage: 'open_report', isFromPill};
        setNewestPageResultID(resultID);
        openReportAtLiveTail(resultID);
    };

    // Screen-scoped, so it clears this report route's param rather than the focused route's (e.g. an open RHP).
    // The side panel's route is built from its NVP, so its link is cleared there instead of in the route.
    const clearLinkedAction = () => {
        if (!isInSidePanel) {
            navigation.setParams({reportActionID: ''});
            return;
        }
        if (linkedReportActionID) {
            openSidePanel({reportID});
        }
    };

    // The linked page cannot be loaded again while there is no connection, so this leaves the link without pruning that page from the cache.
    const showCachedNewestMessages = () => {
        liveTailJumpRef.current = {stage: 'idle'};
        setTreatAsNoPaginationAnchor(false);
        clearLinkedAction();
        setIsScrollToBottomEnabled(true);
    };

    const requestLiveTailJump = () => {
        // Without a link nothing remounts the list to run a deferred scroll, so scroll now.
        if (!linkedReportActionID) {
            openReportAtLiveTail();
            reportScrollManager.scrollToBottom();
            return;
        }
        if (getIsOffline()) {
            showCachedNewestMessages();
            return;
        }
        // Scrolling now would only reach the end of the linked page, so the list stays there until the newest page has arrived.
        // The reader asked for the newest messages, so a failed request shows the cached ones, as offline.
        startLiveTailJump(true);
    };

    const scrollToBottomForCurrentUserAction = useEffectEvent((isFromCurrentUser: boolean, action?: OnyxTypes.ReportAction) => {
        TransitionTracker.runAfterTransitions({
            callback: () => {
                // If a new comment is added and it's from the current user scroll to the bottom otherwise leave the user positioned where
                // they are now in the list.
                if (!isFromCurrentUser || (!isReportTopmostSplitNavigator() && !Navigation.getReportRHPActiveRoute())) {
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
                    startLiveTailJump();
                    return;
                }

                // Release the old pagination anchor so offline sends appear without waiting for openReport.
                if (isOffline && linkedReportActionID && action?.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                    liveTailJumpRef.current = {stage: 'await_prune'};
                    setTreatAsNoPaginationAnchor(true);
                    clearLinkedAction();
                }
                const index = sortedVisibleReportActions.findIndex((item) => item.reportActionID === action?.reportActionID);
                if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                    if (index > 0) {
                        // Only the scrollToBottom() branches should arm the pending scroll-to-bottom flush. Arming it here too
                        // would queue a competing scrollToBottom() that fights the scrollToIndex() jump to the report preview.
                        setTimeout(() => {
                            reportScrollManager.scrollToIndex(index);
                        }, 100);
                    } else {
                        setIsFloatingMessageCounterVisible(false);
                        reportScrollManager.scrollToBottom();
                        setIsScrollToBottomEnabled(true);
                    }
                } else {
                    setIsFloatingMessageCounterVisible(false);
                    reportScrollManager.scrollToBottom();
                    setIsScrollToBottomEnabled(true);
                }
            },
        });
    });

    const flushPendingScrollToBottom = () => {
        if (!isScrollToBottomEnabled) {
            return;
        }
        reportScrollManager.scrollToBottom();
        // A list remounted at the live tail may not emit a scroll event, leaving the offset from the linked message.
        // Reset it so the next content size change doesn't restore the Latest messages pill.
        resetScrollOffset();
        setIsFloatingMessageCounterVisible(false);
        setIsScrollToBottomEnabled(false);

        if (liveTailJumpRef.current.stage !== 'await_prune') {
            return;
        }
        // A send leaves the link for good. The pill keeps the pages around it, which the link or another view of it may show again offline.
        if (!liveTailJumpRef.current.isFromPill) {
            pruneReportActionPagesToNewestWindow(reportID, sortedAllReportActionsForPagination, reportActionPages);
        }
        setTreatAsNoPaginationAnchor(false);
        liveTailJumpRef.current = {stage: 'idle'};
    };

    useEffect(() => {
        liveTailJumpRef.current = {stage: 'idle'};
    }, [reportID]);

    // An effect event so the values it reads stay out of the caller's dependency list - none of them triggers the jump.
    const clearLinkedActionWithNewestPage = useEffectEvent(() => {
        // The newest page is already stored, so the route fetch for the cleared link would only request it again.
        linkClearedWithNewestPageRef.current = linkedReportActionID;
        clearLinkedAction();
    });

    // An effect event so `navigation` stays out of the caller's dependency list.
    const showCachedNewestMessagesInsteadOfJump = useEffectEvent(showCachedNewestMessages);

    const cancelLiveTailJump = useEffectEvent(() => {
        if (liveTailJumpRef.current.stage !== 'open_report') {
            setTreatAsNoPaginationAnchor(false);
            setIsScrollToBottomEnabled(false);
        }
        liveTailJumpRef.current = {stage: 'idle'};
    });

    // Declared before the effects that advance the jump, so a link opened in the same commit as a result wins.
    useEffect(() => {
        // The jump only clears its link. Another link opened on this screen gives the jump up, or it would clear that link or scroll away from it.
        if (!linkedReportActionID || liveTailJumpRef.current.stage === 'idle') {
            return;
        }
        cancelLiveTailJump();
    }, [linkedReportActionID]);

    useEffect(() => {
        // The pill's request cannot finish offline, so show the cached newest messages, as a press offline does. A later result finds the jump idle.
        if (!network.isOffline || liveTailJumpRef.current.stage !== 'open_report' || !liveTailJumpRef.current.isFromPill) {
            return;
        }
        showCachedNewestMessagesInsteadOfJump();
    }, [network.isOffline]);

    useEffect(() => {
        if (liveTailJumpRef.current.stage !== 'open_report' || !newestPageResult) {
            return;
        }

        if (newestPageResult.hasFailed) {
            if (liveTailJumpRef.current.isFromPill) {
                showCachedNewestMessagesInsteadOfJump();
                return;
            }
            // The newest page never arrived, so stay on the linked message and let the next send request it again.
            liveTailJumpRef.current = {stage: 'idle'};
            return;
        }

        setTreatAsNoPaginationAnchor(true);
        clearLinkedActionWithNewestPage();
        liveTailJumpRef.current = {...liveTailJumpRef.current, stage: 'await_scroll'};
    }, [newestPageResult, setTreatAsNoPaginationAnchor]);

    useEffect(() => {
        if (liveTailJumpRef.current.stage !== 'await_scroll') {
            return;
        }
        if (!hasNewestReportAction) {
            return;
        }

        liveTailJumpRef.current = {...liveTailJumpRef.current, stage: 'await_prune'};
        setIsFloatingMessageCounterVisible(false);
        // Defer so this effect does not synchronously chain a second render from setState (eslint react-hooks/set-state-in-effect).
        queueMicrotask(() => {
            setIsScrollToBottomEnabled(true);
        });
    }, [hasNewestReportAction, treatAsNoPaginationAnchor, setIsFloatingMessageCounterVisible]);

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
        flushPendingScrollToBottom,
        requestLiveTailJump,
    };
}

export default useReportActionsNewActionLiveTail;
