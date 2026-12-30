import BulkActionStatusManager from '@components/BulkActionStatusManager';
import ComposeProviders from '@components/ComposeProviders';
import DelegateNoAccessModalProvider from '@components/DelegateNoAccessModalProvider';
import EnableGlobalReimbursementsPayModal from '@components/EnableGlobalReimbursementsPayModal';
import ExportDownloadStatusManager from '@components/ExportDownloadStatusManager';
import {KeyboardDismissibleFlatListContextProvider} from '@components/KeyboardDismissibleFlatList/KeyboardDismissibleFlatListContext';
import KYCWallContextProvider from '@components/KYCWall/KYCWallContext';
import LockedAccountModalProvider from '@components/LockedAccountModalProvider';
import MembersNeedCategoryModal from '@components/MembersNeedCategoryModal';
import MembersNeedTagModal from '@components/MembersNeedTagModal';
import {MultifactorAuthenticationContextProviders} from '@components/MultifactorAuthentication/Context';
import OpenAppFailureModal from '@components/OpenAppFailureModal';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';
import PriorityModeController from '@components/PriorityModeController';
import {ProductTrainingContextProvider} from '@components/ProductTrainingContext';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';
import {SearchRouterContextProvider} from '@components/Search/SearchRouter/SearchRouterContext';
import SearchRouterModal from '@components/Search/SearchRouter/SearchRouterModal';
import SearchRouterWarmup from '@components/Search/SearchRouter/SearchRouterWarmup';
import SplashScreenHider from '@components/SplashScreenHider';
import SupportalPermissionDeniedModal from '@components/SupportalPermissionDeniedModal';
import FullScreenContextProvider from '@components/VideoPlayerContexts/FullScreenContextProvider';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';
import {VideoPopoverMenuContextProvider} from '@components/VideoPlayerContexts/VideoPopoverMenuContext';
import {VolumeContextProvider} from '@components/VideoPlayerContexts/VolumeContext';
import WideRHPContextProvider from '@components/WideRHPContextProvider';
import WiseQuoteRequiredPayModal from '@components/WiseQuoteRequiredPayModal';

import useGPSInProgressModal from '@hooks/useGPSInProgressModal';
import useGPSTripStateChecker from '@hooks/useGPSTripStateChecker';
import useOnboardingFlowRouter from '@hooks/useOnboardingFlow';
import {REQUIRE_2FA_ABOVE_PORTAL_HOST} from '@hooks/useRequire2FAOverlayVisibility';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import {SidebarOrderedReportsContextProvider} from '@hooks/useSidebarOrderedReports';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import setFullscreenVisibility from '@libs/actions/setFullscreenVisibility';
import {READ_COMMANDS} from '@libs/API/types';
import HttpUtils from '@libs/HttpUtils';
import NavBarManager from '@libs/NavBarManager';
import Animations, {InternalPlatformAnimations} from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import type {AuthScreensParamList} from '@libs/Navigation/types';

import ConnectionCompletePage from '@pages/ConnectionCompletePage';
import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import {AttachmentModalContextProvider} from '@pages/media/AttachmentModalScreen/AttachmentModalContext';
import RequireTwoFactorAuthenticationOverlay from '@pages/RequireTwoFactorAuthenticationOverlay';
import TravelCVVContextProvider from '@pages/settings/Wallet/TravelCVVPage/TravelCVVContextProvider';

import * as Modal from '@userActions/Modal';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';
import type ReactComponentModule from '@src/types/utils/ReactComponentModule';
import '@src/libs/subscribeToFullReconnect';

import type {RouteProp} from '@react-navigation/native';
import type {StackCardInterpolationProps} from '@react-navigation/stack';

import {PortalHost} from '@gorhom/portal';
import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';

import attachmentModalScreenOptions from './attachmentModalScreenOptions';
import AuthScreensInitHandler from './AuthScreensInitHandler';
import createRootStackNavigator from './createRootStackNavigator';
import {screensWithEnteringAnimation} from './createRootStackNavigator/GetStateForActionHandlers';
import defaultScreenOptions from './defaultScreenOptions';
import DelegatorConnectGuard from './DelegatorConnectGate';
import ForcedTransactionReviewHandler from './ForcedTransactionReviewHandler';
import hideKeyboardOnSwipe from './hideKeyboardOnSwipe';
import KeyboardShortcutsHandler from './KeyboardShortcutsHandler';
import {ShareModalStackNavigator} from './ModalStackNavigators';
import FeatureTrainingModalNavigator from './Navigators/FeatureTrainingModalNavigator';
import MigratedUserWelcomeModalNavigator from './Navigators/MigratedUserWelcomeModalNavigator';
import MultifactorAuthenticationModalNavigator from './Navigators/MultifactorAuthenticationModalNavigator';
import OnboardingModalNavigator from './Navigators/OnboardingModalNavigator';
import SubmitPlanWelcomeModalNavigator from './Navigators/SubmitPlanWelcomeModalNavigator';
import TestToolsModalNavigator from './Navigators/TestToolsModalNavigator';
import {loadRightModalNavigator, loadSearchRouterPage} from './searchRouterLazyLoaders';
import SubmitIntentDeeplinkHandler from './SubmitIntentDeeplinkHandler';
import TestDriveDemoNavigator from './TestDriveDemoNavigator';
import useModalCardStyleInterpolator from './useModalCardStyleInterpolator';
import useRootNavigatorScreenOptions from './useRootNavigatorScreenOptions';
import UserStatusHandler from './UserStatusHandler';

const loadTabNavigator = () => require<ReactComponentModule>('./Navigators/TabNavigator').default;

const loadAttachmentModalScreen = () => require<ReactComponentModule>('../../../pages/media/AttachmentModalScreen').default;
const loadValidateLoginPage = () => require<ReactComponentModule>('../../../pages/ValidateLoginPage').default;
const loadLogOutPreviousUserPage = () => require<ReactComponentModule>('../../../pages/LogOutPreviousUserPage').default;
const loadConciergePage = () => require<ReactComponentModule>('../../../pages/ConciergePage').default;
const loadTalkToHumanPage = () => require<ReactComponentModule>('../../../pages/TalkToHumanPage').default;
const loadTrackExpensePage = () => require<ReactComponentModule>('../../../pages/TrackExpensePage').default;
const loadSubmitExpensePage = () => require<ReactComponentModule>('../../../pages/SubmitExpensePage').default;
const loadPreMountBufferPage = () => require<ReactComponentModule>('../../../pages/PreMountBufferPage').default;
const loadWorkspaceJoinUser = () => require<ReactComponentModule>('@pages/workspace/WorkspaceJoinUserPage').default;

const loadDynamicCardAuthenticationPage = () => require<ReactComponentModule>('../../../pages/settings/Subscription/DynamicCardAuthenticationPage').default;

const RootStack = createRootStackNavigator<AuthScreensParamList>();

// We want to delay the re-rendering for components(e.g. ReportActionCompose)
// that depends on modal visibility until Modal is completely closed and its focused
// When modal screen is focused, update modal visibility in Onyx
// https://reactnavigation.org/docs/navigation-events/
const modalScreenListeners = {
    focus: () => {
        Modal.setModalScreenVisibility(true);
    },
    blur: () => {
        Modal.setModalScreenVisibility(false);
    },
    beforeRemove: () => {
        Modal.setModalScreenVisibility(false);
        Modal.willAlertModalBecomeVisible(false);
    },
};

const fullScreenListeners = {
    focus: () => {
        setFullscreenVisibility(true);
    },
    beforeRemove: () => {
        setFullscreenVisibility(false);
    },
};

// Extended modal screen listeners with additional cancellation of pending requests
const modalScreenListenersWithCancelSearch = {
    ...modalScreenListeners,
    beforeRemove: () => {
        modalScreenListeners.beforeRemove();
        HttpUtils.cancelPendingRequests(READ_COMMANDS.SEARCH_FOR_REPORTS);
    },
};

function AuthScreens() {
    const theme = useTheme();
    const themeStyles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const rootNavigatorScreenOptions = useRootNavigatorScreenOptions();
    const modalCardStyleInterpolator = useModalCardStyleInterpolator();
    const {isVisitingSecureLink} = useOnboardingFlowRouter();
    useGPSTripStateChecker();
    useGPSInProgressModal();

    useEffect(() => {
        NavBarManager.setButtonStyle(theme.navigationBarButtonsStyle);

        return () => {
            NavBarManager.setButtonStyle(CONST.NAVIGATION_BAR_BUTTONS_STYLE.LIGHT);
        };
    }, [theme]);

    // Dynamic options for TAB_NAVIGATOR: supports entering animation for pushed instances
    const getTabNavigatorOptions = ({route}: {route: RouteProp<AuthScreensParamList>}) => {
        if (!shouldUseNarrowLayout) {
            return rootNavigatorScreenOptions.fullScreenTabPage;
        }

        const animationEnabled = screensWithEnteringAnimation.has(route.key);
        return {
            ...rootNavigatorScreenOptions.fullScreenTabPage,
            animation: animationEnabled ? Animations.SLIDE_FROM_RIGHT : Animations.NONE,
            gestureEnabled: animationEnabled,
            web: {
                ...rootNavigatorScreenOptions.fullScreenTabPage.web,
                cardStyleInterpolator: (props: StackCardInterpolationProps) => modalCardStyleInterpolator({props, enter: animationEnabled ? {kind: 'slide-from-width'} : {kind: 'none'}}),
            },
        };
    };

    return (
        <PersonalDetailsByLoginProvider>
            <AuthScreensInitHandler />
            <SearchRouterWarmup />
            <SubmitIntentDeeplinkHandler />
            <ForcedTransactionReviewHandler />
            <UserStatusHandler />
            <SupportalPermissionDeniedModal />
            <ExportDownloadStatusManager />
            <BulkActionStatusManager />
            <DelegatorConnectGuard>
                <ComposeProviders
                    components={[
                        AttachmentModalContextProvider,
                        PlaybackContextProvider,
                        VolumeContextProvider,
                        VideoPopoverMenuContextProvider,
                        FullScreenContextProvider,
                        SearchRouterContextProvider,
                        ProductTrainingContextProvider,
                        TravelCVVContextProvider,
                        KYCWallContextProvider,
                        WideRHPContextProvider,
                        KeyboardDismissibleFlatListContextProvider,
                        SidebarOrderedReportsContextProvider,
                        SearchContextProvider,
                        LockedAccountModalProvider,
                        DelegateNoAccessModalProvider,
                        MultifactorAuthenticationContextProviders,
                    ]}
                >
                    <KeyboardShortcutsHandler />
                    <RootStack.Navigator persistentScreens={[NAVIGATORS.TAB_NAVIGATOR, NAVIGATORS.RIGHT_MODAL_NAVIGATOR]}>
                        {/* TAB_NAVIGATOR (containing Home and Workspaces) has to be the first navigator in auth screens. */}
                        <RootStack.Screen
                            name={NAVIGATORS.TAB_NAVIGATOR}
                            options={getTabNavigatorOptions}
                            getComponent={loadTabNavigator}
                        />
                        <RootStack.Screen
                            name={SCREENS.VALIDATE_LOGIN}
                            options={{
                                ...rootNavigatorScreenOptions.fullScreen,
                                headerShown: false,
                                title: 'New Expensify',
                            }}
                            listeners={fullScreenListeners}
                            getComponent={loadValidateLoginPage}
                        />
                        <RootStack.Screen
                            name={SCREENS.TRANSITION_BETWEEN_APPS}
                            options={defaultScreenOptions}
                            getComponent={loadLogOutPreviousUserPage}
                        />
                        <RootStack.Screen
                            name={SCREENS.CONCIERGE}
                            options={defaultScreenOptions}
                            getComponent={loadConciergePage}
                        />
                        <RootStack.Screen
                            name={SCREENS.TALK_TO_HUMAN}
                            options={defaultScreenOptions}
                            getComponent={loadTalkToHumanPage}
                        />
                        <RootStack.Screen
                            name={SCREENS.TRACK_EXPENSE}
                            options={defaultScreenOptions}
                            getComponent={loadTrackExpensePage}
                        />
                        <RootStack.Screen
                            name={SCREENS.SUBMIT_EXPENSE}
                            options={defaultScreenOptions}
                            getComponent={loadSubmitExpensePage}
                        />
                        {/* Internal placeholder screen, not reachable via a URL/deep link. animation: none so it
                            appears and disappears instantly instead of sliding in. */}
                        <RootStack.Screen
                            name={SCREENS.PRE_MOUNT_BUFFER}
                            options={{...defaultScreenOptions, animation: 'none'}}
                            getComponent={loadPreMountBufferPage}
                        />
                        <RootStack.Screen
                            name={SCREENS.REPORT_ATTACHMENTS}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.REPORT_ADD_ATTACHMENT}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.REPORT_AVATAR}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.DYNAMIC_PROFILE_AVATAR}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.WORKSPACE_AVATAR}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.WORKSPACE_DOCUMENT}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.BILLING_RECEIPT}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.TRANSACTION_RECEIPT}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.MONEY_REQUEST.ODOMETER_PREVIEW}
                            options={attachmentModalScreenOptions}
                            getComponent={loadAttachmentModalScreen}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={SCREENS.SEARCH_ROUTER.ROOT}
                            options={{
                                ...hideKeyboardOnSwipe,
                                animation: Animations.SLIDE_FROM_RIGHT,
                                headerShown: false,
                            }}
                            getComponent={loadSearchRouterPage}
                            listeners={modalScreenListenersWithCancelSearch}
                        />
                        <RootStack.Screen
                            name={SCREENS.NOT_FOUND}
                            options={rootNavigatorScreenOptions.fullScreen}
                            component={NotFoundPage}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                            options={rootNavigatorScreenOptions.rightModalNavigator}
                            getComponent={loadRightModalNavigator}
                            listeners={modalScreenListenersWithCancelSearch}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.SHARE_MODAL_NAVIGATOR}
                            options={{
                                ...rootNavigatorScreenOptions.fullScreen,
                                gestureEnabled: true,
                            }}
                            component={ShareModalStackNavigator}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.MIGRATED_USER_MODAL_NAVIGATOR}
                            options={rootNavigatorScreenOptions.centeredModalNavigator}
                            component={MigratedUserWelcomeModalNavigator}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.SUBMIT_PLAN_MODAL_NAVIGATOR}
                            options={rootNavigatorScreenOptions.centeredModalNavigator}
                            component={SubmitPlanWelcomeModalNavigator}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.TEST_DRIVE_DEMO_NAVIGATOR}
                            options={rootNavigatorScreenOptions.basicModalNavigator}
                            component={TestDriveDemoNavigator}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.FEATURE_TRAINING_MODAL_NAVIGATOR}
                            options={rootNavigatorScreenOptions.centeredModalNavigator}
                            component={FeatureTrainingModalNavigator}
                            listeners={modalScreenListeners}
                        />
                        {/*
                         * Always registered, like the other modal navigators below, so entering onboarding never toggles this
                         * screen in and out of the RootStack mid-session (which resets the navigator's state to its initial
                         * route). OnboardingGuard and useOnboardingFlowRouter gate whether/when a user actually lands here.
                         * Also registered in copilot sessions, since changing root screens on a switch breaks browser back.
                         */}
                        {!isVisitingSecureLink && (
                            <RootStack.Screen
                                name={NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR}
                                options={{...rootNavigatorScreenOptions.onboardingModalNavigator, gestureEnabled: false}}
                                component={OnboardingModalNavigator}
                                listeners={{
                                    focus: () => {
                                        Modal.setDisableDismissOnEscape(true);
                                    },
                                }}
                            />
                        )}
                        <RootStack.Screen
                            name={SCREENS.WORKSPACE_JOIN_USER}
                            options={{
                                headerShown: false,
                            }}
                            listeners={modalScreenListeners}
                            getComponent={loadWorkspaceJoinUser}
                        />
                        <RootStack.Screen
                            name={SCREENS.CONNECTION_COMPLETE}
                            options={rootNavigatorScreenOptions.fullScreen}
                            component={ConnectionCompletePage}
                        />
                        <RootStack.Screen
                            name={SCREENS.BANK_CONNECTION_COMPLETE}
                            options={rootNavigatorScreenOptions.fullScreen}
                            component={ConnectionCompletePage}
                        />
                        <RootStack.Screen
                            name={SCREENS.DYNAMIC_CARD_AUTHENTICATION}
                            options={rootNavigatorScreenOptions.centeredModalNavigator}
                            getComponent={loadDynamicCardAuthenticationPage}
                            listeners={modalScreenListeners}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.TEST_TOOLS_MODAL_NAVIGATOR}
                            options={{
                                ...rootNavigatorScreenOptions.basicModalNavigator,
                                native: {
                                    contentStyle: {
                                        ...StyleUtils.getBackgroundColorWithOpacityStyle(theme.overlay, 0.72),
                                    },
                                    animation: InternalPlatformAnimations.FADE,
                                },
                                web: {
                                    cardStyle: {
                                        ...StyleUtils.getBackgroundColorWithOpacityStyle(theme.overlay, 0.72),
                                    },
                                    animation: InternalPlatformAnimations.FADE,
                                },
                            }}
                            component={TestToolsModalNavigator}
                            listeners={modalScreenListeners}
                        />
                    </RootStack.Navigator>
                    <SplashScreenHider />
                    <RequireTwoFactorAuthenticationOverlay />
                    <View
                        pointerEvents="box-none"
                        style={[StyleSheet.absoluteFill, themeStyles.twoFARequiredTestToolsHost]}
                    >
                        <PortalHost name={REQUIRE_2FA_ABOVE_PORTAL_HOST} />
                    </View>
                    <MultifactorAuthenticationModalNavigator />
                    <SearchRouterModal />
                    <OpenAppFailureModal />
                    <EnableGlobalReimbursementsPayModal />
                    <WiseQuoteRequiredPayModal />
                    <MembersNeedCategoryModal />
                    <MembersNeedTagModal />
                    <PriorityModeController />
                </ComposeProviders>
            </DelegatorConnectGuard>
        </PersonalDetailsByLoginProvider>
    );
}

export default AuthScreens;
