import {prepareRequest, processRequest} from '@libs/API/makeRequest';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import discardStaleReadUpdates from '@libs/Middleware/DiscardStaleReadUpdates';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';

import CONST from '@src/CONST';
import * as App from '@src/libs/actions/App';
import * as PersistedRequests from '@src/libs/actions/PersistedRequests';
import type MoveIOUReportToExistingPolicyParams from '@src/libs/API/parameters/MoveIOUReportToExistingPolicyParams';
import HttpUtils from '@src/libs/HttpUtils';
// This import is needed to initialize the Onyx connections that call replaceOptimisticReportWithActualReport
import '@src/libs/actions/replaceOptimisticReportWithActualReport';
import handleUnusedOptimisticID from '@src/libs/Middleware/HandleUnusedOptimisticID';
import * as Network from '@src/libs/Network';
import * as MainQueue from '@src/libs/Network/MainQueue';
import * as NetworkStore from '@src/libs/Network/NetworkStore';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import * as Request from '@src/libs/Request';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report as OnyxReport, PersonalDetailsList} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForNetworkPromises from '../utils/waitForNetworkPromises';

let fetchMock: ReturnType<typeof TestHelper.createGlobalFetchMock>;

Onyx.init({
    keys: ONYXKEYS,
});

beforeEach(async () => {
    // Network arms a module-level setInterval(processMainQueue) once ActiveClientManager is
    // ready. Left running, it re-fires non-cancellable MainQueue requests (e.g. Log) into the
    // next test — inflating global.fetch call counts — and is itself the open handle behind the
    // "worker process failed to exit gracefully" leak. Clear it the same way NetworkTest does.
    Network.clearProcessQueueInterval();
    await Onyx.clear();
    await waitForBatchedUpdates();
    // Explicitly reset PersistedRequests module state (knownRequestIDs, ongoingRequest,
    // pendingSaveOperations) which Onyx.clear() alone does not fully reset.
    await PersistedRequests.clear();
    await waitForBatchedUpdates();
    SequentialQueue.resetQueue();
    MainQueue.clear();
    HttpUtils.cancelPendingRequests();
    NetworkStore.checkRequiredData();
    await waitForNetworkPromises();
    // Reassign global.fetch to a fresh mock to clear any leftover mockImplementationOnce
    // queue from the previous test. jest.clearAllMocks() only resets call counts, not the queue.
    fetchMock = TestHelper.createGlobalFetchMock();
    global.fetch = fetchMock;
    jest.clearAllMocks();
    Request.clearMiddlewares();
});

describe('Middleware', () => {
    describe('SaveResponseInOnyx', () => {
        test('preserves the response for side-effect requests when the update is already applied', async () => {
            // Given the client already has a lastUpdateID applied
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 100);
            await waitForBatchedUpdates();

            Request.addMiddleware(SaveResponseInOnyx);

            const mockResponse = {
                jsonCode: 200,
                lastUpdateID: 100,
                previousUpdateID: 99,
                transactionsPending3DSReview: {
                    // an ID map key is not a name!
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    1234: {amount: 500, currency: 'USD', created: '2026-02-23', expires: '2026-02-24', lastFourPAN: '1234', merchant: 'TestMerchant', transactionID: '1234'},
                },
            };
            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce(mockResponse);

            // When we process a side-effect request with no successData/failureData/finallyData
            const result = await Request.processWithMiddleware({
                command: 'GetTransactionsPending3DSReview',
                data: {apiRequestType: 'makeRequestWithSideEffects'},
                requestIndex: 1,
            });

            // Then the response should not be undefined — the caller may need the raw response for side effects
            expect(result).toBeDefined();
            expect(result?.jsonCode).toBe(200);
        });

        test.each([
            ['the client watermark is behind the response', 1],
            ['the client has no watermark yet', undefined],
        ])('applies a sign-in response on arrival when %s', async (_case, clientLastUpdateID) => {
            if (clientLastUpdateID) {
                await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, clientLastUpdateID);
            }
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, true);
            await waitForBatchedUpdates();

            Request.addMiddleware(SaveResponseInOnyx);
            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: 200, lastUpdateID: 501, previousUpdateID: 500});

            await Request.processWithMiddleware({
                command: SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN,
                data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
                finallyData: [
                    {
                        onyxMethod: Onyx.METHOD.SET,
                        key: ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
                        value: false,
                    },
                ],
            });
            await waitForBatchedUpdates();

            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN)).toBe(false);
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_FROM_SERVER)).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(clientLastUpdateID);
        });

        describe('when the server no longer knows the client lastUpdateID', () => {
            beforeEach(() => {
                jest.spyOn(App, 'reconnectApp').mockImplementation(() => {});
            });

            afterEach(() => {
                jest.restoreAllMocks();
            });

            test.each([
                ['AddComment', 'AddComment'],
                // DeleteMoneyRequest skips the OnyxUpdates flow but still moves lastUpdateID forward, so it can leave the same gap
                ['DeleteMoneyRequest', WRITE_COMMANDS.DELETE_MONEY_REQUEST],
            ])('applies the response and runs a full ReconnectApp to cover the gap for %s', async (_case, command) => {
                // Given a device that was backgrounded for a long time, so the server no longer has its lastUpdateIDAppliedToClient
                await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 100);
                await waitForBatchedUpdates();

                Request.addMiddleware(SaveResponseInOnyx);

                // When a write returns a lastUpdateID but no previousUpdateID
                jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: 200, lastUpdateID: 5001});
                const result = await Request.processWithMiddleware({
                    command,
                    data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
                    successData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.IS_LOADING_APP, value: false}],
                });
                await waitForBatchedUpdates();

                // Then the response is applied without pausing the queue
                expect(result?.shouldPauseQueue).toBeUndefined();
                expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_FROM_SERVER)).toBeUndefined();

                // And a full ReconnectApp runs, because an incremental one would start after the skipped updates
                expect(App.reconnectApp).toHaveBeenCalledTimes(1);
                expect(App.reconnectApp).toHaveBeenCalledWith();
            });

            test.each([
                ['the response has a previousUpdateID', 100, 'AddComment', {lastUpdateID: 101, previousUpdateID: 100}],
                ['the client has no lastUpdateID yet', undefined, 'AddComment', {lastUpdateID: 5001}],
                ['the response is not newer than the client', 100, 'AddComment', {lastUpdateID: 100}],
                ['the request is a ReconnectApp', 100, SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, {lastUpdateID: 5001}],
                ['the request is an OpenApp', 100, WRITE_COMMANDS.OPEN_APP, {lastUpdateID: 5001}],
                ['the request is a GetMissingOnyxMessages', 100, SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, {lastUpdateID: 5001}],
                ['the request is a CloseAccount', 100, WRITE_COMMANDS.CLOSE_ACCOUNT, {lastUpdateID: 5001}],
            ])('does not run a full ReconnectApp when %s', async (_case, clientLastUpdateID, command, updateIDs) => {
                // Given a client whose lastUpdateID is either still known to the server or has nothing to lose
                if (clientLastUpdateID) {
                    await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, clientLastUpdateID);
                }
                await waitForBatchedUpdates();

                Request.addMiddleware(SaveResponseInOnyx);
                jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: 200, ...updateIDs});

                // When the response comes back
                await Request.processWithMiddleware({
                    command,
                    data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
                    successData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.IS_LOADING_APP, value: false}],
                });
                await waitForBatchedUpdates();

                // Then no extra full ReconnectApp runs, since no updates were skipped or the request already returns full data
                expect(App.reconnectApp).not.toHaveBeenCalled();
            });
        });
    });

    describe('DiscardStaleReadUpdates', () => {
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;
        const otherTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}2` as const;
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1` as const;

        const buildResponse = (comment: string, reportName: string) => ({
            jsonCode: 200,
            onyxData: [
                {onyxMethod: Onyx.METHOD.MERGE, key: transactionKey, value: {comment: {comment}}},
                {onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {reportName}},
            ],
        });

        const prepareDescriptionWrite = (key: typeof transactionKey | typeof otherTransactionKey = transactionKey) =>
            prepareRequest(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DESCRIPTION,
                CONST.API_REQUEST_TYPE.WRITE,
                {transactionID: '1', comment: 'new'},
                {optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {comment: {comment: 'new'}}}]},
            );

        const getComment = async () => (await getOnyxValue(transactionKey))?.comment?.comment;
        const getReportName = async () => (await getOnyxValue(reportKey))?.reportName;

        beforeEach(async () => {
            await Onyx.merge(transactionKey, {comment: {comment: 'old'}});
            await waitForBatchedUpdates();
            Request.addMiddleware(discardStaleReadUpdates);
            Request.addMiddleware(SaveResponseInOnyx);
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        test('drops only the updates for keys a newer WRITE changed, applies the rest and sends the READ again', async () => {
            // Given a SearchForTodos READ that is sent before the user saves a new description
            const readRequest = prepareRequest(READ_COMMANDS.SEARCH_FOR_TODOS, CONST.API_REQUEST_TYPE.READ, null);
            const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce(buildResponse('old', 'from the first response')).mockResolvedValueOnce({jsonCode: 200, onyxData: []});
            processRequest(readRequest, CONST.API_REQUEST_TYPE.READ);

            // When the WRITE is made while the READ is in flight, so the response still holds the old description
            prepareDescriptionWrite();
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then the edited transaction keeps the new description, the report from the same response is applied right away so no to-do data is lost,
            // and the READ is sent again to get the transaction with the edit included
            expect(await getComment()).toBe('new');
            expect(await getReportName()).toBe('from the first response');
            expect(xhrSpy).toHaveBeenCalledTimes(2);
        });

        test('applies the whole response and does not send the READ again when the WRITE changed none of its keys', async () => {
            // Given a SearchForTodos READ that is in flight
            const readRequest = prepareRequest(READ_COMMANDS.SEARCH_FOR_TODOS, CONST.API_REQUEST_TYPE.READ, null);
            const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce(buildResponse('from server', 'from server'));
            processRequest(readRequest, CONST.API_REQUEST_TYPE.READ);

            // When a WRITE is made that only changes a transaction the response does not return
            prepareDescriptionWrite(otherTransactionKey);
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then nothing is dropped and no extra request is made, because the response cannot overwrite that WRITE
            expect(await getComment()).toBe('from server');
            expect(await getReportName()).toBe('from server');
            expect(xhrSpy).toHaveBeenCalledTimes(1);
        });

        test('still drops the stale updates once the READ was sent again the maximum number of times', async () => {
            // Given a SearchForTodos READ where a new WRITE is made while every send of it is in flight, as when ReadNewestAction keeps firing on a busy report
            const readRequest = prepareRequest(READ_COMMANDS.SEARCH_FOR_TODOS, CONST.API_REQUEST_TYPE.READ, null);
            const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockImplementation(() => {
                prepareDescriptionWrite();
                return Promise.resolve(buildResponse('old', 'from server'));
            });

            // When the READ is sent and every response is older than a WRITE
            processRequest(readRequest, CONST.API_REQUEST_TYPE.READ);
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then the READ is sent again only twice, so it cannot loop forever, and the last response still does not overwrite the edit
            expect(xhrSpy).toHaveBeenCalledTimes(3);
            expect(await getComment()).toBe('new');
            expect(await getReportName()).toBe('from server');
        });

        test('drops only the changed member of a collection update', async () => {
            // Given a SearchForTodos READ whose response returns two transactions in one collection update
            const readRequest = prepareRequest(READ_COMMANDS.SEARCH_FOR_TODOS, CONST.API_REQUEST_TYPE.READ, null);
            const collectionUpdate = {
                onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                value: {[transactionKey]: {comment: {comment: 'old'}}, [otherTransactionKey]: {comment: {comment: 'from server'}}},
            };
            jest.spyOn(HttpUtils, 'xhr')
                .mockResolvedValueOnce({jsonCode: 200, onyxData: [collectionUpdate]})
                .mockResolvedValueOnce({jsonCode: 200, onyxData: []});
            processRequest(readRequest, CONST.API_REQUEST_TYPE.READ);

            // When the user edits one of them while the READ is in flight
            prepareDescriptionWrite();
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then only the edited transaction is left out, and the other one from the same update is applied
            expect(await getComment()).toBe('new');
            expect((await getOnyxValue(otherTransactionKey))?.comment?.comment).toBe('from server');
        });

        test('applies the whole response when the WRITE was made before the READ was sent', async () => {
            // Given a SearchForTodos READ that is created while the queue is busy, and a WRITE that is made before the READ is actually sent
            const readRequest = prepareRequest(READ_COMMANDS.SEARCH_FOR_TODOS, CONST.API_REQUEST_TYPE.READ, null);
            prepareDescriptionWrite();

            // When the READ is sent after that WRITE, so its response already includes the edit
            const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce(buildResponse('from server', 'from server'));
            await processRequest(readRequest, CONST.API_REQUEST_TYPE.READ);
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then it is applied and not sent again, because only WRITEs made after the READ was sent can be missing from its response
            expect(xhrSpy).toHaveBeenCalledTimes(1);
            expect(await getComment()).toBe('from server');
        });

        test('applies the whole response when only an OpenReport WRITE was made while it was in flight', async () => {
            // Given a SearchForTodos READ that is sent before the user opens a report
            const readRequest = prepareRequest(READ_COMMANDS.SEARCH_FOR_TODOS, CONST.API_REQUEST_TYPE.READ, null);
            const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce(buildResponse('from server', 'from server'));
            processRequest(readRequest, CONST.API_REQUEST_TYPE.READ);

            // When an OpenReport WRITE with optimistic data for a report in the response is made while the READ is in flight
            const optimisticData = [{onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {reportName: 'optimistic'}}];
            prepareRequest(WRITE_COMMANDS.OPEN_REPORT, CONST.API_REQUEST_TYPE.WRITE, {reportID: '1'}, {optimisticData});
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then the response is applied and not sent again, because OpenReport only loads the report and runs on almost every report open
            expect(xhrSpy).toHaveBeenCalledTimes(1);
            expect(await getReportName()).toBe('from server');
        });

        test('applies a READ that is not in the allowlist even when a WRITE changed its keys', async () => {
            // Given a READ that is not known to bring back stale data, sent before a WRITE
            const readRequest = prepareRequest(READ_COMMANDS.OPEN_SEARCH_PAGE, CONST.API_REQUEST_TYPE.READ, {});
            const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce(buildResponse('from server', 'from server'));
            processRequest(readRequest, CONST.API_REQUEST_TYPE.READ);

            // When its response arrives after the WRITE was made
            prepareDescriptionWrite();
            await waitForBatchedUpdates();
            await waitForNetworkPromises();

            // Then it is applied as today, because the check is scoped to the allowlisted commands only
            expect(xhrSpy).toHaveBeenCalledTimes(1);
            expect(await getComment()).toBe('from server');
        });
    });

    describe('HandleUnusedOptimisticID', () => {
        test('Normal request', async () => {
            Request.addMiddleware(handleUnusedOptimisticID);
            const requests = [
                {
                    command: 'OpenReport',
                    data: {authToken: 'testToken', reportID: '1234'},
                    requestIndex: 2,
                },
                {
                    command: 'AddComment',
                    data: {authToken: 'testToken', reportID: '1234', reportActionID: '5678'},
                    requestIndex: 3,
                },
            ];
            for (const request of requests) {
                SequentialQueue.push(request);
            }
            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            expect(global.fetch).toHaveBeenCalledTimes(2);
            expect(global.fetch).toHaveBeenLastCalledWith('https://www.expensify.com.dev/api/AddComment?', expect.anything());
            const addCommentFormData = fetchMock.mock.calls.at(1)?.[1]?.body;
            if (!(addCommentFormData instanceof FormData)) {
                throw new Error('Expected AddComment request body to be native FormData.');
            }
            TestHelper.assertFormDataMatchesObject(createMock<OnyxReport>({reportID: '1234'}), {entries: () => Array.from(addCommentFormData.entries())});
            expect(global.fetch).toHaveBeenNthCalledWith(1, 'https://www.expensify.com.dev/api/OpenReport?', expect.anything());
            const openReportFormData = fetchMock.mock.calls.at(0)?.[1]?.body;
            if (!(openReportFormData instanceof FormData)) {
                throw new Error('Expected OpenReport request body to be native FormData.');
            }
            TestHelper.assertFormDataMatchesObject(createMock<OnyxReport>({reportID: '1234'}), {entries: () => Array.from(openReportFormData.entries())});
        });

        test('Request with preexistingReportID', async () => {
            Request.addMiddleware(handleUnusedOptimisticID);
            const requests = [
                {
                    command: 'OpenReport',
                    data: {authToken: 'testToken', reportID: '1234'},
                    requestIndex: 4,
                },
                {
                    command: 'AddComment',
                    data: {authToken: 'testToken', reportID: '1234', reportActionID: '5678'},
                    requestIndex: 5,
                },
            ];
            for (const request of requests) {
                SequentialQueue.push(request);
            }

            fetchMock.mockAPICommand('OpenReport', () => ({
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}1234`,
                        value: {
                            preexistingReportID: '5555',
                        },
                    },
                ],
            }));

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            expect(global.fetch).toHaveBeenCalledTimes(2);
            expect(global.fetch).toHaveBeenLastCalledWith('https://www.expensify.com.dev/api/AddComment?', expect.anything());
            const addCommentFormData = fetchMock.mock.calls.at(1)?.[1]?.body;
            if (!(addCommentFormData instanceof FormData)) {
                throw new Error('Expected AddComment request body to be native FormData.');
            }
            TestHelper.assertFormDataMatchesObject(createMock<OnyxReport>({reportID: '5555'}), {entries: () => Array.from(addCommentFormData.entries())});
            expect(global.fetch).toHaveBeenNthCalledWith(1, 'https://www.expensify.com.dev/api/OpenReport?', expect.anything());
            const openReportFormData = fetchMock.mock.calls.at(0)?.[1]?.body;
            if (!(openReportFormData instanceof FormData)) {
                throw new Error('Expected OpenReport request body to be native FormData.');
            }
            TestHelper.assertFormDataMatchesObject(createMock<OnyxReport>({reportID: '1234'}), {entries: () => Array.from(openReportFormData.entries())});
        });

        test('Request with preexistingReportID and no reportID in params', async () => {
            Request.addMiddleware(handleUnusedOptimisticID);
            const requests = [
                {
                    command: 'RequestMoney',
                    data: {authToken: 'testToken'},
                    requestIndex: 6,
                },
                {
                    command: 'AddComment',
                    data: {authToken: 'testToken', reportID: '1234', reportActionID: '5678'},
                    requestIndex: 7,
                },
                {
                    command: 'OpenReport',
                    data: {authToken: 'testToken', reportID: '2345', reportActionID: undefined, parentReportActionID: undefined},
                    requestIndex: 8,
                },
            ];
            for (const request of requests) {
                SequentialQueue.push(request);
            }

            fetchMock.mockAPICommand('RequestMoney', () => ({
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}1234`,
                        value: {
                            preexistingReportID: '5555',
                        },
                    },
                ],
            }));

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            expect(global.fetch).toHaveBeenCalledTimes(3);
            expect(global.fetch).toHaveBeenLastCalledWith('https://www.expensify.com.dev/api/OpenReport?', expect.anything());
            const openReportFormData = fetchMock.mock.calls.at(1)?.[1]?.body;
            if (!(openReportFormData instanceof FormData)) {
                throw new Error('Expected OpenReport request body to be native FormData.');
            }
            TestHelper.assertFormDataMatchesObject(createMock<OnyxReport>({reportID: '5555'}), {entries: () => Array.from(openReportFormData.entries())});
            const rawFormData = fetchMock.mock.calls.at(2)?.[1]?.body;
            expect(rawFormData).not.toBeUndefined();
            if (!(rawFormData instanceof FormData)) {
                throw new Error('Expected the third request body to be native FormData.');
            }
            expect(rawFormData.get('reportActionID')).toBeNull();
            expect(rawFormData.get('parentReportActionID')).toBeNull();
        });

        test('Request with preexistingReportID and optimisticReportID param', async () => {
            Request.addMiddleware(handleUnusedOptimisticID);
            const requests = [
                {
                    command: 'MoveIOUReportToExistingPolicy',
                    data: {authToken: 'testToken', optimisticReportID: '1234'},
                    requestIndex: 9,
                },
            ];
            for (const request of requests) {
                SequentialQueue.push(request);
            }

            fetchMock.mockAPICommand('MoveIOUReportToExistingPolicy', () => ({
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}1234`,
                        value: {
                            preexistingReportID: '5555',
                        },
                    },
                ],
            }));

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(global.fetch).toHaveBeenNthCalledWith(1, 'https://www.expensify.com.dev/api/MoveIOUReportToExistingPolicy?', expect.anything());
            const moveReportFormData = fetchMock.mock.calls.at(0)?.[1]?.body;
            if (!(moveReportFormData instanceof FormData)) {
                throw new Error('Expected MoveIOUReportToExistingPolicy request body to be native FormData.');
            }
            const expectedMoveReportParams = {optimisticReportID: '1234'} satisfies Pick<MoveIOUReportToExistingPolicyParams, 'optimisticReportID'>;
            expect(moveReportFormData.get('optimisticReportID')).toBe(expectedMoveReportParams.optimisticReportID);
        });

        /** Answers OpenReport with a preexisting report, then runs the callback while the next request is still being sent. */
        async function runBeforeQueueDrains(callback: () => void) {
            Request.addMiddleware(handleUnusedOptimisticID);
            fetchMock.mockAPICommand('OpenReport', () => ({
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}7234`, value: {preexistingReportID: '7555'}}],
            }));
            fetchMock.mockAPICommand('ReadNewestAction', () => {
                callback();
                return {onyxData: []};
            });
            SequentialQueue.push({command: 'OpenReport', data: {authToken: 'testToken', reportID: '7234'}, requestIndex: 20});
            SequentialQueue.push({command: 'ReadNewestAction', data: {authToken: 'testToken', reportID: '9999'}, requestIndex: 21});
            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();
        }

        function getLastRequestBody() {
            const body = fetchMock.mock.calls.at(-1)?.[1]?.body;
            if (!(body instanceof FormData)) {
                throw new Error('Expected the last request body to be native FormData.');
            }
            return body;
        }

        test('Request added after the preexistingReportID response but before the queue drains', async () => {
            // Given a queue that is still busy after the server answered that report 7234 is really report 7555
            // When a request is added with the optimistic ID, which local data keeps until the queue drains
            await runBeforeQueueDrains(() => {
                SequentialQueue.push({command: 'AddComment', data: {authToken: 'testToken', reportID: '7234', reportActionID: '5678'}, requestIndex: 22});
            });

            // Then it is sent with the preexisting ID, because the server returns a 404 for the optimistic one
            expect(fetchMock).toHaveBeenCalledTimes(3);
            expect(fetchMock).toHaveBeenLastCalledWith('https://www.expensify.com.dev/api/AddComment?', expect.anything());
            expect(getLastRequestBody().get('reportID')).toBe('7555');
        });

        test('Comment added before the queue drains keeps the optimistic ID that the user typed', async () => {
            // Given a queue that is still busy after the server answered that report 7234 is really report 7555
            // When the user sends a comment to that report and mentions its old ID
            await runBeforeQueueDrains(() => {
                SequentialQueue.push({command: 'AddComment', data: {authToken: 'testToken', reportID: '7234', reportComment: 'Problem with report 7234'}, requestIndex: 22});
            });

            // Then only the destination changes, because the comment is the user's own text
            expect(getLastRequestBody().get('reportID')).toBe('7555');
            expect(getLastRequestBody().get('reportComment')).toBe('Problem with report 7234');
        });

        test('Comment queued before the preexistingReportID response keeps the optimistic ID that the user typed', async () => {
            // Given a comment that waits in the queue behind the OpenReport of its chat and mentions the optimistic ID
            Request.addMiddleware(handleUnusedOptimisticID);
            fetchMock.mockAPICommand('OpenReport', () => ({
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}7234`, value: {preexistingReportID: '7555'}}],
            }));
            SequentialQueue.push({command: 'OpenReport', data: {authToken: 'testToken', reportID: '7234'}, requestIndex: 24});
            SequentialQueue.push({command: 'AddComment', data: {authToken: 'testToken', reportID: '7234', reportComment: 'Problem with report 7234'}, requestIndex: 25});

            // When the server answers that report 7234 is really report 7555
            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            // Then only the destination changes, because the comment is the user's own text
            expect(getLastRequestBody().get('reportID')).toBe('7555');
            expect(getLastRequestBody().get('reportComment')).toBe('Problem with report 7234');
        });

        test('Response that names the requested report as its own preexisting report', async () => {
            // Given a request sent with the real report ID as the optimistic one, which happens when the queue already replaced it
            Request.addMiddleware(handleUnusedOptimisticID);
            fetchMock.mockAPICommand('TrackExpense', () => ({
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}7555`, value: {reportID: '7555', preexistingReportID: '7555'}}],
            }));

            // When the server answers with the same ID
            const response = await Request.processWithMiddleware({command: 'TrackExpense', data: {authToken: 'testToken', optimisticReportID: '7555'}, requestIndex: 26}, true);

            // Then the field is cleared before it reaches Onyx, because a report that has it is treated as replaced
            expect(response?.onyxData).toEqual([expect.objectContaining({value: {reportID: '7555', preexistingReportID: null}})]);
        });

        test('Queued request replaced after the preexistingReportID response but before the queue drains', async () => {
            // Given a queue that is still busy after the server answered that report 7234 is really report 7555
            // When a queued request is replaced with one built from the optimistic ID
            await runBeforeQueueDrains(() => {
                SequentialQueue.push({command: 'AddComment', data: {authToken: 'testToken', reportID: '7234', reportActionID: '5678'}, requestIndex: 22});
                const replacement = {command: 'AddComment', data: {authToken: 'testToken', reportID: '7234', reportActionID: '5678', reportComment: 'edited'}, requestIndex: 23};
                SequentialQueue.push({...replacement, checkAndFixConflictingRequest: () => ({conflictAction: {type: 'replace', index: 0, request: replacement}})});
            });

            // Then the replacement is sent with the preexisting ID too, because it must not bring the optimistic one back
            expect(fetchMock).toHaveBeenCalledTimes(3);
            expect(getLastRequestBody().get('reportComment')).toBe('edited');
            expect(getLastRequestBody().get('reportID')).toBe('7555');
        });

        test('OpenReport to a chat with preexistingReportID and clean up optimistic participant data', async () => {
            const optimisticReportID = '1234';
            const preexistingReportID = '5555';
            const optimisticAccountID = 999;
            const preexistingAccountID = 333;
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}` as const]: {
                    reportID: optimisticReportID,
                    participants: {[optimisticAccountID]: {notificationPreference: 'always'}},
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [optimisticAccountID]: {
                        accountID: optimisticAccountID,
                        isOptimisticPersonalDetail: true,
                    },
                },
            });

            Request.addMiddleware(handleUnusedOptimisticID);
            Request.addMiddleware(SaveResponseInOnyx);

            const requests = [
                {
                    command: 'OpenReport',
                    data: {authToken: 'testToken', reportID: optimisticReportID, createdReportActionID: '5678'},
                    requestIndex: 10,
                },
                {
                    command: 'OpenReport',
                    data: {authToken: 'testToken', reportID: preexistingReportID},
                    requestIndex: 11,
                },
            ];
            for (const request of requests) {
                SequentialQueue.push(request);
            }

            fetchMock.mockAPICommand('OpenReport', ({reportID}) => {
                if (reportID === optimisticReportID) {
                    return {
                        onyxData: [
                            {
                                onyxMethod: Onyx.METHOD.MERGE,
                                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                                value: {
                                    preexistingReportID,
                                },
                            },
                        ],
                    };
                }

                return {
                    onyxData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`,
                            value: {
                                reportID: preexistingReportID,
                                participants: {[preexistingAccountID]: {notificationPreference: 'always'}},
                            },
                        },
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                [preexistingAccountID]: {
                                    accountID: preexistingAccountID,
                                },
                            },
                        },
                    ],
                };
            });

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            expect(global.fetch).toHaveBeenCalledTimes(2);

            const optimisticReportUpdated = await new Promise<OnyxEntry<OnyxReport>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(optimisticReportUpdated?.participants?.[optimisticAccountID]).toBeUndefined();

            const preexistingReportUpdated = await new Promise<OnyxEntry<OnyxReport>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(preexistingReportUpdated?.participants?.[optimisticAccountID]).toBeUndefined();
            expect(preexistingReportUpdated?.participants?.[preexistingAccountID]).not.toBeUndefined();

            const personalDetails = await new Promise<OnyxEntry<PersonalDetailsList>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    callback: (data) => {
                        connection.unsubscribe();
                        resolve(data);
                    },
                });
            });
            expect(personalDetails?.[optimisticAccountID]).toBeUndefined();
            expect(personalDetails?.[preexistingAccountID]).not.toBeUndefined();
        });

        test('OpenReport to a new chat without preexistingReportID and clean up optimistic participant data', async () => {
            const optimisticReportID = '1234';
            const optimisticAccountID = 999;
            const preexistingAccountID = 333;
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}` as const]: {
                    reportID: optimisticReportID,
                    participants: {[optimisticAccountID]: {notificationPreference: 'always'}},
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [optimisticAccountID]: {
                        accountID: optimisticAccountID,
                        isOptimisticPersonalDetail: true,
                    },
                },
            });

            Request.addMiddleware(handleUnusedOptimisticID);
            Request.addMiddleware(SaveResponseInOnyx);

            const requests = [
                {
                    command: 'OpenReport',
                    data: {authToken: 'testToken', reportID: optimisticReportID, createdReportActionID: '5678'},
                    requestIndex: 12,
                },
            ];
            for (const request of requests) {
                SequentialQueue.push(request);
            }

            fetchMock.mockAPICommand('OpenReport', () => ({
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                        value: {
                            reportID: optimisticReportID,
                            participants: {[preexistingAccountID]: {notificationPreference: 'always'}},
                        },
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            [preexistingAccountID]: {
                                accountID: preexistingAccountID,
                            },
                        },
                    },
                ],
            }));

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            expect(global.fetch).toHaveBeenCalledTimes(1);

            const optimisticReportUpdated = await new Promise<OnyxEntry<OnyxReport>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(optimisticReportUpdated?.participants?.[optimisticAccountID]).toBeUndefined();
            expect(optimisticReportUpdated?.participants?.[preexistingAccountID]).not.toBeUndefined();

            const personalDetails = await new Promise<OnyxEntry<PersonalDetailsList>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    callback: (data) => {
                        connection.unsubscribe();
                        resolve(data);
                    },
                });
            });
            expect(personalDetails?.[optimisticAccountID]).toBeUndefined();
            expect(personalDetails?.[preexistingAccountID]).not.toBeUndefined();
        });

        test('OpenReport restores the invited login when the settled participant arrives without one', async () => {
            const optimisticReportID = '1234';
            const optimisticAccountID = 999;
            const settledAccountID = 333;
            const invitedEmail = 'invited@example.com';
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}` as const]: {
                    reportID: optimisticReportID,
                    participants: {[optimisticAccountID]: {notificationPreference: 'always'}},
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [optimisticAccountID]: {
                        accountID: optimisticAccountID,
                        login: invitedEmail,
                        isOptimisticPersonalDetail: true,
                    },
                },
            });

            Request.addMiddleware(handleUnusedOptimisticID);
            Request.addMiddleware(SaveResponseInOnyx);

            SequentialQueue.push({
                command: 'OpenReport',
                data: {authToken: 'testToken', reportID: optimisticReportID, createdReportActionID: '5678', emailList: invitedEmail},
                requestIndex: 13,
            });

            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({
                jsonCode: 200,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                        value: {
                            reportID: optimisticReportID,
                            participants: {[settledAccountID]: {notificationPreference: 'always'}},
                        },
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            [settledAccountID]: {
                                accountID: settledAccountID,
                            },
                        },
                    },
                ],
            });

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            const personalDetails = await new Promise<OnyxEntry<PersonalDetailsList>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    callback: (data) => {
                        connection.unsubscribe();
                        resolve(data);
                    },
                });
            });
            expect(personalDetails?.[optimisticAccountID]).toBeUndefined();
            expect(personalDetails?.[settledAccountID]?.login).toBe(invitedEmail);
        });

        test('OpenReport does not restore the invited login when the settled participant already has one', async () => {
            const optimisticReportID = '1234';
            const optimisticAccountID = 999;
            const settledAccountID = 333;
            const serverLogin = 'server@example.com';
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}` as const]: {
                    reportID: optimisticReportID,
                    participants: {[optimisticAccountID]: {notificationPreference: 'always'}},
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [optimisticAccountID]: {
                        accountID: optimisticAccountID,
                        login: 'invited@example.com',
                        isOptimisticPersonalDetail: true,
                    },
                },
            });

            Request.addMiddleware(handleUnusedOptimisticID);
            Request.addMiddleware(SaveResponseInOnyx);

            SequentialQueue.push({
                command: 'OpenReport',
                data: {authToken: 'testToken', reportID: optimisticReportID, createdReportActionID: '5678', emailList: 'invited@example.com'},
                requestIndex: 14,
            });

            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({
                jsonCode: 200,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                        value: {
                            reportID: optimisticReportID,
                            participants: {[settledAccountID]: {notificationPreference: 'always'}},
                        },
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            [settledAccountID]: {
                                accountID: settledAccountID,
                                login: serverLogin,
                            },
                        },
                    },
                ],
            });

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            const personalDetails = await new Promise<OnyxEntry<PersonalDetailsList>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    callback: (data) => {
                        connection.unsubscribe();
                        resolve(data);
                    },
                });
            });
            expect(personalDetails?.[optimisticAccountID]).toBeUndefined();
            expect(personalDetails?.[settledAccountID]?.login).toBe(serverLogin);
        });

        test('OpenReport does not restore the invited login when the response sets an explicitly empty one', async () => {
            const optimisticReportID = '1234';
            const optimisticAccountID = 999;
            const settledAccountID = 333;
            const invitedEmail = 'invited@example.com';
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}` as const]: {
                    reportID: optimisticReportID,
                    participants: {[optimisticAccountID]: {notificationPreference: 'always'}},
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [optimisticAccountID]: {
                        accountID: optimisticAccountID,
                        login: invitedEmail,
                        isOptimisticPersonalDetail: true,
                    },
                },
            });

            Request.addMiddleware(handleUnusedOptimisticID);
            Request.addMiddleware(SaveResponseInOnyx);

            SequentialQueue.push({
                command: 'OpenReport',
                data: {authToken: 'testToken', reportID: optimisticReportID, createdReportActionID: '5678', emailList: invitedEmail},
                requestIndex: 18,
            });

            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({
                jsonCode: 200,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                        value: {
                            reportID: optimisticReportID,
                            participants: {[settledAccountID]: {notificationPreference: 'always'}},
                        },
                    },
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            [settledAccountID]: {
                                accountID: settledAccountID,
                                login: '',
                            },
                        },
                    },
                ],
            });

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            const personalDetails = await new Promise<OnyxEntry<PersonalDetailsList>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    callback: (data) => {
                        connection.unsubscribe();
                        resolve(data);
                    },
                });
            });
            expect(personalDetails?.[optimisticAccountID]).toBeUndefined();
            expect(personalDetails?.[settledAccountID]?.login).toBe('');
        });

        test('OpenReport restores the invited login when the participant is already known without a login key', async () => {
            const optimisticReportID = '1234';
            const knownAccountID = 333;
            const invitedEmail = 'invited@example.com';
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}` as const]: {
                    reportID: optimisticReportID,
                    participants: {[knownAccountID]: {notificationPreference: 'always'}},
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [knownAccountID]: {
                        accountID: knownAccountID,
                    },
                },
            });

            Request.addMiddleware(handleUnusedOptimisticID);
            Request.addMiddleware(SaveResponseInOnyx);

            SequentialQueue.push({
                command: 'OpenReport',
                data: {authToken: 'testToken', reportID: optimisticReportID, createdReportActionID: '5678', emailList: invitedEmail},
                requestIndex: 15,
            });

            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({
                jsonCode: 200,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                        value: {
                            reportID: optimisticReportID,
                            participants: {[knownAccountID]: {notificationPreference: 'always'}},
                        },
                    },
                ],
            });

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            const personalDetails = await new Promise<OnyxEntry<PersonalDetailsList>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    callback: (data) => {
                        connection.unsubscribe();
                        resolve(data);
                    },
                });
            });
            expect(personalDetails?.[knownAccountID]?.login).toBe(invitedEmail);
        });

        test('OpenReport does not restore the invited login when the participant is already known with an explicitly empty one', async () => {
            const optimisticReportID = '1234';
            const knownAccountID = 333;
            const invitedEmail = 'invited@example.com';
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}` as const]: {
                    reportID: optimisticReportID,
                    participants: {[knownAccountID]: {notificationPreference: 'always'}},
                },
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [knownAccountID]: {
                        accountID: knownAccountID,
                        login: '',
                        displayName: '',
                    },
                },
            });

            Request.addMiddleware(handleUnusedOptimisticID);
            Request.addMiddleware(SaveResponseInOnyx);

            SequentialQueue.push({
                command: 'OpenReport',
                data: {authToken: 'testToken', reportID: optimisticReportID, createdReportActionID: '5678', emailList: invitedEmail},
                requestIndex: 16,
            });

            jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({
                jsonCode: 200,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                        value: {
                            reportID: optimisticReportID,
                            participants: {[knownAccountID]: {notificationPreference: 'always'}},
                        },
                    },
                ],
            });

            SequentialQueue.unpause();
            await SequentialQueue.waitForIdle();
            await waitForBatchedUpdates();

            const personalDetails = await new Promise<OnyxEntry<PersonalDetailsList>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    callback: (data) => {
                        connection.unsubscribe();
                        resolve(data);
                    },
                });
            });
            expect(personalDetails?.[knownAccountID]?.login).toBe('');
        });
    });
});
