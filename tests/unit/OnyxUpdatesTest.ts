import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {Pagination} from '@libs/Middleware/Pagination';
import {isRecord} from '@libs/ObjectUtils';
import Pusher from '@libs/Pusher';
import PusherUtils from '@libs/PusherUtils';
import registerReportActionsPagination from '@libs/registerReportActionsPagination';

import CONST from '@src/CONST';
import * as OnyxUpdates from '@src/libs/actions/OnyxUpdates';
import {flushQueue, getQueuedCollectionMember, queueOnyxUpdates} from '@src/libs/actions/QueuedOnyxUpdates';
import DateUtils from '@src/libs/DateUtils';
import * as NumberUtils from '@src/libs/NumberUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxUpdatesFromServer} from '@src/types/onyx';
import type {OnyxServerUpdate} from '@src/types/onyx/OnyxUpdatesFromServer';

import type {OnyxKey, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** Transaction IDs the latest signal flagged. Earlier writes stay in the signal, including those from earlier tests. */
function getIDsOfLatestWrite(signal: {writeID: number; transactionIDs: Record<string, number>} | undefined) {
    return Object.keys(signal?.transactionIDs ?? {}).filter((id) => signal?.transactionIDs[id] === signal?.writeID);
}

describe('OnyxUpdatesTest', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    // Staged WRITE and catch-up updates live in module state, so drain them before Onyx.clear to keep tests isolated
    beforeEach(() =>
        flushQueue()
            .then(() => Onyx.clear())
            .then(waitForBatchedUpdates),
    );

    let releaseHeldApply: (() => void) | undefined;
    afterEach(() => {
        releaseHeldApply?.();
        releaseHeldApply = undefined;
    });

    it('projects buffered collection and multi-key writes used by pagination until the queue flushes', async () => {
        // Given a cached report action and two buffered writes for its collection.
        const collection = ONYXKEYS.COLLECTION.REPORT_ACTIONS;
        const key = `${collection}1` as const;
        const otherKey = `${collection}2` as const;
        const cached = {old: {reportActionID: 'old'}};
        await Onyx.merge(key, cached);
        await queueOnyxUpdates([
            {onyxMethod: Onyx.METHOD.MULTI_SET, key, value: {[key]: {first: {reportActionID: 'first'}}, [otherKey]: {}}},
            {onyxMethod: Onyx.METHOD.MERGE_COLLECTION, key: collection, value: {[key]: {first: null, second: {reportActionID: 'second'}}}},
        ]);

        // When a second response calculates its page before these items reach Onyx.
        const projected = getQueuedCollectionMember(collection, '1', cached, isRecord);
        expect(projected).toEqual({second: {reportActionID: 'second'}});
        await flushQueue();

        // Then it saw the same actions that the real queue committed.
        expect(await getOnyxValue(key)).toEqual(projected);

        // When the server omits the merge value, Onyx keeps the stored actions.
        await queueOnyxUpdates([createMock<OnyxUpdate<typeof key>>({onyxMethod: Onyx.METHOD.MERGE, key})]);
        expect(getQueuedCollectionMember(collection, '1', projected ?? {}, isRecord)).toEqual(projected);
        await flushQueue();
        expect(await getOnyxValue(key)).toEqual(projected);
    });

    it.each([false, true])('keeps the newest-page request retryable across a collection replacement affecting a second member: %s', async (alsoSetSecondMember) => {
        // Given a collection replacement removes this report in the same flush as a multi-key write that restores it.
        await registerReportActionsPagination();
        const collection = ONYXKEYS.COLLECTION.REPORT_ACTIONS;
        const key = `${collection}1` as const;
        const otherKey = `${collection}2` as const;
        const action = {reportActionID: '5', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-08-21 12:00:00.000'};
        const items = {[action.reportActionID]: action};
        await Onyx.merge(key, {old: {reportActionID: 'old'}});
        await queueOnyxUpdates([
            {onyxMethod: Onyx.METHOD.SET_COLLECTION, key: collection, value: {}},
            {onyxMethod: Onyx.METHOD.MULTI_SET, key, value: alsoSetSecondMember ? {[key]: items, [otherKey]: items} : {[key]: items}},
        ]);

        // When the newest-page response arrives, the final value depends on how Onyx batches these two operations.
        const request = {command: WRITE_COMMANDS.OPEN_REPORT, resourceID: '1', isPaginated: true as const, liveTailRequestID: 'jump', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}};
        const response = {jsonCode: 200, hasNewerActions: false, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: items}]};
        const beforeFlush = await Pagination(Promise.resolve(response), request, true);

        // Then it keeps the server data without claiming a page that might disappear, and asks the caller to retry.
        expect(beforeFlush?.onyxData).toEqual([
            {onyxMethod: Onyx.METHOD.MERGE, key, value: items},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}1`, value: {liveTailRequestResults: {jump: {shouldRetry: true}}}},
        ]);
        await flushQueue();
        expect(await getOnyxValue(key)).toEqual(alsoSetSecondMember ? items : undefined);

        // When the caller retries after that flush, it can publish a receipt for the actual newest action.
        const retry = await Pagination(Promise.resolve(response), request, true);
        expect(retry?.onyxData).toContainEqual(expect.objectContaining({value: expect.objectContaining({liveTailRequestResults: {jump: {newestActionID: action.reportActionID}}})}));
    });

    it.each([true, false])('writes the page of a linked request after a buffered collection replacement only when its items are stored: %s', async (areItemsStored) => {
        // Given a replacement of the pages collection, as OpenApp sends it, is buffered when a linked OpenReport response arrives.
        await registerReportActionsPagination();
        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const;
        const pagesKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}1` as const;
        const action = {reportActionID: '5', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-08-21 09:00:00.000'};
        const items = {[action.reportActionID]: action};
        await queueOnyxUpdates([{onyxMethod: Onyx.METHOD.SET_COLLECTION, key: ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES, value: {}}]);

        // When the middleware cannot build the page yet, and the update manager then queues or discards the response's items.
        const request = {
            command: WRITE_COMMANDS.OPEN_REPORT,
            resourceID: '1',
            cursorID: action.reportActionID,
            isPaginated: true as const,
            data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
        };
        const response = {jsonCode: 200, hasNewerActions: true, hasOlderActions: true, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: items}]};
        const beforeFlush = await Pagination(Promise.resolve(response), request, true);
        expect(beforeFlush?.onyxData).toContainEqual({onyxMethod: Onyx.METHOD.MERGE, key, value: items});
        expect(beforeFlush?.onyxData?.map((update) => update.key)).not.toContain(pagesKey);
        if (areItemsStored) {
            await queueOnyxUpdates(beforeFlush?.onyxData ?? []);
        }
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the page follows the flush, so the reader can load the messages around the linked one. A discarded response gets no page.
        expect(await getOnyxValue(pagesKey)).toEqual(areItemsStored ? [[action.reportActionID]] : undefined);
    });

    it('gives no page to a response discarded as stale during a buffered collection replacement, even when its items are cached', async () => {
        // Given the linked action is already cached, and a replacement of the pages collection is buffered when its OpenReport response arrives.
        await registerReportActionsPagination();
        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const;
        const pagesKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}1` as const;
        const action = {reportActionID: '5', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-08-21 09:00:00.000'};
        const items = {[action.reportActionID]: action};
        await Onyx.merge(key, items);
        await queueOnyxUpdates([{onyxMethod: Onyx.METHOD.SET_COLLECTION, key: ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES, value: {}}]);

        // When the middleware defers the page, and the update manager then discards the response as stale, so none of its onyxData is queued.
        const request = {
            command: WRITE_COMMANDS.OPEN_REPORT,
            resourceID: '1',
            cursorID: action.reportActionID,
            isPaginated: true as const,
            data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
        };
        const response = {jsonCode: 200, hasNewerActions: true, hasOlderActions: true, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: items}]};
        await Pagination(Promise.resolve(response), request, true);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then no page is written, because only an accepted response may describe what the server returned.
        expect(await getOnyxValue(pagesKey)).toBeUndefined();
    });

    it('computes a retried newest page only after the collection replacement it waited for has landed', async () => {
        // Given a newest-page request was skipped because a collection replacement was buffered.
        await registerReportActionsPagination();
        const collection = ONYXKEYS.COLLECTION.REPORT_ACTIONS;
        const key = `${collection}1` as const;
        const action = {reportActionID: '5', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-08-21 12:00:00.000'};
        const items = {[action.reportActionID]: action};
        await Onyx.merge(key, {old: {reportActionID: 'old'}});
        await queueOnyxUpdates([
            {onyxMethod: Onyx.METHOD.SET_COLLECTION, key: collection, value: {}},
            {onyxMethod: Onyx.METHOD.MULTI_SET, key, value: {[key]: items}},
        ]);

        // When the retry's response arrives while the flush that clears the queue is still writing that replacement.
        const flush = flushQueue().then(() => 'flush');
        const request = {command: WRITE_COMMANDS.OPEN_REPORT, resourceID: '1', isPaginated: true as const, liveTailRequestID: 'retry', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}};
        const response = {jsonCode: 200, hasNewerActions: false, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: items}]};
        const retry = Pagination(Promise.resolve(response), request, true).then(() => 'retry');

        // Then the middleware waits for the replacement instead of building the page from the snapshot it replaces.
        expect(await Promise.race([flush, retry])).toBe('flush');
        await retry;
    });

    it('waits for an earlier flush that is still writing a collection replacement when a later flush finishes first', async () => {
        // Given a flush with a collection replacement is still writing when a later flush starts and finishes.
        await registerReportActionsPagination();
        const collection = ONYXKEYS.COLLECTION.REPORT_ACTIONS;
        const key = `${collection}1` as const;
        const action = {reportActionID: '5', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-08-21 12:00:00.000'};
        const items = {[action.reportActionID]: action};
        let releaseFirstFlush: () => void = () => {};
        const updateSpy = jest.spyOn(Onyx, 'update').mockReturnValueOnce(
            new Promise<void>((resolve) => {
                releaseFirstFlush = resolve;
                releaseHeldApply = resolve;
            }),
        );
        await queueOnyxUpdates([{onyxMethod: Onyx.METHOD.SET_COLLECTION, key: collection, value: {}}]);
        const firstFlush = flushQueue();
        await queueOnyxUpdates([{onyxMethod: Onyx.METHOD.MERGE, key, value: items}]);
        await flushQueue();

        // When a newest-page response arrives while only the later flush has finished.
        const request = {command: WRITE_COMMANDS.OPEN_REPORT, resourceID: '1', isPaginated: true as const, liveTailRequestID: 'jump', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}};
        const response = {jsonCode: 200, hasNewerActions: false, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: items}]};
        let hasPageBeenBuilt = false;
        const page = Pagination(Promise.resolve(response), request, true).then(() => {
            hasPageBeenBuilt = true;
        });
        await waitForBatchedUpdates();

        // Then the middleware keeps waiting for the earlier replacement, and builds the page once it lands.
        expect(hasPageBeenBuilt).toBe(false);
        releaseFirstFlush();
        await firstFlush;
        await page;
        updateSpy.mockRestore();
    });

    it('applies Airship Onyx updates correctly', () => {
        const reportID = NumberUtils.rand64();
        const reportActionID = NumberUtils.rand64();
        const created = DateUtils.getDBTime();

        const reportValue = {reportID};
        const reportActionValue = {
            [reportActionID]: {
                reportActionID,
                created,
            },
        };

        // Given an onyx update from an Airship push notification
        const airshipUpdates: OnyxUpdatesFromServer<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
            type: CONST.ONYX_UPDATE_TYPES.AIRSHIP,
            previousUpdateID: 0,
            lastUpdateID: 1,
            updates: [
                {
                    eventType: '',
                    data: [
                        {
                            onyxMethod: 'merge',
                            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                            value: reportValue,
                        },
                        {
                            onyxMethod: 'merge',
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                            value: reportActionValue,
                            shouldShowPushNotification: true,
                        },
                    ],
                },
            ],
        };

        // When we apply the updates, then their values are updated correctly
        return OnyxUpdates.apply(airshipUpdates)
            .then(() => getOnyxValues(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`))
            .then(([report, reportAction]) => {
                expect(report).toStrictEqual(reportValue);
                expect(reportAction).toStrictEqual(reportActionValue);
            });
    });

    it('preserves the response object when HTTPS update is old and request has no successData/failureData/finallyData', async () => {
        // Given the client already has a lastUpdateID applied
        const currentUpdateID = 100;
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, currentUpdateID);
        await waitForBatchedUpdates();

        const mockResponse = {
            jsonCode: 200,
            transactionsPending3DSReview: {
                // an ID map key is not a name!
                // eslint-disable-next-line @typescript-eslint/naming-convention
                1234: {amount: 1000, currency: 'USD', created: '2026-02-23', expires: '2026-02-24', lastFourPAN: '1234', merchant: 'TestMerchant', transactionID: '1234'},
            },
            onyxData: [],
        };

        // When we apply an HTTPS update where lastUpdateID is already applied (i.e. "old"),
        // and the request has no successData/failureData/finallyData
        const result = await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            lastUpdateID: currentUpdateID,
            previousUpdateID: currentUpdateID - 1,
            request: {
                command: 'GetTransactionsPending3DSReview',
                data: {},
            },
            response: mockResponse,
        });

        // Then the response should still be returned to the caller, not undefined
        expect(result).toBeDefined();
        expect(result?.jsonCode).toBe(200);
    });

    describe('pagination data', () => {
        const reportID = '1';
        const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const pagesKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}` as const;
        const loadingKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}` as const;
        const reportActionID = '2';
        const reportActions = {[reportActionID]: {reportActionID, created: '2026-11-11 10:00:00.000'}};

        const paginatedReadResponse = (lastUpdateID: number): OnyxUpdatesFromServer<OnyxKey> => ({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 0,
            lastUpdateID,
            request: {
                command: 'GetNewerActions',
                data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
                finallyData: [{onyxMethod: 'merge', key: loadingKey, value: {isLoadingNewerReportActions: false}}],
            },
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: actionsKey, value: reportActions}],
                paginationOnyxData: [{onyxMethod: 'set', key: pagesKey, value: [[reportActionID, CONST.PAGINATION_END_ID]]}],
            },
        });

        it('writes the pages after the items they list', async () => {
            // Given a subscriber that records which report actions are stored when the pages change
            let storedActions: unknown;
            let actionsWhenPagesChanged: unknown;
            const actionsConnection = Onyx.connectWithoutView({
                key: actionsKey,
                callback: (value) => {
                    storedActions = value;
                },
            });
            const pagesConnection = Onyx.connectWithoutView({
                key: pagesKey,
                callback: (pages) => {
                    if (!pages) {
                        return;
                    }
                    actionsWhenPagesChanged = storedActions;
                },
            });
            await waitForBatchedUpdates();

            // When a paginated read response is applied
            await OnyxUpdates.apply(paginatedReadResponse(0));
            await waitForBatchedUpdates();
            actionsConnection.unsubscribe();
            pagesConnection.unsubscribe();

            // Then the pages are written after the items, so a list never reads a page whose items aren't stored yet
            expect(actionsWhenPagesChanged).toStrictEqual(reportActions);
        });

        it('skips the pages together with the items of an already-applied response', async () => {
            // Given the client already applied update 100
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 100);
            await waitForBatchedUpdates();

            // When a paginated read response that is already covered arrives
            await OnyxUpdates.apply(paginatedReadResponse(100));
            await waitForBatchedUpdates();

            // Then neither the items nor the pages are written, because pages without their items would hide a gap in the list,
            // while the request's own finallyData still clears its loading state
            expect(await getOnyxValue(actionsKey)).toBeUndefined();
            expect(await getOnyxValue(pagesKey)).toBeUndefined();
            expect(await getOnyxValue(loadingKey)).toStrictEqual({isLoadingNewerReportActions: false});
        });
    });

    describe('request data', () => {
        const loadingKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1` as const;

        const readResponse = (jsonCode: number): OnyxUpdatesFromServer<OnyxKey> => ({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 0,
            lastUpdateID: 0,
            request: {
                command: READ_COMMANDS.GET_NEWER_ACTIONS,
                data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
                successData: [{onyxMethod: 'merge', key: loadingKey, value: {hasOnceLoadedReportActions: true}}],
                failureData: [{onyxMethod: 'merge', key: loadingKey, value: {hasOnceLoadedReportActions: false}}],
                finallyData: [{onyxMethod: 'merge', key: loadingKey, value: {isLoadingInitialReportActions: false}}],
            },
            response: {jsonCode},
        });

        /** Applies the response and returns how often the loading state changed */
        async function countLoadingStateChanges(update: OnyxUpdatesFromServer<OnyxKey>) {
            let changes = 0;
            const connection = Onyx.connectWithoutView({
                key: loadingKey,
                callback: () => {
                    changes++;
                },
            });
            await waitForBatchedUpdates();
            changes = 0;
            await OnyxUpdates.apply(update);
            await waitForBatchedUpdates();
            connection.unsubscribe();
            return changes;
        }

        it('applies the success and finally data of a request in one update', async () => {
            // Given a request whose success and finally data both change its loading state
            // When it succeeds
            const changes = await countLoadingStateChanges(readResponse(CONST.JSON_CODE.SUCCESS));

            // Then the loading state changes once, because both run after the request and every extra change renders its subscribers again
            expect(changes).toBe(1);
            expect(await getOnyxValue(loadingKey)).toStrictEqual({hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
        });

        it('applies the failure and finally data of a failed request in one update', async () => {
            // Given the same request
            // When the server answers it with an error
            const changes = await countLoadingStateChanges(readResponse(CONST.JSON_CODE.EXP_ERROR));

            // Then its failure and finally data land together, not its success data
            expect(changes).toBe(1);
            expect(await getOnyxValue(loadingKey)).toStrictEqual({hasOnceLoadedReportActions: false, isLoadingInitialReportActions: false});
        });

        it('applies only the finally data when an admin is required', async () => {
            // Given the same request
            // When the server answers that an admin is required
            await OnyxUpdates.apply(readResponse(CONST.JSON_CODE.ADMIN_REQUIRED));
            await waitForBatchedUpdates();

            // Then the failure data is skipped, because it would show an error the user can't dismiss, while the loading state still clears
            expect(await getOnyxValue(loadingKey)).toStrictEqual({isLoadingInitialReportActions: false});
        });
    });

    describe('Search responses', () => {
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}1` as const;
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}2` as const;
        const failureErrorKey = '3';

        const searchResponse = (
            jsonCode: number,
            command: typeof READ_COMMANDS.SEARCH | typeof READ_COMMANDS.GET_INSIGHTS | typeof READ_COMMANDS.GET_INSIGHTS_DETAILS = READ_COMMANDS.SEARCH,
        ): OnyxUpdatesFromServer<OnyxKey> => ({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 0,
            lastUpdateID: 0,
            request: {
                command,
                data: {apiRequestType: CONST.API_REQUEST_TYPE.MAKE_REQUEST_WITH_SIDE_EFFECTS},
                successData: [{onyxMethod: 'merge', key: snapshotKey, value: {search: {footerTotal: CONST.SEARCH.FOOTER_TOTAL.TOTAL}}}],
                failureData: [{onyxMethod: 'merge', key: snapshotKey, value: {errors: {[failureErrorKey]: 'error'}}}],
                finallyData: [{onyxMethod: 'merge', key: snapshotKey, value: {search: {isLoading: false}}}],
            },
            response: {
                jsonCode,
                onyxData: [{onyxMethod: 'set', key: snapshotKey, value: {search: {offset: 0}, data: {[transactionKey]: {transactionID: '2'}}}}],
            },
        });

        it.each([READ_COMMANDS.SEARCH, READ_COMMANDS.GET_INSIGHTS, READ_COMMANDS.GET_INSIGHTS_DETAILS])(
            'writes the results and request data of a successful %s in one update',
            async (command) => {
                // Given a subscriber that counts how often the Search snapshot changes
                let snapshotChanges = 0;
                const connection = Onyx.connectWithoutView({
                    key: snapshotKey,
                    callback: () => {
                        snapshotChanges++;
                    },
                });
                await waitForBatchedUpdates();
                snapshotChanges = 0;

                // When a successful response is applied
                await OnyxUpdates.apply(searchResponse(CONST.JSON_CODE.SUCCESS, command));
                await waitForBatchedUpdates();
                connection.unsubscribe();

                // Then the snapshot changes once, because a render between the results and the request data can show them as still loading
                expect(snapshotChanges).toBe(1);
                expect(await getOnyxValue(snapshotKey)).toStrictEqual({
                    search: {offset: 0, footerTotal: CONST.SEARCH.FOOTER_TOTAL.TOTAL, isLoading: false},
                    data: {[transactionKey]: {transactionID: '2'}},
                });
            },
        );

        it('still applies the failure data of a failed Search', async () => {
            // Given a Search whose request carries success, failure and finally data
            // When the server answers it with an error
            await OnyxUpdates.apply(searchResponse(CONST.JSON_CODE.EXP_ERROR));
            await waitForBatchedUpdates();

            // Then the snapshot gets the request's failure and finally data, not its success data
            expect(await getOnyxValue(snapshotKey)).toStrictEqual({
                search: {offset: 0, isLoading: false},
                data: {[transactionKey]: {transactionID: '2'}},
                errors: {[failureErrorKey]: 'error'},
            });
        });
    });

    it('advances lastUpdateID only after the updates are successfully applied', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        const reportID = NumberUtils.rand64();
        const reportValue = {reportID};

        // When we apply a newer HTTPS update (lastUpdateID 20)
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}},
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: reportValue}],
            },
        });
        await waitForBatchedUpdates();

        // Then the updates are applied and the watermark advances to 20
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        const lastUpdateID = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
        expect(report).toStrictEqual(reportValue);
        expect(lastUpdateID).toBe(20);
    });

    it('does not advance lastUpdateID when applying the updates fails', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // And applying the onyx data will fail (e.g. a storage write error)
        const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));

        // When we apply a newer HTTPS update (lastUpdateID 20)
        await expect(
            OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 10,
                lastUpdateID: 20,
                request: {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}},
                response: {
                    jsonCode: 200,
                    onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}],
                },
            }),
        ).rejects.toThrow('storage write failed');
        await waitForBatchedUpdates();

        // Then the watermark is not advanced, so the next reconnect can refetch and reapply the missed updates
        const lastUpdateID = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
        expect(lastUpdateID).toBe(10);

        updateSpy.mockRestore();
    });

    it('advances lastUpdateID for WRITE requests only after the queued updates are flushed', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        const reportID = NumberUtils.rand64();
        const reportValue = {reportID};

        // When we apply a newer WRITE update (lastUpdateID 20), which only queues the updates in memory
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: reportValue}],
            },
        });
        await waitForBatchedUpdates();

        // Then the watermark does not advance yet — the updates are only queued, not applied
        let lastUpdateID = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
        expect(lastUpdateID).toBe(10);

        // When the sequential queue flushes the queued updates
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the updates are applied and the watermark advances to 20
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        lastUpdateID = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
        expect(report).toStrictEqual(reportValue);
        expect(lastUpdateID).toBe(20);
    });

    it('does not advance lastUpdateID for WRITE requests when the deferred flush fails', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // When we apply a newer WRITE update (lastUpdateID 20), which only queues the updates in memory
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}],
            },
        });
        await waitForBatchedUpdates();

        // And the deferred flush fails to apply the queued updates (e.g. a storage write error)
        const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
        await expect(flushQueue()).rejects.toThrow('storage write failed');
        await waitForBatchedUpdates();

        // Then the watermark is not advanced, so the next reconnect can refetch and reapply the missed updates
        const lastUpdateID = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
        expect(lastUpdateID).toBe(10);

        updateSpy.mockRestore();
    });

    it('does not report a gap for updates staged for the deferred WRITE flush', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // When we apply a WRITE update (lastUpdateID 20) whose updates are only staged for the deferred flush
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}],
            },
        });
        await waitForBatchedUpdates();

        // Then a following response chained on update 20 is not treated as a gap, even though the
        // persisted watermark is still at 10 — otherwise every queued WRITE would pause the queue
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 20, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(false);

        // And once the flush applies the staged updates, the persisted watermark catches up
        await flushQueue();
        await waitForBatchedUpdates();
        const lastUpdateID = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
        expect(lastUpdateID).toBe(20);
    });

    it('resumes gap detection when the deferred WRITE flush fails', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // And a WRITE update (lastUpdateID 20) whose updates are staged for the deferred flush
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}],
            },
        });
        await waitForBatchedUpdates();

        // When the deferred flush fails to apply the staged updates
        const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
        await expect(flushQueue()).rejects.toThrow('storage write failed');
        await waitForBatchedUpdates();

        // Then the staged updates no longer count as applied, so the gap is detected and recovery can refetch them
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 20})).toBe(true);

        updateSpy.mockRestore();
    });

    it('clears the pending flush watermark on sign-out', async () => {
        // Given the client is caught up to update 10 and a WRITE update (lastUpdateID 20) is staged for the deferred flush
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}],
            },
        });
        await waitForBatchedUpdates();
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 20, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(false);

        // When the user signs out, which clears Onyx storage
        await Onyx.clear();
        await waitForBatchedUpdates();

        // Then the pending watermark from the previous session no longer masks gaps in the new session
        expect(OnyxUpdates.doesClientNeedToBeUpdated({clientLastUpdateID: 5, previousUpdateID: 15, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(true);

        // Drain the staged updates so they don't leak into other tests
        await flushQueue();
    });

    const applyHeldPusherUpdate = (previousUpdateID: number, lastUpdateID: number) => {
        let releaseApply: () => void = () => {};
        const handlerSpy = jest.spyOn(PusherUtils, 'triggerMultiEventHandler').mockReturnValueOnce(
            new Promise<void>((resolve) => {
                releaseApply = resolve;
                releaseHeldApply = resolve;
            }),
        );
        const applyPromise = OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.PUSHER,
            previousUpdateID,
            lastUpdateID,
            updates: [{eventType: 'onyxApiUpdate', data: []}],
        });

        return {
            release: () => {
                releaseApply();
                handlerSpy.mockRestore();
                return applyPromise;
            },
        };
    };

    it('does not report a gap for a Pusher update that is still applying', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // When update 20 arrives over Pusher and its apply is held mid-flight
        const heldApply = applyHeldPusherUpdate(10, 20);
        await waitForBatchedUpdates();

        // Then the next event, chained on update 20, is not treated as a gap even though the watermark is still at 10
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 20, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(false);

        await heldApply.release();
    });

    it('reports a gap for an HTTPS response chained on a Pusher update that is still applying', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // When update 20 arrives over Pusher and its apply is held mid-flight
        const heldApply = applyHeldPusherUpdate(10, 20);
        await waitForBatchedUpdates();

        // Then an HTTPS response chained on update 20 still reports the gap, because its apply runs on its own
        // promise chain and would advance the watermark past the updates the held apply has not written yet
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 20})).toBe(true);

        await heldApply.release();
    });

    it('keeps a Pusher update that is still applying out of the catch-up fetch range', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // When update 20 arrives over Pusher and its apply is held mid-flight
        const heldApply = applyHeldPusherUpdate(10, 20);
        await waitForBatchedUpdates();

        // Then a genuinely later gap is still detected
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 30, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(true);

        // And it fetches from the persisted watermark, so a rejected apply cannot strand update 20
        expect(OnyxUpdates.getEffectiveLastUpdateID()).toBe(10);

        await heldApply.release();
    });

    it('clears the pending apply watermark on sign-out', async () => {
        // Given the client is caught up to update 10 and update 20 from Pusher is held mid-apply
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();
        const heldApply = applyHeldPusherUpdate(10, 20);
        await waitForBatchedUpdates();

        // When the user signs out, which clears Onyx storage
        await Onyx.clear();
        await waitForBatchedUpdates();

        // Then the pending marker from the previous session no longer masks gaps in the new session
        expect(OnyxUpdates.doesClientNeedToBeUpdated({clientLastUpdateID: 5, previousUpdateID: 15, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(true);

        // And the held apply settling afterwards does not reintroduce it
        await heldApply.release();
        await waitForBatchedUpdates();
        expect(OnyxUpdates.doesClientNeedToBeUpdated({clientLastUpdateID: 5, previousUpdateID: 15, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(true);
    });

    it('clears the Pusher pending apply marker when an unrelated apply fails below it, so a real gap is never masked', async () => {
        // Given the client is caught up to update 10 and update 20 from Pusher is held mid-apply
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();
        const heldApply = applyHeldPusherUpdate(10, 20);
        await waitForBatchedUpdates();

        // When an unrelated READ request's apply fails at update 15, below the held Pusher update
        const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
        await expect(
            OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 10,
                lastUpdateID: 15,
                request: {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}},
                response: {
                    jsonCode: 200,
                    onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}],
                },
            }),
        ).rejects.toThrow('storage write failed');
        await waitForBatchedUpdates();

        // Then update 20 stops counting as applied, so the gap left by update 15 is detected instead of masked
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 15, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(true);

        updateSpy.mockRestore();
        await heldApply.release();
    });

    it('stops counting a Pusher update as in flight once its apply has settled', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // When update 20 arrives over Pusher and its apply finishes
        const heldApply = applyHeldPusherUpdate(10, 20);
        await waitForBatchedUpdates();
        await heldApply.release();
        await waitForBatchedUpdates();

        // Then a caller that overrides the watermark with its own lower value is no longer told it is caught up
        expect(OnyxUpdates.doesClientNeedToBeUpdated({clientLastUpdateID: 5, previousUpdateID: 15, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(true);
    });

    it('does not move the watermark backwards when a slower older update settles after a newer one', async () => {
        // Given the client is caught up to update 10
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        // And an update for id 20 is applying, but its apply is held mid-flight
        let releaseApply: () => void = () => {};
        const updateSpy = jest.spyOn(Onyx, 'update').mockReturnValueOnce(
            new Promise<void>((resolve) => {
                releaseApply = resolve;
            }),
        );

        const applyPromise = OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: 'OpenReport', data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}]},
        });

        // When a newer update (id 30) lands first
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 30);
        await waitForBatchedUpdates();

        // And only then does the older update finish applying
        releaseApply();
        await applyPromise;
        await waitForBatchedUpdates();

        // Then the watermark stays at 30 — the older update must not move it backwards to 20
        const lastUpdateID = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
        expect(lastUpdateID).toBe(30);

        updateSpy.mockRestore();
    });

    it('tells Search which transactions a Pusher update changed', async () => {
        // Given a Pusher update from another device that edits a transaction and a report
        jest.spyOn(PusherUtils, 'triggerMultiEventHandler').mockResolvedValueOnce(undefined);
        const pusherUpdates: OnyxUpdatesFromServer<OnyxKey> = {
            type: CONST.ONYX_UPDATE_TYPES.PUSHER,
            previousUpdateID: 0,
            lastUpdateID: 1,
            updates: [
                {
                    eventType: Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE,
                    data: [
                        {onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.TRANSACTION}7`, value: {amount: 250}},
                        {onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}8`, value: {}},
                    ],
                },
            ],
        };

        // When the update is applied
        await OnyxUpdates.apply(pusherUpdates);
        await waitForBatchedUpdates();

        // Then Search is told that transaction changed, so it can refetch values only the server computes
        expect(getIDsOfLatestWrite(await getOnyxValue(ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES))).toEqual(['7']);
    });

    it('tells Search which transactions an Airship push changed', async () => {
        // Given an Airship push on native that edits a transaction and a report
        const airshipUpdates: OnyxUpdatesFromServer<OnyxKey> = {
            type: CONST.ONYX_UPDATE_TYPES.AIRSHIP,
            previousUpdateID: 0,
            lastUpdateID: 1,
            updates: [
                {
                    eventType: '',
                    data: [
                        {onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.TRANSACTION}9`, value: {amount: 250}},
                        {onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}8`, value: {}},
                    ],
                },
            ],
        };

        // When the push is applied
        await OnyxUpdates.apply(airshipUpdates);
        await waitForBatchedUpdates();

        // Then Search is told that transaction changed, like it is for the same update over Pusher
        expect(getIDsOfLatestWrite(await getOnyxValue(ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES))).toEqual(['9']);
    });

    it.each([
        ['GetMissingOnyxMessages', SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, {}],
        ['an incremental ReconnectApp', SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, {updateIDFrom: 1}],
        ['a full ReconnectApp', SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, {}],
    ])('tells Search which transactions the reconnect response of %s changed', async (_name, command, data) => {
        // Given a reconnect response carrying a missed edit of a transaction and a report
        // When it is applied
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command, data},
            response: {
                jsonCode: 200,
                onyxData: [
                    {onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.TRANSACTION}5`, value: {amount: 250}},
                    {onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}8`, value: {}},
                ],
            },
        });
        await waitForBatchedUpdates();

        // Then Search is told that transaction changed, as it would have been had the Pusher update arrived
        expect(getIDsOfLatestWrite(await getOnyxValue(ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES))).toEqual(['5']);
    });

    it('does not tell Search about transactions a read response changed', async () => {
        // Given an OpenReport response that writes a transaction
        // When it is applied
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'OpenReport', data: {}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.TRANSACTION}5`, value: {amount: 250}}]},
        });
        await waitForBatchedUpdates();

        // Then Search is not told anything changed, because reading a report is not an edit
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES)).toBeUndefined();
    });

    it('applies full ReconnectApp Onyx updates even if they appear old', async () => {
        // Given the current lastUpdateIDAppliedToClient is merged
        const currentUpdateID = 100;
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, currentUpdateID);

        // And we received onyx updates from a full ReconnectApp request with the same lastUpdateID
        const reportID = NumberUtils.rand64();
        const reportValue = {reportID};
        const fullReconnectUpdates: OnyxUpdatesFromServer<typeof ONYXKEYS.COLLECTION.REPORT> = {
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            request: {
                command: SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP,
                data: {
                    updateIDFrom: null,
                },
            },
            response: {
                onyxData: [
                    {
                        onyxMethod: 'merge',
                        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                        value: reportValue,
                    },
                ],
            },
            previousUpdateID: currentUpdateID - 2,
            lastUpdateID: currentUpdateID - 1,
        };

        // When we apply the updates, then they are still applied even if the lastUpdateID is old
        await OnyxUpdates.apply(fullReconnectUpdates);
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(report).toStrictEqual(reportValue);
    });

    it.each([
        ['GetMissingOnyxMessages', SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, {}],
        ['an incremental ReconnectApp', SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, {updateIDFrom: 10}],
    ])('applies the catch-up response of %s even when it trails the pending flush watermark', async (_name, command, data) => {
        // Given the client is caught up to update 10, with a WRITE staged for the deferred flush up to update 500
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 500,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}]},
        });
        await waitForBatchedUpdates();
        expect(OnyxUpdates.getEffectiveLastUpdateID()).toBe(500);

        // When a catch-up response fills the range after the persisted watermark, below the staged one
        const reportID = NumberUtils.rand64();
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 250,
            request: {command, data},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
        });
        await waitForBatchedUpdates();

        // Then it is applied instead of discarded for looking old, which is what pinned the watermark and deadlocked the queue
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toStrictEqual({reportID});

        await flushQueue();
    });

    it.each([
        ['GetMissingOnyxMessages', SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, {updateIDFrom: 20, updateIDTo: 30}],
        ['an incremental ReconnectApp', SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, {updateIDFrom: 20}],
    ])('queues a catch-up response of %s behind the staged WRITE updates it starts above', async (_name, command, data) => {
        // Given the client is caught up to update 10 and a WRITE response up to update 20 is staged for the deferred
        // flush, carrying the report summary as it was before the gap
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        const reportID = NumberUtils.rand64();
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
        const stagedSummary = {reportID, lastMessageText: '', lastReadTime: '2026-10-19 06:18:51.498', lastVisibleActionCreated: '2026-10-19 06:18:51.498'};
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: WRITE_COMMANDS.CREATE_WORKSPACE, data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: reportKey, value: stagedSummary}]},
        });
        await waitForBatchedUpdates();

        // When the catch-up response for the gap right after the staged WRITE lands with the newer summary
        const caughtUpSummary = {lastMessageText: 'Welcome to Expensify! What do you want to do first?', lastVisibleActionCreated: '2026-10-19 06:18:51.526'};
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 20,
            lastUpdateID: 30,
            request: {command, data},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: reportKey, value: caughtUpSummary}]},
        });
        await waitForBatchedUpdates();

        // Then it waits in the queue with the WRITE instead of landing ahead of it, and the gap is not reported again
        expect(await getOnyxValue(reportKey)).toBeUndefined();
        expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 30})).toBe(false);

        // And the flush that runs once the sequential queue drains applies both in server order
        await flushQueue();
        await waitForBatchedUpdates();
        expect(await getOnyxValue(reportKey)).toStrictEqual({...stagedSummary, ...caughtUpSummary});
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);
    });

    it('keeps catch-up responses queued behind a staged WRITE in arrival order', async () => {
        // Given a WRITE response up to update 20 is staged for the deferred flush
        await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
        await waitForBatchedUpdates();

        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}` as const;
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 10,
            lastUpdateID: 20,
            request: {command: WRITE_COMMANDS.CREATE_WORKSPACE, data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: reportKey, value: {lastMessageText: 'staged write'}}]},
        });
        await waitForBatchedUpdates();

        // When an older and then a newer catch-up response land before the flush
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 20,
            lastUpdateID: 30,
            request: {command: SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, data: {updateIDFrom: 20, updateIDTo: 30}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: reportKey, value: {lastMessageText: 'older catch-up'}}]},
        });
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 20,
            lastUpdateID: 40,
            request: {command: SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, data: {updateIDFrom: 20}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: reportKey, value: {lastMessageText: 'newer catch-up'}}]},
        });
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the newer catch-up is applied last and the watermark ends on it
        expect(await getOnyxValue(reportKey)).toStrictEqual({lastMessageText: 'newer catch-up'});
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(40);
    });

    describe('Pusher apply chain recovery', () => {
        const pusherUpdate = <TKey extends OnyxKey>(lastUpdateID: number, eventType: string, data: Array<OnyxServerUpdate<TKey>> = []): OnyxUpdatesFromServer<TKey> => ({
            type: CONST.ONYX_UPDATE_TYPES.PUSHER,
            previousUpdateID: lastUpdateID - 10,
            lastUpdateID,
            updates: [{eventType, data}],
        });

        const readResponse = (lastUpdateID: number): OnyxUpdatesFromServer<OnyxKey> => {
            const reportID = NumberUtils.rand64();
            return {
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 0,
                lastUpdateID,
                request: {command: 'OpenReport', data: {}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
            };
        };

        const catchUpResponse = (updateIDFrom: number, lastUpdateID: number): OnyxUpdatesFromServer<OnyxKey> => {
            const reportID = NumberUtils.rand64();
            return {
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: updateIDFrom,
                lastUpdateID,
                request: {command: SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, data: {updateIDFrom}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
            };
        };

        const failedReadResponse = async (lastUpdateID: number) => {
            const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
            await expect(OnyxUpdates.apply(readResponse(lastUpdateID))).rejects.toThrow('storage write failed');
            await waitForBatchedUpdates();
            updateSpy.mockRestore();
        };

        const failedOpenAppResponse = async (lastUpdateID: number) => {
            const reportID = NumberUtils.rand64();
            const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
            await expect(
                OnyxUpdates.apply({
                    type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                    previousUpdateID: 0,
                    lastUpdateID,
                    request: {command: WRITE_COMMANDS.OPEN_APP, data: {}},
                    response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
                }),
            ).rejects.toThrow('storage write failed');
            await waitForBatchedUpdates();
            updateSpy.mockRestore();
        };

        const stagedWrite = async (lastUpdateID: number) => {
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 10,
                lastUpdateID,
                request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}]},
            });
            await waitForBatchedUpdates();
        };

        it('propagates a Pusher apply failure to its caller', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            // And a handler that rejects
            PusherUtils.subscribeToMultiEvent('test.pusher.rejects', () => Promise.reject(new Error('handler failed')));

            // When update 20 is applied, then its caller still sees the failure
            await expect(OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.rejects'))).rejects.toThrow('handler failed');
        });

        it('applies a Pusher update that arrives after an earlier one failed to apply', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            const reportID = NumberUtils.rand64();
            const reportValue = {reportID};

            PusherUtils.subscribeToMultiEvent('test.pusher.recovery-failed', () => Promise.reject(new Error('handler failed')));
            PusherUtils.subscribeToMultiEvent('test.pusher.recovery-ok', () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, reportValue));

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.recovery-failed')).catch(() => {});

            // When update 30 arrives after it
            await OnyxUpdates.apply(pusherUpdate(30, 'test.pusher.recovery-ok'));
            await waitForBatchedUpdates();

            // Then it applies, instead of failing on the earlier rejection
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toStrictEqual(reportValue);
        });

        it('does not advance the watermark past an update whose apply failed', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.watermark-failed', () => Promise.reject(new Error('handler failed')));
            PusherUtils.subscribeToMultiEvent('test.pusher.watermark-ok', () => Promise.resolve());

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.watermark-failed')).catch(() => {});

            // When update 30 applies after it
            await OnyxUpdates.apply(pusherUpdate(30, 'test.pusher.watermark-ok'));
            await waitForBatchedUpdates();

            // Then the watermark stays behind the failed update, so the missing range is still reported
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 30})).toBe(true);
        });

        it('advances the watermark again once a catch-up response covers the failed range', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.catchup-failed', () => Promise.reject(new Error('handler failed')));
            PusherUtils.subscribeToMultiEvent('test.pusher.catchup-ok', () => Promise.resolve());

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.catchup-failed')).catch(() => {});

            // When a catch-up response fetches that range again
            const reportID = NumberUtils.rand64();
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 10,
                lastUpdateID: 25,
                request: {command: SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, data: {}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
            });
            await waitForBatchedUpdates();

            // Then the watermark advances to it, and the next update is no longer held back
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(25);

            await OnyxUpdates.apply(pusherUpdate(30, 'test.pusher.catchup-ok'));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);
        });

        it('does not advance the watermark when a catch-up response starts at the failed update', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.exclusive-bound-failed', () => Promise.reject(new Error('handler failed')));
            PusherUtils.subscribeToMultiEvent('test.pusher.exclusive-bound-ok', () => Promise.resolve());

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.exclusive-bound-failed')).catch(() => {});

            // When a catch-up response arrives with updateIDFrom set to the failed update
            await OnyxUpdates.apply(catchUpResponse(20, 30));
            await waitForBatchedUpdates();

            // Then the watermark stays behind the failed update
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 30})).toBe(true);

            await OnyxUpdates.apply(pusherUpdate(40, 'test.pusher.exclusive-bound-ok'));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
        });

        it('advances the watermark when a catch-up response starts below the failed update', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.inclusive-bound-failed', () => Promise.reject(new Error('handler failed')));
            PusherUtils.subscribeToMultiEvent('test.pusher.inclusive-bound-ok', () => Promise.resolve());

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.inclusive-bound-failed')).catch(() => {});

            // When a catch-up response fetches the range starting at the watermark, below the failed update
            await OnyxUpdates.apply(catchUpResponse(10, 30));
            await waitForBatchedUpdates();

            // Then the watermark advances to it, and the next update is no longer held back
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);

            await OnyxUpdates.apply(pusherUpdate(40, 'test.pusher.inclusive-bound-ok'));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(40);
        });

        it('advances the watermark again once a full reconnect covers the failed range', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.full-reconnect-failed', () => Promise.reject(new Error('handler failed')));
            PusherUtils.subscribeToMultiEvent('test.pusher.full-reconnect-ok', () => Promise.resolve());

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.full-reconnect-failed')).catch(() => {});

            // When a full reconnect re-downloads everything
            const reportID = NumberUtils.rand64();
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 0,
                lastUpdateID: 500,
                request: {command: SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, data: {}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
            });
            await waitForBatchedUpdates();

            // Then the watermark advances to it, and the next update is no longer held back
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(500);

            await OnyxUpdates.apply(pusherUpdate(510, 'test.pusher.full-reconnect-ok'));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(510);
        });

        it('advances the watermark again once OpenApp covers the failed range', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.open-app-failed', () => Promise.reject(new Error('handler failed')));

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.open-app-failed')).catch(() => {});

            // When OpenApp re-downloads everything
            const reportID = NumberUtils.rand64();
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 0,
                lastUpdateID: 500,
                request: {command: WRITE_COMMANDS.OPEN_APP, data: {}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
            });
            await waitForBatchedUpdates();

            // Then the watermark advances to it
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(500);
        });

        it('still reports a Pusher gap while the watermark is held behind a failed update', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.masked-failed', () => Promise.reject(new Error('handler failed')));
            PusherUtils.subscribeToMultiEvent('test.pusher.masked-ok', () => Promise.resolve());

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.masked-failed')).catch(() => {});

            // When update 30 applies behind it, which would otherwise suppress the gap check
            await OnyxUpdates.apply(pusherUpdate(30, 'test.pusher.masked-ok'));
            await waitForBatchedUpdates();

            // Then the client is still reported as behind, so recovery can refetch the range
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 30, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(true);
        });

        it('applies same-tick Pusher updates in enqueue order', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}` as const;
            PusherUtils.subscribeToMultiEvent('test.pusher.order', (data) => Onyx.update(data));

            // When two updates writing the same key are enqueued in the same tick
            const first = OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.order', [{onyxMethod: 'merge', key: reportKey, value: {reportName: 'first'}}]));
            const second = OnyxUpdates.apply(pusherUpdate(30, 'test.pusher.order', [{onyxMethod: 'merge', key: reportKey, value: {reportName: 'second'}}]));
            await Promise.all([first, second]);
            await waitForBatchedUpdates();

            // Then the later one wins, so the chain still applies them in enqueue order
            expect(await getOnyxValue(reportKey)).toStrictEqual({reportName: 'second'});
        });

        it('keeps the effective watermark behind the failed update after a later WRITE flushes', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            // And update 20 failed to apply
            PusherUtils.subscribeToMultiEvent('test.pusher.write-marker-failed', () => Promise.reject(new Error('handler failed')));
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.write-marker-failed')).catch(() => {});
            await waitForBatchedUpdates();

            // When a later WRITE lands and its deferred flush succeeds
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 29,
                lastUpdateID: 30,
                request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${NumberUtils.rand64()}`, value: {}}]},
            });
            await waitForBatchedUpdates();
            await flushQueue();
            await waitForBatchedUpdates();

            // Then the range gap detection asks from still starts below the failed update
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
            expect(OnyxUpdates.getEffectiveLastUpdateID()).toBe(10);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 25})).toBe(true);
        });

        it('applies an Airship update that arrives after an earlier one failed to apply', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            const reportID = NumberUtils.rand64();
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
            const airshipUpdate = (lastUpdateID: number, data: Array<OnyxServerUpdate<typeof reportKey>>): OnyxUpdatesFromServer<typeof reportKey> => ({
                type: CONST.ONYX_UPDATE_TYPES.AIRSHIP,
                previousUpdateID: lastUpdateID - 10,
                lastUpdateID,
                updates: [{eventType: '', data}],
            });

            // And Airship update 20 failed to apply
            const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
            await expect(OnyxUpdates.apply(airshipUpdate(20, [{onyxMethod: 'merge', key: reportKey, value: {reportID: 'failed'}}]))).rejects.toThrow('storage write failed');
            await waitForBatchedUpdates();

            // When Airship update 30 arrives after it
            await OnyxUpdates.apply(airshipUpdate(30, [{onyxMethod: 'merge', key: reportKey, value: {reportID}}]));
            await waitForBatchedUpdates();
            updateSpy.mockRestore();

            // Then it applies, instead of failing on the earlier rejection
            expect(await getOnyxValue(reportKey)).toStrictEqual({reportID});
        });

        it('does not hold the watermark for a failure a completed full reconnect already covered', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            let failHeldApply: (error: Error) => void = () => {};
            PusherUtils.subscribeToMultiEvent(
                'test.pusher.covered-failure',
                () =>
                    new Promise<void>((resolve, reject) => {
                        failHeldApply = reject;
                    }),
            );

            // And update 20 is held mid-apply
            const heldApply = OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.covered-failure'));
            const heldApplyRejects = expect(heldApply).rejects.toThrow('storage write failed');
            await waitForBatchedUpdates();

            // When a full reconnect re-downloads everything and only then does that apply fail
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 0,
                lastUpdateID: 500,
                request: {command: SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, data: {}},
                response: {jsonCode: 200, onyxData: []},
            });
            await waitForBatchedUpdates();
            failHeldApply(new Error('storage write failed'));
            await heldApplyRejects;
            await waitForBatchedUpdates();

            // Then the next update advances normally, instead of paying for a gap that is already closed
            PusherUtils.subscribeToMultiEvent('test.pusher.covered-ok', () => Promise.resolve());
            await OnyxUpdates.apply(pusherUpdate(510, 'test.pusher.covered-ok'));
            await waitForBatchedUpdates();

            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(510);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 510, updateType: CONST.ONYX_UPDATE_TYPES.PUSHER})).toBe(false);
        });

        it('releases the hold when the failed update is redelivered and applies', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            let attempt = 0;
            PusherUtils.subscribeToMultiEvent('test.pusher.redelivered', () => {
                attempt += 1;
                return attempt === 1 ? Promise.reject(new Error('handler failed')) : Promise.resolve();
            });

            // And update 20 failed to apply
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.redelivered')).catch(() => {});
            await waitForBatchedUpdates();

            // When the same update is replayed from the deferred queue and applies, covering its own range
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.redelivered'));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(20);

            // Then the next update is not held back behind a failure nothing would clear
            await OnyxUpdates.apply(pusherUpdate(30, 'test.pusher.redelivered'));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);
        });

        it('does not advance onto the failed update for a response that covers nothing below it', async () => {
            // Given the client is caught up to update 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            // And update 20 failed to apply
            PusherUtils.subscribeToMultiEvent('test.pusher.uncovered', () => Promise.reject(new Error('handler failed')));
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.uncovered')).catch(() => {});
            await waitForBatchedUpdates();

            // When a READ response ends on that same update ID, without covering the range below it
            const reportID = NumberUtils.rand64();
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 0,
                lastUpdateID: 20,
                request: {command: 'OpenReport', data: {}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
            });
            await waitForBatchedUpdates();

            // Then its data applies but the watermark stays put, so the missing range is still recoverable
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toStrictEqual({reportID});
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 20})).toBe(true);
        });

        it('retains every unrecovered failure when a later one lands above the first', async () => {
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.retain-above-failed', () => Promise.reject(new Error('handler failed')));

            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.retain-above-failed')).catch(() => {});
            await waitForBatchedUpdates();
            await failedReadResponse(40);

            await OnyxUpdates.apply(catchUpResponse(10, 30));
            await waitForBatchedUpdates();

            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);

            await OnyxUpdates.apply(readResponse(50));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 50})).toBe(true);
        });

        it('retains every unrecovered failure when a later one lands below the first', async () => {
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            await failedReadResponse(40);
            PusherUtils.subscribeToMultiEvent('test.pusher.retain-below-failed', () => Promise.reject(new Error('handler failed')));
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.retain-below-failed')).catch(() => {});
            await waitForBatchedUpdates();

            await OnyxUpdates.apply(catchUpResponse(10, 30));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);

            await OnyxUpdates.apply(readResponse(50));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 50})).toBe(true);
        });

        it('retains every unrecovered failure between two others', async () => {
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.retain-three-failed', () => Promise.reject(new Error('handler failed')));

            for (const lastUpdateID of [20, 40, 60]) {
                await OnyxUpdates.apply(pusherUpdate(lastUpdateID, 'test.pusher.retain-three-failed')).catch(() => {});
            }
            await waitForBatchedUpdates();

            await OnyxUpdates.apply(catchUpResponse(10, 30));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);

            await OnyxUpdates.apply(readResponse(50));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 50})).toBe(true);
        });

        it('still holds a single unrecovered failure that a partial catch-up cannot cover', async () => {
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            await failedReadResponse(40);

            await OnyxUpdates.apply(catchUpResponse(10, 30));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);

            await OnyxUpdates.apply(readResponse(50));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(30);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 50})).toBe(true);

            await OnyxUpdates.apply(catchUpResponse(30, 45));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(45);
        });

        it('releases a failure below a catch-up range once the staged WRITE queued ahead of it completes the chain', async () => {
            // Given a staged WRITE covering 10 to 100 sits behind failures at 50 and 200
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            await stagedWrite(100);
            expect(OnyxUpdates.getEffectiveLastUpdateID()).toBe(100);

            await failedOpenAppResponse(50);
            await failedReadResponse(200);

            // When a catch-up response covers 100 to 220 and lands with the staged WRITE in the deferred flush
            await OnyxUpdates.apply(catchUpResponse(100, 220));
            await flushQueue();
            await waitForBatchedUpdates();

            // Then the WRITE and the catch-up together cover the watermark through both failures, so the hold is released
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(220);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 220})).toBe(false);
        });

        it('holds the watermark when the deferred flush carrying a queued catch-up response fails', async () => {
            // Given a staged WRITE covering 10 to 100 whose deferred flush will fail
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            await stagedWrite(100);

            // When a catch-up response above it is queued behind the WRITE and the deferred flush fails
            await OnyxUpdates.apply(catchUpResponse(100, 220));
            const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
            await expect(flushQueue()).rejects.toThrow('storage write failed');
            await waitForBatchedUpdates();
            updateSpy.mockRestore();

            // Then neither the WRITE nor the catch-up advanced the watermark, so the next gap check fetches the range again
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 220})).toBe(true);
        });

        it('holds the watermark when a catch-up response cannot prove it covered the watermark', async () => {
            // Given a failure at 200 with nothing staged that could bridge the watermark at 10
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            await failedReadResponse(200);

            // When a catch-up response starts above the watermark
            await OnyxUpdates.apply(catchUpResponse(100, 220));
            await waitForBatchedUpdates();

            // Then the hold stays until a catch-up response covers from the watermark
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 220})).toBe(true);

            await OnyxUpdates.apply(catchUpResponse(10, 220));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(220);
        });

        it('does not treat a previousUpdateID of the string zero as covering from zero', async () => {
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.string-zero-failed', () => Promise.reject(new Error('handler failed')));
            await OnyxUpdates.apply(pusherUpdate(20, 'test.pusher.string-zero-failed')).catch(() => {});
            await waitForBatchedUpdates();
            await failedReadResponse(40);

            const reportID = NumberUtils.rand64();
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: '0',
                lastUpdateID: 50,
                request: {command: 'OpenReport', data: {}},
                response: {jsonCode: 200, onyxData: [{onyxMethod: 'merge', key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {reportID}}]},
            });
            await waitForBatchedUpdates();

            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toStrictEqual({reportID});
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(10);
            expect(OnyxUpdates.doesClientNeedToBeUpdated({previousUpdateID: 50})).toBe(true);
        });

        it('releases the hold rather than the watermark alone when a catch-up response ends exactly at the failed update', async () => {
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            await failedReadResponse(200);

            await OnyxUpdates.apply(catchUpResponse(10, 200));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(200);

            await OnyxUpdates.apply(readResponse(220));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(220);
        });

        it('releases every unrecovered failure when one contiguous response covers through the highest', async () => {
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 10);
            await waitForBatchedUpdates();

            PusherUtils.subscribeToMultiEvent('test.pusher.release-all-failed', () => Promise.reject(new Error('handler failed')));

            for (const lastUpdateID of [20, 40, 60]) {
                await OnyxUpdates.apply(pusherUpdate(lastUpdateID, 'test.pusher.release-all-failed')).catch(() => {});
            }
            await waitForBatchedUpdates();

            await OnyxUpdates.apply(catchUpResponse(10, 70));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(70);

            await OnyxUpdates.apply(readResponse(80));
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(80);
        });
    });
});

function getOnyxValues<TKey extends OnyxKey>(...keys: TKey[]) {
    return Promise.all(keys.map((key) => getOnyxValue(key)));
}
