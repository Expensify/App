import * as Reconnect from '@libs/actions/Reconnect';
import redirectToSignIn from '@libs/actions/SignInRedirect';
import {READ_COMMANDS} from '@libs/API/types';
import Reauthentication, {resetReauthentication} from '@libs/Middleware/Reauthentication';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';
import reauthenticate, {UnableToRetryAuthenticateError} from '@libs/Reauthentication';
import RequestThrottle from '@libs/RequestThrottle';
import {clear as clearFrameDropTimeline, getTimeline, setRecording} from '@libs/telemetry/frameDrops/frameDropTimeline';
import trackAuthenticationError from '@libs/telemetry/trackAuthenticationError';

import CONST from '@src/CONST';
import * as PersistedRequests from '@src/libs/actions/PersistedRequests';
import HttpsError from '@src/libs/Errors/HttpsError';
import HttpUtils from '@src/libs/HttpUtils';
import * as Network from '@src/libs/Network';
import * as MainQueue from '@src/libs/Network/MainQueue';
import * as NetworkStore from '@src/libs/Network/NetworkStore';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import {setHasRadio} from '@src/libs/NetworkState';
import * as Request from '@src/libs/Request';
import ONYXKEYS from '@src/ONYXKEYS';
import type OnyxRequest from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForNetworkPromises from '../utils/waitForNetworkPromises';

jest.mock('@libs/Reauthentication');
jest.mock('@libs/telemetry/trackAuthenticationError', () => jest.fn());
jest.mock('@libs/actions/SignInRedirect', () => jest.fn(() => Promise.resolve()));

Onyx.init({
    keys: ONYXKEYS,
});

beforeEach(() => {
    Network.clearProcessQueueInterval();
    Request.clearMiddlewares();
    SequentialQueue.resetQueue();
    MainQueue.clear();
    HttpUtils.cancelPendingRequests();
    NetworkStore.checkRequiredData();
    global.fetch = TestHelper.getGlobalFetchMock();
    setHasRadio(true);
    jest.clearAllMocks();

    return Onyx.clear()
        .then(() => waitForBatchedUpdates())
        .then(() => PersistedRequests.clear())
        .then(() => waitForBatchedUpdates())
        .then(() => waitForNetworkPromises());
});

describe('Reauthentication middleware', () => {
    test('clears original request failure updates when failed reauthentication redirects to sign-in', () => {
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});

        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
            failureData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldFailAllRequests: true},
                },
            ],
            finallyData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldForceOffline: true},
                },
            ],
        };

        return Reauthentication(
            Promise.resolve({
                jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED,
            }),
            request,
            false,
        ).then((response) => {
            expect(response?.jsonCode).toBe(CONST.JSON_CODE.NOT_AUTHENTICATED);
            expect(request.failureData).toBeUndefined();
            expect(request.finallyData).toBeUndefined();
        });
    });

    test('preserves original request failure and finally data when reauthentication restores the original session', () => {
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false, didRestoreOriginalSession: true});

        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
            failureData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldFailAllRequests: true},
                },
            ],
            finallyData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldForceOffline: true},
                },
            ],
        };

        return Reauthentication(
            Promise.resolve({
                jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED,
            }),
            request,
            false,
        ).then((response) => {
            expect(response?.jsonCode).toBe(CONST.JSON_CODE.NOT_AUTHENTICATED);
            expect(request.failureData).toBeDefined();
            expect(request.finallyData).toBeDefined();
        });
    });

    test('does not apply original request failure data after failed reauthentication redirects to sign-in', () => {
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});

        let shouldFailAllRequests: boolean | undefined;
        let shouldForceOffline: boolean | undefined;
        Onyx.connect({
            key: ONYXKEYS.NETWORK,
            callback: (val) => {
                shouldFailAllRequests = val?.shouldFailAllRequests;
                shouldForceOffline = val?.shouldForceOffline;
            },
        });

        Request.addMiddleware(Reauthentication);
        Request.addMiddleware(SaveResponseInOnyx);
        jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({
            jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED,
        });

        return Request.processWithMiddleware({
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
            failureData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldFailAllRequests: true},
                },
            ],
            finallyData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldForceOffline: true},
                },
            ],
        })
            .then((response) => {
                expect(response?.jsonCode).toBe(CONST.JSON_CODE.NOT_AUTHENTICATED);
                return waitForBatchedUpdates();
            })
            .then(() => {
                expect(shouldFailAllRequests).toBeFalsy();
                expect(shouldForceOffline).toBeFalsy();
            });
    });

    test('rejects a queued write when reauthentication gives up so the queue keeps it', () => {
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});

        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
        };

        return expect(
            Reauthentication(
                Promise.resolve({
                    jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED,
                }),
                request,
                true,
            ),
        ).rejects.toThrow('Failed to reauthenticate');
    });

    test('keeps the failure updates of a queued write when reauthentication gives up and signs out', () => {
        // Same mock as the abort case on purpose: the middleware cannot tell the two apart.
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});

        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
            failureData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldFailAllRequests: true},
                },
            ],
            finallyData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NETWORK,
                    value: {shouldForceOffline: true},
                },
            ],
        };

        return expect(
            Reauthentication(
                Promise.resolve({
                    jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED,
                }),
                request,
                true,
            ),
        )
            .rejects.toThrow('Failed to reauthenticate')
            .then(() => {
                expect(request.failureData).toBeDefined();
                expect(request.finallyData).toBeDefined();
            });
    });

    test('resolves Authenticate HTTP failures as auth responses instead of retryable errors', () => {
        const resolve = jest.fn();
        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'Authenticate',
            data: {},
            resolve,
        };

        return Reauthentication(
            Promise.reject(
                new HttpsError({
                    message: 'Forbidden',
                    status: '403',
                }),
            ),
            request,
            false,
        ).then(() => {
            expect(resolve).toHaveBeenCalledWith({
                jsonCode: 403,
                message: 'Forbidden',
                title: '',
            });
        });
    });

    test('should report one exception when reauthentication runs out of retries on an unexpected error and signs the user out', () => {
        // Given every Authenticate attempt fails with an error that is not a network failure, and the retry throttle has no retries left
        const unexpectedError = new Error('Something broke');
        jest.mocked(reauthenticate).mockRejectedValueOnce(unexpectedError);
        const sleepSpy = jest.spyOn(RequestThrottle.prototype, 'sleep').mockRejectedValueOnce(undefined);

        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'OpenReport',
            commandName: 'OpenReport',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
        };

        // When an expired session triggers reauthentication
        return Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), request, false)
            .then(() => {
                // Then the user is signed out, and the sign-out is reported once as an actionable exception
                expect(redirectToSignIn).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.REAUTH_FAILED, 'passwordForm.error.fallback');
                expect(trackAuthenticationError).toHaveBeenCalledTimes(1);
                expect(trackAuthenticationError).toHaveBeenCalledWith(unexpectedError, expect.objectContaining({errorType: 'retries_exhausted', functionName: 'reauthenticate'}));
            })
            .finally(() => {
                sleepSpy.mockRestore();
                resetReauthentication();
            });
    });

    describe('when reauthentication runs out of retries on network failures', () => {
        let sleepSpy: jest.SpyInstance;

        // A request that gets a 407, so it waits on reauthentication
        const sendExpiredRequest = (
            request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}},
            isFromSequentialQueue = false,
        ) => Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), request, isFromSequentialQueue);

        beforeEach(() => {
            // The retry throttle has no retries left, so each reauthentication gives up after its first failed attempt
            sleepSpy = jest.spyOn(RequestThrottle.prototype, 'sleep').mockRejectedValue(undefined);

            // The real reauthenticate pauses the network before it sends Authenticate
            NetworkStore.setIsAuthenticating(true);
        });

        afterEach(() => {
            sleepSpy.mockRestore();
            NetworkStore.setIsAuthenticating(false);
            resetReauthentication();
        });

        test('keeps the session, unpauses the network and fails the request like a network error', async () => {
            // Given a request with failure updates whose reauthentication fails on the network
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
            const resolve = jest.fn();
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'OpenReport',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
                failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldFailAllRequests: true}}],
                resolve,
            };

            // When reauthentication gives up
            await sendExpiredRequest(request);

            // Then the server never rejected the credentials, so the user stays signed in and the network can send requests again
            expect(redirectToSignIn).not.toHaveBeenCalled();
            expect(NetworkStore.isAuthenticating()).toBe(false);

            // And the request fails like any other network failure, keeping its failure updates so its loading state is cleared
            expect(resolve).toHaveBeenCalledWith({jsonCode: CONST.JSON_CODE.UNABLE_TO_RETRY});
            expect(request.failureData).toBeDefined();

            // And it is reported once with the type that goes to Sentry logs, not as the retries_exhausted exception
            expect(trackAuthenticationError).toHaveBeenCalledTimes(1);
            expect(trackAuthenticationError).toHaveBeenCalledWith(expect.any(UnableToRetryAuthenticateError), expect.objectContaining({errorType: 'network_retries_exhausted'}));
        });

        test('rejects a queued write instead of signing out', async () => {
            // Given a queued write with failure updates whose reauthentication fails on the network
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'TestCommand',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
                failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldFailAllRequests: true}}],
            };

            // When reauthentication gives up
            const result = sendExpiredRequest(request, true);

            // Then the write is rejected, which leaves it to the sequential queue's own retries, and the user stays signed in
            await expect(result).rejects.toThrow('Failed to reauthenticate');
            expect(redirectToSignIn).not.toHaveBeenCalled();
            expect(request.failureData).toBeDefined();
        });

        test('keeps the session when an earlier attempt failed with an unexpected error', async () => {
            // Given the throttle allows one retry, the first Authenticate attempt fails with an unexpected error and the last one fails on the network
            sleepSpy.mockResolvedValueOnce(undefined);
            jest.mocked(reauthenticate).mockRejectedValueOnce(new Error('Something broke')).mockRejectedValueOnce(new UnableToRetryAuthenticateError());

            // When reauthentication gives up
            await sendExpiredRequest();

            // Then only the last attempt decides the outcome, so the earlier error neither signs the user out nor reports the give-up a second time
            expect(reauthenticate).toHaveBeenCalledTimes(2);
            expect(redirectToSignIn).not.toHaveBeenCalled();
            expect(trackAuthenticationError).toHaveBeenCalledTimes(1);
            expect(trackAuthenticationError).toHaveBeenCalledWith(expect.any(UnableToRetryAuthenticateError), expect.objectContaining({errorType: 'network_retries_exhausted'}));
        });

        test('signs the user out once the give-ups reach the limit in a row', async () => {
            // Given every reauthentication before the last allowed one already gave up on the network, as when the server answers
            // Authenticate with an app-level 503 that never takes the app offline
            for (let giveUp = 1; giveUp < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS; giveUp++) {
                jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
                await sendExpiredRequest();
            }
            expect(redirectToSignIn).not.toHaveBeenCalled();

            // When the next reauthentication gives up as well
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
            await sendExpiredRequest();

            // Then the loop stops by signing the user out, and that sign-out is reported as the actionable exception
            expect(redirectToSignIn).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.REAUTH_FAILED, 'passwordForm.error.fallback');
            expect(trackAuthenticationError).toHaveBeenLastCalledWith(expect.any(UnableToRetryAuthenticateError), expect.objectContaining({errorType: 'retries_exhausted'}));
        });

        test('starts counting again after a reauthentication that does not give up on the network', async () => {
            // Given reauthentication gave up on the network one time short of the limit
            for (let giveUp = 1; giveUp < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS; giveUp++) {
                jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
                await sendExpiredRequest();
            }

            // When the next one ends without giving up on the network, under the same token, and a later one gives up on the network
            jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});
            await sendExpiredRequest();
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
            await sendExpiredRequest();

            // Then the earlier give-ups no longer count, so the user is not signed out on that give-up
            expect(redirectToSignIn).not.toHaveBeenCalled();
        });

        test('starts counting again when the session token changes outside reauthentication', async () => {
            // Given reauthentication gave up on the network one time short of the limit
            NetworkStore.setAuthToken('expiredToken');
            for (let giveUp = 1; giveUp < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS; giveUp++) {
                jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
                await sendExpiredRequest();
            }

            // When the token is replaced without this flow, as when another tab re-authenticates or the user signs in again,
            // and reauthentication of the new session gives up on the network
            NetworkStore.setAuthToken('newSessionToken');
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
            await sendExpiredRequest();

            // Then the new session does not inherit the old session's give-ups, so it is not signed out on its first one
            expect(redirectToSignIn).not.toHaveBeenCalled();
        });
    });

    test('does not reauthenticate HTTP 407 while offline', () => {
        const resolve = jest.fn();
        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
            resolve,
        };

        setHasRadio(false);

        return Reauthentication(
            Promise.reject(
                new HttpsError({
                    message: 'Proxy Authentication Required',
                    status: String(CONST.JSON_CODE.NOT_AUTHENTICATED),
                }),
            ),
            request,
            false,
        )
            .then(() => {
                expect(reauthenticate).not.toHaveBeenCalled();
                expect(resolve).toHaveBeenCalledWith({jsonCode: CONST.JSON_CODE.UNABLE_TO_RETRY});
            })
            .finally(() => setHasRadio(true));
    });

    test('retries a request with the current authToken instead of reauthenticating when another request already replaced it', async () => {
        // Given a request is sent with a token that another request's re-authentication replaces before its 407 arrives
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest
            .spyOn(HttpUtils, 'xhr')
            .mockImplementationOnce(() => {
                NetworkStore.setAuthToken('newToken');
                return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            })
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS});

        // When the 407 for the replaced token is handled
        const response = await Request.processWithMiddleware({
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
        });

        // Then the request is retried with the current token and no second re-authentication starts
        expect(reauthenticate).not.toHaveBeenCalled();
        expect(xhrSpy).toHaveBeenCalledTimes(2);
        expect(xhrSpy.mock.calls.at(1)?.at(1)).toEqual(expect.objectContaining({authToken: 'newToken'}));
        expect(response?.jsonCode).toBe(CONST.JSON_CODE.SUCCESS);
    });

    test('does not retry a request under a copilot session that started after the request was sent', async () => {
        // Given a request is sent with the user's own token and they connect as a copilot before its 407 arrives
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(() =>
            Onyx.merge(ONYXKEYS.SESSION, {accountID: 2, authToken: 'copilotToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE})
                .then(waitForBatchedUpdates)
                .then(() => ({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})),
        );
        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
            failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldFailAllRequests: true}}],
        };

        // When the 407 is handled
        const response = await Request.processWithMiddleware(request);

        // Then the request is neither re-authenticated nor retried, and its updates are not applied to the copilot account
        expect(reauthenticate).not.toHaveBeenCalled();
        expect(xhrSpy).toHaveBeenCalledTimes(1);
        expect(response?.jsonCode).toBe(CONST.JSON_CODE.NOT_AUTHENTICATED);
        expect(request.failureData).toBeUndefined();
    });

    test('reauthenticates a request sent with the current authToken before the session account ID was updated', async () => {
        // Given a request is sent with the current copilot token while the session still has the previous account ID,
        // and the account ID is updated before the request's 407 arrives
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'copilotToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(() =>
            Onyx.merge(ONYXKEYS.SESSION, {accountID: 2})
                .then(waitForBatchedUpdates)
                .then(() => ({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})),
        );
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});

        // When the 407 is handled
        await Request.processWithMiddleware({
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
        });

        // Then the current session expired, so it is re-authenticated instead of being treated as another account's request
        expect(reauthenticate).toHaveBeenCalledTimes(1);
    });

    test('does not retry a request under a copilot session that started while re-authentication was in flight', async () => {
        // Given the user connects as a copilot while the re-authentication for an expired request is in flight
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
        jest.mocked(reauthenticate).mockImplementationOnce(() =>
            Onyx.merge(ONYXKEYS.SESSION, {accountID: 2, authToken: 'copilotToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE})
                .then(waitForBatchedUpdates)
                .then(() => ({wasSuccessful: true})),
        );

        // When re-authentication finishes
        const response = await Request.processWithMiddleware({
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
        });

        // Then the request sent for the user's own account is not retried with the copilot token
        expect(reauthenticate).toHaveBeenCalledTimes(1);
        expect(xhrSpy).toHaveBeenCalledTimes(1);
        expect(response?.jsonCode).toBe(CONST.JSON_CODE.NOT_AUTHENTICATED);
    });

    test('retries a request with the re-authenticated token when ConnectAsDelegate updated the session account before the copilot token', async () => {
        // Given a request's token expires while ConnectAsDelegate's response has already set the session's accountID to the delegator,
        // but the copilot token is not saved yet, so re-authentication issues a new token for the user's own account
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest
            .spyOn(HttpUtils, 'xhr')
            .mockImplementationOnce(() =>
                Onyx.merge(ONYXKEYS.SESSION, {accountID: 2})
                    .then(waitForBatchedUpdates)
                    .then(() => ({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})),
            )
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS});
        jest.mocked(reauthenticate).mockImplementationOnce(() => {
            NetworkStore.setAuthToken('newToken');
            return Promise.resolve({wasSuccessful: true});
        });

        // When re-authentication finishes
        const response = await Request.processWithMiddleware({
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
        });

        // Then the request is retried with the user's new token instead of being dropped as another account's request
        expect(xhrSpy).toHaveBeenCalledTimes(2);
        expect(xhrSpy.mock.calls.at(1)?.at(1)).toEqual(expect.objectContaining({authToken: 'newToken'}));
        expect(response?.jsonCode).toBe(CONST.JSON_CODE.SUCCESS);
    });

    test('reauthenticates a request that carries its own authToken instead of retrying it with that token', async () => {
        // Given a request that sends its own authToken, which differs from the session's current token
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'currentToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});

        // When its 407 is handled
        await Request.processWithMiddleware({
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS, authToken: 'ownToken'},
        });

        // Then it goes through re-authentication, because retrying would send the same token again and fail forever
        expect(reauthenticate).toHaveBeenCalledTimes(1);
        expect(xhrSpy).toHaveBeenCalledTimes(1);
    });

    test('gives every retry of one re-authentication flow the token the flow started with', async () => {
        // Given Authenticate fails once on the network, and the user connects as a copilot during the backoff
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        const sleepSpy = jest.spyOn(RequestThrottle.prototype, 'sleep').mockImplementationOnce(() => {
            NetworkStore.setAuthToken('copilotToken');
            return Promise.resolve();
        });
        jest.mocked(reauthenticate).mockRejectedValueOnce(new Error(CONST.ERROR.FAILED_TO_FETCH)).mockResolvedValueOnce({wasSuccessful: false});

        try {
            // When an expired request starts re-authentication
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'TestCommand', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);

            // Then the retry compares against the original token, so it can tell that the session changed
            expect(jest.mocked(reauthenticate).mock.calls.map((call) => call.at(1))).toEqual(['expiredToken', 'expiredToken']);
        } finally {
            sleepSpy.mockRestore();
            resetReauthentication();
        }
    });

    test('does not sign out a session that switched while re-authentication ran out of retries', async () => {
        // Given every Authenticate attempt fails on the network, and the user connects as a copilot while it retries
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        jest.mocked(reauthenticate).mockImplementationOnce(() => {
            NetworkStore.setAuthToken('copilotToken');
            return Promise.reject(new Error(CONST.ERROR.FAILED_TO_FETCH));
        });
        const sleepSpy = jest.spyOn(RequestThrottle.prototype, 'sleep').mockRejectedValueOnce(undefined);
        const reconnectSpy = jest.spyOn(Reconnect, 'reconnect').mockImplementation(() => {});

        try {
            // When the retries run out
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'TestCommand', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);

            // Then the failure belongs to the previous session, so the copilot session is not signed out
            expect(redirectToSignIn).not.toHaveBeenCalled();
            expect(trackAuthenticationError).not.toHaveBeenCalled();
        } finally {
            sleepSpy.mockRestore();
            reconnectSpy.mockRestore();
            resetReauthentication();
        }
    });

    test('removes a queued write sent for another account instead of retrying it under the copilot account', async () => {
        // Given a queued write is sent with the user's own token and they connect as a copilot before its 407 arrives
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(() =>
            Onyx.merge(ONYXKEYS.SESSION, {accountID: 2, authToken: 'copilotToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE})
                .then(waitForBatchedUpdates)
                .then(() => ({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})),
        );
        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
            failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldFailAllRequests: true}}],
        };

        // When the 407 is handled by the sequential queue
        const response = await Request.processWithMiddleware(request, true);

        // Then the write resolves so the queue removes it, and it is never sent with the copilot token
        expect(reauthenticate).not.toHaveBeenCalled();
        expect(xhrSpy).toHaveBeenCalledTimes(1);
        expect(response?.jsonCode).toBe(CONST.JSON_CODE.NOT_AUTHENTICATED);
        expect(request.failureData).toBeUndefined();
    });

    test('retries a queued write with the current authToken when another request already replaced it', async () => {
        // Given a queued write is sent with a token that another request's re-authentication replaces before its 407 arrives
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest
            .spyOn(HttpUtils, 'xhr')
            .mockImplementationOnce(() => {
                NetworkStore.setAuthToken('newToken');
                return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            })
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS});

        // When the sequential queue handles the 407
        const response = await Request.processWithMiddleware({command: 'TestCommand', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}}, true);

        // Then the write is sent again with the current token without starting another re-authentication
        expect(reauthenticate).not.toHaveBeenCalled();
        expect(xhrSpy).toHaveBeenCalledTimes(2);
        expect(xhrSpy.mock.calls.at(1)?.at(1)).toEqual(expect.objectContaining({authToken: 'newToken'}));
        expect(response?.jsonCode).toBe(CONST.JSON_CODE.SUCCESS);
    });

    test('reauthenticates instead of retrying when the session has no authToken by the time the 407 arrives', async () => {
        // Given the session loses its token while a request sent with the previous token is in flight
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(() => {
            NetworkStore.setAuthToken(null);
            return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
        });
        jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: false});

        // When the 407 is handled
        await Request.processWithMiddleware({
            command: 'TestCommand',
            data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
        });

        // Then there is no token to retry with, so re-authentication decides what happens next
        expect(reauthenticate).toHaveBeenCalledTimes(1);
        expect(xhrSpy).toHaveBeenCalledTimes(1);
    });

    test('replays a DeprecatedAPI request through the main queue when another request already replaced its authToken', async () => {
        // Given a DeprecatedAPI request is sent with a token that another request's re-authentication replaces before its 407 arrives
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(() => {
            NetworkStore.setAuthToken('newToken');
            return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
        });
        const replaySpy = jest.spyOn(MainQueue, 'replay').mockImplementation(() => {});
        const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {command: 'TestCommand', data: {shouldRetry: true}, resolve: jest.fn()};

        try {
            // When the 407 is handled
            await Request.processWithMiddleware(request);

            // Then the main queue sends it again with the current token without another re-authentication
            expect(reauthenticate).not.toHaveBeenCalled();
            expect(replaySpy).toHaveBeenCalledWith(request);
        } finally {
            replaySpy.mockRestore();
        }
    });

    test('resolves a DeprecatedAPI request sent for another account with the original 407', async () => {
        // Given a DeprecatedAPI request is sent with the user's own token and they connect as a copilot before its 407 arrives
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
        await waitForBatchedUpdates();
        Request.addMiddleware(Reauthentication);
        jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(() =>
            Onyx.merge(ONYXKEYS.SESSION, {accountID: 2, authToken: 'copilotToken', authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE})
                .then(waitForBatchedUpdates)
                .then(() => ({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})),
        );
        const replaySpy = jest.spyOn(MainQueue, 'replay').mockImplementation(() => {});
        const resolve = jest.fn();

        try {
            // When the 407 is handled
            await Request.processWithMiddleware({command: 'TestCommand', data: {shouldRetry: true}, resolve});

            // Then its caller receives the 407 and the request is not sent again under the copilot account
            expect(resolve).toHaveBeenCalledWith(expect.objectContaining({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}));
            expect(replaySpy).not.toHaveBeenCalled();
            expect(reauthenticate).not.toHaveBeenCalled();
        } finally {
            replaySpy.mockRestore();
        }
    });

    test('should give each reauthentication flow a fresh retry budget', async () => {
        // Given three separate expired-session flows where each Authenticate fails 4 times before it succeeds,
        // so the failures add up to more than MAX_REQUEST_RETRIES across the session but not within one flow
        jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate']});
        const reconnectSpy = jest.spyOn(Reconnect, 'reconnect').mockImplementation(() => {});
        const failuresPerFlow = 4;
        const flowCount = 3;
        expect(failuresPerFlow * flowCount).toBeGreaterThan(CONST.NETWORK.MAX_REQUEST_RETRIES);

        try {
            for (let flow = 0; flow < flowCount; flow++) {
                for (let failure = 0; failure < failuresPerFlow; failure++) {
                    jest.mocked(reauthenticate).mockRejectedValueOnce(new Error(CONST.ERROR.FAILED_TO_FETCH));
                }
                jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: true});

                // When a READ request hits an expired session and the retries run out their backoff timers
                const middlewarePromise = Reauthentication(
                    Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}),
                    {command: 'TestCommand', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}},
                    false,
                );
                await jest.runAllTimersAsync();
                await middlewarePromise;
            }

            // Then every flow reauthenticates and the user is never signed out
            expect(reauthenticate).toHaveBeenCalledTimes(flowCount * (failuresPerFlow + 1));
            expect(reconnectSpy).toHaveBeenCalledTimes(flowCount);
            expect(redirectToSignIn).not.toHaveBeenCalled();
        } finally {
            jest.mocked(reauthenticate).mockReset();
            reconnectSpy.mockRestore();
            jest.useRealTimers();
        }
    });

    describe('replay after a successful reauthentication', () => {
        beforeEach(() => {
            Request.addMiddleware(Reauthentication);
            jest.mocked(reauthenticate).mockResolvedValue({wasSuccessful: true});
        });

        test('replays a queued write once and resolves when the replay succeeds', () => {
            // Given a queued write whose session expired, and a server that accepts it with the fresh token
            const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}).mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'TestCommand',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
            };

            // When the queue sends it
            return Request.processWithMiddleware(request, true).then((response) => {
                // Then it is replayed once after reauthenticating, so a normal session expiry still recovers in place
                expect(response?.jsonCode).toBe(CONST.JSON_CODE.SUCCESS);
                expect(reauthenticate).toHaveBeenCalledTimes(1);
                expect(xhr).toHaveBeenCalledTimes(2);
            });
        });

        test.each([
            {description: 'a queued write', apiRequestType: CONST.API_REQUEST_TYPE.WRITE, isFromSequentialQueue: true},
            {description: 'a side-effect request', apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS, isFromSequentialQueue: false},
        ])('runs the middlewares after it once for $description that was replayed', async ({apiRequestType, isFromSequentialQueue}) => {
            // Given a request whose session expired, and a middleware that acts on the final response, like the one that saves it
            const applyResponse = jest.fn();
            Request.addMiddleware(async (response) => {
                const data = await response;
                applyResponse(data?.jsonCode);
                return data;
            });
            const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}).mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

            // When it is sent, rejected, and replayed after reauthenticating
            await Request.processWithMiddleware({command: 'TestCommand', data: {apiRequestType}}, isFromSequentialQueue);

            // Then the response is applied once, so nothing is saved twice and no follow-up request is sent twice
            expect(xhr).toHaveBeenCalledTimes(2);
            expect(applyResponse.mock.calls).toEqual([[CONST.JSON_CODE.SUCCESS]]);
        });

        test('runs the middlewares before it for each attempt', async () => {
            // Given a middleware registered before Reauthentication, like the one that logs requests
            const logResponse = jest.fn();
            Request.clearMiddlewares();
            Request.addMiddleware(async (response) => {
                const data = await response;
                logResponse(data?.jsonCode);
                return data;
            });
            Request.addMiddleware(Reauthentication);
            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}).mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

            // When a queued write is rejected and replayed
            await Request.processWithMiddleware({command: 'TestCommand', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}}, true);

            // Then it sees both answers, because the rejected attempt has to be logged too
            expect(logResponse.mock.calls).toEqual([[CONST.JSON_CODE.NOT_AUTHENTICATED], [CONST.JSON_CODE.SUCCESS]]);
        });

        test('attributes frame drops to a replayed request until its response is applied', async () => {
            // Given a queued write whose session expired, and a response that takes a while to apply
            clearFrameDropTimeline();
            setRecording(true);
            let finishApplying = () => {};
            const applyPromise = new Promise<void>((resolve) => {
                finishApplying = resolve;
            });
            Request.addMiddleware(async (response) => {
                const data = await response;
                await applyPromise;
                return data;
            });
            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}).mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
            const getRequestOperations = () => getTimeline().operations.filter(({name}) => name === `${CONST.TELEMETRY.FRAME_DROPS.OPERATION_API_PREFIX}TestCommand`);

            try {
                // When it is replayed and its response is still being applied
                const requestPromise = Request.processWithMiddleware({command: 'TestCommand', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}}, true);
                await waitForBatchedUpdates();

                // Then its one operation is still open, because frames dropped now are caused by this response
                expect(getRequestOperations()).toHaveLength(1);
                expect(getRequestOperations().at(0)?.end).toBeUndefined();

                // When the response has been applied
                finishApplying();
                await requestPromise;

                // Then the operation has ended, so later frame drops are not blamed on this request
                expect(getRequestOperations()).toHaveLength(1);
                expect(getRequestOperations().at(0)?.end).toBeDefined();
            } finally {
                setRecording(false);
                clearFrameDropTimeline();
            }
        });

        test('rejects a queued write that is rejected again after reauthentication instead of replaying it forever', () => {
            // Given a queued write the server keeps rejecting even with a fresh token, like a body the browser sent empty
            const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'TestCommand',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
            };

            // When the queue sends it
            return (
                expect(Request.processWithMiddleware(request, true))
                    // Then the second rejection is handed to the queue's backoff instead of reauthenticating and replaying again
                    .rejects.toThrow(CONST.ERROR.REAUTH_REPLAY_REJECTED)
                    .then(() => {
                        expect(reauthenticate).toHaveBeenCalledTimes(1);
                        expect(xhr).toHaveBeenCalledTimes(2);
                    })
            );
        });

        test('rejects the same way when the replay gets an HTTP 407', () => {
            // Given a queued write that keeps failing with an HTTP-level 407 instead of a JSON one
            const xhr = jest.spyOn(HttpUtils, 'xhr').mockRejectedValue(
                new HttpsError({
                    message: 'Proxy Authentication Required',
                    status: String(CONST.JSON_CODE.NOT_AUTHENTICATED),
                }),
            );
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'TestCommand',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
            };

            // When the queue sends it
            return (
                expect(Request.processWithMiddleware(request, true))
                    // Then the second rejection is handed to the queue's backoff instead of reauthenticating and replaying again
                    .rejects.toThrow(CONST.ERROR.REAUTH_REPLAY_REJECTED)
                    .then(() => {
                        expect(reauthenticate).toHaveBeenCalledTimes(1);
                        expect(xhr).toHaveBeenCalledTimes(2);
                    })
            );
        });

        test('resolves a side-effect request with the 407 when the replay is rejected again', () => {
            // Given a side-effect request the server keeps rejecting even with a fresh token
            const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'TestCommand',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
            };

            // When it is sent outside the queue
            return Request.processWithMiddleware(request, false).then((response) => {
                // Then the caller gets the 407 after one replay, so its failure data runs instead of the request hanging
                expect(response?.jsonCode).toBe(CONST.JSON_CODE.NOT_AUTHENTICATED);
                expect(reauthenticate).toHaveBeenCalledTimes(1);
                expect(xhr).toHaveBeenCalledTimes(2);
            });
        });

        describe('for the read of a page', () => {
            const getPageRead = (): OnyxRequest<typeof ONYXKEYS.NETWORK> => ({
                command: 'TestCommand',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
                failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldFailAllRequests: true}}],
            });
            let reconnectSpy: jest.SpyInstance;

            beforeEach(() => {
                Request.addMiddleware(SaveResponseInOnyx);
                reconnectSpy = jest.spyOn(Reconnect, 'reconnect').mockImplementation(() => {});
            });

            afterEach(() => {
                reconnectSpy.mockRestore();
            });

            test('sends it again and saves the answer, because ReconnectApp does not bring the data of that page', async () => {
                // Given a page that asks for its data with an expired session, and a server that sends the data once the session is renewed
                const xhr = jest
                    .spyOn(HttpUtils, 'xhr')
                    .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})
                    .mockResolvedValue({
                        jsonCode: CONST.JSON_CODE.SUCCESS,
                        onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldForceOffline: false}}],
                    });

                // When the request is sent
                await Request.processWithMiddleware(getPageRead());
                await waitForBatchedUpdates();

                // Then the page gets its data and no failure, and the account still catches up on what it missed
                expect(xhr).toHaveBeenCalledTimes(2);
                expect(reauthenticate).toHaveBeenCalledTimes(1);
                expect(reconnectSpy).toHaveBeenCalledTimes(1);
                expect(await Onyx.get(ONYXKEYS.NETWORK)).toEqual({shouldForceOffline: false});
            });

            test('sends it again with the new token when another request already renewed the session', async () => {
                // Given a page that sends several reads, where the session is renewed for one of them before the 407 of another arrives
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
                await waitForBatchedUpdates();
                const xhr = jest
                    .spyOn(HttpUtils, 'xhr')
                    .mockImplementationOnce(() => {
                        NetworkStore.setAuthToken('newToken');
                        return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
                    })
                    .mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

                // When the late 407 is handled
                const response = await Request.processWithMiddleware(getPageRead());

                // Then that part of the page loads too, without renewing the session a second time
                expect(response?.jsonCode).toBe(CONST.JSON_CODE.SUCCESS);
                expect(reauthenticate).not.toHaveBeenCalled();
                expect(xhr).toHaveBeenCalledTimes(2);
                expect(xhr.mock.calls.at(1)?.at(1)).toEqual(expect.objectContaining({authToken: 'newToken'}));
            });

            test('does not send it again for another account that signed in before the 407 arrived', async () => {
                // Given a page read that is still waiting for its answer when the user signs out and signs in to another account
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'firstAccountToken'});
                await waitForBatchedUpdates();
                const xhr = jest
                    .spyOn(HttpUtils, 'xhr')
                    .mockImplementationOnce(async () => {
                        await Onyx.set(ONYXKEYS.SESSION, null);
                        await waitForBatchedUpdates();
                        await Onyx.set(ONYXKEYS.SESSION, {accountID: 2, authToken: 'secondAccountToken'});
                        await waitForBatchedUpdates();
                        return {jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED};
                    })
                    .mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

                // When the 407 for the first account is handled
                await Request.processWithMiddleware(getPageRead());
                await waitForBatchedUpdates();

                // Then nothing is sent or saved, because the page belonged to the account that signed out
                expect(xhr).toHaveBeenCalledTimes(1);
                expect(reauthenticate).not.toHaveBeenCalled();
                expect(reconnectSpy).not.toHaveBeenCalled();
                expect(await Onyx.get(ONYXKEYS.NETWORK)).toBeUndefined();
            });

            test('stops after one more try when the 407 came late and the new token is rejected too', async () => {
                // Given a read whose 407 arrives after another request already renewed the session, and a server that keeps rejecting it
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
                await waitForBatchedUpdates();
                const xhr = jest
                    .spyOn(HttpUtils, 'xhr')
                    .mockImplementationOnce(() => {
                        NetworkStore.setAuthToken('newToken');
                        return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
                    })
                    .mockResolvedValue({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});

                // When the request is sent
                await Request.processWithMiddleware(getPageRead());
                await waitForBatchedUpdates();

                // Then the page shows its failure right away, because the token that was just renewed is not the problem
                expect(xhr).toHaveBeenCalledTimes(2);
                expect(reauthenticate).not.toHaveBeenCalled();
                expect(await Onyx.get(ONYXKEYS.NETWORK)).toEqual({shouldFailAllRequests: true});
            });

            test('does not send a search again that a newer search cancelled while the session was renewed', async () => {
                // Given two searches with an expired session, where typing on cancels the first one while the session is being renewed
                let finishRenewal: (result: {wasSuccessful: boolean}) => void = () => {};
                jest.mocked(reauthenticate).mockReturnValueOnce(
                    new Promise((resolve) => {
                        finishRenewal = resolve;
                    }),
                );
                const xhr = jest
                    .spyOn(HttpUtils, 'xhr')
                    .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})
                    .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})
                    .mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
                const search = (searchInput: string) => {
                    HttpUtils.cancelPendingRequests(READ_COMMANDS.SEARCH_FOR_REPORTS);
                    return Request.processWithMiddleware({
                        command: READ_COMMANDS.SEARCH_FOR_REPORTS,
                        data: {apiRequestType: CONST.API_REQUEST_TYPE.READ, canCancel: true, searchInput},
                    });
                };
                const oldSearch = search('travel');
                await waitForBatchedUpdates();
                const newSearch = search('hotel');
                await waitForBatchedUpdates();

                // When the session is renewed
                finishRenewal({wasSuccessful: true});
                await Promise.all([oldSearch, newSearch]);

                // Then only the new search is sent again, because the results of the old one could replace its results
                expect(xhr.mock.calls.map(([, data]) => data.searchInput)).toEqual(['travel', 'hotel', 'hotel']);
            });

            test('waits for a change made while the session was renewed, because its answer could undo that change', async () => {
                // Given a page read that waits for the session to be renewed, and a change the user makes on that page in the meantime
                let finishRenewal: (result: {wasSuccessful: boolean}) => void = () => {};
                jest.mocked(reauthenticate).mockReturnValueOnce(
                    new Promise((resolve) => {
                        finishRenewal = resolve;
                    }),
                );
                let finishWrite: () => void = () => {};
                const xhr = jest
                    .spyOn(HttpUtils, 'xhr')
                    .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})
                    .mockImplementationOnce(
                        () =>
                            new Promise((resolve) => {
                                finishWrite = () => resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
                            }),
                    )
                    .mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
                const read = Request.processWithMiddleware(getPageRead());
                await waitForBatchedUpdates();
                SequentialQueue.push({command: 'TestWrite', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}});
                await waitForBatchedUpdates();

                // When the session is renewed before the server has saved the change
                finishRenewal({wasSuccessful: true});
                await waitForBatchedUpdates();

                // Then the read is only sent again once the change is saved, like any other read
                expect(xhr.mock.calls.map(([command]) => command)).toEqual(['TestCommand', 'TestWrite']);
                finishWrite();
                await read;
                expect(xhr.mock.calls.map(([command]) => command)).toEqual(['TestCommand', 'TestWrite', 'TestCommand']);
            });

            test.each([
                ['the user signs out', null],
                ['another account signs in', {accountID: 2, authToken: 'secondAccountToken'}],
            ])('is dropped when %s while it waits to be sent again', async (_, newSession) => {
                // Given a page read whose session was renewed, and that waits for a change to be saved before it is sent again
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'expiredToken'});
                await waitForBatchedUpdates();
                let finishWrite: () => void = () => {};
                const xhr = jest.spyOn(HttpUtils, 'xhr').mockImplementation((command) =>
                    command === 'TestWrite'
                        ? new Promise((resolve) => {
                              finishWrite = () => resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
                          })
                        : Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}),
                );
                SequentialQueue.push({command: 'TestWrite', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}});
                await waitForBatchedUpdates();
                const read = Request.processWithMiddleware(getPageRead());
                await waitForBatchedUpdates();

                // When the session of that account ends before the change is saved
                await Onyx.set(ONYXKEYS.SESSION, newSession);
                await waitForBatchedUpdates();
                finishWrite();
                await read;
                await waitForBatchedUpdates();

                // Then the read is not sent again and none of its updates are saved, because the page belonged to the account that signed out
                expect(xhr.mock.calls.filter(([command]) => command === 'TestCommand')).toHaveLength(1);
                expect(await Onyx.get(ONYXKEYS.NETWORK)).toBeUndefined();
            });

            test('runs its failure data when the server rejects it again', async () => {
                // Given a server that keeps rejecting the request, even after the session is renewed
                const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});

                // When the request is sent
                await Request.processWithMiddleware(getPageRead());
                await waitForBatchedUpdates();

                // Then the app stops after one more try and the page shows its normal failure, instead of asking forever
                expect(xhr).toHaveBeenCalledTimes(2);
                expect(reauthenticate).toHaveBeenCalledTimes(1);
                expect(await Onyx.get(ONYXKEYS.NETWORK)).toEqual({shouldFailAllRequests: true});
            });
        });
    });
});
