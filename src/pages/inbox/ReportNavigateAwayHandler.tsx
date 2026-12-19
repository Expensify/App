import {useCurrentReportIDState} from '@hooks/useCurrentReportID';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useIsOwnWorkspaceChatRef from '@hooks/useIsOwnWorkspaceChatRef';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelActions from '@hooks/useSidePanelActions';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import type {PlatformStackNavigationProp, PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {getMovedReportID} from '@libs/PreexistingReportIDMapping';
import {isDeletedParentAction} from '@libs/ReportActionsUtils';
import {isAdminRoom, isAnnounceRoom, isGroupChat, isMoneyRequest, isMoneyRequestReport, isMoneyRequestReportPendingDeletion, isPolicyExpenseChat} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@navigation/types';

import {navigateToConciergeChat} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused, useNavigation, useRoute} from '@react-navigation/native';
import {hasCompletedGuidedSetupFlowSelector} from '@selectors/Onboarding';
import {useEffect, useEffectEvent, useRef} from 'react';

import useReportWasDeleted from './hooks/useReportWasDeleted';

type ReportScreenRoute =
    | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>;

const reportDetailScreens = [
    ...Object.values(SCREENS.REPORT_DETAILS),
    ...Object.values(SCREENS.REPORT_SETTINGS),
    SCREENS.DYNAMIC_PRIVATE_NOTES_LIST,
    SCREENS.DYNAMIC_PRIVATE_NOTES_EDIT,
    ...Object.values(SCREENS.REPORT_PARTICIPANTS),
];

/**
 * Check is the report is deleted.
 * We currently use useMemo to memorize every properties of the report
 * so we can't check using isEmpty.
 */
function isEmpty(report: OnyxEntry<OnyxTypes.Report>): boolean {
    if (isEmptyObject(report)) {
        return true;
    }
    return !Object.values(report).some((value) => value !== undefined && value !== '');
}

/**
 * Component that does not render anything. Owns navigate-on-removal and navigate-on-deletion logic
 * that was previously in ReportScreen.
 *
 * Self-subscribes to route params via useRoute().
 */
function ReportNavigateAwayHandler() {
    const route = useRoute<ReportScreenRoute>();
    const navigation = useNavigation<PlatformStackNavigationProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const reportIDFromRoute = getNonEmptyStringOnyxID(route.params?.reportID);

    const isFocused = useIsFocused();
    const {isInNarrowPaneModal} = useResponsiveLayout();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {currentReportID: currentReportIDValue} = useCurrentReportIDState();
    const isTopMostReportId = currentReportIDValue === reportIDFromRoute;

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    const [userLeavingStatus = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_LEAVING_ROOM}${reportIDFromRoute}`);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const [onboarding] = useOnyx(ONYXKEYS.NVP_ONBOARDING);
    const isSelfTourViewed = onboarding?.selfTourViewed;
    const hasCompletedGuidedSetupFlow = hasCompletedGuidedSetupFlowSelector(onboarding);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);

    const parentReportAction = useParentReportAction(report);
    const deletedParentAction = isDeletedParentAction(parentReportAction);
    const prevDeletedParentAction = usePrevious(deletedParentAction);

    const prevReport = usePrevious(report);
    const prevUserLeavingStatus = usePrevious(userLeavingStatus);
    const lastReportIDFromRoute = usePrevious(reportIDFromRoute);

    const isOptimisticDelete = report?.statusNum === CONST.REPORT.STATUS_NUM.CLOSED;
    const {
        wasDeleted: reportWasDeleted,
        parentReportID: deletedReportParentID,
        preexistingReportID: deletedReportPreexistingReportID,
    } = useReportWasDeleted(reportIDFromRoute, report, isOptimisticDelete, userLeavingStatus);
    const previousReportWasDeleted = usePrevious(reportWasDeleted);

    // Track whether the current route is an own workspace chat. A vacation delegate split sends
    // a temporary Onyx SET that wipes the report; by the time effects fire, report is undefined
    // so we must persist the value in a ref updated synchronously during render. See issue #84248.
    const isCurrentRouteOwnWorkspaceChatRef = useIsOwnWorkspaceChatRef(report, reportIDFromRoute);
    const isPendingCreationFromRoute = route.name === SCREENS.REPORT ? route.params?.isPendingCreation === 'true' : false;

    const firstRender = useRef(true);

    // Help renders its report outside the main navigator, so Help moves instead of the main pane.
    const openSidePanelAwayFromReport = useEffectEvent((parentReportID: string | undefined) => {
        openSidePanel(parentReportID ? {reportID: parentReportID} : {forceConcierge: true});
    });

    // Navigation action that reads non-reactive context (concierge params, modal state, etc.)
    const navigateAwayFromReport = useEffectEvent((prevOnyxReportID: string | undefined, prevParentReportID: string | undefined) => {
        if (isInSidePanel) {
            openSidePanelAwayFromReport(prevParentReportID);
            return;
        }
        const currentRoute = navigationRef.getCurrentRoute();
        const topmostReportIDInSearchRHP = Navigation.getTopmostSearchReportID();
        const isTopmostSearchReportID = reportIDFromRoute === topmostReportIDInSearchRHP;
        const isHoldScreenOpenInRHP =
            currentRoute?.name === SCREENS.MONEY_REQUEST.DYNAMIC_HOLD_REASON && (route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT ? isTopmostSearchReportID : isTopMostReportId);
        const isReportDetailOpenInRHP =
            isTopMostReportId &&
            reportDetailScreens.find((r) => r === currentRoute?.name) &&
            !!currentRoute?.params &&
            typeof currentRoute.params === 'object' &&
            'reportID' in currentRoute.params &&
            reportIDFromRoute === currentRoute.params.reportID;
        // A thread open at the top of the search RHP just became empty - its parent message and last reply were both
        // deleted, so the parent action went from a "[Deleted message]" placeholder to fully removed. Pop only that
        // screen (any wider RHP below stays open) instead of letting the narrow-pane guard leave an empty report on
        // screen. Scoped to this trigger so deleting an expense in the search RHP still no-ops here (the original
        // reason for the guard below). See https://github.com/Expensify/App/issues/91603.
        if (prevDeletedParentAction && !deletedParentAction && isFocused && isTopmostSearchReportID) {
            Navigation.goBack();
            return;
        }
        // Early return if the report we're passing isn't in a focused state. We only want to navigate to Concierge if the user leaves the room from another device or gets removed from the room while the report is in a focused state.
        // Prevent auto navigation for report in RHP
        if ((!isFocused && !isHoldScreenOpenInRHP && !isReportDetailOpenInRHP) || (!isHoldScreenOpenInRHP && isInNarrowPaneModal)) {
            return;
        }
        Navigation.dismissModal();
        if (Navigation.getTopmostReportId() === prevOnyxReportID) {
            Navigation.isNavigationReady().then(() => {
                Navigation.popToSidebar();
            });
        }
        if (prevParentReportID) {
            // Prevent navigation to the IOU/Expense Report if it is pending deletion.
            if (isMoneyRequestReportPendingDeletion(prevParentReportID)) {
                return;
            }
            Navigation.isNavigationReady().then(() => {
                Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(prevParentReportID));
            });
            return;
        }

        Navigation.isNavigationReady().then(() => {
            navigateToConciergeChat({
                conciergeReportID,
                introSelected,
                currentUserAccountID,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                conciergePersonalDetails,
                shouldDismissModal: false,
            });
        });
    });

    // Navigate on removal
    useEffect(() => {
        // We don't want this effect to run on the first render.
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }

        const onyxReportID = report?.reportID;
        const prevOnyxReportID = prevReport?.reportID;
        const wasReportRemoved = !!prevOnyxReportID && prevOnyxReportID === reportIDFromRoute && !onyxReportID;
        // The effect below moves the screen of a replaced report to the preexisting one
        const isReplaced = getMovedReportID(reportIDFromRoute) !== reportIDFromRoute;
        const isRemovalExpectedForReportType =
            isEmpty(report) &&
            !isReplaced &&
            (isMoneyRequest(prevReport) ||
                isMoneyRequestReport(prevReport) ||
                // Own workspace chats are excluded: a vacation delegate split sends a temporary
                // Onyx SET that wipes the report — the chat was never intentionally removed.
                // See issue #84248.
                (isPolicyExpenseChat(prevReport) && !prevReport?.isOwnPolicyExpenseChat) ||
                isGroupChat(prevReport) ||
                isAdminRoom(prevReport) ||
                isAnnounceRoom(prevReport));
        const didReportClose = wasReportRemoved && prevReport.statusNum === CONST.REPORT.STATUS_NUM.OPEN && report?.statusNum === CONST.REPORT.STATUS_NUM.CLOSED;
        const isTopLevelPolicyRoomWithNoStatus = !report?.statusNum && !prevReport?.parentReportID && prevReport?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_ROOM;
        const isClosedTopLevelPolicyRoom = wasReportRemoved && prevReport.statusNum === CONST.REPORT.STATUS_NUM.OPEN && isTopLevelPolicyRoomWithNoStatus;
        // Navigate to the Concierge chat if the room was removed from another device (e.g. user leaving a room or removed from a room)
        if (
            // non-optimistic case
            (!prevUserLeavingStatus && !!userLeavingStatus) ||
            didReportClose ||
            isRemovalExpectedForReportType ||
            isClosedTopLevelPolicyRoom ||
            (prevDeletedParentAction && !deletedParentAction)
        ) {
            navigateAwayFromReport(prevOnyxReportID, prevReport?.parentReportID);
        }
    }, [
        report,
        prevReport?.reportID,
        prevUserLeavingStatus,
        userLeavingStatus,
        prevReport?.statusNum,
        prevReport?.parentReportID,
        prevReport?.chatType,
        prevReport,
        reportIDFromRoute,
        lastReportIDFromRoute,
        isFocused,
        deletedParentAction,
        prevDeletedParentAction,
    ]);

    // The replace action moves only the focused screen, and any other screen with the old ID would load forever
    useEffect(() => {
        const movedReportID = getMovedReportID(reportIDFromRoute);
        if (!!report?.reportID || movedReportID === reportIDFromRoute) {
            return;
        }
        if (isInSidePanel) {
            openSidePanelAwayFromReport(movedReportID);
            return;
        }
        navigation.setParams({reportID: movedReportID});
    }, [report?.reportID, reportIDFromRoute, isInSidePanel, navigation]);

    // Navigate on deletion
    useEffect(() => {
        // Only navigate on the transition into "deleted" (the moment the report is removed), and only if this
        // screen is focused at that moment. A screen deleted while it was underneath (unfocused) must NOT navigate
        // when the user later presses back and refocuses it — that re-focus is what traps the user in a navigation loop.
        if (!reportWasDeleted || previousReportWasDeleted || !isFocused) {
            return;
        }

        // For own workspace chats, a vacation delegate split sends a temporary Onyx SET that
        // silently wipes the report from Onyx — triggering this effect. We skip navigation here
        // entirely: the re-fetch effect in ReportFetchHandler restores the data, which causes
        // useReportWasDeleted to reset wasDeleted → false, and this effect exits early on the
        // next run. Genuine workspace deletions (e.g. user removed, workspace closed) always
        // trigger the "navigate on removal" effect above via userLeavingStatus / didReportClose,
        // never via this path alone. See issue #84248.
        if (isCurrentRouteOwnWorkspaceChatRef.current) {
            return;
        }

        // The replace action moves only the main pane, so Help follows an optimistic report to the one that already existed
        if (isInSidePanel && deletedReportPreexistingReportID) {
            openSidePanelAwayFromReport(deletedReportPreexistingReportID);
            return;
        }

        // OpenApp leaves out read Concierge threads, so a full reload removes an open one. ReportFetchHandler fetches it again.
        if (!!conciergeReportID && deletedReportParentID === conciergeReportID) {
            return;
        }

        // A report still pending creation was never created, so its removal is a failed create that the opener handles.
        if (isPendingCreationFromRoute) {
            return;
        }

        if (isInSidePanel) {
            openSidePanelAwayFromReport(deletedReportParentID);
            return;
        }

        Navigation.isNavigationReady().then(() => {
            // Drop the deleted report from the split navigator stack before navigating away. Otherwise, it stays
            // mounted underneath the destination, and tapping back refocuses it and re-triggers this effect,
            // trapping the user in a navigation loop
            if (Navigation.getTopmostReportId() === reportIDFromRoute) {
                Navigation.popToSidebar();
            }

            // Try to navigate to parent report if available
            if (deletedReportParentID && !isMoneyRequestReportPendingDeletion(deletedReportParentID)) {
                Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(deletedReportParentID));
                return;
            }

            // Fallback to Concierge
            navigateToConciergeChat({conciergeReportID, introSelected, currentUserAccountID, isSelfTourViewed, hasCompletedGuidedSetupFlow, conciergePersonalDetails});
        });
    }, [
        reportWasDeleted,
        previousReportWasDeleted,
        isFocused,
        isPendingCreationFromRoute,
        isInSidePanel,
        deletedReportParentID,
        deletedReportPreexistingReportID,
        conciergeReportID,
        introSelected,
        currentUserAccountID,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        conciergePersonalDetails,
        reportIDFromRoute,
    ]);

    return null;
}

ReportNavigateAwayHandler.displayName = 'ReportNavigateAwayHandler';

export default ReportNavigateAwayHandler;
