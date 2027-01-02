import {usePersonalDetails} from '@components/OnyxListItemProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDidFirstLoadAddExpenses from '@hooks/useDidFirstLoadAddExpenses';
import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import useIsHiddenWideTabPreMount from '@hooks/useIsHiddenWideTabPreMount';
import useIsInPreloadedTab from '@hooks/useIsInPreloadedTab';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useIsOwnWorkspaceChatRef from '@hooks/useIsOwnWorkspaceChatRef';
import useIsReportActionsLoaded from '@hooks/useIsReportActionsLoaded';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOptimisticTransactionThreadOffline from '@hooks/useOptimisticTransactionThreadOffline';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import usePrevious from '@hooks/usePrevious';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStallLogger from '@hooks/useStallLogger';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackNavigationProp, PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {CancelHandle} from '@libs/Navigation/TransitionTracker';
import {isSupportedInviteOnboardingChoice, isSupportedPendingInviteOnboarding} from '@libs/OnboardingUtils';
import {getFilteredReportActionsForReportView, getIOUActionForReportID, getOneTransactionThreadReportID} from '@libs/ReportActionsUtils';
import {isThread} from '@libs/ReportTypeAndStatus';
import {
    getOneOnOneChatParticipants,
    isChatThread,
    isHiddenForCurrentUser,
    isMoneyRequestReport,
    isOneTransactionThread,
    isPolicyExpenseChat,
    isPublicRoom,
    isReportTransactionThread,
    isTaskReport,
    isValidReportIDFromPath,
} from '@libs/ReportUtils';

import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@navigation/types';

import {
    clearReportNavigatedAway,
    clearStaleDMRecoveryTargetByTargetReportID,
    createTransactionThreadReport,
    flagReportNavigatedAway,
    joinReportViaSecureLink,
    markLocalReportActionsAsLoaded,
    openReport,
    readNewestAction,
    setViewingPublicRoomReportID,
    subscribeToReportLeavingEvents,
    unsubscribeFromLeavingRoomReportChannel,
    updateLastVisitTime,
    updateLoadingInitialReportAction,
} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Pages, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused, useNavigation, useRoute} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {deepEqual} from 'fast-equals';
import {useEffect, useEffectEvent, useRef} from 'react';

type ReportScreenRoute =
    | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>;

const defaultReportMetadata = {
    isOptimisticReport: false,
};

const defaultReportLoadingState = {
    hasOnceLoadedReportActions: false,
    isCreatingSupportTicket: false,
    isLoadingInitialReportActions: true,
    isLoadingOlderReportActions: false,
    hasLoadingOlderReportActionsError: false,
    isLoadingNewerReportActions: false,
    hasLoadingNewerReportActionsError: false,
};

/**
 * Component that does not render anything. Owns all fetch/open-report logic, transaction thread creation,
 * leaving events subscriptions, and related effects that were previously in ReportScreen.
 *
 * Self-subscribes to route params via useRoute().
 */
function ReportFetchHandler() {
    const route = useRoute<ReportScreenRoute>();
    const reportIDFromRoute = getNonEmptyStringOnyxID(route.params?.reportID);
    const reportActionIDFromRoute = route?.params?.reportActionID;
    // Set when the linked comment belongs to one of this report's expense threads (see navigateToLinkedReportAction)
    const transactionThreadReportIDFromRoute = route?.params && 'transactionThreadReportID' in route.params ? route.params.transactionThreadReportID : undefined;

    // Only the main report route carries a Submit-via-PDF secure access key.
    const secureKeyFromRoute = route.name === SCREENS.REPORT ? route.params?.secureKey : undefined;
    const isPendingCreationFromRoute = route.name === SCREENS.REPORT ? route.params?.isPendingCreation === 'true' : false;
    const shouldReplaceWithExpenseReportRHP = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT && route.params?.[REPORT_LINK_ROUTE_PARAMS.SHOULD_REPLACE_WITH_EXPENSE_REPORT_RHP] === 'true';

    const navigation = useNavigation<PlatformStackNavigationProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const isFocused = useIsFocused();
    const prevIsFocused = usePrevious(isFocused);
    const {isOffline} = useNetwork();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isInSidePanel = useIsInSidePanel();
    // A preloaded Inbox tab mounts this screen before the user opens it. OpenReport marks the report read, so every
    // fetch that could mark it read is held while the tab is preloaded. Opening the tab drops the flag, which re-runs
    // the navigate effect below and fetches this report, so a held fetch of this report needs no separate replay.
    const isInPreloadedTab = useIsInPreloadedTab();

    // A hidden wide submit pre-mount still loads its report, but the read state is left for the reveal (see useMarkAsRead).
    const isHiddenPreMount = useIsHiddenWideTabPreMount();
    const {accountID: currentUserAccountID, email: currentUserEmail} = useCurrentUserPersonalDetails();
    const personalDetails = usePersonalDetails();
    const isAnonymousUser = useIsAnonymousUser();
    const prevIsAnonymousUser = useRef(false);
    const hasCreatedLegacyThreadRef = useRef(false);
    const didSubscribeToReportLeavingEvents = useRef(false);
    const joinedSecureLinkReportIDRef = useRef<string | undefined>(undefined);
    // The last fetch around a linked message, with the pages stored when it was sent. Its answer counts as arrived once those pages change.
    const linkedFetchRef = useRef<{reportID: string | undefined; pages: OnyxEntry<Pages>} | undefined>(undefined);
    const newestPageLoadedReportIDRef = useRef<string | undefined>(undefined);
    const hiddenPreMountFetchedRouteRef = useRef<Pick<ReportScreenRoute, 'key' | 'params'> | undefined>(undefined);

    const [reportOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(reportOnyx?.policyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });
    const [hasReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportIDFromRoute}`, {selector: Boolean});
    const [reportActionPages] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportIDFromRoute}`);
    const [reportDraftOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportIDFromRoute}`);
    const [isPreMountedDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PRE_MOUNTED_DRAFT}${reportIDFromRoute}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportOnyx?.chatReportID}`);
    const [reportMetadata = defaultReportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportIDFromRoute}`);
    const [reportLoadingState = defaultReportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportIDFromRoute}`);
    const isPendingReportCreation = !!reportLoadingState.isCreatingSupportTicket;
    const isReportActionsLoaded = useIsReportActionsLoaded(reportIDFromRoute);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [onboarding] = useOnyx(ONYXKEYS.NVP_ONBOARDING);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [isLoadingReportData = true] = useOnyx(ONYXKEYS.IS_LOADING_REPORT_DATA);
    const prevIsLoadingReportData = usePrevious(isLoadingReportData);
    const [viewingPublicRoomReportID] = useOnyx(ONYXKEYS.VIEWING_PUBLIC_ROOM_REPORT_ID);
    const [hasViewingPublicRoomReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${viewingPublicRoomReportID}`, {selector: Boolean});

    const reportID = reportOnyx?.reportID;
    const report = reportOnyx;

    const {reportActions: unfilteredReportActions, linkedAction, hasNewerActions} = usePaginatedReportActions(reportID, reportActionIDFromRoute);
    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);
    const prevReportActions = usePrevious(reportActions);

    const [childReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${linkedAction?.childReportID}`);

    const reportTransactionsCollection = useReportTransactionsCollection(reportID);
    const allReportTransactions = useReportTransactionsCollection(reportIDFromRoute);
    const reportTransactions = getAllNonDeletedTransactions(allReportTransactions, reportActions, isOffline, true);
    const visibleTransactions = isOffline ? reportTransactions : reportTransactions?.filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const reportTransactionIDs = visibleTransactions?.map((transaction) => transaction.transactionID);

    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, reportActions ?? [], isOffline, reportTransactionIDs);
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`);
    const prevTransactionThreadReportID = usePrevious(transactionThreadReportID);
    const didFirstLoadAddExpenses = useDidFirstLoadAddExpenses(reportIDFromRoute, reportLoadingState, visibleTransactions?.length ?? 0, reportActions, transactionThreadReportID);

    const isTransactionThreadView = isReportTransactionThread(report);

    // Track whether the current route is an own workspace chat. See issue #84248.
    const isCurrentRouteOwnWorkspaceChatRef = useIsOwnWorkspaceChatRef(report, reportIDFromRoute);

    const isInviteOnboardingComplete = introSelected?.isInviteOnboardingComplete ?? false;
    const isOnboardingCompleted = onboarding?.hasCompletedGuidedSetupFlow ?? false;
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;
    const isRegularOnboardingPending = !!introSelected && !introSelected.inviteType && isSupportedInviteOnboardingChoice(introSelected.choice) && !isOnboardingCompleted;
    const isPendingInviteOnboarding = isSupportedPendingInviteOnboarding(introSelected);
    const onboardingSignal = introSelected ? `${introSelected.choice ?? ''}:${introSelected.inviteType ?? ''}:${isInviteOnboardingComplete ? 'complete' : 'pending'}` : '';
    const shouldDeferGuidedSetupOpenReport = !!isLoadingApp && (isRegularOnboardingPending || isPendingInviteOnboarding);

    const fetchReport = useEffectEvent(() => {
        // For a Submit-via-PDF secure access link, JoinReportViaSecureLink grants access and returns the report.
        // Calling the vanilla openReport before the join completes would 403 and latch the not-found page, so defer
        // to the join while the secureKey is still on the route. Once the join grants access the secureKey is cleared,
        // and normal fetching resumes.
        if (secureKeyFromRoute) {
            return;
        }

        // isPendingCreationFromRoute means reportIDFromRoute is a client-generated ID that doesn't exist
        // on the server yet. Calling openReport for it would 403 and show the not-found page instead.
        // Wait until the report exists locally and is no longer optimistic before fetching it.
        if (isPendingCreationFromRoute && (!reportOnyx?.reportID || isPendingReportCreation)) {
            return;
        }

        if (reportMetadata.isOptimisticReport && report?.type === CONST.REPORT.TYPE.CHAT && !isPolicyExpenseChat(report)) {
            // openReport is intentionally never called for an optimistic chat report, so nothing else can settle its
            // initial-load state. The stamp written at creation lives in a RAM-only key and is lost on an app restart,
            // which would leave the report pinned on the loading skeleton once online (the effect below re-arms
            // isLoadingInitialReportActions while hasOnceLoadedReportActions is false). The persisted local actions are
            // the complete truth for an optimistic report, so reconstruct the readiness stamp here.
            if (!reportLoadingState.hasOnceLoadedReportActions) {
                markLocalReportActionsAsLoaded(reportIDFromRoute);
            }
            return;
        }

        // A draft-only workspace report has no server counterpart until confirmation persists it.
        // Calling openReport before then would return 403 and merge a notFound error into REPORT,
        // shadowing REPORT_DRAFT, so skip fetching it.
        if (!reportOnyx?.reportID && !!reportDraftOnyx?.reportID) {
            return;
        }

        // A pre-mounted draft gets copied into the real report collection so it can render immediately,
        // which makes reportOnyx?.reportID truthy even though the row is still speculative - the guard
        // above no longer catches it, so check the pre-mount marker directly instead.
        if (isPreMountedDraft) {
            return;
        }

        if (report?.errorFields?.notFound && isOffline) {
            return;
        }

        // When a user goes through guided setup, various tasks are created for chatting with Concierge.
        // If this function is called too early (while the application is still loading), we will not have information about policies,
        // which means we will not be able to obtain the correct link for one of the tasks.
        // More information here: https://github.com/Expensify/App/issues/71742
        if (shouldDeferGuidedSetupOpenReport) {
            return;
        }

        if (isHiddenPreMount) {
            hiddenPreMountFetchedRouteRef.current = {key: route.key, params: route.params};
        }

        // For a cached 1:1 DM, pass the other participant so the server can resolve a stale/optimistic
        // reportID to the real chat (via preexistingReportID) instead of failing with "Report not found".
        const dmParticipants = getOneOnOneChatParticipants(report, personalDetails, currentUserAccountID);
        // A comment of another report can't be the cursor of this report's pages
        const linkedReportActionID = transactionThreadReportIDFromRoute ? undefined : reportActionIDFromRoute;
        linkedFetchRef.current = linkedReportActionID ? {reportID: reportIDFromRoute, pages: reportActionPages} : undefined;
        openReport({
            reportID: reportIDFromRoute,
            introSelected,
            conciergeChat,
            reportActionID: linkedReportActionID,
            participants: dmParticipants,
            personalDetails,
            hasReportActions,
            // Falsy means a page refresh / cold start, which is when openReport clears a manual unread marker.
            // This screen opens the report the user is looking at, so it is the only caller that passes it.
            hasOnceLoadedReportActions: reportLoadingState.hasOnceLoadedReportActions,
            // The reveal skips the route fetch and ends the return trip (see below), so the newest page and the marker stay.
            shouldMarkAsRead: !isHiddenPreMount,
            shouldKeepManualUnreadMarker: isHiddenPreMount,
            currentUserAccountID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            fullPolicySnapshot: reportOnyx?.policyID && fullPolicySnapshotLastModified ? {policyID: reportOnyx.policyID, lastModified: fullPolicySnapshotLastModified} : undefined,
        });
    });

    const createOneTransactionThread = useEffectEvent(() => {
        const currentReportTransactions = Object.values(reportTransactionsCollection ?? {}).filter(
            (transaction): transaction is Transaction => !!transaction && transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        );
        const oneTransactionID = currentReportTransactions.at(0)?.transactionID;
        const iouAction = getIOUActionForReportID(reportID, oneTransactionID);
        createTransactionThreadReport({
            introSelected,
            conciergeChat,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            currentUserLogin: currentUserEmail ?? '',
            currentUserAccountID,
            iouReport: report,
            iouReportAction: iouAction,
            transaction: currentReportTransactions.at(0),
            personalDetails,
            fullPolicySnapshotLastModified,
        });
    });

    const onUnmount = useEffectEvent(() => {
        if (!didSubscribeToReportLeavingEvents.current) {
            return;
        }
        unsubscribeFromLeavingRoomReportChannel(reportID);
    });

    // If a user has chosen to leave a thread, and then returns to it (e.g. with the back button), we need to call `openReport` again in order to allow the user to rejoin and to receive real-time updates
    const rejoinThread = useEffectEvent(() => {
        if (!shouldUseNarrowLayout || !isChatThread(report) || !isHiddenForCurrentUser(report) || isTransactionThreadView) {
            return;
        }
        openReport({reportID, introSelected, conciergeChat, personalDetails, hasReportActions, currentUserAccountID, isSelfTourViewed, hasCompletedGuidedSetupFlow});
    });

    const joinPublicRoomIfNeeded = useEffectEvent(() => {
        // Return early if the viewing public room is the current report since we will fetch the current report in another function
        if (!viewingPublicRoomReportID || viewingPublicRoomReportID === reportIDFromRoute) {
            return;
        }
        openReport({
            reportID: viewingPublicRoomReportID,
            introSelected,
            conciergeChat,
            personalDetails,
            hasReportActions: hasViewingPublicRoomReportActions,
            currentUserAccountID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
        });
    });

    // The user sees a revealed pre-mount only now, so this visit is not a return trip. Declared before the fetch
    // effects, so a fetch in the reveal commit does not clear the manual unread marker.
    const prevIsHiddenPreMount = usePrevious(isHiddenPreMount);
    useEffect(() => {
        if (!prevIsHiddenPreMount || isHiddenPreMount) {
            return;
        }
        clearReportNavigatedAway(reportIDFromRoute);
    }, [prevIsHiddenPreMount, isHiddenPreMount, reportIDFromRoute]);

    // The reveal rebuilds the route with the same key and params, which re-runs the route fetch. Skip it once, or it
    // would jump to the last unread page instead of the newest one with the new expense.
    const shouldSkipRevealRouteFetch = useEffectEvent(() => {
        const hiddenPreMountFetchedRoute = hiddenPreMountFetchedRouteRef.current;
        if (isHiddenPreMount || !hiddenPreMountFetchedRoute) {
            return false;
        }
        hiddenPreMountFetchedRouteRef.current = undefined;
        return hiddenPreMountFetchedRoute.key === route.key && deepEqual(hiddenPreMountFetchedRoute.params, route.params);
    });

    // Effect order below matches the original declaration order in ReportScreen.tsx.

    // When a delegate splits an expense the server sends a temporary Onyx SET that wipes the
    // workspace chat. The navigation guards in ReportScreen block any redirect, but the report
    // stays blank until something re-fetches it. This effect detects the wipe and re-fetches.
    // See issue #84248.
    // OpenApp also leaves out read Concierge threads, so a full reload wipes an open one the same way.
    const prevReportID = usePrevious(report?.reportID);
    const prevParentReportID = usePrevious(report?.parentReportID);
    useEffect(() => {
        if (isInPreloadedTab) {
            return;
        }
        const wasJustWiped = !!prevReportID && prevReportID === reportIDFromRoute && !report?.reportID;
        const wasConciergeThread = !!conciergeReportID && prevParentReportID === conciergeReportID;
        if (!wasJustWiped || (!isCurrentRouteOwnWorkspaceChatRef.current && !wasConciergeThread)) {
            return;
        }
        fetchReport();
        // fetchReport is a stable useEffectEvent callback and does not need to be listed as a dependency.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [report?.reportID, prevReportID, prevParentReportID, conciergeReportID, reportIDFromRoute, isInPreloadedTab]);

    useEffect(() => {
        // `reportActions` is the same list `transactionThreadReportID` above is derived from, so both checks agree on which actions the report has
        if (!transactionThreadReportID || !route?.params?.reportActionID || !isOneTransactionThread(childReport, report, linkedAction, undefined, reportActions)) {
            return;
        }
        // Clearing the link re-runs the route fetch, which loads the newest page. Skip it if the answer for the link already included that page.
        const hasLinkedFetchAnswer = linkedFetchRef.current?.reportID === reportIDFromRoute && linkedFetchRef.current?.pages !== reportActionPages;
        newestPageLoadedReportIDRef.current = hasLinkedFetchAnswer && !hasNewerActions ? reportIDFromRoute : undefined;
        navigation.setParams({reportActionID: ''});
    }, [
        transactionThreadReportID,
        route?.params?.reportActionID,
        linkedAction,
        reportID,
        navigation,
        report,
        childReport,
        reportActions,
        reportActionPages,
        hasNewerActions,
        reportIDFromRoute,
    ]);

    // When an approver opens a Submit-via-PDF secure access link (/r/:reportID?secureKey=...), validate it once they're
    // signed in. On success the backend shares the report and sets them as manager; on failure the ReportNotFoundGuard
    // shows the standard 404. The ref is keyed by reportID so it fires once per report and re-navigation is handled
    // naturally, without a separate reset effect that could clobber the flag on mount before the report loads.
    useEffect(() => {
        if (!secureKeyFromRoute || !reportIDFromRoute || isAnonymousUser || joinedSecureLinkReportIDRef.current === reportIDFromRoute) {
            return;
        }
        joinedSecureLinkReportIDRef.current = reportIDFromRoute;
        joinReportViaSecureLink(reportIDFromRoute, secureKeyFromRoute);
    }, [secureKeyFromRoute, reportIDFromRoute, isAnonymousUser]);

    // Keep secureKey in the URL until the join has actually granted access to the report. Clearing it earlier would drop
    // the "secure-link visit" signal that suppresses onboarding, so a slow join could bounce a new user into onboarding
    // before they gain access. Once the report is accessible we clear it so it isn't reused or left in history.
    useEffect(() => {
        // Clear the secureKey once the join has resolved either way: on success the report is accessible (reportID set),
        // on failure it is marked not-found. Both release the fetchReport gate so the report loads or shows the 404.
        const joinResolved = !!report?.reportID || !!report?.errorFields?.notFound;
        if (!secureKeyFromRoute || joinedSecureLinkReportIDRef.current !== reportIDFromRoute || !joinResolved) {
            return;
        }
        navigation.setParams({secureKey: undefined});
    }, [secureKeyFromRoute, reportIDFromRoute, report?.reportID, report?.errorFields?.notFound, navigation]);

    // isPendingCreation is only needed before the report exists on the server. Clear it from the route params once it
    // does, so a copied URL, restored navigation state, or reload doesn't carry the stale flag and skip
    // fetching again later. A support-ticket request is lost on reload, so its RAM-only guard also resets
    // and lets OpenReport discover whether the server created the ticket.
    useEffect(() => {
        if (!isPendingCreationFromRoute || !reportOnyx?.reportID || isPendingReportCreation) {
            return;
        }
        navigation.setParams({isPendingCreation: undefined});
    }, [isPendingCreationFromRoute, reportOnyx?.reportID, isPendingReportCreation, navigation]);

    // A restored or shared route can carry isPendingCreation with no submit behind it. The owning submit writes the
    // report row within the dismiss transition budget (about 2s) after this screen gains focus, so a focused screen
    // still without a row after the much longer grace period holds a stale flag. Expire it, or the screen would skip
    // fetching and never resolve to content or not-found.
    useEffect(() => {
        if (!isPendingCreationFromRoute || !isFocused || !!reportOnyx?.reportID) {
            return;
        }
        const timeout = setTimeout(() => navigation.setParams({isPendingCreation: undefined}), CONST.TIMING.STALE_PENDING_CREATION_ROUTE_TIMEOUT);
        return () => clearTimeout(timeout);
    }, [isPendingCreationFromRoute, isFocused, reportOnyx?.reportID, navigation]);

    useEffect(() => {
        if (!isAnonymousUser) {
            return;
        }
        prevIsAnonymousUser.current = true;
    }, [isAnonymousUser]);

    useEffect(() => {
        if (
            transactionThreadReportID !== CONST.FAKE_REPORT_ID ||
            transactionThreadReport?.reportID ||
            (!reportLoadingState.hasOnceLoadedReportActions && !reportMetadata?.isOptimisticReport && !isOffline)
        ) {
            return;
        }

        createOneTransactionThread();
    }, [reportLoadingState.hasOnceLoadedReportActions, reportMetadata?.isOptimisticReport, transactionThreadReport?.reportID, transactionThreadReportID, isOffline]);

    useOptimisticTransactionThreadOffline(report, reportActions, transactionThreadReportID);

    const hasHeldPublicRoomJoin = useRef(false);

    useEffect(() => {
        if (isLoadingReportData || !prevIsLoadingReportData || !prevIsAnonymousUser.current || isAnonymousUser) {
            return;
        }
        // Re-fetch public report data after user signs in and OpenApp API is called to
        // avoid reportActions data being empty for public rooms.
        if (isInPreloadedTab) {
            // This sign-in transition is true for one render only, so record it. Unlike the fetch of this report,
            // joining the public room has no other effect that re-runs on open and would pick it up again.
            hasHeldPublicRoomJoin.current = true;
            return;
        }
        joinPublicRoomIfNeeded();
        fetchReport();
    }, [isLoadingReportData, prevIsLoadingReportData, prevIsAnonymousUser, isAnonymousUser, isInPreloadedTab]);

    useEffect(() => {
        if (isInPreloadedTab || !hasHeldPublicRoomJoin.current) {
            return;
        }
        hasHeldPublicRoomJoin.current = false;
        joinPublicRoomIfNeeded();
    }, [isInPreloadedTab]);

    useEffect(() => {
        if (isInPreloadedTab) {
            return;
        }
        // If transactionThreadReportID is undefined or CONST.FAKE_REPORT_ID, we do not call fetchReport.
        // Only when transactionThreadReportID changes to a valid value, the fetchReport will be called to fetch the data again for the current report.
        // Since fetchReport is always called once when opening a report,
        // if that initial call is used to create a transactionThreadReport,
        // then fetchReport needs to be called again after the transactionThreadReport has been fully created.
        const prevTransactionThreadReportIDWasValid = !!prevTransactionThreadReportID && prevTransactionThreadReportID !== CONST.FAKE_REPORT_ID;
        const transactionThreadReportIDUpdatedFromValidToFake = transactionThreadReportID === CONST.FAKE_REPORT_ID && !!prevTransactionThreadReportID;

        // An existing thread comes with the answer to the first fetch, so there is nothing left to fetch.
        const didThreadComeWithFirstLoad = didFirstLoadAddExpenses && !prevTransactionThreadReportID && transactionThreadReportID !== CONST.FAKE_REPORT_ID;

        if (prevTransactionThreadReportIDWasValid || !transactionThreadReportID || transactionThreadReportIDUpdatedFromValidToFake || didThreadComeWithFirstLoad) {
            return;
        }

        fetchReport();
    }, [prevTransactionThreadReportID, transactionThreadReportID, didFirstLoadAddExpenses, isInPreloadedTab]);

    useEffect(() => {
        if (!reportID || !isFocused || isInSidePanel || isHiddenPreMount) {
            return;
        }
        updateLastVisitTime(reportID);
    }, [reportID, isFocused, isInSidePanel, isHiddenPreMount]);

    useEffect(() => {
        if (!isFocused || !reportID || !isPublicRoom(report) || !isAnonymousUser) {
            return;
        }

        setViewingPublicRoomReportID(isThread(report) ? report.parentReportID : reportID);
    }, [reportID, report, isAnonymousUser, isFocused]);

    useEffect(() => {
        return () => {
            onUnmount();
        };
    }, []);

    // Record navigating away so the next openReport can clear a manual unread marker on the return trip. We flag
    // on blur (wide layout keeps the screen mounted) and on unmount / reportID change (narrow layout tears it
    // down). Staying in the report never flags it, so the user's marker is not wiped mid-session.
    // A hidden pre-mount the user never saw, e.g. after a cancelled submit, was not navigated away from.
    const flagNavigatedAwayIfShown = useEffectEvent((navigatedAwayReportID: string | undefined) => {
        if (isHiddenPreMount) {
            return;
        }
        flagReportNavigatedAway(navigatedAwayReportID);
    });

    useEffect(() => {
        if (!prevIsFocused || isFocused) {
            return;
        }
        flagNavigatedAwayIfShown(reportIDFromRoute);
    }, [isFocused, prevIsFocused, reportIDFromRoute]);

    useEffect(() => {
        return () => flagNavigatedAwayIfShown(reportIDFromRoute);
    }, [reportIDFromRoute]);

    // `isLoadingInitialReportActions` is memory-only and is not reset between navigations. A prior failed
    // fetch leaves a stale `false` that can make ReportNotFoundGuard show "not here" before the fetch below
    // re-runs. When opening a report whose actions were never successfully loaded, mark it as loading again so
    // the guard waits for the real fetch result instead of trusting the leaked flag. See issue #92920.
    useEffect(() => {
        if (reportLoadingState.hasOnceLoadedReportActions) {
            return;
        }
        updateLoadingInitialReportAction(reportIDFromRoute, true);
    }, [reportIDFromRoute, reportLoadingState.hasOnceLoadedReportActions]);

    // "Clear cache and restart" drops the memory-only `hasOnceLoadedReportActions` under a mounted report screen, and
    // nothing re-fetches, so the effect above re-arms `isLoadingInitialReportActions` for a load that never comes and
    // the report preview spins forever. Re-fetch only when a stamp this screen saw for the same reportID is lost, so a
    // normal open or a switch to another report does not double up on the fetch effect below. See issue #100524.
    const stampedReportIDRef = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (reportLoadingState.hasOnceLoadedReportActions) {
            stampedReportIDRef.current = reportIDFromRoute;
            return;
        }

        // Held while the Inbox tab is merely preloaded, like every other fetch here: OpenReport would mark a report
        // the user has never opened as read. The ref survives the bail, so opening the tab re-runs this effect and
        // the fetch is deferred rather than lost.
        if (stampedReportIDRef.current !== reportIDFromRoute || !isFocused || isOffline || isInPreloadedTab) {
            return;
        }
        stampedReportIDRef.current = undefined;
        fetchReport();
    }, [reportIDFromRoute, reportLoadingState.hasOnceLoadedReportActions, isFocused, isOffline, isInPreloadedTab]);

    // isLoadingInitialReportActions only clears via OpenReport's success/failure Onyx update (no client timeout), so
    // a reconciliation stall that pauses the queue before that response arrives leaves the skeleton stuck with
    // nothing else to log it. See Expensify#667674.
    // Excluded while offline: OpenReport is legitimately queued and waiting for connectivity, not stuck.
    // Excluded for draft-only reports (see the fetchReport bail above): openReport is never called for these by
    // design, and nothing else sets hasOnceLoadedReportActions for them either, so they'd otherwise always false-positive.
    // Keyed by reportIDFromRoute (not just a boolean) because this screen can be re-parameterized to a different
    // report without unmounting (e.g. picking another report in the LHN while this one is still loading), and a
    // plain boolean can't tell "still waiting on report A" apart from "now waiting on report B".
    const isDraftOnlyReport = !reportOnyx?.reportID && !!reportDraftOnyx?.reportID;
    useStallLogger(
        isFocused && !isOffline && !isDraftOnlyReport && !!reportLoadingState.isLoadingInitialReportActions && !reportLoadingState.hasOnceLoadedReportActions ? reportIDFromRoute : false,
        '[OpenReportStall] isLoadingInitialReportActions never cleared while the report screen was focused',
        {reportID: reportIDFromRoute},
    );

    useEffect(() => {
        // Both `Navigation.setParams` and `forceReplace` below act on the currently focused route, but this effect
        // can fire late (after a slow `OpenReport`) while this SearchReport RHP has been blurred but is still mounted.
        // Bail while blurred so we never clear the flag on, or replace, whatever route the user has since navigated
        // to; the effect re-runs if focus returns to this screen.
        if (!shouldReplaceWithExpenseReportRHP || !report || !reportIDFromRoute || !isFocused) {
            return;
        }

        if (!isMoneyRequestReport(report)) {
            Navigation.setParams({[REPORT_LINK_ROUTE_PARAMS.SHOULD_REPLACE_WITH_EXPENSE_REPORT_RHP]: undefined});
            return;
        }

        Navigation.navigate(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: reportIDFromRoute, backTo: route.params?.backTo}), {forceReplace: true});
    }, [isFocused, report, reportIDFromRoute, route.params?.backTo, shouldReplaceWithExpenseReportRHP]);

    useEffect(() => {
        // This function is triggered when a user clicks on a link to navigate to a report.
        // For each link click, we retrieve the report data again, even though it may already be cached.
        // Usually this triggers one openReport execution per page start or navigation. If guided setup is deferred while app data loads,
        // rerun once the defer signal clears so openReport includes the loaded onboarding data.
        if (isInPreloadedTab || shouldSkipRevealRouteFetch()) {
            return;
        }
        const didLinkLoadNewestPage = !!reportIDFromRoute && !reportActionIDFromRoute && newestPageLoadedReportIDRef.current === reportIDFromRoute;
        newestPageLoadedReportIDRef.current = undefined;
        if (didLinkLoadNewestPage) {
            return;
        }
        fetchReport();
    }, [route, reportIDFromRoute, reportActionIDFromRoute, shouldDeferGuidedSetupOpenReport, onboardingSignal, isInPreloadedTab]);

    useEffect(() => {
        // This function is only triggered when a user is invited to a room after opening the link.
        // When a user opens a room they are not a member of, and the admin then invites them, only the INVITE_TO_ROOM action is available, so the background will be empty and room description is not available.
        // See https://github.com/Expensify/App/issues/57769 for more details
        if (isInPreloadedTab) {
            return;
        }
        if (prevReportActions.length !== 0 || reportActions.length !== 1 || reportActions.at(0)?.actionName !== CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM) {
            return;
        }
        fetchReport();
    }, [prevReportActions.length, reportActions, isInPreloadedTab]);

    useEffect(() => {
        if (!isFocused || prevIsFocused) {
            return;
        }
        rejoinThread();
    }, [isFocused, prevIsFocused]);

    useEffect(() => {
        if (!reportIDFromRoute || !isValidReportIDFromPath(reportIDFromRoute)) {
            return;
        }
        // Ensures the optimistic report is created successfully
        if (reportIDFromRoute !== report?.reportID || report?.pendingFields?.createChat) {
            return;
        }
        clearStaleDMRecoveryTargetByTargetReportID(reportIDFromRoute);
        // Ensures subscription event succeeds when the report/workspace room is created optimistically.
        // Check if the optimistic `OpenReport` or `AddWorkspaceRoom` has succeeded by confirming
        // any `pendingFields.createChat` or `pendingFields.addWorkspaceRoom` fields are set to null.
        // Existing reports created will have empty fields for `pendingFields`.
        const didCreateReportSuccessfully = !report?.pendingFields || (!report?.pendingFields.addWorkspaceRoom && !report?.pendingFields.createChat);
        let interactionTask: CancelHandle | null = null;
        if (!didSubscribeToReportLeavingEvents.current && didCreateReportSuccessfully) {
            interactionTask = TransitionTracker.runAfterTransitions({
                callback: () => {
                    subscribeToReportLeavingEvents(reportIDFromRoute, currentUserAccountID);
                    didSubscribeToReportLeavingEvents.current = true;
                },
                waitForUpcomingTransition: true,
            });
        }
        return () => {
            if (!interactionTask) {
                return;
            }
            interactionTask.cancel();
        };
    }, [report?.reportID, didSubscribeToReportLeavingEvents, reportIDFromRoute, report?.pendingFields, currentUserAccountID]);

    useEffect(() => {
        if (isInPreloadedTab || isHiddenPreMount) {
            return;
        }
        if (!!report?.lastReadTime || !isTaskReport(report)) {
            return;
        }
        // After creating the task report then navigating to task detail we don't have any report actions and the last read time is empty so We need to update the initial last read time when opening the task report detail.
        readNewestAction(report?.reportID, isReportActionsLoaded);
    }, [report, isReportActionsLoaded, isInPreloadedTab, isHiddenPreMount]);

    useEffect(() => {
        hasCreatedLegacyThreadRef.current = false;
    }, [reportID]);

    // When opening IOU report for single transaction, we will create IOU action and transaction thread
    // for legacy transaction that doesn't have IOU action
    useEffect(() => {
        // Skip if already created, coming from Search page, or thread already exists
        if (
            hasCreatedLegacyThreadRef.current ||
            route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT ||
            transactionThreadReport ||
            (transactionThreadReportID && transactionThreadReportID !== '0') ||
            !reportLoadingState?.hasOnceLoadedReportActions ||
            reportActions.length === 0
        ) {
            return;
        }

        // Only handle single transaction expense reports that are fully loaded
        const transaction = visibleTransactions?.at(0);
        if (!reportID || visibleTransactions?.length !== 1 || report?.type !== CONST.REPORT.TYPE.EXPENSE || !transaction?.transactionID) {
            return;
        }

        // Skip legacy transaction handling if:
        // - IOU action already exists (not a legacy transaction)
        // - Transaction is pending addition (new transaction, not legacy)
        const iouAction = getIOUActionForReportID(reportID, transaction.transactionID);
        if (iouAction || transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD || !!transaction.linkedTrackedExpenseReportAction?.childReportID) {
            return;
        }

        // Mark as created BEFORE calling to prevent race conditions
        hasCreatedLegacyThreadRef.current = true;

        // For legacy transactions, pass undefined as IOU action and the transaction object
        // It will be created optimistically and in the backend when call openReport
        createTransactionThreadReport({
            introSelected,
            conciergeChat,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            currentUserLogin: currentUserEmail ?? '',
            currentUserAccountID,
            iouReport: report,
            transaction,
            personalDetails,
            fullPolicySnapshotLastModified,
        });
    }, [
        fullPolicySnapshotLastModified,
        introSelected,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        currentUserEmail,
        currentUserAccountID,
        personalDetails,
        report,
        visibleTransactions,
        transactionThreadReport,
        transactionThreadReportID,
        reportID,
        route.name,
        reportLoadingState?.hasOnceLoadedReportActions,
        reportActions.length,
        conciergeChat,
    ]);

    return null;
}

ReportFetchHandler.displayName = 'ReportFetchHandler';

export default ReportFetchHandler;
