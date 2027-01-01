/*  eslint-disable rulesdir/no-multiple-api-calls */
// cspell:ignore SOMESECRETKEY
import {afterEach, beforeEach, jest, test} from '@jest/globals';

import {KEYS_TO_PRESERVE, openApp, reconnectApp} from '@libs/actions/App';
import * as AppActions from '@libs/actions/App';
import clearOnyxAndSeedFullReconnect from '@libs/actions/clearOnyxAndSeedFullReconnect';
import * as DelegateActions from '@libs/actions/Delegate';
import {clearOnyxStateBeforeImport} from '@libs/actions/ImportOnyxState';
import OnyxUpdateManager from '@libs/actions/OnyxUpdateManager';
import {getAll as getAllPersistedRequests} from '@libs/actions/PersistedRequests';
import {initReconnect} from '@libs/actions/Reconnect';
import * as SignInRedirect from '@libs/actions/SignInRedirect';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import asyncOpenURL from '@libs/asyncOpenURL';
import buildOldDotURL from '@libs/buildOldDotURL';
import {forgetClassicSignOut, noteSignedInSession, openClassicSignOutAfter, preventClassicSignInDuring} from '@libs/ClassicSignIn';
import {clearExperienceCookie, isSharedProductHost} from '@libs/ExperienceCookie';
import FraudProtection from '@libs/FraudProtection';
import getPlatform from '@libs/getPlatform';
import Growl from '@libs/Growl';
import HttpUtils from '@libs/HttpUtils';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import * as NetworkStore from '@libs/Network/NetworkStore';
import * as SequentialQueue from '@libs/Network/SequentialQueue';
import * as NetworkState from '@libs/NetworkState';
import {setHasRadio} from '@libs/NetworkState';
import PushNotification from '@libs/Notification/PushNotification';
import {isRecord} from '@libs/ObjectUtils';
import openExternalLink from '@libs/openExternalLink';
import reauthenticate from '@libs/Reauthentication';

import type * as ClearCloudflareSessionModule from '@userActions/clearCloudflareSession/index.web';
import type * as CloudflareSessionStorageModule from '@userActions/CloudflareSessionStorage/index.web.ts';

import CONFIG from '@src/CONFIG';
import CONST, {FRAUD_PROTECTION_EVENT} from '@src/CONST';
// This lib needs to be imported, but it has nothing to export since all it contains is an Onyx connection
import '@libs/Notification/PushNotification/subscribeToPushNotifications';

import * as SessionUtil from '@src/libs/actions/Session';
import {KEYS_TO_PRESERVE_SUPPORTAL, signOutAndRedirectToSignIn} from '@src/libs/actions/Session';
import * as API from '@src/libs/API';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Account, Credentials, MarketingAttribution, Session} from '@src/types/onyx';
import type {StoredMarketingAttribution} from '@src/types/onyx/MarketingAttribution';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import HybridAppModule from '@expensify/react-native-hybrid-app';
import {CONST as COMMON_CONST} from 'expensify-common';
import {openAuthSessionAsync, WebBrowserResultType} from 'expo-web-browser';
import {clearTokenRefresh, removeAllFromAutoprefetch} from 'react-native-nitro-fetch';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// We are mocking this method so that we can later test to see if it was called and what arguments it was called with.
// We test HttpUtils.xhr() since this means that our API command turned into a network request and isn't only queued.
HttpUtils.xhr = jest.fn<typeof HttpUtils.xhr<never>>();

// Mocked to ensure push notifications are subscribed/unsubscribed as the session changes
jest.mock('@libs/Notification/PushNotification');

// Mocked to check SignOutAndRedirectToSignIn behavior
jest.mock('@libs/asyncOpenURL');

jest.mock('expo-web-browser', () => ({
    ...jest.requireActual<Record<string, unknown>>('expo-web-browser'),
    openAuthSessionAsync: jest.fn(() => Promise.resolve({type: 'success'})),
}));

jest.mock('@libs/buildOldDotURL', () => ({
    __esModule: true,
    default: jest.fn(() => Promise.resolve('mockOldDotURL')),
}));

jest.mock('@libs/openExternalLink', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/getPlatform', () => jest.fn());

// Jest resolves `.native.ts` first, and the native module keeps the Cloudflare session in Onyx. These tests cover web, where it
// lives in localStorage
jest.mock('@userActions/CloudflareSessionStorage', () => jest.requireActual<typeof CloudflareSessionStorageModule>('@userActions/CloudflareSessionStorage/index.web.ts'));

// The sign-out code imports the bare path, which Jest resolves to the native stub that clears nothing
jest.mock('@userActions/clearCloudflareSession', () => jest.requireActual<typeof ClearCloudflareSessionModule>('@userActions/clearCloudflareSession/index.web'));

// Mocked to check that the sign in redirect clears the experience cookie, and to choose the host the sign out runs on
jest.mock('@libs/ExperienceCookie', () => ({
    writeExperienceCookie: jest.fn(),
    clearExperienceCookie: jest.fn(),
    isSharedProductHost: jest.fn(() => false),
}));

jest.mock('@libs/ClassicSignIn', () => ({
    forgetClassicSignOut: jest.fn(),
    noteSignedInSession: jest.fn(),
    openClassicSignOutAfter: jest.fn(),
    preventClassicSignInDuring: jest.fn(),
}));

const mockedGetPlatform = jest.mocked(getPlatform);

type AccountMergeUpdate = Extract<OnyxUpdate<typeof ONYXKEYS.ACCOUNT>, {onyxMethod: typeof Onyx.METHOD.MERGE}>;
type AccountMergeValue = Pick<NonNullable<AccountMergeUpdate['value']>, 'isLoading' | 'errors' | 'twoFactorAuthSecretKey' | 'recoveryCodes'>;
type AccountMergeObjectUpdate = Omit<AccountMergeUpdate, 'value'> & {value: AccountMergeValue};

function isAccountMergeUpdate(value: unknown): value is AccountMergeObjectUpdate {
    if (!isRecord(value) || value.key !== ONYXKEYS.ACCOUNT || value.onyxMethod !== Onyx.METHOD.MERGE || !isRecord(value.value)) {
        return false;
    }

    const {isLoading, errors, twoFactorAuthSecretKey} = value.value;
    return (
        (isLoading === undefined || isLoading === null || typeof isLoading === 'boolean') &&
        (errors === undefined || errors === null || (isRecord(errors) && Object.values(errors).every((error) => error === null || typeof error === 'string'))) &&
        (twoFactorAuthSecretKey === undefined || twoFactorAuthSecretKey === null || typeof twoFactorAuthSecretKey === 'string')
    );
}

Onyx.init({
    keys: ONYXKEYS,
});

OnyxUpdateManager();
initReconnect();
beforeEach(() => {
    setHasRadio(true);
    return Onyx.clear().then(waitForBatchedUpdates);
});

describe('Session', () => {
    it('waits for destination initialization before publishing merge completion', async () => {
        // Given an incomplete source and a response identifying a completed destination.
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        const mergeRequest = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValueOnce({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            authToken: 'destination-token',
            encryptedAuthToken: 'destination-encrypted-token',
            onyxData: [
                {onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.NVP_ONBOARDING, value: {hasCompletedGuidedSetupFlow: true}},
                {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SESSION, value: {accountID: 2}},
            ],
        });
        let resolveOpenApp: () => void = () => {};
        const destinationOpenApp = new Promise<void>((resolve) => {
            resolveOpenApp = resolve;
        });
        const openDestination = jest.spyOn(AppActions, 'openAppWithRefreshID').mockReturnValueOnce({appDataRefreshID: 'destination-app-data', request: destinationOpenApp});

        // When the merge response arrives but destination OpenApp has not finished.
        const merge = SessionUtil.MergeIntoAccountAndLogin('work@example.com', '123456', 1);
        await waitForBatchedUpdates();
        expect(openDestination).toHaveBeenCalledTimes(1);
        expect((await getOnyxValue(ONYXKEYS.NVP_ONBOARDING))?.isMergeAccountStepCompleted).toBeUndefined();
        resolveOpenApp();
        const result = await merge;

        // Then the caller can evaluate final destination eligibility only after initialization, and knows which refresh ID
        // the destination's own OpenApp writes, so a refresh of the source account can't pass for it.
        expect(result).toEqual(expect.objectContaining({didMerge: true, destinationAccountID: 2, appDataRefreshID: 'destination-app-data'}));
        expect((await getOnyxValue(ONYXKEYS.NVP_ONBOARDING))?.isMergeAccountStepCompleted).toBe(true);
        mergeRequest.mockRestore();
        openDestination.mockRestore();
    });

    it('keeps destination initialization pending when connectivity drops after a successful merge', async () => {
        // Given the code succeeds just as connectivity drops, before destination OpenApp can reach the server.
        await TestHelper.signInWithTestUser(1, 'source@example.com');
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        const mergeRequest = jest.spyOn(API, 'makeRequestWithSideEffects').mockImplementationOnce(async () => {
            setHasRadio(false);
            await waitForBatchedUpdates();
            return {jsonCode: CONST.JSON_CODE.SUCCESS, authToken: 'destination-token', encryptedAuthToken: 'destination-encrypted-token'};
        });
        try {
            // When the merge promise resolves despite OpenApp being persisted offline.
            const result = await SessionUtil.MergeIntoAccountAndLogin('work@example.com', '123456', 1);
            await waitForBatchedUpdates();

            // Then the response is not a readiness barrier: source identity and loading remain until reconnect applies destination data.
            expect(result.didMerge).toBe(true);
            expect(getAllPersistedRequests().some((request) => request.command === WRITE_COMMANDS.OPEN_APP)).toBe(true);
            expect((await getOnyxValue(ONYXKEYS.SESSION))?.accountID).toBe(1);
            expect(await getOnyxValue(ONYXKEYS.IS_LOADING_APP)).toBe(true);
            jest.mocked(HttpUtils.xhr).mockResolvedValueOnce({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SESSION, value: {accountID: 2}}],
            });
            setHasRadio(true);
            await waitForBatchedUpdates();
            await waitForBatchedUpdates();
            expect((await getOnyxValue(ONYXKEYS.SESSION))?.accountID).toBe(2);
            expect(await getOnyxValue(ONYXKEYS.IS_LOADING_APP)).toBe(false);
        } finally {
            mergeRequest.mockRestore();
            setHasRadio(true);
            await waitForBatchedUpdates();
        }
    });

    describe('canAnonymousUserAccessRoute', () => {
        test.each(['r/123', '/r/123', ROUTES.SIGN_IN_MODAL, `/${ROUTES.SIGN_IN_MODAL}`, 'attachment/?type=r&reportID=123#preview'])('preserves anonymous access to %s', (route) => {
            // Given a report, sign-in modal, or report attachment route
            // When startup checks anonymous route eligibility
            const canAccess = SessionUtil.canAnonymousUserAccessRoute(route);

            // Then the existing public-room and sign-in flows remain available
            expect(canAccess).toBe(true);
        });

        test.each(['', '/'])('allows a report attachment on refresh with prefix "%s"', (prefix) => {
            // Given an attachment URL from a report that an anonymous user can view
            const route = `${prefix}${ROUTES.REPORT_ATTACHMENTS.getRoute({type: CONST.ATTACHMENT_TYPE.REPORT, reportID: '123', source: 'https://example.com/image.png'})}`;

            // When startup checks whether to redirect the anonymous user
            const canAccess = SessionUtil.canAnonymousUserAccessRoute(route);

            // Then the attachment remains accessible without an unnecessary sign-in modal
            expect(canAccess).toBe(true);
        });

        test.each([
            'attachment',
            'attachment?type=r',
            'attachment?type=r&reportID=',
            'attachment?reportID=123',
            'attachment?type=s&reportID=123',
            'attachment?type=n&reportID=123',
            'attachment?type=o&reportID=123',
            'attachment/other?type=r&reportID=123',
            'settings?type=r&reportID=123',
        ])('does not allow an unrelated or incomplete attachment route: %s', (route) => {
            // Given a route that does not identify a report attachment
            // When startup checks anonymous route eligibility
            const canAccess = SessionUtil.canAnonymousUserAccessRoute(route);

            // Then attachment query parameters do not bypass the existing sign-in requirement
            expect(canAccess).toBe(false);
        });
    });

    describe('MergeIntoAccountAndLogin', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('switches to the work account token before waiting for queued requests', async () => {
            // Given queued requests that have not finished when the merge succeeds
            const queueIdle = Promise.withResolvers<void>();
            jest.spyOn(SequentialQueue, 'waitForIdle').mockReturnValue(queueIdle.promise);
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                authToken: 'workAuthToken',
                encryptedAuthToken: 'workEncryptedAuthToken',
            });
            jest.spyOn(API, 'waitForWrites').mockResolvedValue(undefined);
            NetworkStore.setAuthToken('personalAuthToken');

            // When the user merges in their work account
            const result = SessionUtil.MergeIntoAccountAndLogin('work@example.com', '123456', 1);
            await waitForBatchedUpdates();

            // Then the queued requests go out with the work account token
            expect(NetworkStore.getAuthToken()).toBe('workAuthToken');
            queueIdle.resolve();
            await expect(result).resolves.toMatchObject({didMerge: true});
        });
    });

    describe('revokeAllSessions', () => {
        const translate = jest.fn(() => 'You’ve been signed out on all devices.');
        const mockAPI = jest.mocked(API);

        beforeEach(() => {
            jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(false);
            jest.spyOn(Growl, 'success').mockResolvedValue(undefined);
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            jest.spyOn(API, 'write').mockResolvedValue(undefined);
            jest.spyOn(SignInRedirect, 'default').mockResolvedValue(undefined);
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('waits for confirmed success and the sign-in redirect before showing success', async () => {
            // Given the server response and local sign-out can each take time to finish
            const response = Promise.withResolvers<{jsonCode: number}>();
            const redirect = Promise.withResolvers<void>();
            mockAPI.makeRequestWithSideEffects.mockReturnValueOnce(response.promise);
            jest.mocked(SignInRedirect.default).mockReturnValueOnce(redirect.promise);

            // When the user signs out on all devices
            const result = SessionUtil.revokeAllSessions(translate);
            expect(SignInRedirect.default).not.toHaveBeenCalled();
            expect(Growl.success).not.toHaveBeenCalled();
            response.resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
            await waitForBatchedUpdates();

            // Then local sign-out finishes before the success toast can be shown
            expect(mockAPI.makeRequestWithSideEffects).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.REVOKE_ALL_SESSIONS, null);
            expect(mockAPI.write).not.toHaveBeenCalled();
            expect(SignInRedirect.default).toHaveBeenCalledTimes(1);
            expect(Growl.success).not.toHaveBeenCalled();
            expect(openClassicSignOutAfter).toHaveBeenCalledWith(redirect.promise);
            redirect.resolve();
            await expect(result).resolves.toBe(true);
            expect(Growl.success).toHaveBeenCalledWith({bodyText: 'You’ve been signed out on all devices.', position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
        });

        it.each([undefined, {jsonCode: 500}])('keeps the current session after an unsuccessful response: %p', async (response) => {
            // Given a response that does not confirm that sessions were revoked
            mockAPI.makeRequestWithSideEffects.mockResolvedValueOnce(response);

            // When the action finishes
            const result = await SessionUtil.revokeAllSessions(translate);

            // Then the caller can offer retry without signing out or claiming success
            expect(result).toBe(false);
            expect(SignInRedirect.default).not.toHaveBeenCalled();
            expect(Growl.success).not.toHaveBeenCalled();
        });

        it('allows retry after a network failure without clearing the session', async () => {
            // Given a request that fails before a confirmed server response
            mockAPI.makeRequestWithSideEffects.mockRejectedValueOnce(new Error('Connection lost'));

            // When the action handles the failure
            const result = await SessionUtil.revokeAllSessions(translate);

            // Then failure is returned to the confirmation without signing out
            expect(result).toBe(false);
            expect(SignInRedirect.default).not.toHaveBeenCalled();
            expect(Growl.success).not.toHaveBeenCalled();
        });

        it('does not send or queue a destructive request while offline', async () => {
            // Given connectivity was lost before the action could send its request
            jest.mocked(NetworkState.getIsOffline).mockReturnValue(true);

            // When the confirmation attempts to submit
            const result = await SessionUtil.revokeAllSessions(translate);

            // Then reconnecting cannot later execute an offline sign-out request
            expect(result).toBe(false);
            expect(mockAPI.makeRequestWithSideEffects).not.toHaveBeenCalled();
            expect(mockAPI.write).not.toHaveBeenCalled();
            expect(SignInRedirect.default).not.toHaveBeenCalled();
            expect(Growl.success).not.toHaveBeenCalled();
        });
    });

    describe('callIfAuthenticated', () => {
        test('blocks a non-anonymous action for a passed anonymous session even when the stored session is signed in', async () => {
            // Given a signed-in session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'user@example.com'});
            await waitForBatchedUpdates();
            const callback = jest.fn();

            // When the action is wrapped for an anonymous session passed by the caller
            const result = SessionUtil.callIfAuthenticated(callback, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});

            // Then the passed session decides: the callback is replaced by the sign-in redirect
            expect(result).not.toBe(callback);
        });
    });

    describe('isAnonymousUser', () => {
        test('returns true for a passed anonymous session even when the stored session is not anonymous', async () => {
            // Given a signed-in session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'user@example.com', authTokenType: undefined});
            await waitForBatchedUpdates();

            // When the check is made against an anonymous session passed by the caller
            // Then the passed session decides the result, not the stored one
            expect(SessionUtil.isAnonymousUser({authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS})).toBe(true);
        });

        test('returns false for a passed signed-in session even when the stored session is anonymous', async () => {
            // Given an anonymous session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await waitForBatchedUpdates();

            // When the check is made against a signed-in session passed by the caller
            // Then the passed session decides the result, not the stored one
            expect(SessionUtil.isAnonymousUser({email: 'user@example.com'})).toBe(false);
        });
    });

    test('reauthenticate redirects to sign in with "No credentials available" when credentials are missing', async () => {
        // Given no signed-in user — beforeEach calls Onyx.clear(), so NetworkStore's credentials are null

        const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

        // When reauthenticate is called with no credentials stored
        const result = await reauthenticate('TestCommand');
        await waitForBatchedUpdates();

        // Then it should redirect to sign in instead of attempting to call Authenticate with undefined credentials
        expect(result).toEqual({wasSuccessful: false});
        expect(redirectToSignInSpy).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.NO_CREDENTIALS, 'No credentials available');

        redirectToSignInSpy.mockRestore();
    });

    test('reauthenticate restores the original account with the stashed credentials when the delegate field is gone but SESSION still holds a delegate token', async () => {
        // Given a revoked copilot: SESSION still holds the restricted token, ACCOUNT lost `delegate` and the copilot's login lives only in the stash
        const stashedCredentials = {login: 'copilot@expensify.com', autoGeneratedLogin: 'copilotAutoLogin', autoGeneratedPassword: 'copilotAutoPassword'};
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {email: 'delegator@expensify.com', accountID: 1, authToken: 'revokedRestrictedToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE},
            [ONYXKEYS.STASHED_CREDENTIALS]: stashedCredentials,
            [ONYXKEYS.STASHED_SESSION]: {email: 'copilot@expensify.com', accountID: 2, authToken: 'copilotAuthToken'},
            [ONYXKEYS.ACCOUNT]: {delegatedAccess: {delegates: []}},
        });
        await waitForBatchedUpdates();

        const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
        const restoreDelegateSessionSpy = jest.spyOn(DelegateActions, 'restoreDelegateSession').mockResolvedValue(undefined);
        jest.mocked(HttpUtils.xhr)
            .mockClear()
            .mockImplementationOnce(() => Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, accountID: 2, authToken: 'copilotRefreshedToken', email: 'copilot@expensify.com'}));

        // When the revoked token triggers reauthentication
        const result = await reauthenticate('TestCommand');
        await waitForBatchedUpdates();

        // Then it authenticates with the copilot's stashed login and restores their account instead of signing out
        expect(redirectToSignInSpy).not.toHaveBeenCalled();
        expect(jest.mocked(HttpUtils.xhr).mock.calls.at(0)?.at(0)).toBe('Authenticate');
        expect(jest.mocked(HttpUtils.xhr).mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({partnerUserID: stashedCredentials.autoGeneratedLogin}));
        expect(restoreDelegateSessionSpy).toHaveBeenCalledWith(
            expect.objectContaining({authToken: 'copilotRefreshedToken', accountID: 2, email: 'copilot@expensify.com', stashedCredentials}),
        );
        expect(result).toEqual({wasSuccessful: false, didRestoreOriginalSession: true});

        redirectToSignInSpy.mockRestore();
        restoreDelegateSessionSpy.mockRestore();
        NetworkStore.setIsAuthenticating(false);
    });

    test('reauthenticate aborts when RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN is true', async () => {
        // Given a SignIn with short lived token is currently in flight
        await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, true);
        await waitForBatchedUpdates();

        const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

        // When reauthenticate is called
        const result = await reauthenticate('TestCommand');
        await waitForBatchedUpdates();

        // Then it aborts cleanly without redirecting to sign in
        expect(result).toEqual({wasSuccessful: false});
        expect(redirectToSignInSpy).not.toHaveBeenCalled();

        redirectToSignInSpy.mockRestore();
    });

    test('setIsAuthenticatingWithShortLivedToken(true) makes reauthenticate abort (blocks the SAML resume race)', async () => {
        let isAuthenticatingWithShortLivedToken: OnyxEntry<boolean>;
        Onyx.connect({
            key: ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
            callback: (val) => (isAuthenticatingWithShortLivedToken = val),
        });

        // Given the SAML sign-in flow set the guard before opening the in-app browser
        SessionUtil.setIsAuthenticatingWithShortLivedToken(true);
        await waitForBatchedUpdates();
        expect(isAuthenticatingWithShortLivedToken).toBe(true);

        const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

        // When the app resumes and reconnectApp's 407 triggers reauthenticate
        const result = await reauthenticate('TestCommand');
        await waitForBatchedUpdates();

        // Then reauthenticate aborts without redirecting to sign in, so the SAML callback can complete
        expect(result).toEqual({wasSuccessful: false});
        expect(redirectToSignInSpy).not.toHaveBeenCalled();

        // When the browser is cancelled/fails, the guard is cleared so future reauthentication isn't blocked
        SessionUtil.setIsAuthenticatingWithShortLivedToken(false);
        await waitForBatchedUpdates();
        expect(isAuthenticatingWithShortLivedToken).toBe(false);

        redirectToSignInSpy.mockRestore();
    });

    test('reauthenticate proceeds even when a legacy session.isAuthenticatingWithShortLivedToken=true is persisted (recovers stuck users)', async () => {
        // Given a session in Onyx that still carries the legacy stuck flag from before the RAM-only migration.
        // The Session type no longer declares the field, so write the legacy shape to exercise persisted-data compatibility.
        // @ts-expect-error -- legacy persisted sessions can contain this field even though current Session does not.
        await Onyx.merge(ONYXKEYS.SESSION, {isAuthenticatingWithShortLivedToken: true});
        await waitForBatchedUpdates();

        const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

        // When reauthenticate is called with no credentials stored
        const result = await reauthenticate('TestCommand');
        await waitForBatchedUpdates();

        // Then the legacy persisted flag does NOT block reauth. Reauth proceeds, finds no credentials, and redirects to sign in.
        expect(result).toEqual({wasSuccessful: false});
        expect(redirectToSignInSpy).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.NO_CREDENTIALS, 'No credentials available');

        redirectToSignInSpy.mockRestore();
    });

    describe('SAML reauthentication redirect coalescing', () => {
        beforeEach(async () => {
            // Reset the module-level coalescing guard between tests. Setting the short-lived-token flag to
            // true is what clears the guard, so toggle it on and back off to start each test from a clean state.
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, true);
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, false);
            await waitForBatchedUpdates();
        });

        test('coalesces a burst of concurrent SAML reauthentication calls into a single sign-in redirect', async () => {
            // Given a SAML-required account whose session token has expired
            await Onyx.set(ONYXKEYS.ACCOUNT, {isSAMLRequired: true, isLoading: true});
            await waitForBatchedUpdates();

            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When several requests fail with 407 in the same tick and each triggers reauthenticate
            const results = await Promise.all([reauthenticate('ReconnectApp'), reauthenticate('OpenApp'), reauthenticate('AuthenticatePusher')]);
            await waitForBatchedUpdates();

            // Then only the first request redirects to the SAML sign-in page; the rest are skipped, so the page
            // is not torn down and re-mounted (and SAML re-initiated) once per concurrent 407
            expect(results).toEqual([{wasSuccessful: false}, {wasSuccessful: false}, {wasSuccessful: false}]);
            expect(redirectToSignInSpy).toHaveBeenCalledTimes(1);
            expect(redirectToSignInSpy).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.SAML_REQUIRED, undefined, true);

            redirectToSignInSpy.mockRestore();
        });

        test('allows a fresh SAML sign-in redirect once a new short-lived-token exchange has begun', async () => {
            // Given a SAML-required account that has already been redirected to sign in
            await Onyx.set(ONYXKEYS.ACCOUNT, {isSAMLRequired: true, isLoading: true});
            await waitForBatchedUpdates();

            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            await reauthenticate('ReconnectApp');
            await waitForBatchedUpdates();
            expect(redirectToSignInSpy).toHaveBeenCalledTimes(1);

            // A later 407 in the same burst is still coalesced and does not redirect again
            await reauthenticate('OpenApp');
            await waitForBatchedUpdates();
            expect(redirectToSignInSpy).toHaveBeenCalledTimes(1);

            // When the user begins a new SAML sign-in, the short-lived-token exchange starts and then settles
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, true);
            await waitForBatchedUpdates();
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, false);
            await waitForBatchedUpdates();

            // Then a later token expiry is allowed to redirect to SAML again
            await reauthenticate('ReconnectApp');
            await waitForBatchedUpdates();
            expect(redirectToSignInSpy).toHaveBeenCalledTimes(2);

            redirectToSignInSpy.mockRestore();
        });
    });

    test('Authenticate is called with saved credentials when a session expires', async () => {
        // Given a test user and set of authToken with subscriptions to session and credentials
        const TEST_USER_LOGIN = 'test@testguy.com';
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_INITIAL_AUTH_TOKEN = 'initialAuthToken';
        const TEST_REFRESHED_AUTH_TOKEN = 'refreshedAuthToken';

        let credentials: OnyxEntry<Credentials>;
        Onyx.connect({
            key: ONYXKEYS.CREDENTIALS,
            callback: (val) => (credentials = val),
        });

        let session: OnyxEntry<Session>;
        Onyx.connect({
            key: ONYXKEYS.SESSION,
            callback: (val) => (session = val),
        });

        // When we sign in with the test user
        await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, 'Password1', TEST_INITIAL_AUTH_TOKEN);
        await waitForBatchedUpdates();

        // Then our re-authentication credentials should be generated and our session data
        // have the correct information + initial authToken.
        expect(credentials?.login).toBe(TEST_USER_LOGIN);
        expect(credentials?.autoGeneratedLogin).not.toBeUndefined();
        expect(credentials?.autoGeneratedPassword).not.toBeUndefined();
        expect(session?.authToken).toBe(TEST_INITIAL_AUTH_TOKEN);
        expect(session?.accountID).toBe(TEST_USER_ACCOUNT_ID);
        expect(session?.email).toBe(TEST_USER_LOGIN);

        // At this point we have an authToken. To simulate it expiring we'll just make another
        // request and mock the response so it returns 407. Once this happens we should attempt
        // to Re-Authenticate with the stored credentials. Our next call will be to Authenticate
        // so we will mock that response with a new authToken and then verify that Onyx has our
        // data.
        // Key off the command rather than the call order: `openApp()` fires LoadPersonalDetails on the
        // main queue and OpenApp on the sequential queue, and which of them reaches the network first
        // is not something this test is about.
        let hasExpiredASession = false;
        jest.mocked(HttpUtils.xhr).mockImplementation((command: string) => {
            // Re-authenticating hands back a fresh authToken
            if (command === 'Authenticate') {
                return Promise.resolve({
                    jsonCode: CONST.JSON_CODE.SUCCESS,
                    accountID: TEST_USER_ACCOUNT_ID,
                    authToken: TEST_REFRESHED_AUTH_TOKEN,
                    email: TEST_USER_LOGIN,
                });
            }

            // The first app request after signing in finds the session expired
            if (!hasExpiredASession) {
                hasExpiredASession = true;
                return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            }

            return Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
        });

        // When we attempt to fetch the initial app data via the API
        openApp();
        await waitForBatchedUpdates();

        // Then it should fail and reauthenticate the user adding the new authToken to the session
        // data in Onyx
        expect(session?.authToken).toBe(TEST_REFRESHED_AUTH_TOKEN);
    });

    test('Push notifications are subscribed after signing in', async () => {
        await TestHelper.signInWithTestUser();
        await waitForBatchedUpdates();
        expect(PushNotification.register).toHaveBeenCalled();
    });

    test('Push notifications are unsubscribed after signing out', async () => {
        await TestHelper.signInWithTestUser();
        await TestHelper.signOutTestUser();
        expect(PushNotification.deregister).toHaveBeenCalled();
    });

    test('ReconnectApp should push request to the queue', async () => {
        await TestHelper.signInWithTestUser();
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
        setHasRadio(false);
        await waitForBatchedUpdates();

        reconnectApp();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(1);
        expect(getAllPersistedRequests().at(0)?.command).toBe(WRITE_COMMANDS.RECONNECT_APP);

        setHasRadio(true);
        await waitForBatchedUpdates();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(0);
    });

    test('ReconnectApp should open if app is not loaded', async () => {
        await TestHelper.signInWithTestUser();
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, false);
        setHasRadio(false);
        await waitForBatchedUpdates();

        reconnectApp();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(1);
        expect(getAllPersistedRequests().at(0)?.command).toBe(WRITE_COMMANDS.OPEN_APP);

        setHasRadio(true);
        await waitForBatchedUpdates();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(0);
    });

    test('ReconnectApp should replace same requests from the queue', async () => {
        await TestHelper.signInWithTestUser();
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
        setHasRadio(false);
        await waitForBatchedUpdates();

        reconnectApp();
        reconnectApp();
        reconnectApp();
        reconnectApp();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(1);
        expect(getAllPersistedRequests().at(0)?.command).toBe(WRITE_COMMANDS.RECONNECT_APP);

        setHasRadio(true);
        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(0);
    });

    test('OpenApp should push request to the queue', async () => {
        await TestHelper.signInWithTestUser();
        setHasRadio(false);
        await waitForBatchedUpdates();

        openApp();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(1);
        expect(getAllPersistedRequests().at(0)?.command).toBe(WRITE_COMMANDS.OPEN_APP);

        setHasRadio(true);
        await waitForBatchedUpdates();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(0);
    });

    test('OpenApp should replace same requests from the queue', async () => {
        await TestHelper.signInWithTestUser();
        setHasRadio(false);
        await waitForBatchedUpdates();

        openApp();
        openApp();
        openApp();
        openApp();

        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(1);
        expect(getAllPersistedRequests().at(0)?.command).toBe(WRITE_COMMANDS.OPEN_APP);

        setHasRadio(true);
        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(0);
    });

    test('SignOut should return a promise with response containing hasOldDotAuthCookies', async () => {
        await TestHelper.signInWithTestUser();
        setHasRadio(false);
        await waitForBatchedUpdates();

        jest.mocked(HttpUtils.xhr)
            // This will make the call to OpenApp below return with an expired session code
            .mockImplementationOnce(() =>
                Promise.resolve({
                    jsonCode: CONST.JSON_CODE.SUCCESS,
                    hasOldDotAuthCookies: true,
                }),
            );

        const signOutPromise = SessionUtil.signOut({authToken: 'testAuthToken'});

        expect(signOutPromise).toBeInstanceOf(Promise);

        expect(await signOutPromise).toStrictEqual({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            hasOldDotAuthCookies: true,
        });

        setHasRadio(true);
        await waitForBatchedUpdates();

        expect(getAllPersistedRequests().length).toBe(0);
    });

    test('SignOut should clear native startup prefetch state', async () => {
        await TestHelper.signInWithTestUser();
        setHasRadio(false);
        await waitForBatchedUpdates();

        await SessionUtil.signOut({authToken: 'testAuthToken'});

        expect(clearTokenRefresh).toHaveBeenCalledWith('fetch');
        expect(removeAllFromAutoprefetch).toHaveBeenCalled();

        setHasRadio(true);
        await waitForBatchedUpdates();
    });

    test('SignOut should clear native startup prefetch state before LOG_OUT', async () => {
        const clearTokenRefreshMock = jest.mocked(clearTokenRefresh);
        const removeAllFromAutoprefetchMock = jest.mocked(removeAllFromAutoprefetch);
        const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

        await SessionUtil.signOut({authToken: 'testAuthToken'});

        expect(clearTokenRefreshMock).toHaveBeenCalledWith('fetch');
        expect(removeAllFromAutoprefetchMock).toHaveBeenCalled();
        expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: 'testAuthToken'}), {});
        expect(clearTokenRefreshMock.mock.invocationCallOrder.at(0)).toBeLessThan(makeRequestSpy.mock.invocationCallOrder.at(0) ?? 0);
        expect(removeAllFromAutoprefetchMock.mock.invocationCallOrder.at(0)).toBeLessThan(makeRequestSpy.mock.invocationCallOrder.at(0) ?? 0);

        makeRequestSpy.mockRestore();
    });

    describe('SignOutAndRedirectToSignIn', () => {
        describe('when LogOut reports Classic session cookies', () => {
            let redirectToSignInSpy: jest.SpiedFunction<typeof SignInRedirect.default>;

            beforeEach(async () => {
                // Given a signed-in user whose browser has Classic session cookies
                await TestHelper.signInWithTestUser();
                jest.clearAllMocks();
                jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS, hasOldDotAuthCookies: true});
                redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
            });

            afterEach(() => {
                jest.restoreAllMocks();
                jest.mocked(isSharedProductHost).mockReturnValue(false);
                jest.clearAllMocks();
            });

            test('SignOutAndRedirectToSignIn should redirect to OldDot on other hosts', async () => {
                // Given a host that serves only New Expensify
                jest.mocked(isSharedProductHost).mockReturnValue(false);

                // When the user signs out
                await signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION));

                // Then the Classic sign-out page opens after the sign in redirect
                expect(redirectToSignInSpy).toHaveBeenCalled();
                expect(asyncOpenURL).toHaveBeenCalledWith(expect.any(Promise), `${CONFIG.EXPENSIFY.EXPENSIFY_URL}${CONST.OLDDOT_URLS.SIGN_OUT}`, true, true);
                expect(openClassicSignOutAfter).not.toHaveBeenCalled();
            });

            test('SignOutAndRedirectToSignIn should open the Classic sign-out page of the same host on the shared product host', async () => {
                // Given the host that serves both products
                jest.mocked(isSharedProductHost).mockReturnValue(true);

                // When the user signs out
                await signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION));

                // Then the sign-out page of this host opens after the sign in redirect, since only it can end the Classic session the sign-in page would restore
                expect(redirectToSignInSpy).toHaveBeenCalledTimes(1);
                expect(openClassicSignOutAfter).toHaveBeenCalledTimes(1);
                expect(openClassicSignOutAfter).toHaveBeenCalledWith(expect.any(Promise));
                expect(asyncOpenURL).not.toHaveBeenCalled();
            });

            test('SignOutAndRedirectToSignIn should keep the Classic session on the shared product host when asked to', async () => {
                // Given the host that serves both products
                jest.mocked(isSharedProductHost).mockReturnValue(true);

                // When the session is cleared for a user that Classic is signing in
                await signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, undefined, undefined, {
                    signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER,
                    shouldEndClassicBrowserSession: false,
                });

                // Then no Classic sign-out page opens, since the Classic session belongs to the new user
                expect(redirectToSignInSpy).toHaveBeenCalledTimes(1);
                expect(openClassicSignOutAfter).not.toHaveBeenCalled();
                expect(asyncOpenURL).not.toHaveBeenCalled();
            });
        });

        test('SignOutAndRedirectToSignIn should not redirect to OldDot when LogOut return falsy hasOldDotAuthCookies', async () => {
            await TestHelper.signInWithTestUser();
            setHasRadio(false);
            await waitForBatchedUpdates();

            jest.mocked(HttpUtils.xhr)
                // This will make the call to OpenApp below return with an expired session code
                .mockImplementationOnce(() =>
                    Promise.resolve({
                        jsonCode: CONST.JSON_CODE.SUCCESS,
                    }),
                );

            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS));

            await waitForBatchedUpdates();

            expect(asyncOpenURL).not.toHaveBeenCalled();
            expect(redirectToSignInSpy).toHaveBeenCalled();
            jest.clearAllMocks();
        });

        test('SignOutAndRedirectToSignIn should sign out of Classic after the sign in redirect', async () => {
            // Given a signed-in user
            await TestHelper.signInWithTestUser();
            jest.spyOn(SessionUtil, 'signOut').mockResolvedValue(undefined);
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When the user signs out
            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION));

            await waitForBatchedUpdates();

            // Then the Classic sign out waits for the sign in redirect, which clears the local session
            expect(redirectToSignInSpy).toHaveBeenCalled();
            expect(openClassicSignOutAfter).toHaveBeenCalledWith(expect.any(Promise));
            jest.restoreAllMocks();
            jest.clearAllMocks();
        });

        test('SignOutAndRedirectToSignIn should not sign out of Classic when stashing the session', async () => {
            // Given a signed-in user
            await TestHelper.signInWithTestUser();
            jest.spyOn(SessionUtil, 'signOut').mockResolvedValue(undefined);
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When the session is stashed to come back to it later
            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, undefined, undefined, {shouldStashSession: true});

            await waitForBatchedUpdates();

            // Then the Classic session stays, since the stashed session still needs it
            expect(redirectToSignInSpy).toHaveBeenCalled();
            expect(openClassicSignOutAfter).not.toHaveBeenCalled();
            jest.restoreAllMocks();
            jest.clearAllMocks();
        });

        test('SignOutAndRedirectToSignIn should not sign out of Classic when another user is signing in from Classic', async () => {
            // Given a signed-in user
            await TestHelper.signInWithTestUser();
            jest.spyOn(SessionUtil, 'signOut').mockResolvedValue(undefined);
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When the session is cleared for a user that Classic is signing in
            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, undefined, undefined, {
                signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER,
                shouldEndClassicBrowserSession: false,
            });

            await waitForBatchedUpdates();

            // Then the Classic session stays, since it belongs to the new user
            expect(redirectToSignInSpy).toHaveBeenCalled();
            expect(openClassicSignOutAfter).not.toHaveBeenCalled();
            jest.restoreAllMocks();
            jest.clearAllMocks();
        });

        test('SignOutAndRedirectToSignIn should restore stashed session and redirect to OldDot supportal of supportal agent', async () => {
            jest.spyOn(SessionUtil, 'isSupportAuthToken').mockReturnValue(true);
            jest.spyOn(SessionUtil, 'hasStashedSession').mockReturnValue(true);
            jest.spyOn(SessionUtil, 'signOut').mockResolvedValue(undefined);
            const onyxClearSpy = jest.spyOn(Onyx, 'clear').mockResolvedValue(undefined);
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            const testStashedCredentials = {login: 'stashed@expensify.com', autoGeneratedLogin: 'stashedAutoLogin', autoGeneratedPassword: 'stashedAutoPassword'};
            const testStashedSession = {authToken: 'stashedAuthToken', email: 'stashed@expensify.com', accountID: 123, creationDate: new Date().getTime()};

            await Onyx.set(ONYXKEYS.STASHED_CREDENTIALS, testStashedCredentials);
            await Onyx.set(ONYXKEYS.STASHED_SESSION, testStashedSession);
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});

            await waitForBatchedUpdates();

            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, testStashedSession, testStashedCredentials, {shouldForceUseStashedSession: true});

            await waitForBatchedUpdates();

            expect(SessionUtil.signOut).not.toHaveBeenCalled();

            expect(onyxClearSpy).toHaveBeenCalledWith(KEYS_TO_PRESERVE_SUPPORTAL);

            expect(onyxMultiSetSpy).toHaveBeenCalledWith({
                [ONYXKEYS.CREDENTIALS]: testStashedCredentials,
                [ONYXKEYS.SESSION]: testStashedSession,
            });

            expect(buildOldDotURL).toHaveBeenCalledWith(CONST.OLDDOT_URLS.SUPPORTAL_RESTORE_STASHED_LOGIN);
            expect(openExternalLink).toHaveBeenCalledWith('mockOldDotURL', undefined, true);
        });

        test('SignOutAndRedirectToSignIn should preserve SESSION and restore stashed session when shouldForceUseStashedSession is true', async () => {
            jest.spyOn(SessionUtil, 'isSupportAuthToken').mockReturnValue(false);
            jest.spyOn(SessionUtil, 'hasStashedSession').mockReturnValue(true);
            jest.spyOn(SessionUtil, 'signOut').mockResolvedValue(undefined);
            const onyxClearSpy = jest.spyOn(Onyx, 'clear').mockResolvedValue(undefined);
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            const testStashedCredentials = {login: 'delegate@expensify.com', autoGeneratedLogin: 'delegateAutoLogin', autoGeneratedPassword: 'delegateAutoPassword'};
            const testStashedSession = {authToken: 'delegateAuthToken', email: 'delegate@expensify.com', accountID: 456, creationDate: new Date().getTime()};

            await Onyx.set(ONYXKEYS.STASHED_CREDENTIALS, testStashedCredentials);
            await Onyx.set(ONYXKEYS.STASHED_SESSION, testStashedSession);

            await waitForBatchedUpdates();

            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, testStashedSession, testStashedCredentials, {
                shouldResetToHome: true,
                shouldForceUseStashedSession: true,
            });

            await waitForBatchedUpdates();

            expect(SessionUtil.signOut).not.toHaveBeenCalled();

            // Should use Onyx.clear with KEYS_TO_PRESERVE_SUPPORTAL (preserving SESSION) instead of redirectToSignIn
            expect(onyxClearSpy).toHaveBeenCalledWith(KEYS_TO_PRESERVE_SUPPORTAL);
            expect(redirectToSignInSpy).not.toHaveBeenCalled();

            expect(onyxMultiSetSpy).toHaveBeenCalledWith({
                [ONYXKEYS.CREDENTIALS]: testStashedCredentials,
                [ONYXKEYS.SESSION]: testStashedSession,
            });
        });

        test('SignOutAndRedirectToSignIn should keep the Classic sign-in page closed while a supportal agent without a stashed session goes back to supportal', async () => {
            // Given a supportal session of an agent who wasn't signed in before it started.
            // The tests above replace Onyx.clear, so their stashed session has to be cleared for real first.
            jest.restoreAllMocks();
            await Onyx.clear();
            await waitForBatchedUpdates();
            jest.spyOn(SessionUtil, 'isSupportAuthToken').mockReturnValue(true);
            jest.spyOn(SessionUtil, 'hasStashedSession').mockReturnValue(false);
            jest.spyOn(SessionUtil, 'signOut').mockResolvedValue(undefined);
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
            jest.clearAllMocks();
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
            await waitForBatchedUpdates();

            // When the agent signs out
            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, undefined, undefined, {shouldForceUseStashedSession: true});
            await waitForBatchedUpdates();

            // Then supportal opens, and the signed-out sign-in screen can't open the Classic sign-in page before it
            expect(redirectToSignInSpy).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.SUPPORTAL_LOGOUT);
            expect(preventClassicSignInDuring).toHaveBeenCalledWith(expect.any(Promise));
            expect(openExternalLink).toHaveBeenCalledWith('mockOldDotURL', undefined, true);
            jest.clearAllMocks();
        });
    });

    describe('hasStashedSession', () => {
        // Clear any mocks from previous tests that might have mocked hasStashedSession
        beforeEach(() => {
            jest.restoreAllMocks();
        });

        test('returns true when both stashedSession has authToken and stashedCredentials has valid autoGeneratedLogin', () => {
            const stashedSession = {authToken: 'testAuthToken', email: 'test@expensify.com', accountID: 123, creationDate: new Date().getTime()};
            const stashedCredentials = {login: 'test@expensify.com', autoGeneratedLogin: 'autoLogin', autoGeneratedPassword: 'autoPassword'};

            const result = SessionUtil.hasStashedSession(stashedSession, stashedCredentials);

            expect(result).toBe(true);
        });

        test('returns false when stashedSession authToken is missing', () => {
            const stashedSession = {email: 'test@expensify.com', accountID: 123, creationDate: new Date().getTime()};
            const stashedCredentials = {login: 'test@expensify.com', autoGeneratedLogin: 'autoLogin', autoGeneratedPassword: 'autoPassword'};

            const result = SessionUtil.hasStashedSession(stashedSession, stashedCredentials);

            expect(result).toBe(false);
        });

        test('returns false when autoGeneratedLogin is missing', () => {
            const stashedSession = {authToken: 'testAuthToken', email: 'test@expensify.com', accountID: 123, creationDate: new Date().getTime()};
            const stashedCredentials = {login: 'test@expensify.com', autoGeneratedPassword: 'autoPassword'};

            const result = SessionUtil.hasStashedSession(stashedSession, stashedCredentials);

            expect(result).toBe(false);
        });

        test('returns false when stashedSessionParam is undefined', () => {
            const stashedCredentials = {login: 'test@expensify.com', autoGeneratedLogin: 'autoLogin', autoGeneratedPassword: 'autoPassword'};

            const result = SessionUtil.hasStashedSession(undefined, stashedCredentials);

            expect(result).toBe(false);
        });

        test('returns false when stashedCredentialsParam is undefined', () => {
            const stashedSession = {authToken: 'testAuthToken', email: 'test@expensify.com', accountID: 123, creationDate: new Date().getTime()};

            const result = SessionUtil.hasStashedSession(stashedSession, undefined);

            expect(result).toBe(false);
        });
    });

    describe('SAML sign out', () => {
        const mockedOpenAuthSessionAsync = jest.mocked(openAuthSessionAsync);

        // The supportal test above spies on SessionUtil.signOut and mocks it.
        // We need to restore it so our tests call the real implementation.
        beforeEach(() => {
            jest.restoreAllMocks();
        });

        test('SignOut should call openAuthSessionAsync without appversion when signedInWithSAML is true on web', async () => {
            await TestHelper.signInWithTestUser();
            await waitForBatchedUpdates();

            mockedOpenAuthSessionAsync.mockClear();

            mockedGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);

            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            await SessionUtil.signOut({signedInWithSAML: true, authToken: 'testAuthToken', autoGeneratedLogin: 'testLogin'});
            await waitForBatchedUpdates();

            expect(mockedOpenAuthSessionAsync).toHaveBeenCalledWith(expect.stringContaining('referer=ecash&authToken=testAuthToken'), CONFIG.EXPENSIFY.NEW_EXPENSIFY_URL, {
                createTask: false,
            });
            expect(mockedOpenAuthSessionAsync).toHaveBeenCalledWith(expect.not.stringContaining('appversion='), CONFIG.EXPENSIFY.NEW_EXPENSIFY_URL, {createTask: false});
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: 'testAuthToken', partnerUserID: 'testLogin'}), {});

            makeRequestSpy.mockRestore();
        });

        test('SignOut should call openAuthSessionAsync with appversion when signedInWithSAML is true on mobile', async () => {
            await TestHelper.signInWithTestUser();
            await waitForBatchedUpdates();

            mockedOpenAuthSessionAsync.mockClear();

            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            mockedGetPlatform.mockReturnValue(CONST.PLATFORM.ANDROID);

            await SessionUtil.signOut({signedInWithSAML: true, authToken: 'testAuthToken', autoGeneratedLogin: 'testLogin'});
            await waitForBatchedUpdates();

            // Then the sign-out page opens in the app's task, so going back to the app closes it instead of leaving it open on its own
            expect(mockedOpenAuthSessionAsync).toHaveBeenCalledWith(expect.stringContaining('appversion='), CONST.SAML_REDIRECT_URL, {createTask: false});
            expect(mockedOpenAuthSessionAsync).toHaveBeenCalledWith(expect.stringContaining('authToken=testAuthToken'), CONST.SAML_REDIRECT_URL, {createTask: false});
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: 'testAuthToken', partnerUserID: 'testLogin'}), {});
            makeRequestSpy.mockRestore();
        });

        test('SignOut should still call LOG_OUT when SAML browser session fails', async () => {
            await TestHelper.signInWithTestUser();
            await waitForBatchedUpdates();

            mockedOpenAuthSessionAsync.mockImplementationOnce(() => Promise.reject(new Error('Browser session failed')));

            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            await SessionUtil.signOut({signedInWithSAML: true, authToken: 'testAuthToken', autoGeneratedLogin: 'testLogin'});
            await waitForBatchedUpdates();

            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: 'testAuthToken', partnerUserID: 'testLogin'}), {});
            makeRequestSpy.mockRestore();
        });

        test('SignOut should skip the SAML browser session on the shared product host', async () => {
            // Given a user who signed in with SAML on the host that serves both products
            await TestHelper.signInWithTestUser();
            await waitForBatchedUpdates();
            jest.mocked(isSharedProductHost).mockReturnValue(true);
            mockedOpenAuthSessionAsync.mockClear();
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When the user signs out
            await SessionUtil.signOut({signedInWithSAML: true, authToken: 'testAuthToken', autoGeneratedLogin: 'testLogin'});
            await waitForBatchedUpdates();

            // Then no SAML browser session opens, since it could never report back there, and the session still ends on the server
            expect(mockedOpenAuthSessionAsync).not.toHaveBeenCalled();
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: 'testAuthToken', partnerUserID: 'testLogin'}), {});

            makeRequestSpy.mockRestore();
            jest.mocked(isSharedProductHost).mockReturnValue(false);
        });

        test('SignOut should follow normal LOG_OUT path when signedInWithSAML is false', async () => {
            await TestHelper.signInWithTestUser();
            await waitForBatchedUpdates();

            mockedOpenAuthSessionAsync.mockClear();

            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            await SessionUtil.signOut({authToken: 'testAuthToken', autoGeneratedLogin: 'testLogin'});
            await waitForBatchedUpdates();

            expect(mockedOpenAuthSessionAsync).not.toHaveBeenCalled();
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: 'testAuthToken', partnerUserID: 'testLogin'}), {});
            makeRequestSpy.mockRestore();
        });
    });

    describe('signOutForServerSwitch', () => {
        const mockedOpenAuthSessionAsync = jest.mocked(openAuthSessionAsync);

        beforeEach(() => {
            jest.restoreAllMocks();
            jest.mocked(asyncOpenURL).mockClear();
            jest.mocked(openExternalLink).mockClear();
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        test('sends LogOut, then redirects to sign in', async () => {
            // Given a signed-in user
            await TestHelper.signInWithTestUser();
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When switching into QA
            await SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA);

            // Then the token is logged out and the app is cleared
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.anything(), {});
            expect(redirectToSignInSpy).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.SERVER_SWITCH);
        });

        test('clears a support session instead of restoring the stashed one', async () => {
            // Given a support agent in a customer's account, with the agent's own session stashed
            const supportSession: Session = {authToken: 'supportAuthToken', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT, email: 'customer@example.com', accountID: 1};
            await Onyx.set(ONYXKEYS.SESSION, supportSession);
            await Onyx.set(ONYXKEYS.STASHED_CREDENTIALS, {login: 'agent@expensify.com', autoGeneratedLogin: 'agentLogin', autoGeneratedPassword: 'agentPassword'});
            await Onyx.set(ONYXKEYS.STASHED_SESSION, {authToken: 'agentAuthToken', email: 'agent@expensify.com', accountID: 2});
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            const sendEventSpy = jest.spyOn(FraudProtection, 'sendEvent');

            // When switching into QA
            await SessionUtil.signOutForServerSwitch(supportSession, undefined, CONST.SERVER.QA);
            await waitForBatchedUpdates();

            // Then the support token isn't logged out, as when an agent leaves the account normally, and both the
            // session and the stashed one are gone
            expect(makeRequestSpy).not.toHaveBeenCalled();
            expect(await getOnyxValue(ONYXKEYS.SESSION)).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.STASHED_SESSION)).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.STASHED_CREDENTIALS)).toBeUndefined();
            expect(openExternalLink).not.toHaveBeenCalled();

            // And Fraud Protection learns that the support session ended, so it doesn't consider the agent suspicious
            expect(sendEventSpy).toHaveBeenCalledWith(FRAUD_PROTECTION_EVENT.STOP_SUPPORT_SESSION);
        });

        test('clears an anonymous session instead of opening the sign-in modal', async () => {
            // Given an anonymous session
            const anonymousSession: Session = {authToken: 'anonymousAuthToken', authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS};
            await Onyx.set(ONYXKEYS.SESSION, anonymousSession);
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            // When switching into QA
            await SessionUtil.signOutForServerSwitch(anonymousSession, undefined, CONST.SERVER.QA);
            await waitForBatchedUpdates();

            // Then the session is gone, with no LogOut, as for any anonymous sign-out
            expect(makeRequestSpy).not.toHaveBeenCalled();
            expect(navigateSpy).not.toHaveBeenCalled();
            expect(await getOnyxValue(ONYXKEYS.SESSION)).toBeUndefined();
        });

        test('sends LogOut for autogenerated credentials without a token', async () => {
            // Given autogenerated credentials but no token, which LogOut still has to invalidate on the server being left
            const credentials = {autoGeneratedLogin: 'autoLogin', autoGeneratedPassword: 'autoPassword'};
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When switching into QA
            await SessionUtil.signOutForServerSwitch({email: 'user@example.com', accountID: 1}, credentials, CONST.SERVER.QA);

            // Then LogOut is sent with the autogenerated login, so those credentials stop working there
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: null, partnerUserID: 'autoLogin'}), {});
        });

        test('sends no LogOut when no one is signed in', async () => {
            // Given no session, as when the server is switched from the test tools on the sign-in page
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When switching into QA
            await SessionUtil.signOutForServerSwitch(undefined, undefined, CONST.SERVER.QA);

            // Then there is no token to invalidate, but the app is still cleared
            expect(makeRequestSpy).not.toHaveBeenCalled();
            expect(redirectToSignInSpy).toHaveBeenCalled();
        });

        test('drops a half-finished two-factor sign-in', async () => {
            // Given a user who entered the magic code and is waiting on the two-factor step, so there is a validate code but no token yet
            await Onyx.set(ONYXKEYS.CREDENTIALS, {login: 'user@example.com', validateCode: '123456'});
            await Onyx.set(ONYXKEYS.ACCOUNT, {requiresTwoFactorAuth: true});
            await waitForBatchedUpdates();
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When switching into QA from the test tools on the sign-in page
            await SessionUtil.signOutForServerSwitch(undefined, undefined, CONST.SERVER.QA);
            await waitForBatchedUpdates();

            // Then the sign-in starts over, because the clear keeps a half-finished sign-in for a page refresh, and the
            // validate code belongs to the server being left, so the next two-factor submit would fail on QA
            expect(makeRequestSpy).not.toHaveBeenCalled();
            expect(await getOnyxValue(ONYXKEYS.CREDENTIALS)).toBeUndefined();
            expect((await getOnyxValue(ONYXKEYS.ACCOUNT))?.requiresTwoFactorAuth).toBeUndefined();
        });

        test('still clears the app when LogOut fails', async () => {
            // Given a signed-in user on QA whose LogOut can't reach it, as when it is down or the user is offline
            await TestHelper.signInWithTestUser();
            await Onyx.set(ONYXKEYS.ACTIVE_SERVER, CONST.SERVER.QA);
            jest.spyOn(API, 'makeRequestWithSideEffects').mockRejectedValue(new Error(CONST.ERROR.FAILED_TO_FETCH));
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When switching out of QA
            const switchPromise = SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.PRODUCTION);

            // Then the app is cleared and switched anyway, so the user isn't left on a server their session doesn't work on
            await expect(switchPromise).resolves.toBeUndefined();
            expect(redirectToSignInSpy).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.SERVER_SWITCH);
            expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.PRODUCTION);
        });

        test('keeps the user signed in when the SAML sign-out is cancelled', async () => {
            // Given a user signed in with SAML who will close the identity provider's sign-out window
            await TestHelper.signInWithTestUser();
            mockedGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
            mockedOpenAuthSessionAsync.mockResolvedValueOnce({type: WebBrowserResultType.CANCEL});
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            const redirectToSignInSpy = jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
            const session = await Onyx.get(ONYXKEYS.SESSION);
            await Onyx.set(ONYXKEYS.ACTIVE_SERVER, CONST.SERVER.PRODUCTION);

            // When switching into QA
            const switchPromise = SessionUtil.signOutForServerSwitch({...session, signedInWithSAML: true}, await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA);

            // Then the sign-out is rejected and nothing is sent, cleared or switched, so the user stays where they were
            await expect(switchPromise).rejects.toThrow('Logout cancelled');
            expect(makeRequestSpy).not.toHaveBeenCalled();
            expect(redirectToSignInSpy).not.toHaveBeenCalled();
            expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.PRODUCTION);
        });

        test('signs out of OldDot when LogOut says its cookies are set', async () => {
            // Given a signed-in user whose OldDot cookies are also set
            await TestHelper.signInWithTestUser();
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS, hasOldDotAuthCookies: true});
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When switching into QA
            await SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA);

            // Then OldDot's sign-out page opens too, as on a normal sign-out, so OldDot doesn't keep the old account
            expect(asyncOpenURL).toHaveBeenCalledWith(expect.any(Promise), `${CONFIG.EXPENSIFY.EXPENSIFY_URL}${CONST.OLDDOT_URLS.SIGN_OUT}`, true, true);
        });

        test('on HybridApp, signs OldDot out once LogOut has its answer', async () => {
            // Given a signed-in user on HybridApp, and a LogOut that hasn't answered yet
            await TestHelper.signInWithTestUser();
            jest.replaceProperty(CONFIG, 'IS_HYBRID_APP', true);
            const startSignOutSpy = jest.spyOn(HybridAppModule, 'startSignOut').mockImplementation(() => {});
            const signOutFromOldDotSpy = jest.spyOn(HybridAppModule, 'signOutFromOldDot').mockImplementation(() => {});
            jest.spyOn(HybridAppModule, 'shouldUseStaging').mockImplementation(() => {});
            const logOutResponse = Promise.withResolvers<undefined>();
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockReturnValue(logOutResponse.promise);
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When switching from staging into QA
            const switchPromise = SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA);
            await waitForBatchedUpdates();

            // Then OldDot stays signed in while LogOut is in flight, so the old server can still end the session
            expect(startSignOutSpy).toHaveBeenCalled();
            expect(makeRequestSpy).toHaveBeenCalled();
            expect(signOutFromOldDotSpy).not.toHaveBeenCalled();

            // When LogOut answers
            logOutResponse.resolve(undefined);
            await switchPromise;

            // Then OldDot is signed out before the sign-out resolves, so it leaves the old server before the new one is stored
            expect(signOutFromOldDotSpy).toHaveBeenCalled();
        });

        test('stores the new server only once the old session is cleared', async () => {
            // Given a signed-in user on production, and a clear that hasn't finished yet
            await TestHelper.signInWithTestUser();
            await Onyx.set(ONYXKEYS.ACTIVE_SERVER, CONST.SERVER.PRODUCTION);
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            const clear = Promise.withResolvers<void>();
            jest.spyOn(SignInRedirect, 'default').mockReturnValue(clear.promise);

            // When switching into QA
            const switchPromise = SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA);
            await waitForBatchedUpdates();

            // Then production stays while the old session is still there, so other tabs never pair QA with it
            expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.PRODUCTION);

            // When the clear finishes
            clear.resolve();
            await switchPromise;

            // Then QA is stored
            expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.QA);
        });

        test.each([
            ['OldDot', true],
            ['Expensify Classic', false],
        ])('stores the new server before the %s sign-out page opens', async (_page, hasOldDotAuthCookies) => {
            // Given a signed-in user, and a record of when the server write lands in storage and when the page would open
            await TestHelper.signInWithTestUser();
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS, hasOldDotAuthCookies});
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
            const events: string[] = [];
            const set = Onyx.set.bind(Onyx);
            jest.spyOn(Onyx, 'set').mockImplementation((key, value) =>
                set(key, value).then(() => {
                    if (key !== ONYXKEYS.ACTIVE_SERVER) {
                        return;
                    }
                    events.push('server stored');
                }),
            );

            // The page opens when the promise handed to the opener resolves, so listen the moment it's handed over, as the real opener does
            const recordPageOpening = (promise: Promise<unknown>) => {
                promise.then(() => events.push('page opens'));
            };
            if (hasOldDotAuthCookies) {
                jest.mocked(asyncOpenURL).mockImplementationOnce(recordPageOpening);
            } else {
                jest.mocked(openClassicSignOutAfter).mockImplementationOnce(recordPageOpening);
            }

            // When switching into QA
            await SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA);
            await waitForBatchedUpdates();

            // Then the write is in storage before the page opens, since leaving the page would abort a write still in flight
            expect(events).toEqual(['server stored', 'page opens']);
        });

        test('on HybridApp, moves OldDot off staging together with the stored server', async () => {
            // Given a signed-in user on HybridApp
            await TestHelper.signInWithTestUser();
            jest.replaceProperty(CONFIG, 'IS_HYBRID_APP', true);
            jest.spyOn(HybridAppModule, 'startSignOut').mockImplementation(() => {});
            jest.spyOn(HybridAppModule, 'signOutFromOldDot').mockImplementation(() => {});
            const shouldUseStagingSpy = jest.spyOn(HybridAppModule, 'shouldUseStaging').mockImplementation(() => {});
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // When switching from staging into QA
            await SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA);

            // Then OldDot stops using staging, like the stored server
            expect(shouldUseStagingSpy).toHaveBeenCalledWith(false);
            expect(await Onyx.get(ONYXKEYS.ACTIVE_SERVER)).toBe(CONST.SERVER.QA);
        });
    });

    // On web the Cloudflare session lives in localStorage, which no Onyx clear reaches, so each sign-out removes it by name
    describe('Cloudflare session', () => {
        const CLOUDFLARE_SESSION_KEY = CONST.LOCAL_STORAGE_KEYS.QA_AUTH_SESSION;

        beforeEach(() => {
            window.localStorage.setItem(CLOUDFLARE_SESSION_KEY, JSON.stringify({accessToken: 'oauth:token', refreshToken: 'oauth:refresh', expiresAt: 1_700_000_000_000}));
        });

        afterEach(() => {
            window.localStorage.clear();
            jest.restoreAllMocks();
        });

        /** Signs out of a customer account opened on top of the agent's own, which is stashed to come back to */
        function signOutWithStashedSession(authTokenType?: ValueOf<typeof CONST.AUTH_TOKEN_TYPES>) {
            const session: Session = {authToken: 'customerAuthToken', authTokenType, email: 'customer@example.com', accountID: 1};
            const stashedSession: Session = {authToken: 'agentAuthToken', email: 'agent@expensify.com', accountID: 2};
            const stashedCredentials: Credentials = {login: 'agent@expensify.com', autoGeneratedLogin: 'agentLogin', autoGeneratedPassword: 'agentPassword'};
            return signOutAndRedirectToSignIn(session, undefined, stashedSession, stashedCredentials, {shouldForceUseStashedSession: true});
        }

        it.each<{trigger: string; signOut: () => Promise<unknown> | undefined}>([
            {trigger: 'a sign-out', signOut: () => SignInRedirect.default(CONST.SIGN_OUT_REASON.USER_SIGN_OUT)},
            {
                trigger: 'the QA server switch',
                signOut: async () => SessionUtil.signOutForServerSwitch(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), CONST.SERVER.QA),
            },
            {
                // This one clears Onyx itself instead of going through the sign-in redirect
                trigger: 'a support agent leaving a customer account',
                signOut: () => signOutWithStashedSession(CONST.AUTH_TOKEN_TYPES.SUPPORT),
            },
            {
                // This one clears Onyx itself instead of going through the sign-in redirect
                trigger: 'signing out of an account opened on top of another',
                signOut: () => signOutWithStashedSession(),
            },
        ])('is removed on $trigger', async ({signOut}) => {
            // Given a stored Cloudflare session (seeded above)

            // When the user signs out this way
            await signOut();
            await waitForBatchedUpdates();

            // Then the session is gone, so the next tester at this browser has to sign in to Cloudflare again
            expect(window.localStorage.getItem(CLOUDFLARE_SESSION_KEY)).toBeNull();
        });

        // These flows keep the tester signed in to Expensify. Dropping the session would send them to Cloudflare for
        // a flow that has nothing to do with it, and Clear cache would lose the writes it holds in memory
        it.each<{trigger: string; reset: () => Promise<void>}>([
            {trigger: 'clearOnyxAndSeedFullReconnect, which Clear cache and the Copilot switch use', reset: () => clearOnyxAndSeedFullReconnect(KEYS_TO_PRESERVE)},
            {trigger: 'the clear before a state import', reset: () => clearOnyxStateBeforeImport()},
        ])('is kept through $trigger', async ({reset}) => {
            // Given a stored Cloudflare session (seeded above)

            // When the app resets its data without signing out
            await reset();
            await waitForBatchedUpdates();

            // Then the session is still there
            expect(window.localStorage.getItem(CLOUDFLARE_SESSION_KEY)).not.toBeNull();
        });
    });

    describe('toggleTwoFactorAuth', () => {
        test('disable success data clears the pending secret and recovery codes', () => {
            // Given a user turning 2FA off after an unfinished setup kept its secret locally
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When the disable request is sent
            SessionUtil.toggleTwoFactorAuth(false, '123456');

            // Then success clears the secret and recovery codes so a later setup cannot reuse them
            const [command, , onyxData] = TestHelper.getRequiredWriteCall(writeSpy.mock.calls, 0);
            expect(command).toBe(WRITE_COMMANDS.DISABLE_TWO_FACTOR_AUTH);
            const accountSuccess = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', ONYXKEYS.ACCOUNT, Onyx.METHOD.MERGE, true);
            if (!isAccountMergeUpdate(accountSuccess)) {
                throw new Error('Expected a typed account success update');
            }
            expect(accountSuccess.value.recoveryCodes).toBeNull();
            expect(accountSuccess.value.twoFactorAuthSecretKey).toBeNull();

            writeSpy.mockRestore();
        });
    });

    describe('replaceTwoFactorDevice', () => {
        test('sets isLoading and clears errors optimistically for both steps', () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.replaceTwoFactorDevice('verify_old', '123456');

            const [, , onyxData] = TestHelper.getRequiredWriteCall(writeSpy.mock.calls, 0);
            const accountOptimistic = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', ONYXKEYS.ACCOUNT, Onyx.METHOD.MERGE, true);
            if (!isAccountMergeUpdate(accountOptimistic)) {
                throw new Error('Expected a typed account optimistic update');
            }
            expect(accountOptimistic.value).toStrictEqual({isLoading: true, errors: null});

            writeSpy.mockRestore();
        });

        test('verify_old success data does not clear twoFactorAuthSecretKey', () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.replaceTwoFactorDevice('verify_old', '123456');

            const [, , onyxData] = TestHelper.getRequiredWriteCall(writeSpy.mock.calls, 0);
            const accountSuccess = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', ONYXKEYS.ACCOUNT, Onyx.METHOD.MERGE, true);
            if (!isAccountMergeUpdate(accountSuccess)) {
                throw new Error('Expected a typed account success update');
            }
            expect(accountSuccess.value).not.toHaveProperty('twoFactorAuthSecretKey');

            writeSpy.mockRestore();
        });

        test('verify_new success data clears twoFactorAuthSecretKey to signal step completion', () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.replaceTwoFactorDevice('verify_new', '654321');

            const [, , onyxData] = TestHelper.getRequiredWriteCall(writeSpy.mock.calls, 0);
            const accountSuccess = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', ONYXKEYS.ACCOUNT, Onyx.METHOD.MERGE, true);
            if (!isAccountMergeUpdate(accountSuccess)) {
                throw new Error('Expected a typed account success update');
            }
            expect(accountSuccess.value.twoFactorAuthSecretKey).toBeNull();

            writeSpy.mockRestore();
        });
    });

    describe('validateTwoFactorAuth', () => {
        test('success data clears the secret and recovery codes even if the setup screen is already gone', () => {
            // Given a validation request that can finish after the user has closed the setup panel
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When the user submits the authenticator code
            SessionUtil.validateTwoFactorAuth('123456', false);

            // Then success drops both the secret and the recovery codes, because the success screen will not run cleanup
            const onyxData = makeRequestSpy.mock.calls.at(0)?.[2] ?? {};
            const accountSuccess = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', ONYXKEYS.ACCOUNT, Onyx.METHOD.MERGE, true);
            if (!isAccountMergeUpdate(accountSuccess)) {
                throw new Error('Expected a typed account success update');
            }
            expect(accountSuccess.value.recoveryCodes).toBeNull();
            expect(accountSuccess.value.twoFactorAuthSecretKey).toBeNull();

            makeRequestSpy.mockRestore();
        });

        test('sends the emailed security code with the authenticator code', () => {
            // Given a user who entered the security code emailed to them before entering the authenticator code
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When the user submits the authenticator code
            SessionUtil.validateTwoFactorAuth('123456', false, {validateCode: '654321'});

            // Then both codes are sent, so the server can confirm the person turning on 2FA also controls the account's email
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.TWO_FACTOR_AUTH_VALIDATE, {twoFactorAuthCode: '123456', validateCode: '654321'}, expect.any(Object));

            makeRequestSpy.mockRestore();
        });

        test('server rejects the security code or the authenticator code', async () => {
            // Given a signed in user partway through 2FA setup, whose authenticator app already has the pending secret
            await TestHelper.signInWithTestUser();
            await Onyx.merge(ONYXKEYS.ACCOUNT, {codesAreCopied: true, twoFactorAuthSecretKey: 'SOMESECRETKEY123', recoveryCodes: 'code1 code2'});
            await waitForBatchedUpdates();

            // And the server accepts the authenticator code but rejects the security code
            jest.mocked(HttpUtils.xhr).mockResolvedValue({
                jsonCode: CONST.JSON_CODE.INCORRECT_VALIDATE_CODE,
                message: 'Incorrect or invalid security code. Please try again or request a new code.',
            });
            const onInvalidValidateCode = jest.fn();

            // When the user submits both codes
            SessionUtil.validateTwoFactorAuth('123456', false, {validateCode: '654321', onInvalidValidateCode});
            await waitForBatchedUpdates();

            // Then the page is told to ask for a new security code, because retrying with the same one can't succeed
            expect(onInvalidValidateCode).toHaveBeenCalledTimes(1);

            // And the recovery codes and secret are kept, because the authenticator code proved the user's app already has this
            // secret. Without the codes, going back to the codes step would create a new secret and the user would have to add
            // Expensify to their authenticator app again.
            let account = await getOnyxValue(ONYXKEYS.ACCOUNT);
            expect(account?.recoveryCodes).toBe('code1 code2');
            expect(account?.twoFactorAuthSecretKey).toBe('SOMESECRETKEY123');
            expect(account?.isLoading).toBe(false);

            // Given the server rejects the authenticator code instead
            jest.mocked(HttpUtils.xhr).mockResolvedValue({jsonCode: 402, message: 'Invalid code'});
            onInvalidValidateCode.mockClear();

            // When the user submits both codes
            SessionUtil.validateTwoFactorAuth('111111', false, {validateCode: '654321', onInvalidValidateCode});
            await waitForBatchedUpdates();

            // Then the security code is kept, since the server checks the authenticator code first and doesn't use up the security code
            expect(onInvalidValidateCode).not.toHaveBeenCalled();

            // And the recovery codes are dropped so leaving this screen can request a fresh secret, while the QR stays for a retry
            account = await getOnyxValue(ONYXKEYS.ACCOUNT);
            expect(account?.recoveryCodes).toBeFalsy();
            expect(account?.twoFactorAuthSecretKey).toBe('SOMESECRETKEY123');

            jest.mocked(HttpUtils.xhr).mockReset();
        });

        test('required setup clears the secret when the response arrives behind a missing update', async () => {
            // Given a signed in user partway through required 2FA setup, whose app has applied server update 100
            await TestHelper.signInWithTestUser();
            await Onyx.multiSet({
                [ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT]: 100,
                [ONYXKEYS.ACCOUNT]: {needsTwoFactorAuthSetup: true, codesAreCopied: true, twoFactorAuthSecretKey: 'SOMESECRETKEY123', recoveryCodes: 'code1 code2'},
            });
            await waitForBatchedUpdates();

            // And the server's response follows update 105, which the app never got, so the response waits until the missing
            // updates are fetched. That fetch stays pending, like the real one that fails because validating signs out the old token.
            let finishMissingUpdatesFetch: ((value: {jsonCode: number}) => void) | undefined;
            jest.mocked(HttpUtils.xhr).mockImplementation((command: string) => {
                if (command === SIDE_EFFECT_REQUEST_COMMANDS.TWO_FACTOR_AUTH_VALIDATE) {
                    return Promise.resolve({
                        jsonCode: CONST.JSON_CODE.SUCCESS,
                        authToken: 'newAuthToken',
                        encryptedAuthToken: 'newEncryptedAuthToken',
                        previousUpdateID: 105,
                        lastUpdateID: 110,
                        onyxData: [],
                    });
                }
                if (command === SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES) {
                    return new Promise((resolve) => {
                        finishMissingUpdatesFetch = resolve;
                    });
                }
                return Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
            });

            // When the authenticator code is accepted
            SessionUtil.validateTwoFactorAuth('123456', true);
            await waitForBatchedUpdates();

            // Then the secret and recovery codes are gone even though the waiting response was cleared with the rest of Onyx,
            // because the verify page only moves to the success screen once the secret is gone
            const account = await getOnyxValue(ONYXKEYS.ACCOUNT);
            expect(account?.twoFactorAuthSecretKey).toBeFalsy();
            expect(account?.recoveryCodes).toBeFalsy();
            expect(account?.isLoading).toBe(false);

            // Finish the pending fetch and drop the network mock so later tests start without a recovery in progress
            finishMissingUpdatesFetch?.({jsonCode: CONST.JSON_CODE.SUCCESS});
            await waitForBatchedUpdates();
            jest.mocked(HttpUtils.xhr).mockReset();
        });

        test('forced onboarding path updates auth token before clearing Onyx without openApp', async () => {
            // Given a user completing forced-onboarding 2FA while the success screen remains open.
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                authToken: 'newAuthToken',
                encryptedAuthToken: 'newEncryptedAuthToken',
            });
            const setAuthTokenSpy = jest.spyOn(NetworkStore, 'setAuthToken');
            const multiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);
            const clearSpy = jest.spyOn(Onyx, 'clear').mockResolvedValue(undefined);
            const writeWithNoDuplicatesSpy = jest.spyOn(API, 'writeWithNoDuplicatesConflictAction').mockResolvedValue(undefined);

            // When the 2FA validation succeeds.
            SessionUtil.validateTwoFactorAuth('123456', false, {shouldKeepTwoFactorAuthFlowOpen: true});
            await waitForBatchedUpdates();

            // Then the next authenticated state is seeded before Onyx is cleared without entering the global loading state.
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.TWO_FACTOR_AUTH_VALIDATE, {twoFactorAuthCode: '123456'}, expect.any(Object));
            expect(setAuthTokenSpy).toHaveBeenCalledWith('newAuthToken');
            expect(setAuthTokenSpy.mock.invocationCallOrder.at(0)).toBeLessThan(multiSetSpy.mock.invocationCallOrder.at(0) ?? Number.MAX_SAFE_INTEGER);
            expect(multiSetSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    [ONYXKEYS.ACCOUNT]: {
                        requiresTwoFactorAuth: true,
                        twoFactorAuthSetupInProgress: true,
                        needsTwoFactorAuthSetup: false,
                        isLoading: false,
                    },
                    [ONYXKEYS.NVP_ONBOARDING]: {
                        hasCompletedGuidedSetupFlow: false,
                    },
                    [ONYXKEYS.IS_LOADING_APP]: false,
                }),
            );
            expect(clearSpy).toHaveBeenCalled();
            expect(clearSpy.mock.calls.at(0)?.at(0)).toEqual(
                expect.arrayContaining([
                    ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                    ONYXKEYS.NVP_ONBOARDING,
                    ONYXKEYS.ONBOARDING_LAST_VISITED_PATH,
                    ONYXKEYS.ONBOARDING_PURPOSE_SELECTED,
                    ONYXKEYS.ONBOARDING_COMPANY_SIZE,
                    ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM,
                    ONYXKEYS.ACCOUNT,
                    ONYXKEYS.SESSION,
                ]),
            );
            // openApp must stay deferred until DynamicSuccessPage Got it
            expect(writeWithNoDuplicatesSpy).not.toHaveBeenCalled();

            makeRequestSpy.mockRestore();
            setAuthTokenSpy.mockRestore();
            multiSetSpy.mockRestore();
            clearSpy.mockRestore();
            writeWithNoDuplicatesSpy.mockRestore();
        });
    });

    describe('clearTwoFactorAuthSecretKey', () => {
        test('removes twoFactorAuthSecretKey from account state', async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {twoFactorAuthSecretKey: 'SOMESECRETKEY123'});
            await waitForBatchedUpdates();

            let account: OnyxEntry<Account>;
            Onyx.connect({
                key: ONYXKEYS.ACCOUNT,
                callback: (val) => (account = val),
            });
            await waitForBatchedUpdates();
            expect(account?.twoFactorAuthSecretKey).toBe('SOMESECRETKEY123');

            SessionUtil.clearTwoFactorAuthSecretKey();
            await waitForBatchedUpdates();

            expect(account).not.toHaveProperty('twoFactorAuthSecretKey');
        });
    });

    describe('SAML sign in', () => {
        test('signInWithShortLivedAuthToken with isSAML=true should set signedInWithSAML in session', async () => {
            let session: OnyxEntry<Session>;
            Onyx.connect({
                key: ONYXKEYS.SESSION,
                callback: (val) => (session = val),
            });

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, true, undefined, undefined);
            await waitForBatchedUpdates();

            expect(session?.signedInWithSAML).toBe(true);
        });

        test('signInWithShortLivedAuthToken with isSAML=false should not set signedInWithSAML', async () => {
            let session: OnyxEntry<Session>;
            Onyx.connect({
                key: ONYXKEYS.SESSION,
                callback: (val) => (session = val),
            });

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, false, undefined, undefined);
            await waitForBatchedUpdates();

            expect(session?.signedInWithSAML).toBe(false);
        });

        test('signInWithShortLivedAuthToken sends the token to the API with the SAML auth method', async () => {
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, true, undefined, undefined);
            await waitForBatchedUpdates();

            const call = makeRequestSpy.mock.calls.at(0);
            expect(call?.at(0)).toBe(SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN);
            expect(call?.at(1)).toEqual(expect.objectContaining({authToken: 'testAuthToken', authMethod: CONST.AUTH_METHOD.SAML, skipReauthentication: true}));

            makeRequestSpy.mockRestore();
        });

        test('signInWithShortLivedAuthToken sends the token to the API with the short-lived-token auth method when it is not a SAML sign in', async () => {
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, false, undefined, undefined);
            await waitForBatchedUpdates();

            expect(makeRequestSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({authToken: 'testAuthToken', authMethod: CONST.AUTH_METHOD.SHORT_LIVED_AUTH_TOKEN}));

            makeRequestSpy.mockRestore();
        });

        test('signInWithShortLivedAuthToken sends the current session authToken to the API as currentAuthToken', async () => {
            // Given a device that is already signed in with its own authToken
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When it signs in with a shortLivedAuthToken from a transition link
            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', 'existingSessionAuthToken', false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the request also sends the current authToken, so the server can reject a token that belongs to another account
            expect(makeRequestSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({authToken: 'testAuthToken', currentAuthToken: 'existingSessionAuthToken'}));

            makeRequestSpy.mockRestore();
        });

        test('signInWithShortLivedAuthToken does not wait on navigation when no exitTo is passed', async () => {
            const waitForProtectedRoutesSpy = jest.spyOn(Navigation, 'waitForProtectedRoutes').mockResolvedValue(undefined);
            const resetRootSpy = jest.spyOn(navigationRef, 'resetRoot').mockImplementation(() => {});

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, true, undefined, 'user@saml.example.com');
            await waitForBatchedUpdates();

            expect(waitForProtectedRoutesSpy).not.toHaveBeenCalled();
            expect(resetRootSpy).not.toHaveBeenCalled();
            jest.restoreAllMocks();
        });

        test('signInWithShortLivedAuthToken rebuilds navigation from exitTo once the same login is signed in', async () => {
            // CREDENTIALS is empty (cleared in beforeEach), so the restore firing proves the login comes from the param, not the module cache.
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'testAuthToken', email: 'User@saml.example.com'});
            await waitForBatchedUpdates();
            jest.spyOn(Navigation, 'waitForProtectedRoutes').mockResolvedValue(undefined);
            const resetRootSpy = jest.spyOn(navigationRef, 'resetRoot').mockImplementation(() => {});

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, true, '/search?q=status:outstanding', 'user@saml.example.com');
            await waitForBatchedUpdates();

            expect(resetRootSpy).toHaveBeenCalledTimes(1);
            const [state] = resetRootSpy.mock.calls.at(0) ?? [];
            expect(state?.stale).toBe(true);
            expect(state?.routes.length).toBeGreaterThan(0);
            jest.restoreAllMocks();
        });

        test('signInWithShortLivedAuthToken compares the login with the session stored once sign-in finishes', async () => {
            // Given a forced SAML re-auth cleared the session before the sign-in starts
            let resolveProtectedRoutes: () => void = () => {};
            jest.spyOn(Navigation, 'waitForProtectedRoutes').mockReturnValue(
                new Promise<void>((resolve) => {
                    resolveProtectedRoutes = resolve;
                }),
            );
            const resetRootSpy = jest.spyOn(navigationRef, 'resetRoot').mockImplementation(() => {});
            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, true, '/search?q=status:outstanding', 'user@saml.example.com');
            await waitForBatchedUpdates();

            // When the sign-in stores the SAML account's session before the protected routes mount
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'testAuthToken', email: 'user@saml.example.com'});
            await waitForBatchedUpdates();
            resolveProtectedRoutes();
            await waitForBatchedUpdates();

            // Then the user returns to the kept page, because the email is read after sign-in rather than when it started
            expect(resetRootSpy).toHaveBeenCalledTimes(1);
            jest.restoreAllMocks();
        });

        test('signInWithShortLivedAuthToken does not navigate to exitTo without a login to compare', async () => {
            // A login present in the CREDENTIALS Onyx cache must not be used as a fallback when no login is passed.
            await Onyx.merge(ONYXKEYS.CREDENTIALS, {login: 'user@saml.example.com'});
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'testAuthToken', email: 'user@saml.example.com'});
            await waitForBatchedUpdates();
            jest.spyOn(Navigation, 'waitForProtectedRoutes').mockResolvedValue(undefined);
            const resetRootSpy = jest.spyOn(navigationRef, 'resetRoot').mockImplementation(() => {});

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, true, '/search?q=status:outstanding', undefined);
            await waitForBatchedUpdates();

            expect(resetRootSpy).not.toHaveBeenCalled();
            jest.restoreAllMocks();
        });

        test('signInWithShortLivedAuthToken does not open the page remembered before the Classic sign-in when the token is rejected', async () => {
            // Given a transition link whose token the server rejects, so no session is stored
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            jest.spyOn(Navigation, 'waitForProtectedRoutes').mockResolvedValue(undefined);
            const resetRootSpy = jest.spyOn(navigationRef, 'resetRoot').mockImplementation(() => {});

            // When the sign-in runs with the remembered page for the account the link names
            await SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, false, '/r/123', 'user@example.com');
            await waitForBatchedUpdates();

            // Then the remembered page doesn't open
            expect(resetRootSpy).not.toHaveBeenCalled();
            jest.restoreAllMocks();
        });

        test('signInWithShortLivedAuthToken does not navigate to exitTo when another login signs in', async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'testAuthToken', email: 'other@example.com'});
            await waitForBatchedUpdates();
            jest.spyOn(Navigation, 'waitForProtectedRoutes').mockResolvedValue(undefined);
            const resetRootSpy = jest.spyOn(navigationRef, 'resetRoot').mockImplementation(() => {});

            SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, true, '/search?q=status:outstanding', 'user@saml.example.com');
            await waitForBatchedUpdates();

            expect(resetRootSpy).not.toHaveBeenCalled();
            jest.restoreAllMocks();
        });
    });

    describe('resendValidateCode', () => {
        test('uses the sign-in login even if the reason parameters carry a different email', async () => {
            // Given a sign-in request and reason parameters that also carry an email.
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);
            const reasonParams = {reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.SIGN_IN, email: 'other@example.com'} as const;

            // When the caller requests a code for a specific login.
            SessionUtil.resendValidateCode(reasonParams, 'passed-in@expensify.com');
            await waitForBatchedUpdates();

            // Then the request uses the sign-in login.
            const call = writeSpy.mock.calls.at(0);
            expect(call?.at(0)).toBe(WRITE_COMMANDS.REQUEST_NEW_VALIDATE_CODE);
            expect(call?.at(1)).toEqual(expect.objectContaining({email: 'passed-in@expensify.com'}));

            writeSpy.mockRestore();
        });

        test('forwards the reasonCode from reasonParams to the API call', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.resendValidateCode({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.SIGN_IN}, 'passed-in@expensify.com');
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.SIGN_IN}));

            writeSpy.mockRestore();
        });

        test('sends an undefined email when the login argument is undefined', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.resendValidateCode({reasonCode: null}, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({email: undefined}));

            writeSpy.mockRestore();
        });

        test('optimistically sets loadingForm to RESEND_VALIDATE_CODE_FORM', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.resendValidateCode({reasonCode: null}, 'passed-in@expensify.com');
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(2)).toEqual(
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({key: ONYXKEYS.ACCOUNT, value: expect.objectContaining({loadingForm: CONST.FORMS.RESEND_VALIDATE_CODE_FORM})}),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('signUpUser', () => {
        test('sends the login argument as the email param, independent of the CREDENTIALS Onyx cache', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // CREDENTIALS is empty (cleared in beforeEach), so a correct email here proves the value comes from the param, not the module cache.
            SessionUtil.signUpUser('new-user@expensify.com', undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            const call = writeSpy.mock.calls.at(0);
            expect(call?.at(0)).toBe(WRITE_COMMANDS.SIGN_UP_USER);
            expect(call?.at(1)).toEqual(expect.objectContaining({email: 'new-user@expensify.com'}));

            writeSpy.mockRestore();
        });

        test('forwards the preferredLocale to the API call', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.signUpUser('new-user@expensify.com', CONST.LOCALES.EN, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({preferredLocale: CONST.LOCALES.EN}));

            writeSpy.mockRestore();
        });

        test('includes both SMS consents when they are provided', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.signUpUser('new-user@expensify.com', undefined, {hasSMSTransactionalConsent: true, hasSMSMarketingConsent: false}, undefined, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({hasSMSTransactionalConsent: true, hasSMSMarketingConsent: false}));

            writeSpy.mockRestore();
        });

        test('omits the SMS consents when they are undefined', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.signUpUser('new-user@expensify.com', undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).not.toHaveProperty('hasSMSTransactionalConsent');
            expect(writeSpy.mock.calls.at(0)?.at(1)).not.toHaveProperty('hasSMSMarketingConsent');

            writeSpy.mockRestore();
        });
    });

    describe('setupNewDotAfterTransitionFromOldDot', () => {
        const buildHybridAppSettings = (isDelegateAccess: boolean, shouldUseStagingServer?: boolean) => ({
            [ONYXKEYS.HYBRID_APP]: {
                // false so `clearOnyxIfSigningIn` resolves without hitting redirectToSignIn
                useNewDotSignInPage: false,
                delegateAccessData: {
                    isDelegateAccess,
                    oldDotCurrentUserEmail: 'delegate@od.com',
                    oldDotCurrentAuthToken: 'odAuthToken',
                    oldDotCurrentEncryptedAuthToken: 'odEncryptedAuthToken',
                    oldDotCurrentAccountID: 999,
                    oldDotAutoGeneratedLogin: 'odAutoLogin',
                    oldDotAutoGeneratedPassword: 'odAutoPassword',
                },
            },
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- the handoff payload under test is the deprecated boolean
            ...(shouldUseStagingServer === undefined ? {} : {[ONYXKEYS.SHOULD_USE_STAGING_SERVER]: shouldUseStagingServer}),
        });

        test('writes the passed credentials into CREDENTIALS and STASHED_CREDENTIALS instead of reading the module cache', async () => {
            // Take the imported-state branch to avoid clearing Onyx / redirecting.
            await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
            await waitForBatchedUpdates();

            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            const credentialsParam = {login: 'nd@user.com', autoGeneratedLogin: 'ndAutoLogin', autoGeneratedPassword: 'ndAutoPassword'};
            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(true), undefined, credentialsParam, undefined);
            await waitForBatchedUpdates();

            expect(onyxMultiSetSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    [ONYXKEYS.STASHED_CREDENTIALS]: credentialsParam,
                    [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'ndAutoLogin', autoGeneratedPassword: 'ndAutoPassword'},
                }),
            );

            onyxMultiSetSpy.mockRestore();
        });

        test('stashes the passed session for a delegate access transition instead of reading the module cache', async () => {
            // Given a different session stored in Onyx than the one passed in, on the imported-state branch to avoid clearing Onyx
            await Onyx.multiSet({[ONYXKEYS.IS_USING_IMPORTED_STATE]: true, [ONYXKEYS.SESSION]: {email: 'stored@user.com', accountID: 2}});
            await waitForBatchedUpdates();
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);
            const session = {email: 'nd@user.com', accountID: 1, authToken: 'ndAuthToken'};

            // When transitioning from OldDot with delegate access
            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(true), undefined, undefined, session);
            await waitForBatchedUpdates();

            // Then the passed session is the one stashed, so the user can switch back to it later
            expect(onyxMultiSetSpy).toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.STASHED_SESSION]: session}));

            onyxMultiSetSpy.mockRestore();
        });

        test('stashes an empty session for a delegate access transition when no session is passed', async () => {
            // Given no session passed in, on the imported-state branch to avoid clearing Onyx
            await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
            await waitForBatchedUpdates();
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When transitioning from OldDot with delegate access
            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(true), undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // Then an empty session is stashed, matching the previous default of the module cache
            expect(onyxMultiSetSpy).toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.STASHED_SESSION]: {}}));

            onyxMultiSetSpy.mockRestore();
        });

        test('does not stash the passed session when the transition is not a delegate access', async () => {
            // Given a session passed in, on the imported-state branch to avoid clearing Onyx
            await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
            await waitForBatchedUpdates();
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When transitioning from OldDot without delegate access
            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(false), undefined, undefined, {email: 'nd@user.com', accountID: 1});
            await waitForBatchedUpdates();

            // Then the stashed session is cleared rather than holding the passed session
            expect(onyxMultiSetSpy).toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.STASHED_SESSION]: {}}));

            onyxMultiSetSpy.mockRestore();
        });

        test('falls back to the OldDot delegate credentials when the passed credentials are undefined', async () => {
            await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
            await waitForBatchedUpdates();

            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(true), undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(onyxMultiSetSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'odAutoLogin', autoGeneratedPassword: 'odAutoPassword'},
                }),
            );

            onyxMultiSetSpy.mockRestore();
        });

        test('does not stash the passed credentials when the transition is not a delegate access', async () => {
            await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
            await waitForBatchedUpdates();

            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            const credentialsParam = {login: 'nd@user.com', autoGeneratedLogin: 'ndAutoLogin', autoGeneratedPassword: 'ndAutoPassword'};
            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(false), undefined, credentialsParam, undefined);
            await waitForBatchedUpdates();

            expect(onyxMultiSetSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    [ONYXKEYS.STASHED_CREDENTIALS]: {},
                }),
            );

            onyxMultiSetSpy.mockRestore();
        });

        test.each([
            [true, CONST.SERVER.STAGING],
            [false, CONST.SERVER.PRODUCTION],
        ])('translates an incoming shouldUseStagingServer of %s into %s', async (shouldUseStagingServer, expectedServer) => {
            await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
            await waitForBatchedUpdates();

            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(false, shouldUseStagingServer), undefined, undefined, undefined);
            await waitForBatchedUpdates();

            await expect(getOnyxValue(ONYXKEYS.ACTIVE_SERVER)).resolves.toBe(expectedServer);
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- asserting the conversion cleared the deprecated key means reading it
            await expect(getOnyxValue(ONYXKEYS.SHOULD_USE_STAGING_SERVER)).resolves.toBeUndefined();
        });

        test('leaves ACTIVE_SERVER alone when the payload carries no server', async () => {
            await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
            await waitForBatchedUpdates();

            await SessionUtil.setupNewDotAfterTransitionFromOldDot(buildHybridAppSettings(false), undefined, undefined, undefined);
            await waitForBatchedUpdates();

            await expect(getOnyxValue(ONYXKEYS.ACTIVE_SERVER)).resolves.toBeUndefined();
        });

        /**
         * The server preference is lifted out of the payload by name, but every other NVP OldDot sends goes
         * through the same loop, so what the loop does with each kind of value is worth pinning down.
         */
        describe('the values OldDot sends', () => {
            const transitionWith = async (values: Record<string, unknown>) => {
                await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
                await waitForBatchedUpdates();

                const onyxUpdateSpy = jest.spyOn(Onyx, 'update').mockResolvedValue(undefined);

                const hybridAppSettings = {...buildHybridAppSettings(false), ...values} as Parameters<typeof SessionUtil.setupNewDotAfterTransitionFromOldDot>[0];
                await SessionUtil.setupNewDotAfterTransitionFromOldDot(hybridAppSettings, undefined, undefined, undefined);
                await waitForBatchedUpdates();

                const updates = onyxUpdateSpy.mock.calls.at(0)?.at(0) ?? [];
                onyxUpdateSpy.mockRestore();

                return updates;
            };

            test('merges a real value', async () => {
                const updates = await transitionWith({[ONYXKEYS.NVP_TRY_NEW_DOT]: {classicRedirect: {dismissed: false}}});

                expect(updates).toEqual(expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_TRY_NEW_DOT, value: {classicRedirect: {dismissed: false}}}]));
            });

            test('merges false rather than reading it as absent', async () => {
                const updates = await transitionWith({[ONYXKEYS.NVP_TRY_NEW_DOT]: false});

                expect(updates).toEqual(expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_TRY_NEW_DOT, value: false}]));
            });

            test('passes null through, so OldDot can clear a key', async () => {
                const updates = await transitionWith({[ONYXKEYS.NVP_TRY_NEW_DOT]: null});

                expect(updates).toEqual(expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_TRY_NEW_DOT, value: null}]));
            });

            test('skips undefined instead of writing a placeholder over the stored value', async () => {
                const updates = await transitionWith({[ONYXKEYS.NVP_TRY_NEW_DOT]: undefined});

                expect(updates.map((update) => update.key)).not.toContain(ONYXKEYS.NVP_TRY_NEW_DOT);
            });
        });
    });
    describe('isSupportAuthToken', () => {
        beforeEach(() => {
            jest.restoreAllMocks();
        });

        test('returns true when session has support authTokenType', () => {
            const session: Session = {authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT, authToken: 'token', accountID: 1, creationDate: Date.now()};
            expect(SessionUtil.isSupportAuthToken(session)).toBe(true);
        });

        test('returns false when session has anonymous authTokenType', () => {
            const session: Session = {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS, authToken: 'token', accountID: 1, creationDate: Date.now()};
            expect(SessionUtil.isSupportAuthToken(session)).toBe(false);
        });

        test('returns false when session has no authTokenType', () => {
            const session: Session = {authToken: 'token', accountID: 1, creationDate: Date.now()};
            expect(SessionUtil.isSupportAuthToken(session)).toBe(false);
        });

        test('returns false when session is undefined', () => {
            expect(SessionUtil.isSupportAuthToken(undefined)).toBe(false);
        });
    });

    describe('session passed by the caller instead of the module-level session', () => {
        beforeEach(() => {
            jest.restoreAllMocks();
        });

        test('signOutAndRedirectToSignIn logs out with the authToken of the passed session, not the stored one', async () => {
            // Given a signed-in session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'storedAuthToken', email: 'stored@example.com', accountID: 1});
            await waitForBatchedUpdates();
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When the user signs out with a session passed by the caller
            signOutAndRedirectToSignIn({authToken: 'passedAuthToken', email: 'passed@example.com', accountID: 2});
            await waitForBatchedUpdates();

            // Then LogOut invalidates the passed session's token, because the stored session is no longer read
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: 'passedAuthToken'}), {});
        });

        test('signOutAndRedirectToSignIn stashes the passed session when asked to stash it', async () => {
            // Given a signed-in session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'storedAuthToken', email: 'stored@example.com', accountID: 1});
            await waitForBatchedUpdates();
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);
            const passedSession: Session = {authToken: 'passedAuthToken', email: 'passed@example.com', accountID: 2};

            // When the user signs out and asks to keep the session for later, as a supportal login does
            signOutAndRedirectToSignIn(passedSession, undefined, undefined, undefined, {shouldStashSession: true});
            await waitForBatchedUpdates();

            // Then the passed session is the one stashed, so it is the one restored afterwards
            expect(onyxMultiSetSpy).toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.STASHED_SESSION]: passedSession}));
        });

        test('isAnonymousUser returns false for an undefined session even when the stored session is anonymous', async () => {
            // Given an anonymous session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await waitForBatchedUpdates();

            // When the check is made before the caller's session has loaded
            // Then it no longer falls back to the stored session
            expect(SessionUtil.isAnonymousUser(undefined)).toBe(false);
        });

        test('isSupportAuthToken returns false for an undefined session even when the stored session is a support session', async () => {
            // Given a support session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'supportAuthToken', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
            await waitForBatchedUpdates();

            // When the check is made before the caller's session has loaded
            // Then it no longer falls back to the stored session
            expect(SessionUtil.isSupportAuthToken(undefined)).toBe(false);
        });
    });

    describe('credentials passed by the caller instead of the module-level credentials', () => {
        const passedSession: Session = {authToken: 'passedAuthToken', email: 'passed@example.com', accountID: 2};
        const passedCredentials: Credentials = {login: 'passed@example.com', autoGeneratedLogin: 'passedAutoLogin', autoGeneratedPassword: 'passedAutoPassword'};

        beforeEach(async () => {
            jest.restoreAllMocks();
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());

            // Store different credentials, so a test only passes when the function uses the ones its caller passed
            await Onyx.set(ONYXKEYS.CREDENTIALS, {login: 'stored@example.com', autoGeneratedLogin: 'storedAutoLogin', autoGeneratedPassword: 'storedAutoPassword'});
            await waitForBatchedUpdates();
        });

        test('signOutAndRedirectToSignIn invalidates the autogenerated login of the passed credentials', async () => {
            // Given LogOut requests are captured
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When the user signs out with the credentials passed by the caller
            signOutAndRedirectToSignIn(passedSession, passedCredentials);
            await waitForBatchedUpdates();

            // Then LogOut invalidates the passed autogenerated login, because the stored credentials are no longer read
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({partnerUserID: 'passedAutoLogin'}), {});
        });

        test('signOutAndRedirectToSignIn stashes the passed credentials when asked to stash the session', async () => {
            // Given Onyx writes are captured
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When the user signs out and asks to keep the session for later, as a supportal login does
            signOutAndRedirectToSignIn(passedSession, passedCredentials, undefined, undefined, {shouldStashSession: true});
            await waitForBatchedUpdates();

            // Then the passed credentials are stashed, so the original account can be restored after the supportal session
            expect(onyxMultiSetSpy).toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.STASHED_CREDENTIALS]: passedCredentials}));
        });

        test('signOutAndRedirectToSignIn stashes empty credentials when the caller has none', async () => {
            // Given Onyx writes are captured
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When the session is stashed before the caller's credentials have loaded
            signOutAndRedirectToSignIn(passedSession, undefined, undefined, undefined, {shouldStashSession: true});
            await waitForBatchedUpdates();

            // Then an empty object is stashed, matching the old module-level default, instead of the stored credentials
            expect(onyxMultiSetSpy).toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.STASHED_CREDENTIALS]: {}}));
        });
    });

    describe('stashed account passed by the caller instead of the module-level stash', () => {
        const copilotSession: Session = {authToken: 'copilotAuthToken', email: 'copilot@example.com', accountID: 2};
        const passedStashedSession: Session = {authToken: 'passedStashedAuthToken', email: 'agent@example.com', accountID: 3};
        const passedStashedCredentials: Credentials = {login: 'agent@example.com', autoGeneratedLogin: 'passedStashedAutoLogin', autoGeneratedPassword: 'passedStashedAutoPassword'};
        const storedStashedSession: Session = {authToken: 'storedStashedAuthToken', email: 'stored@example.com', accountID: 4};

        beforeEach(async () => {
            jest.restoreAllMocks();

            // Store a different stashed account, so a test only passes when the function uses the one its caller passed
            await Onyx.multiSet({
                [ONYXKEYS.STASHED_SESSION]: storedStashedSession,
                [ONYXKEYS.STASHED_CREDENTIALS]: {login: 'stored@example.com', autoGeneratedLogin: 'storedStashedAutoLogin', autoGeneratedPassword: 'storedStashedAutoPassword'},
            });
            await waitForBatchedUpdates();
            jest.spyOn(SignInRedirect, 'default').mockImplementation(() => Promise.resolve());
            jest.spyOn(Onyx, 'clear').mockResolvedValue(undefined);
        });

        // Later tests rely on Onyx.clear to reset the store between tests
        afterEach(() => {
            jest.restoreAllMocks();
        });

        test('signOutAndRedirectToSignIn restores the passed stashed account when it is forced back', async () => {
            // Given Onyx writes are captured
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When a copilot whose access was removed is sent back to the account they came from
            signOutAndRedirectToSignIn(copilotSession, undefined, passedStashedSession, passedStashedCredentials, {shouldForceUseStashedSession: true});
            await waitForBatchedUpdates();

            // Then the passed stashed account becomes the signed-in one, because the stored stash is no longer read
            expect(onyxMultiSetSpy).toHaveBeenCalledWith({[ONYXKEYS.CREDENTIALS]: passedStashedCredentials, [ONYXKEYS.SESSION]: passedStashedSession});
        });

        test('signOutAndRedirectToSignIn keeps the passed stashed account when a supportal session is replaced by another one', async () => {
            // Given Onyx writes are captured
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When a supportal agent opens a supportal session for another customer, which stashes the session again
            signOutAndRedirectToSignIn({...copilotSession, authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT}, undefined, passedStashedSession, passedStashedCredentials, {
                shouldStashSession: true,
            });
            await waitForBatchedUpdates();

            // Then the agent's own account stays stashed, so ending the next supportal session still returns to it
            expect(onyxMultiSetSpy).toHaveBeenCalledWith(
                expect.objectContaining({[ONYXKEYS.STASHED_CREDENTIALS]: passedStashedCredentials, [ONYXKEYS.STASHED_SESSION]: passedStashedSession}),
            );
        });

        test('signOutAndRedirectToSignIn leaves supportal closed when a transition link signs another account in over a supportal session', async () => {
            // Given a supportal session whose agent account is stashed, and LogOut does not reach the server
            jest.clearAllMocks();
            const makeRequestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When the agent confirms switching to the account of a transition link, as after restoring their own login in Classic supportal
            signOutAndRedirectToSignIn({...copilotSession, authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT}, undefined, passedStashedSession, passedStashedCredentials, {
                signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER,
                shouldEndClassicBrowserSession: false,
                shouldKeepExperienceCookie: true,
            });
            await waitForBatchedUpdates();

            // Then the support session is logged out like a normal account switch, and the app goes to the sign-in page, where the link signs the account in.
            // Supportal's stashed login was already used in Classic, so supportal must not open.
            expect(makeRequestSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.objectContaining({authToken: copilotSession.authToken}), {});
            expect(SignInRedirect.default).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER, undefined, undefined, true);
            expect(openExternalLink).not.toHaveBeenCalled();
            expect(onyxMultiSetSpy).not.toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.SESSION]: passedStashedSession}));
        });

        test('signOutAndRedirectToSignIn signs out fully when the caller has no stashed account', async () => {
            // Given Onyx writes are captured
            const onyxMultiSetSpy = jest.spyOn(Onyx, 'multiSet').mockResolvedValue(undefined);

            // When the stashed session is forced back but the caller passes no stashed account
            signOutAndRedirectToSignIn(copilotSession, undefined, undefined, undefined, {shouldForceUseStashedSession: true});
            await waitForBatchedUpdates();

            // Then the user goes to the sign-in page instead of being restored to the stash stored in Onyx
            expect(SignInRedirect.default).toHaveBeenCalled();
            expect(onyxMultiSetSpy).not.toHaveBeenCalledWith(expect.objectContaining({[ONYXKEYS.SESSION]: storedStashedSession}));
        });
    });

    describe('waitForUserSignIn', () => {
        test('resolves right away when the user is already signed in', async () => {
            // Given a signed-in session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'authToken'});
            await waitForBatchedUpdates();
            const onSignIn = jest.fn();

            // When a caller waits for sign-in
            SessionUtil.waitForUserSignIn().then(onSignIn);
            await waitForBatchedUpdates();

            // Then it resolves without waiting for another session update, since the auth token is read live
            expect(onSignIn).toHaveBeenCalledWith(true);
        });

        test('resolves once an auth token arrives', async () => {
            // Given a signed-out user waiting for sign-in
            const onSignIn = jest.fn();
            SessionUtil.waitForUserSignIn().then(onSignIn);
            await waitForBatchedUpdates();
            expect(onSignIn).not.toHaveBeenCalled();

            // When the session receives an auth token
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'authToken'});
            await waitForBatchedUpdates();

            // Then the wait resolves
            expect(onSignIn).toHaveBeenCalledWith(true);
        });
    });

    describe('session creationDate', () => {
        test('stamps a creationDate on a session written without one', async () => {
            // Given a session written without a creationDate, as the HybridApp transition from OldDot does
            await Onyx.set(ONYXKEYS.SESSION, {authToken: 'authToken', email: 'user@example.com', accountID: 1});
            await waitForBatchedUpdates();

            // When the session is read
            const session = await getOnyxValue(ONYXKEYS.SESSION);

            // Then it has a creationDate, which Image needs to attach the auth token to authenticated images
            expect(session?.creationDate).toEqual(expect.any(Number));
        });

        test('keeps the creationDate a session was written with', async () => {
            // Given a session written with its own creationDate
            const creationDate = 1_000;
            await Onyx.set(ONYXKEYS.SESSION, {authToken: 'authToken', creationDate});
            await waitForBatchedUpdates();

            // When the session is read
            const session = await getOnyxValue(ONYXKEYS.SESSION);

            // Then the stamp leaves it unchanged
            expect(session?.creationDate).toBe(creationDate);
        });
    });

    describe('unfinished Classic sign out', () => {
        const SIGNED_IN_SESSION = {authToken: 'authToken', accountID: 1, email: 'user@example.com'};

        test('is forgotten once the user signs in', async () => {
            // Given a signed out page
            await Onyx.set(ONYXKEYS.SESSION, null);
            await waitForBatchedUpdates();
            jest.mocked(forgetClassicSignOut).mockClear();

            // When the user signs in
            await Onyx.set(ONYXKEYS.SESSION, SIGNED_IN_SESSION);
            await waitForBatchedUpdates();

            // Then the sign out is forgotten, so a later sign-in request doesn't end the Classic session the user has now
            expect(forgetClassicSignOut).toHaveBeenCalledTimes(1);
        });

        test('is kept while the signed in session only changes', async () => {
            // Given a signed in user
            await Onyx.set(ONYXKEYS.SESSION, SIGNED_IN_SESSION);
            await waitForBatchedUpdates();
            jest.mocked(forgetClassicSignOut).mockClear();

            // When the auth token is renewed
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'renewedAuthToken'});
            await waitForBatchedUpdates();

            // Then nothing is forgotten, since a sign out that starts now must still reach Classic
            expect(forgetClassicSignOut).not.toHaveBeenCalled();
        });

        test.each([
            ['an anonymous session starts', {authToken: 'anonymousAuthToken', authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS}],
            ['the session has no auth token', {email: 'user@example.com'}],
        ])('is kept when %s', async (_description, session) => {
            // Given a signed out page
            await Onyx.set(ONYXKEYS.SESSION, null);
            await waitForBatchedUpdates();
            jest.mocked(forgetClassicSignOut).mockClear();
            jest.mocked(noteSignedInSession).mockClear();

            // When the session changes without the user signing in
            await Onyx.set(ONYXKEYS.SESSION, session);
            await waitForBatchedUpdates();

            // Then nothing is forgotten, and the page doesn't count as having had a session
            expect(forgetClassicSignOut).not.toHaveBeenCalled();
            expect(noteSignedInSession).not.toHaveBeenCalled();
        });

        test('is kept for the session the page loaded with', () => {
            // Given a freshly loaded page whose session subscriptions haven't received anything yet
            let connectSpy: jest.SpiedFunction<typeof Onyx.connectWithoutView> | undefined;
            let isolatedForgetClassicSignOut: jest.Mock | undefined;
            let isolatedNoteSignedInSession: jest.Mock | undefined;
            jest.isolateModules(() => {
                const isolatedOnyx = jest.requireActual<{default: typeof Onyx}>('react-native-onyx').default;
                connectSpy = jest.spyOn(isolatedOnyx, 'connectWithoutView');
                const isolatedClassicSignIn = jest.requireMock<{forgetClassicSignOut: jest.Mock; noteSignedInSession: jest.Mock}>('@libs/ClassicSignIn');
                isolatedForgetClassicSignOut = isolatedClassicSignIn.forgetClassicSignOut;
                isolatedNoteSignedInSession = isolatedClassicSignIn.noteSignedInSession;
                jest.requireActual('@src/libs/actions/Session');
            });
            isolatedNoteSignedInSession?.mockClear();
            const deliverSession = (session: OnyxEntry<Session>) => {
                for (const [options] of connectSpy?.mock.calls ?? []) {
                    if (options.key === ONYXKEYS.SESSION) {
                        options.callback?.(session, ONYXKEYS.SESSION);
                    }
                }
            };

            // When the stored session of a signed in user is the first one delivered
            deliverSession({...SIGNED_IN_SESSION});

            // Then nothing is forgotten, since that session may be one a sign out in another tab is about to clear,
            // and the page counts as having had a session, so the link it loaded with isn't opened after a later sign-in
            expect(isolatedForgetClassicSignOut).not.toHaveBeenCalled();
            expect(isolatedNoteSignedInSession).toHaveBeenCalled();

            // When the user signs out and in again on this page
            deliverSession(undefined);
            deliverSession({...SIGNED_IN_SESSION});

            // Then the sign out is forgotten
            expect(isolatedForgetClassicSignOut).toHaveBeenCalledTimes(1);
        });
    });

    describe('GPS trip on the sign in redirect', () => {
        const gpsTrip = {
            gpsPoints: [[{lat: 1, long: 2}]],
            distanceInMeters: 100,
            isTracking: true,
            reportID: '1',
            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
        };

        beforeEach(() => {
            jest.restoreAllMocks();
        });

        test('keeps the in-progress trip when a SAML re-auth forces the redirect', async () => {
            await TestHelper.signInWithTestUser();
            const accountID = (await getOnyxValue(ONYXKEYS.SESSION))?.accountID;
            await Onyx.merge(ONYXKEYS.GPS_DRAFT_DETAILS, {...gpsTrip, accountID});
            await waitForBatchedUpdates();

            await SignInRedirect.default(CONST.SIGN_OUT_REASON.SAML_REQUIRED, undefined, true);
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(ONYXKEYS.GPS_DRAFT_DETAILS);
            expect(draft?.isTracking).toBe(true);
            expect(draft?.accountID).toBe(accountID);
        });

        test('discards the in-progress trip on a sign out redirect', async () => {
            await TestHelper.signInWithTestUser();
            await Onyx.merge(ONYXKEYS.GPS_DRAFT_DETAILS, gpsTrip);
            await waitForBatchedUpdates();

            await SignInRedirect.default(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);
            await waitForBatchedUpdates();

            expect(await getOnyxValue(ONYXKEYS.GPS_DRAFT_DETAILS)).toBeUndefined();
        });
    });

    describe('last visited path on the sign in redirect', () => {
        beforeEach(() => {
            jest.restoreAllMocks();
        });

        test('keeps the last visited path when a SAML re-auth forces the redirect', async () => {
            await TestHelper.signInWithTestUser();
            await Onyx.merge(ONYXKEYS.LAST_VISITED_PATH, '/search?q=status:outstanding');
            await waitForBatchedUpdates();

            await SignInRedirect.default(CONST.SIGN_OUT_REASON.SAML_REQUIRED, undefined, true);
            await waitForBatchedUpdates();

            expect(await getOnyxValue(ONYXKEYS.LAST_VISITED_PATH)).toBe('/search?q=status:outstanding');
        });

        test('discards the last visited path on a sign out redirect', async () => {
            await TestHelper.signInWithTestUser();
            await Onyx.merge(ONYXKEYS.LAST_VISITED_PATH, '/search?q=status:outstanding');
            await waitForBatchedUpdates();

            await SignInRedirect.default(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);
            await waitForBatchedUpdates();

            expect(await getOnyxValue(ONYXKEYS.LAST_VISITED_PATH)).toBeUndefined();
        });
    });

    describe('experience cookie on the sign in redirect', () => {
        beforeEach(() => {
            jest.restoreAllMocks();
            jest.mocked(clearExperienceCookie).mockClear();
        });

        test('clears the experience cookie when the user signs out', async () => {
            // Given a signed in user
            await TestHelper.signInWithTestUser();

            // When the session ends
            await SignInRedirect.default(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);
            await waitForBatchedUpdates();

            // Then the cookie is cleared, so the next user isn't served the signed out user's product
            expect(clearExperienceCookie).toHaveBeenCalledTimes(1);
        });

        test.each<[string, Partial<Session>]>([
            ['Supportal', {authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT}],
            ['Supportal with a used support token', {isSupportAuthTokenUsed: true}],
            ['Copilot', {authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE}],
        ])('keeps the experience cookie when a %s session ends', async (_, session) => {
            // Given an agent session. Onyx.clear empties SESSION before the redirect finishes, so this also checks the session type is read first.
            await TestHelper.signInWithTestUser();
            await Onyx.merge(ONYXKEYS.SESSION, session);
            await waitForBatchedUpdates();

            // When the session ends
            await SignInRedirect.default(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);
            await waitForBatchedUpdates();

            // Then the agent's own cookie in this browser is left alone
            expect(clearExperienceCookie).not.toHaveBeenCalled();
        });

        test('keeps the experience cookie when an agent starts a Supportal session', async () => {
            // Given an agent signed in to their own account
            await TestHelper.signInWithTestUser();

            // When they open Supportal, which signs them out and stashes their session to come back to it
            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), await Onyx.get(ONYXKEYS.CREDENTIALS), undefined, undefined, {
                shouldStashSession: true,
                shouldSignOutFromOldDot: false,
                signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER,
            });
            await waitForBatchedUpdates();

            // Then their own cookie is left alone, because their session continues after Supportal
            expect(await getOnyxValue(ONYXKEYS.STASHED_SESSION)).toEqual(expect.objectContaining({email: 'test@user.com'}));
            expect(clearExperienceCookie).not.toHaveBeenCalled();
        });

        test('keeps the experience cookie when the redirect is a step of switching accounts', async () => {
            // Given a signed in user
            await TestHelper.signInWithTestUser();

            // When the redirect runs for a switch to another account
            await SignInRedirect.default(CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER, undefined, undefined, true);
            await waitForBatchedUpdates();

            // Then a cookie written for the next account survives
            expect(clearExperienceCookie).not.toHaveBeenCalled();
        });

        test('keeps the experience cookie when the full sign out is a step of switching accounts', async () => {
            // Given a signed in user whose sign out request succeeds
            await TestHelper.signInWithTestUser();
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When they sign out to switch to another account
            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, undefined, undefined, {
                signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER,
                shouldKeepExperienceCookie: true,
            });
            await waitForBatchedUpdates();

            // Then the session is cleared and a cookie written for the next account survives
            expect(await getOnyxValue(ONYXKEYS.SESSION)).toBeUndefined();
            expect(clearExperienceCookie).not.toHaveBeenCalled();
        });

        test('clears the experience cookie when the full sign out does not ask to keep it', async () => {
            // Given a signed in user whose sign out request succeeds
            await TestHelper.signInWithTestUser();
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);

            // When they sign out the same way without asking to keep the cookie
            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined, undefined, undefined, {signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER});
            await waitForBatchedUpdates();

            // Then the session and the cookie are both cleared
            expect(await getOnyxValue(ONYXKEYS.SESSION)).toBeUndefined();
            expect(clearExperienceCookie).toHaveBeenCalledTimes(1);
        });
    });

    describe('signIn', () => {
        test('sends the login and validate code arguments to the API, independent of the CREDENTIALS Onyx cache', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // CREDENTIALS is empty (cleared in beforeEach), so correct values here prove they come from the params, not the module cache.
            SessionUtil.signIn('112233', undefined, undefined, 'user@expensify.com', undefined, undefined, undefined);
            await waitForBatchedUpdates();

            const call = writeSpy.mock.calls.at(0);
            expect(call?.at(0)).toBe(WRITE_COMMANDS.SIGN_IN_USER);
            expect(call?.at(1)).toEqual(expect.objectContaining({email: 'user@expensify.com', validateCode: '112233'}));

            writeSpy.mockRestore();
        });

        test('falls back to the stored validate code when no code is entered during the 2FA step', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // Empty entered validateCode + a 2FA code present → should use the stored validate code passed in.
            SessionUtil.signIn('', undefined, '654321', 'user@expensify.com', 'stored-code', undefined, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({validateCode: 'stored-code', twoFactorAuthCode: '654321'}));

            writeSpy.mockRestore();
        });

        test('sends the stored authToken during the 2FA step', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.signIn('', undefined, '654321', 'user@expensify.com', 'stored-code', 'stored-auth-token', undefined);
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({authToken: 'stored-auth-token'}));

            writeSpy.mockRestore();
        });

        test('does not send an authToken on the initial validate code submission', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // No 2FA code yet, even though a stored authToken is passed in - shouldn't be sent.
            SessionUtil.signIn('112233', undefined, undefined, 'user@expensify.com', undefined, 'stored-auth-token', undefined);
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).not.toHaveProperty('authToken');

            writeSpy.mockRestore();
        });
    });

    describe('signInWithSupportAuthToken', () => {
        test('clears the loading state when the server rejects the support token', async () => {
            // Given a signed-out agent and a support token that the server rejects as expired
            jest.mocked(HttpUtils.xhr).mockImplementationOnce(() => Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}));

            // When the transition page signs in with that token
            SessionUtil.signInWithSupportAuthToken('expired-support-token');
            await waitForBatchedUpdates();

            // Then the account stops loading, because there is no session to reauthenticate, so the transition page shows the expired session and not a spinner
            const account = await getOnyxValue(ONYXKEYS.ACCOUNT);
            expect(account?.isLoading).toBe(false);
        });
    });

    describe('signInWithShortLivedAuthToken', () => {
        beforeEach(() => {
            jest.restoreAllMocks();
        });

        test.each([
            ['the server rejects the token', () => Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})],
            ['the request fails to reach the server', () => Promise.reject(new Error(CONST.ERROR.FAILED_TO_FETCH))],
        ])('stops reporting a sign-in in progress when %s', async (_case, respond) => {
            // Given a signed-out user and a token sign-in that doesn't succeed
            jest.mocked(HttpUtils.xhr).mockImplementationOnce(respond);

            // When the transition page signs in with the token
            await SessionUtil.signInWithShortLivedAuthToken('testAuthToken', undefined, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then nothing is left loading, so the screens that wait for the sign-in stop showing a loading indicator
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN)).toBe(false);
            const account = await getOnyxValue(ONYXKEYS.ACCOUNT);
            expect(account?.isLoading).toBe(false);
        });
    });

    describe('authenticatePusher', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('gives Pusher an empty auth string when a successful reply has no auth field', async () => {
            // Given a successful AuthenticatePusher reply without an auth field
            jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
            const callback = jest.fn();

            // When the web Pusher client asks to authorize a channel
            SessionUtil.authenticatePusher('socketID', 'private-encrypted-channel', callback);
            await waitForBatchedUpdates();

            // Then Pusher gets the reply with an empty auth string, the same value the error paths send
            expect(callback).toHaveBeenCalledWith(null, {jsonCode: CONST.JSON_CODE.SUCCESS, auth: ''});
        });
    });

    describe('requestUnlinkValidationLink', () => {
        test('sends the login argument as the email param, independent of the CREDENTIALS Onyx cache', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // CREDENTIALS is empty (cleared in beforeEach), so a correct email here proves the value comes from the param, not the module cache.
            SessionUtil.requestUnlinkValidationLink('secondary@expensify.com');
            await waitForBatchedUpdates();

            const call = writeSpy.mock.calls.at(0);
            expect(call?.at(0)).toBe(WRITE_COMMANDS.REQUEST_UNLINK_VALIDATION_LINK);
            expect(call?.at(1)).toEqual(expect.objectContaining({email: 'secondary@expensify.com'}));

            writeSpy.mockRestore();
        });
    });

    describe('unlinkLogin', () => {
        test.each([
            ['succeeds', CONST.JSON_CODE.SUCCESS],
            ['fails', CONST.JSON_CODE.INCORRECT_VALIDATE_CODE],
        ])('shows loading without sending the code again while an unlink with the same code is on its way, then settles when it %s', async (_case, jsonCode) => {
            // Given an unlink with the code held on the wire, like the one the queue replays after a reload,
            // with the xhr mock cleared so the send count below only sees this test's requests
            jest.mocked(HttpUtils.xhr).mockClear();
            let releaseUnlink: (value: {jsonCode: number}) => void = () => {};
            jest.mocked(HttpUtils.xhr).mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        releaseUnlink = resolve;
                    }),
            );
            SessionUtil.unlinkLogin(123, '112233');
            await waitForBatchedUpdates();

            // And the reloaded page's state, where the app start reset the loading flag
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: false});

            // When the unlink page sends its own unlink with the same code
            SessionUtil.unlinkLogin(123, '112233');
            await waitForBatchedUpdates();

            // Then the page shows loading while the first request is on its way
            expect((await getOnyxValue(ONYXKEYS.ACCOUNT))?.isLoading).toBe(true);

            // When the first request answers
            releaseUnlink({jsonCode});
            await waitForBatchedUpdates();

            // Then the code was sent once, since the queue would send a queued duplicate right after the first answer
            expect(jest.mocked(HttpUtils.xhr).mock.calls.filter(([command]) => command === WRITE_COMMANDS.UNLINK_LOGIN)).toHaveLength(1);

            // And the page leaves loading through the first request's success or failure data, since the dropped duplicate has none of its own
            expect((await getOnyxValue(ONYXKEYS.ACCOUNT))?.isLoading).toBe(false);
        });
    });

    describe('signInWithValidateCode', () => {
        test.each([
            ['succeeds', CONST.JSON_CODE.SUCCESS, CONST.AUTO_AUTH_STATE.JUST_SIGNED_IN],
            ['fails', CONST.JSON_CODE.INCORRECT_VALIDATE_CODE, CONST.AUTO_AUTH_STATE.FAILED],
        ])('shows loading without sending the code again while a sign-in with the same code is on its way, then settles when it %s', async (_case, jsonCode, expectedAutoAuthState) => {
            // Given a sign-in with the magic link code held on the wire, like the one the queue replays after a reload,
            // with the xhr mock cleared so the send count below only sees this test's requests
            jest.mocked(HttpUtils.xhr).mockClear();
            let releaseSignIn: (value: {jsonCode: number}) => void = () => {};
            jest.mocked(HttpUtils.xhr).mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        releaseSignIn = resolve;
                    }),
            );
            SessionUtil.signInWithValidateCode(123, '112233', undefined, undefined);
            await waitForBatchedUpdates();

            // And the reloaded page's state, where the app start reset the loading flag and the page reset the sign-in state
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: false});
            await Onyx.merge(ONYXKEYS.SESSION, {autoAuthState: CONST.AUTO_AUTH_STATE.NOT_STARTED});

            // When the magic link page sends its own sign-in with the same code
            SessionUtil.signInWithValidateCode(123, '112233', undefined, undefined);
            await waitForBatchedUpdates();

            // Then the page shows loading while the first request is on its way
            expect((await getOnyxValue(ONYXKEYS.SESSION))?.autoAuthState).toBe(CONST.AUTO_AUTH_STATE.SIGNING_IN);
            expect((await getOnyxValue(ONYXKEYS.ACCOUNT))?.isLoading).toBe(true);

            // When the first request answers
            releaseSignIn({jsonCode});
            await waitForBatchedUpdates();

            // Then the code was sent once, since the queue would send a queued duplicate right after the first answer
            expect(jest.mocked(HttpUtils.xhr).mock.calls.filter(([command]) => command === WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK)).toHaveLength(1);

            // And the page leaves loading through the first request's success or failure data, since the dropped duplicate has none of its own
            expect((await getOnyxValue(ONYXKEYS.ACCOUNT))?.isLoading).toBe(false);
            expect((await getOnyxValue(ONYXKEYS.SESSION))?.autoAuthState).toBe(expectedAutoAuthState);
        });

        test('sends the entered code as the validate code when it is not a 2FA step', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.signInWithValidateCode(123, '112233', undefined, undefined);
            await waitForBatchedUpdates();

            const call = writeSpy.mock.calls.at(0);
            expect(call?.at(0)).toBe(WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK);
            expect(call?.at(1)).toEqual(expect.objectContaining({accountID: 123, validateCode: '112233'}));

            writeSpy.mockRestore();
        });

        test('uses the stored validate code instead of the entered code during a 2FA step', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // twoFactorAuthCode present → should use storedValidateCode, ignoring the entered `code`.
            SessionUtil.signInWithValidateCode(123, 'ignored-code', undefined, undefined, '654321', 'stored-code');
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({validateCode: 'stored-code', twoFactorAuthCode: '654321'}));

            writeSpy.mockRestore();
        });

        test('sends the stored authToken during the 2FA step', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.signInWithValidateCode(123, 'ignored-code', undefined, undefined, '654321', 'stored-code', 'stored-auth-token');
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).toEqual(expect.objectContaining({authToken: 'stored-auth-token'}));

            writeSpy.mockRestore();
        });

        test('does not send an authToken on the initial validate code submission', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            SessionUtil.signInWithValidateCode(123, '112233', undefined, undefined, undefined, undefined, 'stored-auth-token');
            await waitForBatchedUpdates();

            expect(writeSpy.mock.calls.at(0)?.at(1)).not.toHaveProperty('authToken');

            writeSpy.mockRestore();
        });
    });

    describe('signUpUser', () => {
        // eslint-disable-next-line hosted/naming-convention
        const googleAdAttribution: MarketingAttribution = {utm_source: 'google', device: 'm', network: 'g', gclid: 'testGclid', wbraid: 'testWbraid'};
        const storedAttribution: StoredMarketingAttribution = {...googleAdAttribution, capturedAt: Date.now()};

        test('sends the captured marketing attribution and clears it on success', async () => {
            // Given marketing attribution captured from a Google ad
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            // When the user signs up with it
            SessionUtil.signUpUser('new.user@example.com', CONST.LOCALES.EN, undefined, storedAttribution, undefined);
            await waitForBatchedUpdates();

            // Then the attribution is sent with the request params
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SIGN_UP_USER, expect.objectContaining({email: 'new.user@example.com', ...googleAdAttribution}), expect.anything());
            expect(writeSpy.mock.calls.at(0)?.[1]).not.toHaveProperty('capturedAt');

            // And the success data clears it so it isn't sent again
            const onyxData = writeSpy.mock.calls.at(0)?.[2];
            expect(onyxData?.successData).toContainEqual({onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.MARKETING_ATTRIBUTION, value: null});
            writeSpy.mockRestore();
        });

        test('sends no attribution params when the stored attribution is expired or has no capture time', async () => {
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            SessionUtil.signUpUser('a@example.com', CONST.LOCALES.EN, undefined, {...googleAdAttribution, capturedAt: Date.now() - 91 * 24 * 60 * 60 * 1000}, undefined);
            SessionUtil.signUpUser('b@example.com', CONST.LOCALES.EN, undefined, googleAdAttribution, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy).toHaveBeenCalledTimes(2);
            for (const [, params] of writeSpy.mock.calls) {
                expect(Object.keys(params ?? {}).sort()).toEqual(['deviceInfo', 'email', 'preferredLocale']);
            }
            writeSpy.mockRestore();
        });

        test('sends no attribution params when none were captured', async () => {
            // Given no captured marketing attribution
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            // When the user signs up
            SessionUtil.signUpUser('new.user@example.com', CONST.LOCALES.EN, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the request carries only the signup params
            const params = writeSpy.mock.calls.at(0)?.[1] ?? {};
            expect(Object.keys(params).sort()).toEqual(['deviceInfo', 'email', 'preferredLocale']);
            writeSpy.mockRestore();
        });
    });

    describe.each([
        {name: 'beginGoogleSignIn', command: WRITE_COMMANDS.SIGN_IN_WITH_GOOGLE, beginSignIn: SessionUtil.beginGoogleSignIn, tokenParam: 'token'},
        {name: 'beginAppleSignIn', command: WRITE_COMMANDS.SIGN_IN_WITH_APPLE, beginSignIn: SessionUtil.beginAppleSignIn, tokenParam: 'idToken'},
    ])('$name', ({command, beginSignIn, tokenParam}) => {
        // eslint-disable-next-line hosted/naming-convention
        const googleAdAttribution: MarketingAttribution = {utm_source: 'google', gclid: 'testGclid'};

        test('sends the captured marketing attribution and clears it on success', async () => {
            // Given marketing attribution captured from a Google ad
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            // When the user signs in with the third party, which can create a new account
            beginSignIn('testToken', CONST.LOCALES.EN, {...googleAdAttribution, capturedAt: Date.now()});
            await waitForBatchedUpdates();

            // Then the attribution is sent with the request params
            expect(writeSpy).toHaveBeenCalledWith(command, expect.objectContaining({[tokenParam]: 'testToken', ...googleAdAttribution}), expect.anything());
            expect(writeSpy.mock.calls.at(0)?.[1]).not.toHaveProperty('capturedAt');

            // And the success data clears it, while keeping the usual sign in success data
            const onyxData = writeSpy.mock.calls.at(0)?.[2];
            expect(onyxData?.successData).toContainEqual({onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.MARKETING_ATTRIBUTION, value: null});
            expect(onyxData?.successData).toContainEqual(expect.objectContaining({key: ONYXKEYS.ACCOUNT}));
            expect(onyxData?.failureData).not.toContainEqual(expect.objectContaining({key: ONYXKEYS.MARKETING_ATTRIBUTION}));
            writeSpy.mockRestore();
        });

        test('sends no attribution params when none were captured', async () => {
            // Given no captured marketing attribution
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            // When the user signs in with the third party
            beginSignIn('testToken', CONST.LOCALES.EN);
            await waitForBatchedUpdates();

            // Then the request carries only the sign in params
            const params = writeSpy.mock.calls.at(0)?.[1] ?? {};
            expect(Object.keys(params).sort()).toEqual(['deviceInfo', 'preferredLocale', tokenParam].sort());
            writeSpy.mockRestore();
        });
    });

    describe('buildOnyxDataToCleanUpAnonymousUser through the sign-in actions', () => {
        const ANONYMOUS_ACCOUNT_ID = 999;
        const anonymousSession = {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS, accountID: ANONYMOUS_ACCOUNT_ID};
        const anonymousCleanupUpdate = {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[ANONYMOUS_ACCOUNT_ID]: null}};
        const emptyCleanupUpdate = {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {}};

        beforeEach(async () => {
            // A signed-in session is stored, so a cleanup entry for the anonymous account can only come from the passed session
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, email: 'user@expensify.com', authToken: 'token'});
            await waitForBatchedUpdates();
        });

        test('signUpUser removes the anonymous personal details from the passed session on success', async () => {
            // Given an anonymous session passed in
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing up
            SessionUtil.signUpUser('new-user@expensify.com', undefined, undefined, undefined, anonymousSession);
            await waitForBatchedUpdates();

            // Then the success data clears the anonymous account's personal details
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([anonymousCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('signIn removes the anonymous personal details from the passed session on success', async () => {
            // Given an anonymous session passed in
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in
            SessionUtil.signIn('112233', undefined, undefined, 'user@expensify.com', undefined, undefined, anonymousSession);
            await waitForBatchedUpdates();

            // Then the success data clears the anonymous account's personal details
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([anonymousCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('signInWithValidateCode removes the anonymous personal details from the passed session on success', async () => {
            // Given an anonymous session passed in
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in with a validate code
            SessionUtil.signInWithValidateCode(123, '112233', undefined, anonymousSession);
            await waitForBatchedUpdates();

            // Then the success data clears the anonymous account's personal details
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([anonymousCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('signIn does not clean up personal details for a signed-in session passed in', async () => {
            // Given a signed-in session passed in while an anonymous session is stored
            await Onyx.set(ONYXKEYS.SESSION, anonymousSession);
            await waitForBatchedUpdates();
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in
            SessionUtil.signIn('112233', undefined, undefined, 'user@expensify.com', undefined, undefined, {accountID: 1, email: 'user@expensify.com'});
            await waitForBatchedUpdates();

            // Then no anonymous account is cleared, because the passed session wins over the stored one
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {}}]));

            writeSpy.mockRestore();
        });

        test('signUpUser does not clean up personal details for a signed-in session passed in', async () => {
            // Given a signed-in session passed in while an anonymous session is stored
            await Onyx.set(ONYXKEYS.SESSION, anonymousSession);
            await waitForBatchedUpdates();
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing up
            SessionUtil.signUpUser('new-user@expensify.com', undefined, undefined, undefined, {accountID: 1, email: 'user@expensify.com'});
            await waitForBatchedUpdates();

            // Then no anonymous account is cleared, because the passed session wins over the stored one
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([emptyCleanupUpdate]));
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).not.toEqual(expect.arrayContaining([anonymousCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('signInWithValidateCode does not clean up personal details for a signed-in session passed in', async () => {
            // Given a signed-in session passed in while an anonymous session is stored
            await Onyx.set(ONYXKEYS.SESSION, anonymousSession);
            await waitForBatchedUpdates();
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in with a validate code
            SessionUtil.signInWithValidateCode(123, '112233', undefined, {accountID: 1, email: 'user@expensify.com'});
            await waitForBatchedUpdates();

            // Then no anonymous account is cleared, because the passed session wins over the stored one
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([emptyCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('signInWithValidateCode does not clean up personal details when the passed session is undefined', async () => {
            // Given an anonymous session stored in Onyx but an undefined session passed in, since signInWithValidateCode no longer reads the stored session
            await Onyx.set(ONYXKEYS.SESSION, anonymousSession);
            await waitForBatchedUpdates();
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in with a validate code
            SessionUtil.signInWithValidateCode(123, '112233', undefined, undefined);
            await waitForBatchedUpdates();

            // Then nothing is cleared, because only the passed session is used
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([emptyCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('signInWithValidateCodeAndNavigate removes the anonymous personal details from the passed session on success', async () => {
            // Given no session stored in Onyx and an anonymous session passed in by ValidateLoginPage
            jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in from the validate link without an exitTo route
            SessionUtil.signInWithValidateCodeAndNavigate(123, '112233', undefined, anonymousSession);
            await waitForBatchedUpdates();

            // Then the sign-in clears the anonymous account from the passed session
            expect(writeSpy.mock.calls.at(0)?.at(0)).toBe(WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK);
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([anonymousCleanupUpdate]));

            jest.restoreAllMocks();
        });

        test('signIn does not clean up personal details when the passed session is undefined', async () => {
            // Given an anonymous session stored in Onyx but an undefined session passed in, since signIn no longer reads the stored session
            await Onyx.set(ONYXKEYS.SESSION, anonymousSession);
            await waitForBatchedUpdates();
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in
            SessionUtil.signIn('112233', undefined, undefined, 'user@expensify.com', undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // Then nothing is cleared, because only the passed session is used
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([emptyCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('signIn does not clean up personal details for an anonymous session without an accountID', async () => {
            // Given an anonymous session passed in that has no accountID, so there is no personal details entry to clear
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in
            SessionUtil.signIn('112233', undefined, undefined, 'user@expensify.com', undefined, undefined, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await waitForBatchedUpdates();

            // Then the cleanup update is empty
            expect(writeSpy.mock.calls.at(0)?.[2]?.successData).toEqual(expect.arrayContaining([emptyCleanupUpdate]));

            writeSpy.mockRestore();
        });

        test('only adds the cleanup to successData, not optimisticData or failureData', async () => {
            // Given an anonymous session passed in
            const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // When signing in
            SessionUtil.signIn('112233', undefined, undefined, 'user@expensify.com', undefined, undefined, anonymousSession);
            await waitForBatchedUpdates();

            // Then the anonymous account is cleared only once the sign in succeeds
            const onyxData = writeSpy.mock.calls.at(0)?.[2];
            expect(onyxData?.optimisticData).not.toEqual(expect.arrayContaining([anonymousCleanupUpdate]));
            expect(onyxData?.failureData).not.toEqual(expect.arrayContaining([anonymousCleanupUpdate]));

            writeSpy.mockRestore();
        });
    });
});
