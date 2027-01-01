import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useOnyx from '@hooks/useOnyx';
import type useReportScrollManager from '@hooks/useReportScrollManager';
import useSidePanelActions from '@hooks/useSidePanelActions';

import {openReport} from '@libs/actions/Report';
import {subscribeToNewActionEvent} from '@libs/actions/Report/reportActionSubscribers';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getIsOffline} from '@libs/NetworkState';

import type {ReportsSplitNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';

import {useNavigation} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {getReportPolicyID} from '@selectors/Report';
import {useEffect, useEffectEvent, useState} from 'react';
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
    /** Actions rendered by the list in chronological order. */
    renderedVisibleReportActions: OnyxTypes.ReportAction[];
    jumpToNewestActions: () => void;
};

const PENDING_SENT_ACTION_TIMEOUT_MS = 5000;

/**
 * Owns subscribe-to-new-action scrolling and the jump to the newest messages that the "Latest messages" pill and a send share.
 * The caller scrolls after the data render while isScrollToBottomEnabled is set, then calls completeScrollToBottom.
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
    renderedVisibleReportActions,
    jumpToNewestActions,
}: UseReportActionsNewActionLiveTailParams) {
    const navigation = useNavigation<PlatformStackNavigationProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();
    const [policyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getReportPolicyID});
    const [isScrollToBottomEnabled, setIsScrollToBottomEnabled] = useState(false);
    const [pendingScrollActionID, setPendingScrollActionID] = useState<string>();
    const [scrollRequestReportID, setScrollRequestReportID] = useState(reportID);
    if (scrollRequestReportID !== reportID) {
        setScrollRequestReportID(reportID);
        setIsScrollToBottomEnabled(false);
        setPendingScrollActionID(undefined);
    }

    const isPendingScrollActionRendered = !!pendingScrollActionID && renderedVisibleReportActions.some((item) => item.reportActionID === pendingScrollActionID);

    const openReportAtLiveTail = async () => {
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
        });
    };

    const jumpToNewestMessages = () => {
        jumpToNewestActions();
        // A skeleton can take the place of the list, and the offset outlives it, so a leftover one would bring the pill back.
        resetScrollOffset();
        setIsFloatingMessageCounterVisible(false);
        setIsScrollToBottomEnabled(true);

        // Without a link the route stays the same, so request the newest page here.
        if (!linkedReportActionID) {
            openReportAtLiveTail();
            return;
        }

        // Clearing the link makes the screen request the newest page.
        // The side panel builds its route from its own state, so its link is cleared there.
        if (isInSidePanel) {
            openSidePanel({reportID});
            return;
        }
        // Screen-scoped, so it clears this report route's param rather than the focused route's (e.g. an open RHP).
        navigation.setParams({reportActionID: ''});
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

                if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                    const index = renderedVisibleReportActions.findIndex((item) => item.reportActionID === action.reportActionID);
                    setIsFloatingMessageCounterVisible(false);
                    const isPreviewBeforeNewestAction = index >= 0 && index < renderedVisibleReportActions.length - 1;
                    if (isPreviewBeforeNewestAction) {
                        setTimeout(() => {
                            reportScrollManager.scrollToIndex(index);
                        }, 100);
                        return;
                    }
                    reportScrollManager.scrollToBottom();
                    return;
                }

                // The sent action can render after the jump, so its row needs its own scroll.
                setPendingScrollActionID(action?.reportActionID);

                // An unread marker only needs the jump when the newest actions are not loaded yet. When they are, they are
                // just off-screen, so scroll to them directly instead of waiting on a network round trip.
                const isMissingNewestActions = hasNewerActions || (!!unreadMarkerReportActionID && !hasNewestReportAction);
                if (linkedReportActionID || (isMissingNewestActions && !getIsOffline())) {
                    jumpToNewestMessages();
                    return;
                }
                setIsFloatingMessageCounterVisible(false);
                if (!action?.reportActionID) {
                    setIsScrollToBottomEnabled(true);
                }
            },
        });
    });

    const completeScrollToBottom = () => {
        setIsScrollToBottomEnabled(false);
        if (isPendingScrollActionRendered) {
            setPendingScrollActionID(undefined);
        }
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
        // The list stays mounted when a jump clears the link, so scrolling before that would only reach the end of the linked page.
        isScrollToBottomEnabled: !linkedReportActionID && (isScrollToBottomEnabled || isPendingScrollActionRendered),
        completeScrollToBottom,
        jumpToNewestMessages,
    };
}

export default useReportActionsNewActionLiveTail;
