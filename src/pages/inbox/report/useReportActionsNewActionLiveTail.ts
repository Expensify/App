import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useOnyx from '@hooks/useOnyx';
import type useReportScrollManager from '@hooks/useReportScrollManager';
import useSidePanelActions from '@hooks/useSidePanelActions';

import {openReport} from '@libs/actions/Report';
import {subscribeToNewActionEvent} from '@libs/actions/Report/reportActionSubscribers';
import waitForOpenReportCompletion from '@libs/actions/Report/waitForOpenReportCompletion';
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
import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState} from 'react';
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
    releaseUnreadAnchor: () => void;
};

/** The report and link the screen shows, with the wait for the newest page that was started from them. */
type LiveTailScope = {
    reportID: string;
    linkedReportActionID: string | undefined;
    newestPageWait?: AbortController;
};

/** A scroll to the newest message, which runs once the list shows this link, or no link, and the sent action, if any. */
type PendingScrollToBottom = {
    linkedReportActionID: string | undefined;
    sentReportActionID?: string;
};

/**
 * Owns subscribe-to-new-action scrolling and the jump to the newest messages that the "Latest messages" pill and a send share.
 * The list calls flushPendingScrollToBottom after layout or a content size change.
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
    releaseUnreadAnchor,
}: UseReportActionsNewActionLiveTailParams) {
    const navigation = useNavigation<PlatformStackNavigationProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();
    const {linkClearedWithNewestPageRef} = useActionListContext();
    const [policyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getReportPolicyID});
    const isReportLoadPending = useIsReportLoadPending(reportID);
    // The route keeps a cleared link as an empty string, and the side panel drops it, so both mean the list shows no link.
    const shownLinkedReportActionID = linkedReportActionID || undefined;
    const liveTailScope = useRef<LiveTailScope>(undefined);
    const [pendingScrollToBottom, setPendingScrollToBottom] = useState<PendingScrollToBottom>();

    // A pending jump belongs to the current report and link. Stop waiting as soon as the screen leaves either.
    // Freezing a hidden screen also cleans up its layout effects, so compare the values here instead of stopping in a cleanup.
    useLayoutEffect(() => {
        const scope = liveTailScope.current;
        if (scope?.reportID === reportID && scope.linkedReportActionID === shownLinkedReportActionID) {
            return;
        }
        scope?.newestPageWait?.abort();
        liveTailScope.current = {reportID, linkedReportActionID: shownLinkedReportActionID};
    }, [reportID, shownLinkedReportActionID]);

    // Freezing keeps this effect, so its cleanup stops the wait only when the screen is gone.
    useEffect(() => () => liveTailScope.current?.newestPageWait?.abort(), []);

    const openReportAtLiveTail = async (signal?: AbortSignal) => {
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
        if (signal?.aborted) {
            return false;
        }
        const openReportResultID = signal ? rand64() : undefined;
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
        return signal && openReportResultID ? waitForOpenReportCompletion(openReportResultID, signal) : undefined;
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

    // Used once the newest page is stored, and when it can't load. The pages around the link stay cached, so the link still opens offline.
    const showNewestMessages = (sentReportActionID?: string) => {
        const scope = liveTailScope.current;
        if (!scope) {
            return;
        }
        scope.newestPageWait?.abort();
        scope.newestPageWait = undefined;
        releaseUnreadAnchor();
        clearLinkedAction();
        setPendingScrollToBottom({linkedReportActionID: undefined, sentReportActionID});
    };

    const requestNewestPage = async () => {
        // If the queue dropped the request, there's no result to wait for. A new jump can try again.
        const scope = liveTailScope.current;
        if (!scope || (scope.newestPageWait && isReportLoadPending)) {
            return;
        }
        scope.newestPageWait?.abort();
        const controller = new AbortController();
        scope.newestPageWait = controller;
        const hasStoredNewestPage = await openReportAtLiveTail(controller.signal);
        if (controller.signal.aborted) {
            return;
        }
        scope.newestPageWait = undefined;
        if (hasStoredNewestPage) {
            // The cleared link doesn't need to trigger a route fetch when the newest page is already stored.
            linkClearedWithNewestPageRef.current = shownLinkedReportActionID;
        }
        showNewestMessages();
    };

    const requestLiveTailJump = () => {
        // Without a link nothing remounts the list to run a deferred scroll, so scroll now.
        if (!linkedReportActionID) {
            openReportAtLiveTail();
            reportScrollManager.scrollToBottom();
            return;
        }
        if (getIsOffline()) {
            showNewestMessages();
            return;
        }
        // Scrolling now would only reach the end of the linked page, so the list stays there until the newest page has arrived.
        requestNewestPage();
    };

    const scrollToBottomForCurrentUserAction = useEffectEvent((isFromCurrentUser: boolean, action?: OnyxTypes.ReportAction) => {
        const scope = liveTailScope.current;
        TransitionTracker.runAfterTransitions({
            callback: () => {
                // The reader may have opened another link while the send waited for a transition.
                if (!scope || scope !== liveTailScope.current) {
                    return;
                }
                // If a new comment is added and it's from the current user scroll to the bottom otherwise leave the user positioned where
                // they are now in the list.
                if (!isFromCurrentUser || (!isReportTopmostSplitNavigator() && !Navigation.getReportRHPActiveRoute())) {
                    return;
                }

                const isOffline = getIsOffline();
                const isReportPreview = action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW;
                // An unread marker only needs openReport when the newest actions are not loaded yet. When they are, they are
                // just off-screen, so scroll to them directly instead of waiting on a network round trip.
                const shouldJumpToLiveTail = !isOffline && !isReportPreview && (hasNewerActions || !!linkedReportActionID || (!!unreadMarkerReportActionID && !hasNewestReportAction));

                if (shouldJumpToLiveTail) {
                    requestNewestPage();
                    return;
                }

                // The newest page can't load offline, so leave the link for the cached newest messages, which hold the sent one.
                if (isOffline && linkedReportActionID && !isReportPreview) {
                    showNewestMessages(action?.reportActionID);
                    return;
                }
                const index = sortedVisibleReportActions.findIndex((item) => item.reportActionID === action?.reportActionID);
                // Only the scrollToBottom() branch should arm the pending scroll-to-bottom flush. Arming it for the report preview too
                // would queue a competing scrollToBottom() that fights the scrollToIndex() jump to it.
                if (isReportPreview && index > 0) {
                    setTimeout(() => {
                        reportScrollManager.scrollToIndex(index);
                    }, 100);
                    return;
                }
                setIsFloatingMessageCounterVisible(false);
                reportScrollManager.scrollToBottom();
                setPendingScrollToBottom({linkedReportActionID: shownLinkedReportActionID});
            },
        });
    });

    const flushPendingScrollToBottom = () => {
        // A scroll that leaves a link waits until the link is cleared, which the side panel does through Onyx. A link opened since keeps its position.
        if (!pendingScrollToBottom || pendingScrollToBottom.linkedReportActionID !== shownLinkedReportActionID) {
            return;
        }
        // The send is announced before its action is stored, so the list remounted without the link can lay out before it shows the action.
        const {sentReportActionID} = pendingScrollToBottom;
        if (sentReportActionID && !sortedVisibleReportActions.some((reportAction) => reportAction.reportActionID === sentReportActionID)) {
            return;
        }
        reportScrollManager.scrollToBottom();
        // A list remounted at the live tail may not emit a scroll event, leaving the offset from the linked message.
        // Reset it so the next content size change doesn't restore the Latest messages pill.
        resetScrollOffset();
        setIsFloatingMessageCounterVisible(false);
        setPendingScrollToBottom(undefined);
    };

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
