import * as Reconnect from '@libs/actions/Reconnect';
import redirectToSignIn from '@libs/actions/SignInRedirect';
import Reauthentication, {resetReauthentication} from '@libs/Middleware/Reauthentication';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';
import reauthenticate, {UnableToRetryAuthenticateError} from '@libs/Reauthentication';
import RequestThrottle from '@libs/RequestThrottle';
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

    describe('when reauthentication runs out of retries after several attempts', () => {
        let sleepSpy: jest.SpyInstance;

        beforeEach(() => {
            sleepSpy = jest.spyOn(RequestThrottle.prototype, 'sleep').mockResolvedValueOnce(undefined).mockRejectedValueOnce(undefined);
            NetworkStore.setIsAuthenticating(true);
        });

        afterEach(() => {
            sleepSpy.mockRestore();
            NetworkStore.setIsAuthenticating(false);
            resetReauthentication();
        });

        test('reports the give-up once when every attempt fails on the network', async () => {
            // Given both Authenticate attempts fail on the network
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError()).mockRejectedValueOnce(new UnableToRetryAuthenticateError());

            // When a request hits an expired session and reauthentication gives up
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);

            // Then only the attempt that ran out of retries reports it, so one give-up is one Sentry log and the user stays signed in
            expect(reauthenticate).toHaveBeenCalledTimes(2);
            expect(trackAuthenticationError).toHaveBeenCalledTimes(1);
            expect(trackAuthenticationError).toHaveBeenCalledWith(expect.any(UnableToRetryAuthenticateError), expect.objectContaining({errorType: 'network_retries_exhausted'}));
            expect(redirectToSignIn).not.toHaveBeenCalled();
        });

        test('keeps the session when the last attempt fails on the network after an earlier unexpected error', async () => {
            // Given the first Authenticate attempt fails with an unexpected error and the last one fails on the network
            jest.mocked(reauthenticate).mockRejectedValueOnce(new Error('Something broke')).mockRejectedValueOnce(new UnableToRetryAuthenticateError());

            // When a request hits an expired session and reauthentication gives up
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);

            // Then the last failure decides the outcome, so the earlier error does not sign the user out
            expect(redirectToSignIn).not.toHaveBeenCalled();
            expect(trackAuthenticationError).toHaveBeenCalledTimes(1);
            expect(trackAuthenticationError).toHaveBeenCalledWith(expect.any(UnableToRetryAuthenticateError), expect.objectContaining({errorType: 'network_retries_exhausted'}));
        });
    });

    describe('when reauthentication runs out of retries on network failures', () => {
        let sleepSpy: jest.SpyInstance;

        beforeEach(() => {
            // Every Authenticate attempt fails on the network, and the retry throttle has no retries left
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
            sleepSpy = jest.spyOn(RequestThrottle.prototype, 'sleep').mockRejectedValueOnce(undefined);

            // The real reauthenticate pauses the network before it sends Authenticate
            NetworkStore.setIsAuthenticating(true);
        });

        afterEach(() => {
            sleepSpy.mockRestore();
            NetworkStore.setIsAuthenticating(false);
            resetReauthentication();
        });

        test('keeps the session, unpauses the network and resolves the request as unable to retry', async () => {
            // Given a request with failure updates that hits an expired session
            const resolve = jest.fn();
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'OpenReport',
                commandName: 'OpenReport',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
                failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldFailAllRequests: true}}],
                resolve,
            };

            // When reauthentication gives up
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), request, false);

            // Then the server never rejected the credentials, so the user stays signed in and the network can send requests again
            expect(redirectToSignIn).not.toHaveBeenCalled();
            expect(NetworkStore.isAuthenticating()).toBe(false);

            // And the request fails like any other network failure, keeping its failure updates so its loading state is cleared
            expect(resolve).toHaveBeenCalledWith({jsonCode: CONST.JSON_CODE.UNABLE_TO_RETRY});
            expect(request.failureData).toBeDefined();
        });

        test('rejects a queued write instead of signing out', async () => {
            // Given a queued write with failure updates that hits an expired session
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {
                command: 'TestCommand',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
                failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldFailAllRequests: true}}],
            };

            // When reauthentication gives up
            const result = Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), request, true);

            // Then the write is rejected, which leaves it to the sequential queue's own retries, and the user stays signed in
            await expect(result).rejects.toThrow('Failed to reauthenticate');
            expect(redirectToSignIn).not.toHaveBeenCalled();
            expect(request.failureData).toBeDefined();
        });

        test('reports the failure as a non-actionable log instead of the retries_exhausted exception', async () => {
            // Given a request that hits an expired session
            const request: OnyxRequest<typeof ONYXKEYS.NETWORK> = {command: 'OpenReport', commandName: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}};

            // When reauthentication gives up
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), request, false);

            // Then no sign-out happened, so it is tracked once with the type that goes to Sentry logs
            expect(trackAuthenticationError).toHaveBeenCalledTimes(1);
            expect(trackAuthenticationError).toHaveBeenCalledWith(
                expect.any(UnableToRetryAuthenticateError),
                expect.objectContaining({errorType: 'network_retries_exhausted', functionName: 'reauthenticate', command: 'OpenReport'}),
            );
        });

        test('starts a new reauthentication on the next expired request', async () => {
            // Given the first reauthentication gave up on the network
            const reconnectSpy = jest.spyOn(Reconnect, 'reconnect').mockImplementation(() => {});
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);

            try {
                // When the connection is back and the next request gets a 407
                jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: true});
                await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);

                // Then it reauthenticates again and recovers without signing the user out
                expect(reauthenticate).toHaveBeenCalledTimes(2);
                expect(reconnectSpy).toHaveBeenCalledTimes(1);
                expect(redirectToSignIn).not.toHaveBeenCalled();
            } finally {
                reconnectSpy.mockRestore();
            }
        });
    });

    describe('when reauthentication keeps giving up on network failures', () => {
        let sleepSpy: jest.SpyInstance;
        let reconnectSpy: jest.SpyInstance;

        // One expired request whose reauthentication fails on the network, with no retries left in the throttle
        const giveUpOnNetwork = () => {
            jest.mocked(reauthenticate).mockRejectedValueOnce(new UnableToRetryAuthenticateError());
            return Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);
        };

        beforeEach(() => {
            sleepSpy = jest.spyOn(RequestThrottle.prototype, 'sleep').mockRejectedValue(undefined);
            reconnectSpy = jest.spyOn(Reconnect, 'reconnect').mockImplementation(() => {});
        });

        afterEach(() => {
            sleepSpy.mockRestore();
            reconnectSpy.mockRestore();
            NetworkStore.setIsAuthenticating(false);
            resetReauthentication();
        });

        test('signs the user out once the give-ups reach the limit in a row', async () => {
            // Given every reauthentication before the last allowed one already gave up on the network, as when the server answers
            // Authenticate with an app-level 503 that never takes the app offline
            for (let giveUp = 1; giveUp < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS; giveUp++) {
                await giveUpOnNetwork();
            }
            expect(redirectToSignIn).not.toHaveBeenCalled();

            // When the next reauthentication gives up as well
            await giveUpOnNetwork();

            // Then the loop stops by signing the user out, and that sign-out is reported as the actionable exception
            expect(redirectToSignIn).toHaveBeenCalledTimes(1);
            expect(redirectToSignIn).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.REAUTH_FAILED, 'passwordForm.error.fallback');
            expect(trackAuthenticationError).toHaveBeenLastCalledWith(expect.any(UnableToRetryAuthenticateError), expect.objectContaining({errorType: 'retries_exhausted'}));
        });

        test('starts counting again after a successful reauthentication', async () => {
            // Given reauthentication gave up on the network one time short of the limit
            for (let giveUp = 1; giveUp < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS; giveUp++) {
                await giveUpOnNetwork();
            }

            // When the connection recovers and a reauthentication succeeds, and later ones give up on the network again
            jest.mocked(reauthenticate).mockResolvedValueOnce({wasSuccessful: true});
            await Reauthentication(Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}), {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}}, false);
            for (let giveUp = 1; giveUp < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS; giveUp++) {
                await giveUpOnNetwork();
            }

            // Then only the give-ups since the success count, so the user is still signed in
            expect(redirectToSignIn).not.toHaveBeenCalled();
        });

        test('starts counting again after the limit signs the user out', async () => {
            // Given the give-ups reached the limit and signed the user out
            for (let giveUp = 0; giveUp < CONST.NETWORK.MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS; giveUp++) {
                await giveUpOnNetwork();
            }
            jest.mocked(redirectToSignIn).mockClear();

            // When the user signs in again and the next reauthentication gives up on the network
            await giveUpOnNetwork();

            // Then the new session keeps its full allowance of give-ups instead of being signed out right away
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
    });
});
