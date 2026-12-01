import {waitFor} from '@testing-library/react-native';

import {initReconnect} from '@libs/actions/Reconnect';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS, AUTHENTICATION_COMMAND} from '@libs/API/types';
import type {ApiRequestCommandParameters} from '@libs/API/types';

import CONST from '@src/CONST';
import * as PersistedRequests from '@src/libs/actions/PersistedRequests';
import * as API from '@src/libs/API';
import HttpUtils from '@src/libs/HttpUtils';
import * as MainQueue from '@src/libs/Network/MainQueue';
import * as NetworkStore from '@src/libs/Network/NetworkStore';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import {sequentialQueueRequestThrottle} from '@src/libs/Network/SequentialQueue';
import {getIsOffline, setHasRadio} from '@src/libs/NetworkState';
import * as Request from '@src/libs/Request';
import ONYXKEYS from '@src/ONYXKEYS';
import type {RequestConflictResolver} from '@src/types/onyx/Request';

import type {OnyxKey, OnyxSetInput, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from '../../__mocks__/react-native-onyx';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForNetworkPromises from '../utils/waitForNetworkPromises';

// These split and NVP commands are intentionally plain persistable commands with no special conflict resolution, persistence exclusions, or side-effect handling.
const MOCK_COMMAND_LOWERCASE = WRITE_COMMANDS.UPDATE_SPLIT_TRANSACTION;
const MOCK_READ_COMMAND_LOWERCASE = READ_COMMANDS.GET_REPORT_PRIVATE_NOTE;
const MOCK_COMMAND = WRITE_COMMANDS.SPLIT_TRANSACTION;
const MOCK_READ_COMMAND = READ_COMMANDS.GET_REPORT_PRIVATE_NOTE;
const MOCK_COMMAND_ONE = WRITE_COMMANDS.SPLIT_TRANSACTION;
const MOCK_COMMAND_TWO = WRITE_COMMANDS.UPDATE_SPLIT_TRANSACTION;
const MOCK_READ_COMMAND_TWO = READ_COMMANDS.GET_REPORT_PRIVATE_NOTE;
const MOCK_COMMAND_THREE = WRITE_COMMANDS.SET_NAME_VALUE_PAIR;
const MOCK_WRITE_COMMAND_ONE = WRITE_COMMANDS.DELETE_USER_AVATAR;
const MOCK_WRITE_COMMAND_TWO = WRITE_COMMANDS.CLEAR_STATUS;
const MOCK_READ_COMMAND_ONE = READ_COMMANDS.OPEN_PAYMENTS_PAGE;
const MOCK_ENABLE_COMMAND = WRITE_COMMANDS.SET_POLICY_RULES_ENABLED;
const COMMAND_A = WRITE_COMMANDS.SPLIT_TRANSACTION;
const COMMAND_B = WRITE_COMMANDS.UPDATE_SPLIT_TRANSACTION;
const COMMAND_C = WRITE_COMMANDS.SET_NAME_VALUE_PAIR;
const SPLIT_AMOUNT_PARAM = 'splits[0][amount]';

const splitParams = (amount = 1): ApiRequestCommandParameters[typeof MOCK_COMMAND] => ({
    transactionID: 'test-transaction',
    [SPLIT_AMOUNT_PARAM]: amount,
});
const nameValueParams = (value: string): ApiRequestCommandParameters[typeof MOCK_COMMAND_THREE] => ({name: 'test', value});
const openAppParams = (): ApiRequestCommandParameters[typeof WRITE_COMMANDS.OPEN_APP] => ({policyIDList: [], enablePriorityModeFilter: true});
const logOutParams = (): ApiRequestCommandParameters[typeof SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT] => ({
    authToken: 'token',
    partnerUserID: '',
    partnerName: '',
    partnerPassword: '',
    shouldRetry: false,
});
const readParams = (reportID: string): ApiRequestCommandParameters[typeof MOCK_READ_COMMAND] => ({reportID});

jest.mock('@src/libs/Log');

Onyx.init({
    keys: ONYXKEYS,
});
initReconnect();

type Response = {
    ok?: boolean;
    status?: ValueOf<typeof CONST.HTTP_STATUS> | ValueOf<typeof CONST.JSON_CODE>;
    jsonCode?: ValueOf<typeof CONST.JSON_CODE>;
    json?: () => Promise<Response>;
    title?: ValueOf<typeof CONST.ERROR_TITLE>;
    type?: ValueOf<typeof CONST.ERROR_TYPE>;
};

type XhrCalls = Array<{
    resolve: (value: Response | PromiseLike<Response>) => void;
    reject: (value: unknown) => void;
}>;

const originalXHR = HttpUtils.xhr;

beforeEach(() => {
    global.fetch = TestHelper.getGlobalFetchMock();
    HttpUtils.xhr = originalXHR;
    setHasRadio(true);

    MainQueue.clear();
    HttpUtils.cancelPendingRequests();
    PersistedRequests.clear();
    sequentialQueueRequestThrottle.clear();
    NetworkStore.checkRequiredData();

    // Wait for any Log command to finish and Onyx to fully clear
    return waitForBatchedUpdates()
        .then(() => Onyx.clear())
        .then(waitForBatchedUpdates);
});

afterEach(() => {
    NetworkStore.resetHasReadRequiredDataFromStorage();
    Onyx.addDelayToConnectCallback(0);
    jest.clearAllMocks();
});

/* eslint-disable rulesdir/no-multiple-api-calls */
/* eslint-disable rulesdir/no-api-side-effects-method */
describe('APITests', () => {
    test('All writes should be persisted while offline', () => {
        // We don't expect calls `xhr` so we make the test fail if such call is made
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockRejectedValue(new Error('Unexpected xhr call'));

        // Given we're offline
        return Promise.resolve(setHasRadio(false))
            .then(() => {
                // When API Writes and Reads are called
                API.write(MOCK_COMMAND_LOWERCASE, splitParams(1));
                API.read(MOCK_READ_COMMAND_LOWERCASE, readParams('value2'));
                API.write(MOCK_COMMAND_LOWERCASE, splitParams(3));
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Then `xhr` should only be called for the read (where it would not succeed in real life) and write requests should be persisted to storage
                expect(xhr).toHaveBeenCalledTimes(1);

                const persisted = PersistedRequests.getAll();
                expect(persisted).toEqual([
                    expect.objectContaining({command: MOCK_COMMAND_LOWERCASE, data: expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 1})}),
                    expect.objectContaining({command: MOCK_COMMAND_LOWERCASE, data: expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 3})}),
                ]);

                PersistedRequests.clear();
                return waitForBatchedUpdates();
            })
            .then(() => {
                expect(PersistedRequests.getAll()).toEqual([]);
            });
    });

    test('API.write should default shouldRetry to true when the caller did not set it', () => {
        jest.spyOn(HttpUtils, 'xhr').mockRejectedValue(new Error('Unexpected xhr call'));

        return Promise.resolve(setHasRadio(false))
            .then(() => {
                API.write(MOCK_COMMAND_LOWERCASE, splitParams(1));
                return waitForBatchedUpdates();
            })
            .then(() => {
                const persisted = PersistedRequests.getAll();
                expect(persisted).toEqual([expect.objectContaining({command: MOCK_COMMAND_LOWERCASE, data: expect.objectContaining({shouldRetry: true})})]);

                PersistedRequests.clear();
                return waitForBatchedUpdates();
            });
    });

    test('API.write should preserve an explicit shouldRetry: false instead of forcing it to true', () => {
        jest.spyOn(HttpUtils, 'xhr').mockRejectedValue(new Error('Unexpected xhr call'));

        return Promise.resolve(setHasRadio(false))
            .then(() => {
                API.write(WRITE_COMMANDS.OPEN_REPORT, {reportID: 'test-report', shouldRetry: false});
                return waitForBatchedUpdates();
            })
            .then(() => {
                const persisted = PersistedRequests.getAll();
                expect(persisted).toEqual([expect.objectContaining({command: WRITE_COMMANDS.OPEN_REPORT, data: expect.objectContaining({shouldRetry: false})})]);

                PersistedRequests.clear();
                return waitForBatchedUpdates();
            });
    });

    test('Write requests should resume when we are online', () => {
        // We're setting up a basic case where all requests succeed when we resume connectivity
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

        // Given we have some requests made while we're offline
        setHasRadio(false);
        return (
            Onyx.multiSet({
                [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test', autoGeneratedPassword: 'passwd'},
                [ONYXKEYS.SESSION]: {authToken: 'testToken'},
            })
                .then(() => {
                    // When API Write commands are made
                    API.write(MOCK_COMMAND_LOWERCASE, splitParams(1));
                    API.write(MOCK_COMMAND_LOWERCASE, splitParams(2));
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    const persisted = PersistedRequests.getAll();
                    expect(persisted).toHaveLength(2);
                })

                // When we resume connectivity
                .then(() => Promise.resolve(setHasRadio(true)))
                .then(waitForBatchedUpdates)
                .then(() => {
                    expect(getIsOffline()).toBe(false);
                    expect(SequentialQueue.isRunning()).toBe(false);

                    // Then `xhr` should be called with expected data, and the persisted queue should be empty
                    expect(xhr).toHaveBeenCalledTimes(2);
                    expect(xhr.mock.calls).toEqual([
                        expect.arrayContaining([MOCK_COMMAND_LOWERCASE, expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 1})]),
                        expect.arrayContaining([MOCK_COMMAND_LOWERCASE, expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 2})]),
                    ]);

                    const persisted = PersistedRequests.getAll();
                    expect(persisted).toEqual([]);
                })
        );
    });

    test('Write request should not be cleared until a backend response occurs', () => {
        // We're setting up xhr handler that will resolve calls programmatically
        const xhrCalls: XhrCalls = [];
        const promises: Array<Promise<Response>> = [];

        jest.spyOn(HttpUtils, 'xhr').mockImplementation(() => {
            promises.push(
                new Promise((resolve, reject) => {
                    xhrCalls.push({resolve, reject});
                }),
            );

            const promise = promises.slice(-1).at(0);
            if (promise === undefined) {
                throw new Error('Promise is undefined');
            }
            return promise;
        });

        // Given we have some requests made while we're offline
        return (
            Promise.resolve(setHasRadio(false))
                .then(() => {
                    // When API Write commands are made
                    API.write(MOCK_COMMAND_LOWERCASE, splitParams(1));
                    API.write(MOCK_COMMAND_LOWERCASE, splitParams(2));
                    return waitForBatchedUpdates();
                })

                // When we resume connectivity
                .then(() => Promise.resolve(setHasRadio(true)))
                .then(waitForBatchedUpdates)
                .then(() => {
                    // Then requests should remain persisted until the xhr call is resolved
                    expect(PersistedRequests.getAll().length).toEqual(1);

                    xhrCalls.at(0)?.resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
                    return waitForBatchedUpdates();
                })
                .then(waitForBatchedUpdates)
                .then(() => {
                    expect(PersistedRequests.getAll().length).toEqual(0);
                    expect(PersistedRequests.getOngoingRequest()).toEqual(
                        expect.objectContaining({command: MOCK_COMMAND_LOWERCASE, data: expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 2})}),
                    );

                    // When a request fails it should be retried
                    xhrCalls.at(1)?.reject(new Error(CONST.ERROR.FAILED_TO_FETCH));
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    // The ongoingRequest it is moving back to the persistedRequests queue
                    expect(PersistedRequests.getAll().length).toEqual(1);
                    expect(PersistedRequests.getAll()).toEqual([expect.objectContaining({command: MOCK_COMMAND_LOWERCASE, data: expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 2})})]);
                    // We need to advance past the request throttle back off timer because the request won't be retried until then
                    return new Promise((resolve) => {
                        setTimeout(resolve, CONST.NETWORK.MAX_RANDOM_RETRY_WAIT_TIME_MS);
                    }).then(waitForBatchedUpdates);
                })
                .then(() => {
                    // A new promise is created after the back off timer
                    // Finally, after it succeeds the queue should be empty
                    xhrCalls.at(2)?.resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    expect(PersistedRequests.getAll().length).toEqual(0);
                    expect(PersistedRequests.getOngoingRequest()).toBeNull();
                })
        );
    });

    // Given a retry response create a mock and run some expectations for retrying requests

    const retryExpectations = (response: Response) => {
        const successfulResponse: Response = {
            ok: true,
            jsonCode: CONST.JSON_CODE.SUCCESS,
            // We have to mock response.json() too
            json: () => Promise.resolve(successfulResponse),
        };

        // Given a mock where a retry response is returned twice before a successful response
        global.fetch = jest.fn().mockResolvedValueOnce(response).mockResolvedValueOnce(response).mockResolvedValueOnce(successfulResponse);

        // Given we have a request made while we're offline
        return (
            Promise.resolve(setHasRadio(false))
                .then(() => {
                    // When API Write commands are made
                    API.write(MOCK_COMMAND_LOWERCASE, splitParams(1));
                    return waitForNetworkPromises();
                })

                // When we resume connectivity
                .then(() => Promise.resolve(setHasRadio(true)))
                .then(waitForBatchedUpdates)
                .then(() => {
                    // Then there has only been one request so far
                    expect(global.fetch).toHaveBeenCalledTimes(1);

                    // And we still have 1 persisted request since it failed
                    expect(PersistedRequests.getAll().length).toEqual(1);
                    expect(PersistedRequests.getAll()).toEqual([expect.objectContaining({command: MOCK_COMMAND_LOWERCASE, data: expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 1})})]);

                    // We let the SequentialQueue process again after its wait time
                    return new Promise((resolve) => {
                        setTimeout(resolve, sequentialQueueRequestThrottle.getLastRequestWaitTime());
                    });
                })
                .then(() => {
                    // Then we have retried the failing request
                    expect(global.fetch).toHaveBeenCalledTimes(2);

                    // And we still have 1 persisted request since it failed
                    expect(PersistedRequests.getAll().length).toEqual(1);
                    expect(PersistedRequests.getAll()).toEqual([expect.objectContaining({command: MOCK_COMMAND_LOWERCASE, data: expect.objectContaining({[SPLIT_AMOUNT_PARAM]: 1})})]);

                    // We let the SequentialQueue process again after its wait time
                    return new Promise((resolve) => {
                        setTimeout(resolve, sequentialQueueRequestThrottle.getLastRequestWaitTime());
                    }).then(waitForBatchedUpdates);
                })
                .then(() => {
                    // Then the request is retried again
                    expect(global.fetch).toHaveBeenCalledTimes(3);

                    // The request succeeds so the queue is empty
                    expect(PersistedRequests.getAll().length).toEqual(0);
                })
        );
    };

    test.each([CONST.HTTP_STATUS.INTERNAL_SERVER_ERROR, CONST.HTTP_STATUS.BAD_GATEWAY, CONST.HTTP_STATUS.GATEWAY_TIMEOUT, CONST.HTTP_STATUS.UNKNOWN_ERROR])(
        'Write requests with http status %d are retried',

        // Given that a request resolves as not ok and with a particular http status
        // When we make a persisted request and the http status represents a server error then it is retried with exponential back off
        (httpStatus) => retryExpectations({ok: false, status: httpStatus}),
    );

    test('write requests are retried when Auth is down', () => {
        // Given the response data returned when auth is down
        const responseData: Response = {
            ok: true,
            status: CONST.JSON_CODE.SUCCESS,
            jsonCode: CONST.JSON_CODE.EXP_ERROR,
            title: CONST.ERROR_TITLE.SOCKET,
            type: CONST.ERROR_TYPE.SOCKET,
        };

        // We have to mock response.json() too
        const authIsDownResponse = {
            ...responseData,
            json: () => Promise.resolve(responseData),
        };

        // When we make a request and auth is down then we retry until it's back
        return retryExpectations(authIsDownResponse);
    });

    test('Write request can trigger reauthentication for anything retryable', () => {
        // We're setting up xhr handler that rejects once with a 407 code and again with success
        const xhr = jest
            .spyOn(HttpUtils, 'xhr')
            .mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS}) // Default
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}) // Initial call to test command return 407
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS}) // Call to Authenticate return 200
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS}); // Original command return 200

        // Given we have a request made while we're offline and we have credentials available to reauthenticate
        Onyx.merge(ONYXKEYS.CREDENTIALS, {autoGeneratedLogin: 'test', autoGeneratedPassword: 'passwd'});
        return (
            waitForBatchedUpdates()
                .then(() => Promise.resolve(setHasRadio(false)))
                .then(() => {
                    API.write(MOCK_COMMAND, splitParams(1));
                    return waitForBatchedUpdates();
                })

                // When we resume connectivity
                .then(() => Promise.resolve(setHasRadio(true)))
                .then(waitForBatchedUpdates)
                .then(() => {
                    const nonLogCalls = xhr.mock.calls.filter(([commandName]) => commandName !== 'Log');

                    // The request should be retried once and reauthenticate should be called the second time
                    // expect(xhr).toHaveBeenCalledTimes(3);
                    const [call1, call2, call3] = nonLogCalls;
                    const [commandName1] = call1;
                    const [commandName2] = call2;
                    const [commandName3] = call3;
                    expect(commandName1).toBe(MOCK_COMMAND);
                    expect(commandName2).toBe(AUTHENTICATION_COMMAND);
                    expect(commandName3).toBe(MOCK_COMMAND);
                })
        );
    });

    test('a write the server keeps rejecting after reauthentication is given up after the retry limit and the queue moves on', async () => {
        // Given a write that always gets a 407 even with a fresh token, like a request with a stale baked-in token or an empty body, queued ahead of a normal write
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockImplementation((command, data) => {
            if (command === MOCK_COMMAND && data[SPLIT_AMOUNT_PARAM] === 1) {
                return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            }
            return Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, authToken: 'newToken'});
        });
        jest.spyOn(sequentialQueueRequestThrottle, 'getRequestWaitTime').mockReturnValue(1);

        await Onyx.merge(ONYXKEYS.CREDENTIALS, {autoGeneratedLogin: 'test', autoGeneratedPassword: 'passwd'});
        await waitForBatchedUpdates();
        setHasRadio(false);
        API.write(MOCK_COMMAND, splitParams(1), {
            failureData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.IS_LOADING_REPORT_DATA, value: false}],
        });
        API.write(MOCK_COMMAND, splitParams(2));
        await waitForBatchedUpdates();
        // When the app comes back online and the queue runs
        setHasRadio(true);

        await waitFor(() => expect(PersistedRequests.getAll().length + (PersistedRequests.getOngoingRequest() ? 1 : 0)).toBe(0), {timeout: 5000});

        const callsFor = (amount: number) => xhr.mock.calls.filter(([command, data]) => command === MOCK_COMMAND && data[SPLIT_AMOUNT_PARAM] === amount);
        const authenticateCalls = xhr.mock.calls.filter(([command]) => command === AUTHENTICATION_COMMAND);

        // Then the write is sent twice per attempt (once plus one inline replay) for the first try and MAX_REQUEST_RETRIES retries, and no more
        expect(callsFor(1)).toHaveLength(2 * (CONST.NETWORK.MAX_REQUEST_RETRIES + 1));
        expect(authenticateCalls).toHaveLength(CONST.NETWORK.MAX_REQUEST_RETRIES + 1);

        // And the give-up applies the failure data, so the next write still reaches the server
        expect(await getOnyxValue(ONYXKEYS.IS_LOADING_REPORT_DATA)).toBe(false);
        expect(callsFor(2)).toHaveLength(1);
        expect(PersistedRequests.getAll()).toHaveLength(0);
    });

    test('several actions made while offline will get added in the order they are created', () => {
        // Given offline state where all requests will eventually succeed without issue
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 6 persistable commands and one not persistable
                API.write(MOCK_COMMAND, splitParams(1));
                API.write(MOCK_COMMAND, splitParams(2));
                API.write(MOCK_COMMAND, splitParams(3));
                API.read(MOCK_READ_COMMAND, readParams('not-persisted'));
                API.write(MOCK_COMMAND, splitParams(4));
                API.write(MOCK_COMMAND, splitParams(5));
                API.write(MOCK_COMMAND, splitParams(6));

                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect all 7 calls to have been made and for the Writes to be made in the order that we made them
                // The read command would have been made first (and would have failed in real-life)
                expect(xhr.mock.calls.length).toBe(7);
                expect(xhr.mock.calls.at(0)?.[1].reportID).toBe('not-persisted');
                expect(xhr.mock.calls.at(1)?.[1]['splits[0][amount]']).toBe(1);
                expect(xhr.mock.calls.at(2)?.[1]['splits[0][amount]']).toBe(2);
                expect(xhr.mock.calls.at(3)?.[1]['splits[0][amount]']).toBe(3);
                expect(xhr.mock.calls.at(4)?.[1]['splits[0][amount]']).toBe(4);
                expect(xhr.mock.calls.at(5)?.[1]['splits[0][amount]']).toBe(5);
                expect(xhr.mock.calls.at(6)?.[1]['splits[0][amount]']).toBe(6);
            });
    });

    test('several actions made while offline will get added in the order they are created when we need to reauthenticate', () => {
        // Given offline state where all requests will eventually succeed without issue and assumed to be valid credentials
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}).mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'test'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test', autoGeneratedPassword: 'passwd'},
        })
            .then(() => {
                // When we queue 6 persistable commands
                API.write(MOCK_COMMAND, splitParams(1));
                API.write(MOCK_COMMAND, splitParams(2));
                API.write(MOCK_COMMAND, splitParams(3));
                API.write(MOCK_COMMAND, splitParams(4));
                API.write(MOCK_COMMAND, splitParams(5));
                API.write(MOCK_COMMAND, splitParams(6));
                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect only 8 calls to have been made total and for them to be made in the order that we made them despite requiring reauthentication
                expect(xhr.mock.calls.length).toBe(8);
                expect(xhr.mock.calls.at(0)?.[1]['splits[0][amount]']).toBe(1);

                // Our call to Authenticate will not have an "amount" field
                expect(xhr.mock.calls.at(1)?.[1]['splits[0][amount]']).not.toBeDefined();

                // Rest of the calls have the expected params and are called in sequence
                expect(xhr.mock.calls.at(2)?.[1]['splits[0][amount]']).toBe(1);
                expect(xhr.mock.calls.at(3)?.[1]['splits[0][amount]']).toBe(2);
                expect(xhr.mock.calls.at(4)?.[1]['splits[0][amount]']).toBe(3);
                expect(xhr.mock.calls.at(5)?.[1]['splits[0][amount]']).toBe(4);
                expect(xhr.mock.calls.at(6)?.[1]['splits[0][amount]']).toBe(5);
                expect(xhr.mock.calls.at(7)?.[1]['splits[0][amount]']).toBe(6);
            });
    });

    test('Sequential queue will succeed if triggered while reauthentication via main queue is in progress', () => {
        // Given offline state where all requests will eventually succeed without issue and assumed to be valid credentials
        const xhr = jest
            .spyOn(HttpUtils, 'xhr')
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})
            .mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED})
            .mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS, authToken: 'newToken'});

        setHasRadio(true);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'oldToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue both non-persistable and persistable commands that will trigger reauthentication and go offline at the same time
                API.makeRequestWithSideEffects('AuthenticatePusher', {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    socket_id: 'socket_id',
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    channel_name: 'channel_name',
                    shouldRetry: false,
                    forceNetworkRequest: false,
                });

                // setHasRadio is synchronous — offline state is immediate
                setHasRadio(false);
                expect(getIsOffline()).toBe(true);
                expect(NetworkStore.isAuthenticating()).toBe(false);
                return waitForBatchedUpdates();
            })
            .then(() => {
                API.write(MOCK_COMMAND, splitParams());
                expect(PersistedRequests.getAll().length).toBe(1);
                expect(getIsOffline()).toBe(true);
                expect(SequentialQueue.isRunning()).toBe(false);
                expect(NetworkStore.isAuthenticating()).toBe(false);

                // We should only have a single call at this point as the main queue is stopped since we've gone offline
                expect(xhr.mock.calls.length).toBe(1);

                waitForBatchedUpdates();

                // Come back from offline to trigger the sequential queue flush
                setHasRadio(true);
            })
            .then(() => {
                // Wait for the deferred flush and queue processing to complete
                return waitForBatchedUpdates();
            })
            .then(() => {
                // Then we should expect to see that...
                // The sequential queue has stopped
                expect(SequentialQueue.isRunning()).toBe(false);

                // All persisted requests have run
                expect(PersistedRequests.getAll().length).toBe(0);

                // We are not offline anymore
                expect(getIsOffline()).toBe(false);

                // First call to xhr is the AuthenticatePusher request that could not call Authenticate because we went offline
                const [firstCommand] = xhr.mock.calls.at(0) ?? [];
                expect(firstCommand).toBe('AuthenticatePusher');

                // Second call to xhr is the MockCommand that also failed with a 407
                const [secondCommand] = xhr.mock.calls.at(1) ?? [];
                expect(secondCommand).toBe(MOCK_COMMAND);

                // Third command should be the call to Authenticate
                const [thirdCommand] = xhr.mock.calls.at(2) ?? [];
                expect(thirdCommand).toBe(AUTHENTICATION_COMMAND);

                const [fourthCommand] = xhr.mock.calls.at(3) ?? [];
                expect(fourthCommand).toBe(MOCK_COMMAND);

                // We are using the new authToken
                expect(NetworkStore.getAuthToken()).toBe('newToken');

                // We are no longer authenticating
                expect(NetworkStore.isAuthenticating()).toBe(false);
            });
    });

    test('Sequential queue will not run until credentials are read', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr');
        const processWithMiddleware = jest.spyOn(Request, 'processWithMiddleware');

        // Given a simulated a condition where the credentials have not yet been read from storage and we are offline
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.CREDENTIALS]: {},
            [ONYXKEYS.SESSION]: null,
        })
            .then(waitForBatchedUpdates)
            .then(() => {
                expect(getIsOffline()).toBe(true);

                NetworkStore.resetHasReadRequiredDataFromStorage();

                // And queue a Write request while offline
                API.write(MOCK_COMMAND, splitParams());

                // Then we should expect the request to get persisted
                expect(PersistedRequests.getAll().length).toBe(1);

                // When we go online and wait for promises to resolve
                return Promise.resolve(setHasRadio(true));
            })
            .then(waitForBatchedUpdates)
            .then(() => {
                expect(processWithMiddleware).toHaveBeenCalled();

                // Then we should not expect XHR to run
                expect(xhr).not.toHaveBeenCalled();

                // When we set our credentials and authToken
                return Onyx.multiSet({
                    [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
                    [ONYXKEYS.SESSION]: {authToken: 'oldToken'},
                });
            })
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then we should expect XHR to run
                expect(xhr).toHaveBeenCalled();
            });
    });

    test('Write request will move directly to the SequentialQueue when we are online and block non-Write requests', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr');
        return Promise.resolve(setHasRadio(true))
            .then(() => {
                // GIVEN that we are online
                expect(getIsOffline()).toBe(false);

                // WHEN we make a request that should be retried, one that should not, and another that should
                API.write(MOCK_COMMAND_ONE, splitParams());
                API.read(MOCK_READ_COMMAND_TWO, readParams('value2'));
                API.write(MOCK_COMMAND_THREE, nameValueParams('value3'));

                // THEN the retryable requests should immediately be added to the persisted requests
                expect(PersistedRequests.getLength()).toBe(2);

                // WHEN we wait for the queue to run and finish processing
                return waitForBatchedUpdates();
            })
            .then(() => {
                // THEN the queue should be stopped and there should be no more requests to run
                expect(SequentialQueue.isRunning()).toBe(false);
                expect(PersistedRequests.getAll().length).toBe(0);
                // And our Write request should run before our non persistable one in a blocking way
                const firstRequest = xhr.mock.calls.at(0);
                const [firstRequestCommandName] = firstRequest ?? [];
                expect(firstRequestCommandName).toBe(MOCK_COMMAND_ONE);

                const secondRequest = xhr.mock.calls.at(1);
                const [secondRequestCommandName] = secondRequest ?? [];
                expect(secondRequestCommandName).toBe(MOCK_COMMAND_THREE);

                // WHEN we advance the main queue timer and wait for promises
                return new Promise((resolve) => {
                    setTimeout(resolve, CONST.NETWORK.PROCESS_REQUEST_DELAY_MS);
                });
            })
            .then(() => {
                // THEN we should see that our third (non-persistable) request has run last
                const thirdRequest = xhr.mock.calls.at(2);
                const [thirdRequestCommandName] = thirdRequest ?? [];
                expect(thirdRequestCommandName).toBe(MOCK_READ_COMMAND_TWO);
            });
    });

    test('All write requests are in the queue should be called even some of them are the same', () => {
        // Given offline state where all requests will eventually succeed without issue
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 3 persistable commands and two of them are the same
                API.write(MOCK_COMMAND, splitParams(1));
                API.write(MOCK_COMMAND, splitParams(2));
                API.write(MOCK_COMMAND, splitParams(1));

                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect all 3 calls to have been made and for the Writes to be made in the order that we made them
                expect(xhr.mock.calls.length).toBe(3);
                expect(xhr.mock.calls.at(0)?.[1]['splits[0][amount]']).toBe(1);
                expect(xhr.mock.calls.at(1)?.[1]['splits[0][amount]']).toBe(2);
                expect(xhr.mock.calls.at(2)?.[1]['splits[0][amount]']).toBe(1);
            });
    });

    test('Read request should not stuck when SequentialQueue is paused and resumed', async () => {
        // Given 2 WRITE requests and 1 READ request where the first write request pauses the SequentialQueue
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({previousUpdateID: 1});
        API.write(MOCK_WRITE_COMMAND_ONE, null);
        API.write(MOCK_WRITE_COMMAND_TWO, null);
        API.read(MOCK_READ_COMMAND_ONE, null);

        await waitForBatchedUpdates();

        // When the SequentialQueue is unpaused
        SequentialQueue.unpause();

        await waitForBatchedUpdates();

        // Then the pending READ command should be called
        const [thirdCommand] = xhr.mock.calls.at(2) ?? [];
        expect(thirdCommand).toBe(MOCK_READ_COMMAND_ONE);
    });

    test('duplicated write APIs with resolveDuplicationConflictAction conflict', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 3 duplicate persistable commands
                API.writeWithNoDuplicatesConflictAction(MOCK_COMMAND, splitParams(1));
                API.writeWithNoDuplicatesConflictAction(MOCK_COMMAND, splitParams(2));
                API.writeWithNoDuplicatesConflictAction(MOCK_COMMAND, splitParams(3));
                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect only 1 call to have been made and for the Writes to be made at the last one that was made
                expect(xhr.mock.calls.length).toBe(1);
                expect(xhr.mock.calls.at(0)?.[1]['splits[0][amount]']).toBe(3);
            });
    });

    test('different write APIs with resolveDuplicationConflictAction conflict', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 3 different persistable commands
                API.writeWithNoDuplicatesConflictAction(MOCK_COMMAND_ONE, splitParams(1));
                API.writeWithNoDuplicatesConflictAction(MOCK_COMMAND_TWO, splitParams(2));
                API.writeWithNoDuplicatesConflictAction(MOCK_COMMAND_THREE, nameValueParams('value3'));
                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect all 3 calls to have been made and for the Writes to be made in the order that we made them
                expect(xhr.mock.calls.length).toBe(3);
                expect(xhr.mock.calls.at(0)?.[1]['splits[0][amount]']).toBe(1);
                expect(xhr.mock.calls.at(1)?.[1]['splits[0][amount]']).toBe(2);
                expect(xhr.mock.calls.at(2)?.[1].value).toBe('value3');
            });
    });

    test('duplicated write APIs with resolveEnableFeatureConflicts conflict and same policyID', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 3 duplicate persistable commands with same policyID and different enabled values
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: true});
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: false});
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: true});
                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect only 1 call to have been made and for the Writes to be made at the first one that was made
                expect(xhr.mock.calls.length).toBe(1);
                expect(xhr.mock.calls.at(0)?.[1].enabled).toBe(true);
            });
    });

    test('consecutively enable and disable a feature with resolveEnableFeatureConflicts conflict', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 2 duplicate persistable commands with same policyID and true and false enabled values
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: true});
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: false});
                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect no calls is made
                expect(xhr.mock.calls.length).toBe(0);
            });
    });

    test('multiple write APIs with resolveEnableFeatureConflicts conflict with different policyIDs', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 3 different persistable commands with different policyIDs
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: true});
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '2', enabled: false});
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '3', enabled: true});
                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect all 3 calls to have been made and for the Writes to be made in the order that we made them
                expect(xhr.mock.calls.length).toBe(3);
                expect(xhr.mock.calls.at(0)?.[1].policyID).toBe('1');
                expect(xhr.mock.calls.at(1)?.[1].policyID).toBe('2');
                expect(xhr.mock.calls.at(2)?.[1].policyID).toBe('3');
            });
    });

    test('multiple write APIs with resolveEnableFeatureConflicts conflict with some different policyIDs', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        })
            .then(() => {
                // When we queue 3 different persistable commands with only 2 policyIDs
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: true});
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '2', enabled: false});
                API.writeWithNoDuplicatesEnableFeatureConflicts(MOCK_ENABLE_COMMAND, {policyID: '1', enabled: false});
                return waitForBatchedUpdates();
            })
            .then(() => Promise.resolve(setHasRadio(true)))
            .then(waitForBatchedUpdates)
            .then(() => {
                // Then expect only 1 call to have been made and for the Writes that have unique policyID to be made
                expect(xhr.mock.calls.length).toBe(1);
                expect(xhr.mock.calls.at(0)?.[1].policyID).toBe('2');
            });
    });

    test('OpenApp with writeWithNoDuplicatesOpenAppConflictAction drops a duplicate while one is in flight, unless the caller opts out', async () => {
        // Hold the first OpenApp on the wire, so the decision is made against the in-flight request.
        const xhrCalls: XhrCalls = [];
        const xhr = jest
            .spyOn(HttpUtils, 'xhr')
            .mockImplementationOnce(
                () =>
                    new Promise((resolve, reject) => {
                        xhrCalls.push({resolve, reject});
                    }),
            )
            .mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test_user', autoGeneratedPassword: 'password'},
        });

        try {
            API.writeWithNoDuplicatesOpenAppConflictAction(openAppParams());
            await waitForBatchedUpdates();
            expect(PersistedRequests.getOngoingRequest()?.command).toBe(WRITE_COMMANDS.OPEN_APP);

            await API.writeWithNoDuplicatesOpenAppConflictAction(openAppParams());
            expect(PersistedRequests.getAll()).toHaveLength(0);

            await API.writeWithNoDuplicatesOpenAppConflictAction(openAppParams(), {}, false);
            expect(PersistedRequests.getAll()).toHaveLength(1);
        } finally {
            // Release the held request even if an assertion failed, so the queue is not stranded for the rest of the file.
            xhrCalls.at(0)?.resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
        }
        await SequentialQueue.waitForIdle();
        await waitForBatchedUpdates();

        expect(xhr.mock.calls.filter(([command]) => command === WRITE_COMMANDS.OPEN_APP)).toHaveLength(2);
    });

    test('Write request with supportal insufficient permissions (411) suppresses retry, applies failureData, and triggers modal', () => {
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: 411, message: 'You are not authorized to take this action when support logged in.'});

        const onyxUpdateSpy = jest.spyOn(Onyx, 'update');
        const onyxSetSpy = jest.spyOn(Onyx, 'set');

        const failureData: Array<OnyxUpdate<typeof ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY>> = [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY,
                value: 'onboarding.errorSelection',
            },
        ];

        setHasRadio(true);
        return Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'anyToken', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT},
        })
            .then(() => {
                API.write(MOCK_COMMAND, splitParams(), {failureData});
                return waitForNetworkPromises();
            })
            .then(waitForBatchedUpdates)
            .then(() => {
                // Should only call once (no retries)
                expect(xhr).toHaveBeenCalledTimes(1);

                // Request should not remain in the persisted queue
                expect(PersistedRequests.getAll().length).toBe(0);

                // Failure data should be applied through Onyx.update at flush time
                const failureApplied = onyxUpdateSpy.mock.calls.some(([updates]) => {
                    if (!Array.isArray(updates)) {
                        return false;
                    }
                    return updates.some((u) => u?.key === ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY && u?.value === 'onboarding.errorSelection');
                });
                expect(failureApplied).toBe(true);

                // Supportal permission middleware should have set the modal payload via Onyx.set
                const supportalModalSet = onyxSetSpy.mock.calls.some(([key, payload]) => {
                    if (key !== ONYXKEYS.SUPPORTAL_PERMISSION_DENIED) {
                        return false;
                    }
                    if (typeof payload !== 'object' || payload === null) {
                        return false;
                    }
                    return 'command' in payload && payload.command === MOCK_COMMAND;
                });
                expect(supportalModalSet).toBe(true);
            });
    });

    test('makeRequestWithSideEffects sends the request to the server it is pinned to', async () => {
        // Given a network layer that records what it is asked to send
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

        // When a LogOut is pinned to QA, as when signing out of the server being left
        await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, logOutParams(), {}, CONST.SERVER.QA);

        // Then the pin reaches HttpUtils.xhr, which builds the URL from it, so a server switch made meanwhile doesn't redirect it
        expect(xhr).toHaveBeenCalledTimes(1);
        expect(xhr).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.anything(), undefined, undefined, false, CONST.SERVER.QA);
    });

    test('makeRequestWithSideEffects without a pinned server follows the active server', async () => {
        // Given a network layer that records what it is asked to send
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

        // When a request is sent without a server
        await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, logOutParams(), {});

        // Then no server is passed on, so the URL is built from whatever server is active when it is sent
        expect(xhr).toHaveBeenCalledTimes(1);
        expect(xhr).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, expect.anything(), undefined, undefined, false, undefined);
    });
});

// Issue: https://github.com/Expensify/App/issues/80759
describe('API.write() persistence guarantees', () => {
    // BUG: Currently, prepareRequest() applies optimistic data via Onyx.update() BEFORE
    // processRequest() persists the request via SequentialQueue.push(). This test documents
    // the buggy ordering. When the bug is fixed, flip the final assertion to toBe(true).
    test('Issue 1: should persist the request before applying optimistic data', () => {
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test', autoGeneratedPassword: 'passwd'},
            [ONYXKEYS.SESSION]: {authToken: 'testToken'},
        }).then(() => {
            let optimisticDataApplied = false;
            let requestPersistedBeforeOptimistic = false;

            const updateMock = jest.spyOn(Onyx, 'update').mockImplementation((data) => {
                // We use ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM as a sample key to identify the marker
                const hasMarker = data.some((entry) => entry.key === ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM);
                if (hasMarker) {
                    optimisticDataApplied = true;
                    requestPersistedBeforeOptimistic = PersistedRequests.getAll().some((r) => r.command === MOCK_COMMAND);
                }
                return Promise.resolve();
            });

            try {
                API.write(MOCK_COMMAND, splitParams(), {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.SET,
                            key: ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM,
                            value: true,
                        },
                    ],
                });

                expect(optimisticDataApplied).toBe(true);
                // BUG: The request is NOT in the persisted queue when optimistic data is
                // applied. When fixed, this assertion should be changed to toBe(true).
                expect(requestPersistedBeforeOptimistic).toBe(false);
            } finally {
                updateMock.mockRestore();
            }
        });
    });

    // BUG: API.write() returns Promise.resolve() immediately (API/index.ts:148).
    // The Onyx.set() in PersistedRequests.save() (PersistedRequests.ts:134) is
    // fire-and-forget. Even if the caller awaits the returned promise, there is
    // no guarantee that persistence has completed. This test mocks Onyx.set to
    // never resolve for PERSISTED_REQUESTS, proving that API.write()'s promise
    // is completely disconnected from the persistence pipeline.
    test('Issue 2: should return a promise that resolves only after the request is persisted to disk', () => {
        setHasRadio(false);
        return Onyx.multiSet({
            [ONYXKEYS.CREDENTIALS]: {
                autoGeneratedLogin: 'test',
                autoGeneratedPassword: 'passwd',
            },
            [ONYXKEYS.SESSION]: {authToken: 'testToken'},
        }).then(() => {
            let saveCalled = false;
            let writePromiseResolved = false;

            // Mock Onyx.set so that PERSISTED_REQUESTS writes never resolve,
            // simulating stalled disk I/O. If API.write()'s promise were correctly
            // tied to persistence, it would also stall.
            const originalSet = Onyx.set.bind(Onyx);
            const setMock = jest.spyOn(Onyx, 'set').mockImplementation((key, value) => {
                if (key === ONYXKEYS.PERSISTED_REQUESTS && Array.isArray(value) && value.length > 0) {
                    saveCalled = true;
                    return new Promise<void>(() => {}); // Intentionally never resolves
                }
                return originalSet(key, value);
            });

            API.write(MOCK_COMMAND, splitParams()).then(() => {
                writePromiseResolved = true;
            });

            // Guard: confirm that save() was triggered — Onyx.set was called
            // for PERSISTED_REQUESTS with our request.
            expect(saveCalled).toBe(true);

            // Flush one microtask to give writePromise.then() a chance to fire.
            return Promise.resolve()
                .then(() => {
                    // FIX: The write promise no longer resolves immediately.
                    // processRequest() now awaits pushToSequentialQueue() which awaits
                    // PersistedRequests.save()'s Onyx.set() promise. Since we mocked
                    // Onyx.set to never resolve, the write promise correctly stalls.
                    expect(writePromiseResolved).toBe(false);
                })
                .finally(() => {
                    setMock.mockRestore();
                });
        });
    });

    // BUG: Conflict resolution in push() at SequentialQueue.ts:569 and in
    // prepareRequest() at API/index.ts:73-74 both call getAll() which reads
    // the in-memory state of the persisted requests queue. If a pending
    // Onyx.set() callback resolves out of order (Issue 4), the queue can be
    // stale. This means conflict resolvers make decisions based on incomplete
    // data, potentially failing to deduplicate or incorrectly removing requests.
    test('Issue 5: conflict resolution should read consistent queue state', async () => {
        setHasRadio(false);
        await Onyx.multiSet({
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'test', autoGeneratedPassword: 'passwd'},
            [ONYXKEYS.SESSION]: {authToken: 'testToken'},
        });

        // Intercept Onyx.set for PERSISTED_REQUESTS to control resolution order,
        // reproducing the out-of-order race condition from Issue 4.
        type CapturedSet = {value: unknown; triggerRealSet: () => Promise<void>};
        const capturedSets: CapturedSet[] = [];
        const originalSet = Onyx.set.bind(Onyx);
        const setMock = jest.spyOn(Onyx, 'set').mockImplementation(<TKey extends OnyxKey>(key: TKey, value: OnyxSetInput<TKey>) => {
            if (key === ONYXKEYS.PERSISTED_REQUESTS && Array.isArray(value) && value.length > 0) {
                const triggerRealSet = () => originalSet(key, value);
                return new Promise<void>((resolvePromise) => {
                    capturedSets.push({
                        value,
                        triggerRealSet: () => triggerRealSet().then(resolvePromise),
                    });
                });
            }
            return originalSet(key, value);
        });

        try {
            // Rapidly write two commands while offline — each save() call updates
            // in-memory state immediately then fires Onyx.set (captured, not resolved).
            // save(CommandA): in-memory = [A], Onyx.set([A]) captured
            API.write(COMMAND_A, splitParams(1));
            // save(CommandB): in-memory = [A, B], Onyx.set([A, B]) captured
            API.write(COMMAND_B, splitParams(2));

            expect(capturedSets).toHaveLength(2);
            expect(PersistedRequests.getAll()).toHaveLength(2);

            // Resolve in REVERSE order to simulate out-of-order disk I/O (Issue 4):
            // First, resolve the second set: Onyx.set([A, B])
            await capturedSets.at(1)?.triggerRealSet();
            await waitForBatchedUpdates();
            expect(PersistedRequests.getAll()).toHaveLength(2);

            // Now resolve the first (STALE) set: Onyx.set([A])
            // The connect callback blindly overwrites in-memory with [A], losing CommandB.
            await capturedSets.at(0)?.triggerRealSet();
            await waitForBatchedUpdates();

            // FIX (Issue 4): After initialization, the connect callback is a no-op.
            // In-memory state is authoritative — both commands survive.
            expect(PersistedRequests.getAll()).toHaveLength(2);

            // Restore Onyx.set to normal before the next write
            setMock.mockRestore();

            // Now write CommandC with a conflict resolver that captures the queue state
            let queueSeenByResolver: Array<{command: string}> = [];
            const conflictResolver = {
                checkAndFixConflictingRequest: (requests: Array<{command: string}>) => {
                    queueSeenByResolver = requests.map((r) => ({command: r.command}));
                    return {conflictAction: {type: 'push'}};
                },
            } satisfies RequestConflictResolver<OnyxKey>;
            API.write(COMMAND_C, nameValueParams('value3'), {}, conflictResolver);

            // FIX (Issue 5): With Issue 4 fixed, the conflict resolver sees the complete
            // queue including CommandB, enabling correct deduplication decisions.
            expect(queueSeenByResolver).toContainEqual(expect.objectContaining({command: COMMAND_B}));
        } finally {
            setMock.mockRestore();
        }
    });
});
