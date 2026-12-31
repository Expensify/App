import {render} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useRepairExperienceCookie from '@hooks/useRepairExperienceCookie';

import {init as activeClientManagerInit, isClientTheLeader, isReady} from '@libs/ActiveClientManager';
import {isQAServerActive} from '@libs/ApiUtils';
import {isSharedProductHost} from '@libs/ExperienceCookie';
import AuthScreensInitHandler from '@libs/Navigation/AppNavigator/AuthScreensInitHandler';
import getCurrentUrl from '@libs/Navigation/currentUrl';
import OnboardingGuard from '@libs/Navigation/guards/OnboardingGuard';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import Pusher from '@libs/Pusher';
import {Scheduler} from '@libs/Scheduler';
import {didUserLogInDuringSession, isLoggingInAsNewUser} from '@libs/SessionUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';

import {openApp, openAppOnceOnline, reconnectApp} from '@userActions/App';
import {signOutAndRedirectToSignIn} from '@userActions/Session';
import {subscribeToUserEvents} from '@userActions/User';
import {canDecideOnboarding, isWaitingForRequiredOpenApp, resetAppDataSync} from '@userActions/Welcome/AppDataSync';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const TEST_ACCOUNT_ID = 1;
const QA_APP_KEY = 'qa-app-key';

jest.mock('@libs/ApiUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ApiUtils'),
    isQAServerActive: jest.fn(() => false),
}));

jest.mock('@libs/Pusher', () => ({
    __esModule: true,
    default: {
        init: jest.fn(() => Promise.resolve()),
    },
}));

jest.mock('@libs/PusherConnectionManager', () => ({
    __esModule: true,
    default: {
        init: jest.fn(),
    },
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        isActiveRoute: jest.fn(() => false),
        navigate: jest.fn(),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        getFocusedReportId: jest.fn(() => undefined),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        setNavigationActionToMicrotaskQueue: jest.fn(() => Promise.resolve()),
    },
}));

jest.mock('@libs/Navigation/currentUrl', () => ({
    __esModule: true,
    default: jest.fn(() => ''),
}));

jest.mock('@libs/SessionUtils', () => ({
    isLoggingInAsNewUser: jest.fn(() => false),
    isLoggingInAsDelegate: jest.fn(() => false),
    didUserLogInDuringSession: jest.fn(() => false),
}));

jest.mock('@libs/ActiveClientManager', () => ({
    isClientTheLeader: jest.fn(() => true),
    init: jest.fn(),
    getLogTab: jest.fn(),
    isReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@userActions/App', () => ({
    openApp: jest.fn(),
    openAppOnceOnline: jest.fn(),
    reconnectApp: jest.fn(),
    setLocale: jest.fn(),
}));

jest.mock('@userActions/Policy/CreateWorkspaceFlow', () => ({
    setUpPoliciesAndNavigate: jest.fn(),
}));

jest.mock('@userActions/Download', () => ({
    clearDownloads: jest.fn(),
}));

jest.mock('@userActions/Report', () => ({
    openReport: jest.fn(),
    clearExpiredOpenReportResults: jest.fn(),
}));

jest.mock('@userActions/Session', () => ({
    signOutAndRedirectToSignIn: jest.fn(),
    cleanupSession: jest.fn(),
    isDelegateSession: jest.fn(() => false),
}));

jest.mock('@userActions/User', () => ({
    subscribeToUserEvents: jest.fn(),
}));

jest.mock('@libs/telemetry/activeSpans', () => ({
    startSpan: jest.fn(),
    endSpan: jest.fn(),
    getSpan: jest.fn(),
    cancelSpan: jest.fn(),
}));

jest.mock('@components/InitialURLContextProvider', () => ({
    useInitialURLState: () => ({initialURL: null, isAuthenticatedAtStartup: false}),
    useInitialURLActions: () => ({setIsAuthenticatedAtStartup: jest.fn()}),
}));

jest.mock('@selectors/Onboarding', () => ({
    ...jest.requireActual<Record<string, unknown>>('@selectors/Onboarding'),
    hasSeenTourSelector: () => false,
}));

jest.mock('@libs/ExperienceCookie', () => ({
    isSharedProductHost: jest.fn(),
}));

jest.mock('@hooks/useRepairExperienceCookie', () => jest.fn());

jest.mock('@src/components/ConfirmedRoute.tsx');

const mockedPusherInit = jest.mocked(Pusher.init);
const mockedGetCurrentUrl = jest.mocked(getCurrentUrl);
const mockedIsActiveRoute = jest.mocked(Navigation.isActiveRoute);
const mockedIsLoggingInAsNewUser = jest.mocked(isLoggingInAsNewUser);
const mockedDidUserLogInDuringSession = jest.mocked(didUserLogInDuringSession);
const mockedIsClientTheLeader = jest.mocked(isClientTheLeader);
const mockedIsReady = jest.mocked(isReady);
const mockedSubscribeToUserEvents = jest.mocked(subscribeToUserEvents);
const mockedIsQAServerActive = jest.mocked(isQAServerActive);
const mockedIsSharedProductHost = jest.mocked(isSharedProductHost);
const mockedUseRepairExperienceCookie = jest.mocked(useRepairExperienceCookie);

/** Whether the onboarding guard would send the user to onboarding from Home, with the app no longer loading */
function doesGuardOpenOnboarding(isSupportalSession = false) {
    const homeState: NavigationState = {key: 'root', index: 0, routeNames: [SCREENS.HOME], routes: [{key: 'home', name: SCREENS.HOME}], stale: false, type: 'root'};
    const context = {isAuthenticated: true, isLoading: false, currentUrl: '', isSupportalSession, isDelegateSession: false};
    return OnboardingGuard.evaluate(homeState, {type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE, payload: {name: SCREENS.HOME}}, context).type === 'REDIRECT';
}

function renderAuthScreensInitHandler() {
    return render(
        <LocaleContextProvider>
            <View>
                <AuthScreensInitHandler />
            </View>
        </LocaleContextProvider>,
    );
}

describe('AuthScreensInitHandler', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        resetAppDataSync();
        jest.clearAllMocks();
        mockedPusherInit.mockReturnValue(Promise.resolve());
        mockedGetCurrentUrl.mockReturnValue('');
        mockedIsLoggingInAsNewUser.mockReturnValue(false);
        mockedDidUserLogInDuringSession.mockReturnValue(false);
        mockedIsClientTheLeader.mockReturnValue(true);
        mockedIsReady.mockReturnValue(Promise.resolve());
        mockedIsActiveRoute.mockReturnValue(false);
        mockedIsQAServerActive.mockReturnValue(false);
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([true, false])('runs the experience cookie repair only on the shared product host (isSharedProductHost: %s)', async (isSharedHost) => {
        // Given the app runs on a host that does or does not use the experience cookie
        mockedIsSharedProductHost.mockReturnValue(isSharedHost);

        // When the handler mounts
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then the repair hook runs only on the host that uses the cookie
        expect(mockedUseRepairExperienceCookie.mock.calls.length > 0).toBe(isSharedHost);
    });

    it('calls subscribeToUserEvents with a getter function on mount', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        expect(mockedPusherInit).toHaveBeenCalled();
        expect(subscribeToUserEvents).toHaveBeenCalledWith(TEST_ACCOUNT_ID, 'test@test.com', expect.any(Function), expect.any(Function), expect.any(Function));
    });

    it('calls subscribeToUserEvents from sign-in modal effect when SIGN_IN_MODAL is active', async () => {
        mockedIsActiveRoute.mockReturnValue(true);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Both mount effect AND sign-in modal effect fire → 2 calls
        expect(subscribeToUserEvents).toHaveBeenCalledTimes(2);
        expect(subscribeToUserEvents).toHaveBeenCalledWith(TEST_ACCOUNT_ID, 'test@test.com', expect.any(Function), expect.any(Function), expect.any(Function));
    });

    it('getter passed to subscribeToUserEvents returns report attributes when available', async () => {
        // A policy room is named after its stored reportName
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}testReport`, {
            reportID: 'testReport',
            reportName: 'Test Report',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
        });
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        const firstCallArgs = mockedSubscribeToUserEvents.mock.calls.at(0);
        if (!firstCallArgs) {
            throw new Error('Expected subscribeToUserEvents to be called');
        }
        const getter = firstCallArgs[4];
        if (!getter) {
            throw new Error('Expected report attributes getter to be provided');
        }
        expect(getter()?.testReport?.reportName).toBe('Test Report');
    });

    it('getter passed to subscribeToUserEvents returns no attributes when no reports are loaded yet', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        // Intentionally do not load any report
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        const firstCallArgs = mockedSubscribeToUserEvents.mock.calls.at(0);
        if (!firstCallArgs) {
            throw new Error('Expected subscribeToUserEvents to be called');
        }
        const getter = firstCallArgs[4];
        if (!getter) {
            throw new Error('Expected report attributes getter to be provided');
        }
        expect(getter()).toEqual({});
    });

    it.each([
        ['production', false, CONFIG.PUSHER.APP_KEY],
        ['QA', true, QA_APP_KEY],
    ])('opens the Pusher socket with the %s app key', async (_server, isQAActive, expectedAppKey) => {
        // PUSHER_QA_APP_KEY is empty in this environment, so give it a value the QA case can pick up.
        jest.replaceProperty(CONFIG.PUSHER, 'QA_APP_KEY', QA_APP_KEY);
        mockedIsQAServerActive.mockReturnValue(isQAActive);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        expect(mockedPusherInit).toHaveBeenCalledWith({appKey: expectedAppKey, cluster: CONFIG.PUSHER.CLUSTER});
    });

    it('skips Pusher init when the active server has no app key configured', async () => {
        mockedIsQAServerActive.mockReturnValue(true);
        jest.replaceProperty(CONFIG.PUSHER, 'QA_APP_KEY', '');

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        expect(mockedPusherInit).not.toHaveBeenCalled();
        expect(mockedSubscribeToUserEvents).not.toHaveBeenCalled();
    });

    it('signs out when logging in as a new user via a supportal transition', async () => {
        // Given a signed-in account and a supportal transition link for another account
        mockedGetCurrentUrl.mockReturnValue(`https://new.expensify.com/${ROUTES.TRANSITION_BETWEEN_APPS}?authTokenType=${CONST.AUTH_TOKEN_TYPES.SUPPORT}`);
        mockedIsLoggingInAsNewUser.mockReturnValue(true);
        const credentials = {login: 'test@test.com', autoGeneratedLogin: 'autoLogin', autoGeneratedPassword: 'autoPassword'};
        const stashedSession = {authToken: 'agentAuthToken', email: 'agent@expensify.com', accountID: 2};
        const stashedCredentials = {login: 'agent@expensify.com', autoGeneratedLogin: 'agentAutoLogin', autoGeneratedPassword: 'agentAutoPassword'};

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.multiSet({[ONYXKEYS.CREDENTIALS]: credentials, [ONYXKEYS.STASHED_SESSION]: stashedSession, [ONYXKEYS.STASHED_CREDENTIALS]: stashedCredentials});
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then the current account is signed out right away, because a supportal link does not ask to switch accounts,
        // and its credentials and any stashed account are passed along so the right account is restored after the supportal session
        expect(signOutAndRedirectToSignIn).toHaveBeenCalledWith(
            expect.objectContaining({accountID: TEST_ACCOUNT_ID, email: 'test@test.com'}),
            credentials,
            stashedSession,
            stashedCredentials,
            {
                shouldStashSession: true,
                signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER,
                shouldEndClassicBrowserSession: false,
            },
        );
    });

    it('does not sign out for a non-supportal transition', async () => {
        // Given a signed-in account and a transition link for another account
        mockedGetCurrentUrl.mockReturnValue(`https://new.expensify.com/${ROUTES.TRANSITION_BETWEEN_APPS}`);
        mockedIsLoggingInAsNewUser.mockReturnValue(true);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then the current account stays signed in, because LogOutPreviousUserPage asks before it switches accounts
        expect(signOutAndRedirectToSignIn).not.toHaveBeenCalled();
    });

    it('calls openApp when didUserLogInDuringSession returns true', async () => {
        mockedDidUserLogInDuringSession.mockReturnValue(true);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        expect(openApp).toHaveBeenCalled();
    });

    it('cancels the startup network span when the user signed in during this session', async () => {
        // Given a user who signed in after the app launched
        mockedDidUserLogInDuringSession.mockReturnValue(true);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        // When the signed-in screens initialize and send OpenApp
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then the startup network span is canceled, because OpenApp would otherwise end it with the time the user spent signing in
        expect(cancelSpan).toHaveBeenCalledWith(CONST.TELEMETRY.SPAN_APP_STARTUP_NETWORK_REQUEST);
        expect(openApp).toHaveBeenCalled();
    });

    it('keeps the startup network span when a signed-in user reopens the app', async () => {
        // Given a user who was already signed in when the app launched
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        // When the signed-in screens initialize and send ReconnectApp
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then the span is left for ReconnectApp to end, because this launch measures real startup time
        expect(reconnectApp).toHaveBeenCalled();
        expect(cancelSpan).not.toHaveBeenCalledWith(CONST.TELEMETRY.SPAN_APP_STARTUP_NETWORK_REQUEST);
    });

    it('calls openAppOnceOnline on reopen when the account has not finished onboarding and has no workspace yet', async () => {
        // Given a reopened app for an account that skipped onboarding and has no workspace in its cache, like a user invited to a workspace after closing the app
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await Onyx.set(ONYXKEYS.HAS_NON_PERSONAL_POLICY, false);
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then OpenApp is sent instead of ReconnectApp, because only OpenApp returns hasNonPersonalPolicy, which decides whether onboarding opens
        expect(openAppOnceOnline).toHaveBeenCalled();
        expect(reconnectApp).not.toHaveBeenCalled();
        expect(isWaitingForRequiredOpenApp()).toBe(true);
        expect(canDecideOnboarding()).toBe(false);

        // And once OpenApp succeeds without an invite, the guard sends this account to onboarding, which shows the guard check below can fail
        // App actions are mocked here, so the fresh app data flag that a successful OpenApp also raises is set directly
        await Onyx.multiSet({[ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID]: 'success', [ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA]: true});
        await waitForBatchedUpdates();
        expect(canDecideOnboarding()).toBe(true);
        expect(doesGuardOpenOnboarding()).toBe(true);
    });

    it('calls reconnectApp on reopen when the account already belongs to a workspace', async () => {
        // Given a reopened app for an account that has not finished onboarding but already has a workspace in its cache
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await Onyx.set(ONYXKEYS.HAS_NON_PERSONAL_POLICY, true);
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then the lighter ReconnectApp is kept, because onboarding is already skipped for workspace members
        expect(reconnectApp).toHaveBeenCalled();
        expect(openApp).not.toHaveBeenCalled();
        expect(openAppOnceOnline).not.toHaveBeenCalled();
        expect(isWaitingForRequiredOpenApp()).toBe(false);
        // And onboarding is decided right away from the cached data, which is only safe because the guard also skips onboarding for this account
        expect(canDecideOnboarding()).toBe(true);
        expect(doesGuardOpenOnboarding()).toBe(false);
    });

    it('calls reconnectApp on reopen when the account was invited to NewDot', async () => {
        // Given a reopened app for an invited account that has not finished onboarding and has no workspace in its cache
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await Onyx.set(ONYXKEYS.HAS_NON_PERSONAL_POLICY, false);
        await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {inviteType: CONST.ONBOARDING_INVITE_TYPES.WORKSPACE});
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then ReconnectApp is kept, because invited accounts skip onboarding and don't need OpenApp to decide it
        expect(reconnectApp).toHaveBeenCalled();
        expect(openApp).not.toHaveBeenCalled();
        expect(openAppOnceOnline).not.toHaveBeenCalled();
        expect(isWaitingForRequiredOpenApp()).toBe(false);
        // And onboarding is decided right away from the cached data, which is only safe because the guard also skips onboarding for this account
        expect(canDecideOnboarding()).toBe(true);
        expect(doesGuardOpenOnboarding()).toBe(false);
    });

    it('calls reconnectApp on reopen when the account was migrated from OldDot', async () => {
        // Given a reopened app for a migrated account that has not finished onboarding and has no workspace in its cache
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await Onyx.set(ONYXKEYS.HAS_NON_PERSONAL_POLICY, false);
        await Onyx.set(ONYXKEYS.NVP_TRY_NEW_DOT, {nudgeMigration: {timestamp: new Date('2026-01-01').toISOString()}});
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then ReconnectApp is kept, because migrated accounts skip onboarding, so a full OpenApp on every launch would be wasted
        expect(reconnectApp).toHaveBeenCalled();
        expect(openApp).not.toHaveBeenCalled();
        expect(openAppOnceOnline).not.toHaveBeenCalled();
        expect(isWaitingForRequiredOpenApp()).toBe(false);
        // And onboarding is decided right away from the cached data, which is only safe because the guard also skips onboarding for this account
        expect(canDecideOnboarding()).toBe(true);
        expect(doesGuardOpenOnboarding()).toBe(false);
    });

    it('calls reconnectApp on reopen when the account has finished onboarding', async () => {
        // Given a reopened app for an account that has already finished onboarding and has no workspace
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then ReconnectApp is kept, because onboarding can no longer open for this account
        expect(reconnectApp).toHaveBeenCalled();
        expect(openApp).not.toHaveBeenCalled();
        expect(openAppOnceOnline).not.toHaveBeenCalled();
        expect(isWaitingForRequiredOpenApp()).toBe(false);
        // And onboarding is decided right away from the cached data, which is only safe because the guard also skips onboarding for this account
        expect(canDecideOnboarding()).toBe(true);
        expect(doesGuardOpenOnboarding()).toBe(false);
    });

    it.each([
        {
            sessionType: 'a test build with SKIP_ONBOARDING',
            setUp: async () => {
                jest.replaceProperty(CONFIG, 'SKIP_ONBOARDING', true);
                await waitForBatchedUpdates();
            },
            isSupportalSession: false,
        },
        {
            sessionType: 'a supportal session',
            setUp: async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
            },
            isSupportalSession: true,
        },
        {
            sessionType: 'a copilot session',
            setUp: async () => {
                await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@test.com'}});
            },
            isSupportalSession: false,
        },
        {
            sessionType: 'a single NewDot entry from OldDot',
            setUp: async () => {
                await Onyx.merge(ONYXKEYS.HYBRID_APP, {isSingleNewDotEntry: true});
            },
            isSupportalSession: false,
        },
    ])('calls reconnectApp on reopen in $sessionType', async ({setUp, isSupportalSession}) => {
        // Given a reopened app for an account that has not finished onboarding and has no workspace, in a session that never shows onboarding
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await Onyx.set(ONYXKEYS.HAS_NON_PERSONAL_POLICY, false);
        await setUp();
        await waitForBatchedUpdates();

        // When the signed-in screens initialize
        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        // Then ReconnectApp is kept, because the guard skips onboarding for this session, so a full OpenApp on every launch would be wasted
        expect(reconnectApp).toHaveBeenCalled();
        expect(openApp).not.toHaveBeenCalled();
        expect(openAppOnceOnline).not.toHaveBeenCalled();
        expect(isWaitingForRequiredOpenApp()).toBe(false);
        // And onboarding is decided right away from the cached data, which is only safe because the guard also skips onboarding for this session
        expect(canDecideOnboarding()).toBe(true);
        expect(doesGuardOpenOnboarding(isSupportalSession)).toBe(false);
    });

    it('reinitializes ActiveClientManager when not leader and transitioning', async () => {
        mockedGetCurrentUrl.mockReturnValue(`https://new.expensify.com/${ROUTES.TRANSITION_BETWEEN_APPS}`);
        mockedIsClientTheLeader.mockReturnValue(false);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_ACCOUNT_ID, email: 'test@test.com'});
        await waitForBatchedUpdates();

        renderAuthScreensInitHandler();
        await waitForBatchedUpdatesWithAct();

        expect(activeClientManagerInit).toHaveBeenCalled();
    });

    describe('tab preloads', () => {
        const firstTabNavigator = {
            key: 'first-tab-navigator',
            name: NAVIGATORS.TAB_NAVIGATOR,
            state: {
                key: 'tab-1',
                index: 0,
                routes: [
                    {key: 'home-1', name: SCREENS.HOME},
                    {key: 'reports-1', name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, state: {index: 0, routes: [{name: SCREENS.INBOX}]}},
                    {key: 'search-1', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {index: 0, routes: [{name: SCREENS.SEARCH.ROOT}]}},
                ],
            },
        };

        function buildPushedTabNavigator(focusedTabName: string, focusedScreenName: string) {
            const routes = [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, NAVIGATORS.WORKSPACE_NAVIGATOR].map((name) => ({
                key: `${name}-2`,
                name,
                ...(name === focusedTabName ? {state: {index: 0, routes: [{name: focusedScreenName}]}} : {}),
            }));
            return {key: 'pushed-tab-navigator', name: NAVIGATORS.TAB_NAVIGATOR, state: {key: 'tab-2', index: routes.findIndex(({name}) => name === focusedTabName), routes}};
        }

        async function getPreloadedTabs(pushedTabNavigator: ReturnType<typeof buildPushedTabNavigator>) {
            const routes = [firstTabNavigator, pushedTabNavigator];
            const rootState = {key: 'root', index: 1, routeNames: [NAVIGATORS.TAB_NAVIGATOR], routes, stale: false as const, type: 'stack'};
            const dispatch = jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});
            jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
            jest.spyOn(navigationRef, 'getRootState').mockReturnValue(rootState);
            jest.spyOn(Scheduler, 'scheduleWhenIdle').mockImplementation((callback) => {
                callback();
                return {cancel: jest.fn()};
            });
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);

            renderAuthScreensInitHandler();
            await waitForBatchedUpdatesWithAct();

            return dispatch.mock.calls.flatMap(([action]) => (typeof action === 'object' && action.type === CONST.NAVIGATION.ACTION_TYPE.PRELOAD ? [[action.target, action.payload]] : []));
        }

        it('preloads no tab while a report covers the tab bar of a pushed tab navigator', async () => {
            // Given a report opened from Home, which pushed a second tab navigator with the report over its tab bar
            const pushedTabNavigator = buildPushedTabNavigator(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, SCREENS.REPORT);

            // When the app is loaded and idle
            const preloadedTabs = await getPreloadedTabs(pushedTabNavigator);

            // Then nothing is preloaded, because going back removes that navigator and the work would be wasted
            expect(preloadedTabs).toEqual([]);
        });

        it.each([
            // The page comes with its own tab navigator, which covers the one the preloads were scheduled for.
            ["a workspace's members page", [firstTabNavigator], [firstTabNavigator, buildPushedTabNavigator(NAVIGATORS.WORKSPACE_NAVIGATOR, SCREENS.WORKSPACE.MEMBERS)]],
            // The expense opens over the same pushed tab navigator, so only what is on top of it changes.
            [
                'an expense',
                [firstTabNavigator, buildPushedTabNavigator(NAVIGATORS.WORKSPACE_NAVIGATOR, SCREENS.WORKSPACE.INITIAL)],
                [
                    firstTabNavigator,
                    buildPushedTabNavigator(NAVIGATORS.WORKSPACE_NAVIGATOR, SCREENS.WORKSPACE.INITIAL),
                    {key: 'expense', name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, state: undefined},
                ],
            ],
        ])('preloads no tab when %s is opened right before the idle preloads run', async (_page, routesBefore, routesAfter) => {
            // Given the app on a tab navigator whose tab bar shows, with the Inbox and Spend preloads waiting for the app to be idle
            const buildRootState = (routes: typeof routesAfter | typeof routesBefore) => ({
                key: 'root',
                index: routes.length - 1,
                routeNames: [NAVIGATORS.TAB_NAVIGATOR, NAVIGATORS.RIGHT_MODAL_NAVIGATOR],
                routes,
                stale: false as const,
                type: 'stack',
            });
            const idleCallbacks: Array<() => void> = [];
            const dispatch = jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});
            jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
            const getRootState = jest.spyOn(navigationRef, 'getRootState').mockReturnValue(buildRootState(routesBefore));
            jest.spyOn(Scheduler, 'scheduleWhenIdle').mockImplementation((callback) => {
                idleCallbacks.push(callback);
                return {cancel: jest.fn()};
            });
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
            renderAuthScreensInitHandler();
            await waitForBatchedUpdatesWithAct();
            expect(idleCallbacks.length).toBeGreaterThanOrEqual(2);

            // When the page opens and the waiting preloads run before the handler learns about it
            getRootState.mockReturnValue(buildRootState(routesAfter));
            for (const runIdleCallback of idleCallbacks) {
                runIdleCallback();
            }

            // Then they do nothing, because the page covers the tab bar and the user can't reach those tabs
            expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({type: CONST.NAVIGATION.ACTION_TYPE.PRELOAD}));
        });

        it("preloads Inbox and Spend in a pushed tab navigator that shows a workspace's main page", async () => {
            // Given a workspace opened from Home, whose main page shows the tab bar of the second tab navigator
            const pushedTabNavigator = buildPushedTabNavigator(NAVIGATORS.WORKSPACE_NAVIGATOR, SCREENS.WORKSPACE.INITIAL);

            // When the app is loaded and idle
            const preloadedTabs = await getPreloadedTabs(pushedTabNavigator);

            // Then both are preloaded there, because the user can open them from that tab bar right away
            expect(preloadedTabs).toHaveLength(2);
            expect(preloadedTabs).toEqual(
                expect.arrayContaining([
                    ['tab-2', expect.objectContaining({name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR})],
                    ['tab-2', expect.objectContaining({name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR})],
                ]),
            );
        });
    });
});
