import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {Pagination} from '@libs/Middleware/Pagination';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';
import Pusher from '@libs/Pusher';
import PusherUtils from '@libs/PusherUtils';
import registerReportActionsPagination from '@libs/registerReportActionsPagination';
import {getOriginalMessage} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import * as OnyxUpdates from '@src/libs/actions/OnyxUpdates';
import {flushQueue, queueOnyxUpdates} from '@src/libs/actions/QueuedOnyxUpdates';
import DateUtils from '@src/libs/DateUtils';
import * as NumberUtils from '@src/libs/NumberUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxUpdatesFromServer} from '@src/types/onyx';
import type {OnyxServerUpdate} from '@src/types/onyx/OnyxUpdatesFromServer';
import type {PaginatedRequest} from '@src/types/onyx/Request';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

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

    it.each([true, false])('keeps pages from earlier accepted WRITE responses until the queue drains (first response accepted: %s)', async (isFirstResponseAccepted) => {
        // Given a client at update 100 with a cached action outside both pages between the linked and newest pages.
        await registerReportActionsPagination();
        const reportID = '1';
        const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const pagesKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}` as const;
        const createAction = (id: string) => ({reportActionID: id, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: `2026-08-21 12:00:0${id}.000`});
        const actionIDs = {oldest: '1', linked: '3', cached: '4', newer: '5', newest: '7'};
        await Onyx.merge(actionsKey, {[actionIDs.cached]: createAction(actionIDs.cached)});
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 100);
        await waitForBatchedUpdates();
        const linkedRequest = {command: WRITE_COMMANDS.OPEN_REPORT, resourceID: reportID, cursorID: '3', isPaginated: true as const, data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}};
        const newestRequest = {...linkedRequest, cursorID: undefined};

        // When both OpenReport responses pass through pagination and the real WRITE staging path before one flush.
        const linkedResponse = await Pagination(
            Promise.resolve({
                jsonCode: 200,
                hasNewerActions: true,
                hasOlderActions: true,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: actionsKey, value: {[actionIDs.oldest]: createAction(actionIDs.oldest), [actionIDs.linked]: createAction(actionIDs.linked)}}],
            }),
            linkedRequest,
            true,
        );
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 100,
            lastUpdateID: isFirstResponseAccepted ? 110 : 100,
            request: linkedRequest,
            response: linkedResponse ?? undefined,
        });
        const newestResponse = await Pagination(
            Promise.resolve({
                jsonCode: 200,
                hasNewerActions: false,
                hasOlderActions: true,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: actionsKey, value: {[actionIDs.newer]: createAction(actionIDs.newer), [actionIDs.newest]: createAction(actionIDs.newest)}}],
            }),
            newestRequest,
            true,
        );
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: isFirstResponseAccepted ? 110 : 100,
            lastUpdateID: 120,
            request: newestRequest,
            response: newestResponse ?? undefined,
        });
        expect(await getOnyxValue(pagesKey)).toBeUndefined();
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(100);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then every accepted slice keeps its page, a stale slice gets none, and the watermark advances only after the flush.
        const storedActions = await getOnyxValue(actionsKey);
        expect(storedActions?.['1']).toEqual(isFirstResponseAccepted ? createAction('1') : undefined);
        expect(storedActions?.['7']).toEqual(createAction('7'));
        expect(await getOnyxValue(pagesKey)).toEqual(
            isFirstResponseAccepted
                ? [
                      [CONST.PAGINATION_START_ID, '7', '5'],
                      ['3', '1'],
                  ]
                : [[CONST.PAGINATION_START_ID, '7', '5']],
        );
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(120);
    });

    it.each([true, false])('keeps a page that a READ loads while WRITE responses are staged (second WRITE follows: %s)', async (hasSecondWrite) => {
        // Given a cached page, and a WRITE response with a newer page that waits for the queue to drain
        await registerReportActionsPagination();
        const reportID = '2';
        const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const pagesKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}` as const;
        const createActions = (...ids: string[]) =>
            Object.fromEntries(ids.map((id) => [id, {reportActionID: id, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: `2026-08-21 12:00:0${id}.000`}]));
        await Onyx.merge(actionsKey, createActions('6', '4'));
        await Onyx.set(pagesKey, [['6', '4']]);
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 100);
        await waitForBatchedUpdates();
        const applyPage = async (command: typeof WRITE_COMMANDS.OPEN_REPORT | typeof READ_COMMANDS.GET_OLDER_ACTIONS, cursorID: string, lastUpdateID: number, ids: string[]) => {
            const apiRequestType = command === WRITE_COMMANDS.OPEN_REPORT ? CONST.API_REQUEST_TYPE.WRITE : CONST.API_REQUEST_TYPE.READ;
            const request = {command, resourceID: reportID, cursorID, isPaginated: true as const, data: {apiRequestType}};
            const response = await Pagination(
                Promise.resolve({jsonCode: 200, hasNewerActions: true, hasOlderActions: true, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: actionsKey, value: createActions(...ids)}]}),
                request,
                true,
            );
            await OnyxUpdates.apply({type: CONST.ONYX_UPDATE_TYPES.HTTPS, previousUpdateID: 100, lastUpdateID, request, response: response ?? undefined});
        };
        await applyPage(WRITE_COMMANDS.OPEN_REPORT, '9', 110, ['9', '7']);

        // When a READ that was already running stores an older page right away, before the staged page list is flushed
        await applyPage(READ_COMMANDS.GET_OLDER_ACTIONS, '4', 115, ['3', '1']);

        // Then only pages whose actions are stored are written, because a page without its actions would hide that they are missing
        expect(await getOnyxValue(pagesKey)).toEqual([
            ['6', '4'],
            ['3', '1'],
        ]);

        // When the queue drains
        if (hasSecondWrite) {
            await applyPage(WRITE_COMMANDS.OPEN_REPORT, '6', 120, ['6', '5']);
        }
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the flush keeps the older page, because without it the chat could no longer load messages around that page
        expect(await getOnyxValue(pagesKey)).toEqual([['9', '7'], hasSecondWrite ? ['6', '5', '4'] : ['6', '4'], ['3', '1']]);
    });

    describe('when a READ stores its actions while a WRITE response is staged', () => {
        const reportID = '3';
        const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
        const pagesKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}` as const;
        const createActions = (...ids: string[]) =>
            Object.fromEntries(ids.map((id) => [id, {reportActionID: id, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: `2026-08-21 12:00:0${id}.000`}]));

        const applyPage = async (
            command: typeof WRITE_COMMANDS.OPEN_REPORT | typeof READ_COMMANDS.GET_OLDER_ACTIONS,
            cursorID: string,
            lastUpdateID: number,
            ids: string[],
            hasOlderActions: boolean,
        ) => {
            const apiRequestType = command === WRITE_COMMANDS.OPEN_REPORT ? CONST.API_REQUEST_TYPE.WRITE : CONST.API_REQUEST_TYPE.READ;
            const request = {command, resourceID: reportID, cursorID, isPaginated: true as const, data: {apiRequestType}};
            const response = await Pagination(
                Promise.resolve({jsonCode: 200, hasNewerActions: true, hasOlderActions, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: actionsKey, value: createActions(...ids)}]}),
                request,
                true,
            );
            await OnyxUpdates.apply({type: CONST.ONYX_UPDATE_TYPES.HTTPS, previousUpdateID: 100, lastUpdateID, request, response: response ?? undefined});
        };
        const applyWrite = (lastUpdateID: number, ids: string[]) => applyPage(WRITE_COMMANDS.OPEN_REPORT, ids.at(0) ?? '', lastUpdateID, ids, true);
        const applyRead = () => applyPage(READ_COMMANDS.GET_OLDER_ACTIONS, '4', 115, ['3', '1'], false);

        /** Holds the next Onyx update, which is the one that stores the READ's actions, until it is released or rejected */
        const holdNextUpdate = () => {
            const originalUpdate = Onyx.update;
            let settle: (error?: Error) => void = () => {};
            const updateSpy = jest.spyOn(Onyx, 'update').mockImplementationOnce(
                (updates) =>
                    new Promise<void>((resolve, reject) => {
                        settle = (error) => (error ? reject(error) : resolve(originalUpdate(updates)));
                    }),
            );
            return {settle: (error?: Error) => settle(error), restore: () => updateSpy.mockRestore()};
        };

        beforeEach(async () => {
            await registerReportActionsPagination();
            await Onyx.merge(actionsKey, createActions('6', '4'));
            await Onyx.set(pagesKey, [['6', '4']]);
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 100);
            await waitForBatchedUpdates();
        });

        it.each(['before', 'after'])('does not save the page when storing its actions fails and the queue is flushed %s the failure', async (flushTime) => {
            // Given a staged WRITE page, and a READ with the oldest messages whose actions are still being stored
            await applyWrite(110, ['9', '7']);
            const heldUpdate = holdNextUpdate();
            const readPromise = applyRead();
            const readResult = expect(readPromise).rejects.toThrow('storage write failed');
            await waitForBatchedUpdates();

            // When storing the actions fails, and the queue is flushed around that time
            if (flushTime === 'before') {
                await flushQueue();
            }
            heldUpdate.settle(new Error('storage write failed'));
            await readResult;
            heldUpdate.restore();
            await flushQueue();
            await waitForBatchedUpdates();

            // Then only the other pages are saved, because the READ's page would claim that the missing messages are loaded and stop the chat from fetching them
            expect(await getOnyxValue(pagesKey)).toEqual([
                ['9', '7'],
                ['6', '4'],
            ]);
        });

        it.each([
            {description: 'the staged pages are flushed', isStagedBefore: true, isFlushedMeanwhile: true},
            {description: 'the first WRITE response is staged', isStagedBefore: false, isFlushedMeanwhile: false},
            {description: 'a WRITE response is staged and flushed', isStagedBefore: false, isFlushedMeanwhile: true},
        ])('keeps the pages of both responses when $description while the actions are stored', async ({isStagedBefore, isFlushedMeanwhile}) => {
            // Given a READ whose actions are still being stored
            if (isStagedBefore) {
                await applyWrite(110, ['9', '7']);
            }
            const heldUpdate = holdNextUpdate();
            const readPromise = applyRead();
            await waitForBatchedUpdates();

            // When the WRITE response changes the queued or stored pages before the actions are stored
            if (!isStagedBefore) {
                await applyWrite(120, ['9', '7']);
            }
            if (isFlushedMeanwhile) {
                await flushQueue();
            }
            heldUpdate.settle();
            await readPromise;
            heldUpdate.restore();
            await flushQueue();
            await waitForBatchedUpdates();

            // Then neither response overwrites the other's page, because the chat could no longer load messages around a lost page
            expect(await getOnyxValue(pagesKey)).toEqual([
                ['9', '7'],
                ['6', '4'],
                ['3', '1', CONST.PAGINATION_END_ID],
            ]);
        });

        it('waits for an earlier flush even when a later flush is written first', async () => {
            // Given a flush with a WRITE page that is still being written, and a later flush that is already done
            await applyWrite(110, ['9', '7']);
            const heldFlush = holdNextUpdate();
            const flush = flushQueue();
            await queueOnyxUpdates([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldForceOffline: false}}]);
            await flushQueue();

            // When a READ stores its actions before the earlier flush is written
            const readPromise = applyRead();
            await waitForBatchedUpdates();
            heldFlush.settle();
            await Promise.all([flush, readPromise]);
            heldFlush.restore();
            await waitForBatchedUpdates();

            // Then the READ builds on the pages of the earlier flush, because one of the two page lists would otherwise overwrite the other
            expect(await getOnyxValue(pagesKey)).toEqual([
                ['9', '7'],
                ['6', '4'],
                ['3', '1', CONST.PAGINATION_END_ID],
            ]);
        });

        it('keeps the pages of two READs that wait for the same flush', async () => {
            // Given a staged WRITE page whose flush has started but isn't written yet
            await applyWrite(110, ['9', '7']);
            const heldFlush = holdNextUpdate();
            const flush = flushQueue();

            // When two READs store their actions before that flush is written
            const readPromises = [applyRead(), applyPage(READ_COMMANDS.GET_OLDER_ACTIONS, '6', 116, ['5'], true)];
            await waitForBatchedUpdates();
            heldFlush.settle();
            await Promise.all([flush, ...readPromises]);
            heldFlush.restore();
            await waitForBatchedUpdates();

            // Then both pages are saved, because each READ has to build on the pages the other one wrote
            const savedIDs = (await getOnyxValue(pagesKey))?.flat();
            expect(savedIDs).toEqual(expect.arrayContaining(['9', '7', '6', '5', '4', '3', '1', CONST.PAGINATION_END_ID]));
        });

        it('does not save the page when its actions are cleared while it waits for a flush', async () => {
            // Given a READ that stored its actions and waits for a flush that is still being written
            await applyWrite(110, ['9', '7']);
            const heldFlush = holdNextUpdate();
            const flush = flushQueue();
            const readPromise = applyRead();
            await waitForBatchedUpdates();

            // When the user signs out, which clears the stored actions, before the flush is written
            await Onyx.clear();
            heldFlush.settle();
            await Promise.all([flush, readPromise]);
            heldFlush.restore();
            await waitForBatchedUpdates();

            // Then the READ's page isn't saved, because it would claim that the cleared messages are loaded
            expect((await getOnyxValue(pagesKey))?.flat() ?? []).not.toContain('1');
        });

        it('keeps the pages of a flush that is still being written when the actions are stored', async () => {
            // Given a staged WRITE page whose flush has started but isn't written yet
            await applyWrite(110, ['9', '7']);
            const heldFlush = holdNextUpdate();
            const flush = flushQueue();

            // When a READ stores its actions before that flush is written
            const readPromise = applyRead();
            await waitForBatchedUpdates();
            heldFlush.settle();
            await Promise.all([flush, readPromise]);
            heldFlush.restore();
            await waitForBatchedUpdates();

            // Then the READ builds on the flushed pages, because its own list would otherwise overwrite them
            expect(await getOnyxValue(pagesKey)).toEqual([
                ['9', '7'],
                ['6', '4'],
                ['3', '1', CONST.PAGINATION_END_ID],
            ]);
        });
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
                // eslint-disable-next-line hosted/naming-convention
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
        const reportActions = {[reportActionID]: {reportActionID, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2026-11-11 10:00:00.000'}};

        beforeEach(() => registerReportActionsPagination());

        const paginatedReadRequest: PaginatedRequest<OnyxKey> = {
            command: READ_COMMANDS.GET_NEWER_ACTIONS,
            isPaginated: true,
            resourceID: reportID,
            data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
            finallyData: [{onyxMethod: 'merge', key: loadingKey, value: {isLoadingNewerReportActions: false}}],
        };
        const paginatedReadResponse = (lastUpdateID: number): OnyxUpdatesFromServer<OnyxKey> => ({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 0,
            lastUpdateID,
            request: paginatedReadRequest,
            response: {
                jsonCode: 200,
                onyxData: [{onyxMethod: 'merge', key: actionsKey, value: reportActions}],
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

    describe('responseStoredData', () => {
        const resultKey = `${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}1` as const;
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const;
        const reportActionID = '1';
        const reportActions = {[reportActionID]: {reportActionID}};
        const successResult = {id: '1', created: 1};
        const failureResult = {id: '1', created: 1, hasFailed: true};
        const openReportRequest = {
            command: WRITE_COMMANDS.OPEN_REPORT,
            data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
            finallyData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1` as const, value: {isLoadingInitialReportActions: false}}],
            failureData: [{onyxMethod: Onyx.METHOD.SET, key: resultKey, value: failureResult}],
            responseStoredData: [{onyxMethod: Onyx.METHOD.SET, key: resultKey, value: successResult}],
        };
        const openReportResponse = (lastUpdateID: number, jsonCode: number = CONST.JSON_CODE.SUCCESS): OnyxUpdatesFromServer<OnyxKey> => ({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: lastUpdateID - 1,
            lastUpdateID,
            request: openReportRequest,
            response: {jsonCode, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: reportActionsKey, value: reportActions}]},
        });

        it('writes the result in a write of its own, only after the write of the response data resolves', async () => {
            // Given the client applied update 99, and storage writes that resolve only when the test lets them
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 99);
            await waitForBatchedUpdates();
            const originalUpdate = Onyx.update.bind(Onyx);
            const heldWrite = Promise.withResolvers<void>();
            const updateSpy = jest.spyOn(Onyx, 'update').mockImplementationOnce((data) => originalUpdate(data).then(() => heldWrite.promise));

            // When an OpenReport response for update 100 comes back, and the flush that writes its data has started but not resolved
            await SaveResponseInOnyx(
                Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, previousUpdateID: 99, lastUpdateID: 100, onyxData: openReportResponse(100).response?.onyxData}),
                openReportRequest,
                true,
            );
            const flush = flushQueue();
            await waitForBatchedUpdates();

            // Then the result is not written yet, because one write reaches other tabs in several batches, and a tab waiting
            // for the linked message would see the result before the message and stop waiting
            expect(await getOnyxValue(reportActionsKey)).toEqual(reportActions);
            expect(await getOnyxValue(resultKey)).toBeUndefined();

            // When the flush's write resolves
            heldWrite.resolve();
            await flush;
            await waitForBatchedUpdates();

            // Then the result is written by a separate Onyx.update, which starts after the data is stored
            expect(await getOnyxValue(resultKey)).toStrictEqual(successResult);
            const writtenKeys = updateSpy.mock.calls.map(([updates]) => updates.map((update) => update.key));
            expect(writtenKeys.at(0)).toContain(reportActionsKey);
            expect(writtenKeys.at(0)).not.toContain(resultKey);
            expect(writtenKeys).toContainEqual([resultKey]);
            updateSpy.mockRestore();
        });

        it('records a failed result when writing the result fails', async () => {
            // Given the client applied update 99, and a storage write for the result that fails
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 99);
            await waitForBatchedUpdates();
            const originalUpdate = Onyx.update.bind(Onyx);
            const updateSpy = jest
                .spyOn(Onyx, 'update')
                .mockImplementationOnce((data) => originalUpdate(data))
                .mockRejectedValueOnce(new Error('storage write failed'));

            // When an OpenReport response for update 100 is applied and the queue drains
            await OnyxUpdates.apply(openReportResponse(100));
            await flushQueue();
            await waitForBatchedUpdates();
            updateSpy.mockRestore();

            // Then the result says the request failed, so a tab waiting for it stops instead of waiting until the result expires
            expect(await getOnyxValue(resultKey)).toStrictEqual(failureResult);
        });

        it('writes only the failure result for a response that failed', async () => {
            // Given the client applied update 99
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 99);
            await waitForBatchedUpdates();

            // When an OpenReport response with an error is applied and the queue drains
            await OnyxUpdates.apply(openReportResponse(100, CONST.JSON_CODE.EXP_ERROR));
            await flushQueue();
            await waitForBatchedUpdates();

            // Then the result says the request failed, because its failureData ran and the success values are written only for a success
            expect(await getOnyxValue(resultKey)).toStrictEqual(failureResult);
        });

        it('keeps the result with a response deferred for missing updates, and writes it when the response is replayed', async () => {
            // Given a client at update 90 that defers an OpenReport response for update 100 while it fetches the missing ones
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 90);
            await waitForBatchedUpdates();
            OnyxUpdates.saveUpdateInformation(openReportResponse(100));
            await waitForBatchedUpdates();
            const deferredUpdate = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_FROM_SERVER);

            // Then nothing is written before the replay, because the response's data isn't stored yet
            expect(deferredUpdate?.request?.responseStoredData).toEqual(openReportRequest.responseStoredData);
            expect(await getOnyxValue(resultKey)).toBeUndefined();

            // When the missing updates are applied and the stored response is replayed
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 99);
            await waitForBatchedUpdates();
            if (deferredUpdate) {
                await OnyxUpdates.apply(deferredUpdate);
            }
            await flushQueue();
            await waitForBatchedUpdates();

            // Then the result is written after the replayed data, so the stored request needs nothing else
            expect(await getOnyxValue(reportActionsKey)).toEqual(reportActions);
            expect(await getOnyxValue(resultKey)).toStrictEqual(successResult);
        });

        it('writes the result after the data of a response that is not queued', async () => {
            // Given a READ request that records a result once its response is stored
            const readRequest = {...openReportRequest, command: READ_COMMANDS.GET_NEWER_ACTIONS, data: {apiRequestType: CONST.API_REQUEST_TYPE.READ}};

            // When its successful response is applied directly
            await OnyxUpdates.apply({...openReportResponse(0), lastUpdateID: 0, previousUpdateID: 0, request: readRequest});

            // Then both the data and the result are stored by the time the apply resolves
            expect(await getOnyxValue(reportActionsKey)).toEqual(reportActions);
            expect(await getOnyxValue(resultKey)).toStrictEqual(successResult);
        });

        it('records a failed result when the client already covers the response, because its page is skipped with its data', async () => {
            // Given the client already applied update 100, for example from a catch-up during gap recovery
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 100);
            await waitForBatchedUpdates();

            // When an OpenReport response for update 100 is applied and the queue drains
            await OnyxUpdates.apply(openReportResponse(100));
            await flushQueue();

            // Then the result says the request failed, because the page in the skipped data never reached Onyx, and the waiting caller stops at once
            expect(await getOnyxValue(resultKey)).toStrictEqual(failureResult);
        });

        it('records a failed result when the flush that carries the response fails', async () => {
            // Given the client applied update 99
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 99);
            await waitForBatchedUpdates();

            // When an OpenReport response for update 100 is staged, and the flush that writes it fails
            await OnyxUpdates.apply(openReportResponse(100));
            const updateSpy = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('storage write failed'));
            await expect(flushQueue()).rejects.toThrow('storage write failed');
            updateSpy.mockRestore();
            await waitForBatchedUpdates();

            // Then the result says the request failed, because the page in the failed flush never reached Onyx, and the waiting caller stops at once
            expect(await getOnyxValue(resultKey)).toStrictEqual(failureResult);
        });
    });

    describe('request data', () => {
        const loadingKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1` as const;

        beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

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

        it('shows the localized cooldown message when Auth blocks clearing a fraud alert', async () => {
            // Given a fraud alert clear attempt whose failureData rolls back the card and flags the alert with a generic error
            const reportID = '1';
            const reportActionID = '2';
            const cardID = 3;
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
            const previousPossibleFraud = {fraudAlertReportID: Number(reportID)};
            const errorKey = '1';
            await Onyx.merge(reportActionsKey, {
                [reportActionID]: {
                    originalMessage: {resolution: CONST.CARD_FRAUD_ALERT_RESOLUTION.RECOGNIZED},
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            });
            await Onyx.merge(ONYXKEYS.CARD_LIST, {[cardID]: {cardID, nameValuePairs: {possibleFraud: null}}});
            await waitForBatchedUpdates();

            // When the server answers with Auth's 403 cooldown response and no onyxData
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 0,
                lastUpdateID: 0,
                request: {
                    command: WRITE_COMMANDS.RESOLVE_FRAUD_ALERT,
                    data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: reportActionsKey,
                            value: {
                                [reportActionID]: {
                                    originalMessage: {resolution: null},
                                    pendingAction: null,
                                    errors: {[errorKey]: 'Something went wrong. Please try again.'},
                                },
                            },
                        },
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.CARD_LIST,
                            value: {
                                [cardID]: {
                                    nameValuePairs: {possibleFraud: previousPossibleFraud},
                                },
                            },
                        },
                    ],
                },
                response: {
                    jsonCode: CONST.JSON_CODE.FORBIDDEN,
                    message: '403 High risk actions are paused',
                    onyxData: [],
                },
            });
            await flushQueue();
            await waitForBatchedUpdates();

            // Then the alert shows the cooldown message with a Concierge link, its pending state and optimistic resolution are cleared, and the card's previous fraud data is restored
            const reportActions = await getOnyxValue(reportActionsKey);
            const errors = reportActions?.[reportActionID]?.errors;
            expect(Object.keys(errors ?? {})).toEqual([errorKey]);
            expect(errors?.[errorKey]).toContain('<concierge-link>');
            expect(reportActions?.[reportActionID]?.pendingAction).toBeUndefined();
            expect(getOriginalMessage(reportActions?.[reportActionID])).not.toHaveProperty('resolution');
            const cardList = await getOnyxValue(ONYXKEYS.CARD_LIST);
            expect(cardList?.[cardID]?.nameValuePairs?.possibleFraud).toEqual(previousPossibleFraud);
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

    it('signals bill report writes from Pusher, Airship, and HTTPS updates and ignores unrelated reports', async () => {
        // Given a Pusher update carrying only a chat report
        const triggerSpy = jest.spyOn(PusherUtils, 'triggerMultiEventHandler').mockResolvedValue(undefined);
        try {
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.PUSHER,
                previousUpdateID: 0,
                lastUpdateID: 1,
                updates: [
                    {
                        eventType: Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE,
                        data: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}chat1`, value: {type: CONST.REPORT.TYPE.CHAT}}],
                    },
                ],
            });
            await waitForBatchedUpdates();

            // Then the bill write signal stays unset
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID)).toBeUndefined();

            // When Pusher, Airship, and HTTPS responses deliver bill or invoice reports
            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.PUSHER,
                previousUpdateID: 1,
                lastUpdateID: 2,
                updates: [
                    {
                        eventType: Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE,
                        data: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}bill1`, value: {type: CONST.REPORT.TYPE.BILL}}],
                    },
                ],
            });
            await waitForBatchedUpdates();
            const pusherWriteID = await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID);

            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.AIRSHIP,
                previousUpdateID: 2,
                lastUpdateID: 3,
                updates: [
                    {
                        eventType: '',
                        data: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}invoice1`, value: {type: CONST.REPORT.TYPE.INVOICE}}],
                    },
                ],
            });
            await waitForBatchedUpdates();
            const airshipWriteID = await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID);

            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 3,
                lastUpdateID: 4,
                request: {command: WRITE_COMMANDS.OPEN_REPORT, data: {}},
                response: {
                    jsonCode: CONST.JSON_CODE.SUCCESS,
                    onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}bill2`, value: {type: CONST.REPORT.TYPE.BILL}}],
                },
            });
            await waitForBatchedUpdates();
            const httpsWriteID = await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID);

            await OnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 4,
                lastUpdateID: 5,
                request: {command: WRITE_COMMANDS.CREATE_BILL, data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
                response: {
                    jsonCode: CONST.JSON_CODE.SUCCESS,
                    onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}bill3`, value: {type: CONST.REPORT.TYPE.BILL}}],
                },
            });
            await waitForBatchedUpdates();
            // A queued WRITE response waits until flushQueue applies its onyxData before signaling watchers.
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID)).toBe(httpsWriteID);
            await flushQueue();
            await waitForBatchedUpdates();
            const queuedWriteID = await getOnyxValue(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID);

            // Then each transport increments RAM_ONLY_BILL_REPORT_WRITE_ID so unfocused Bills watchers refresh once
            expect(typeof pusherWriteID).toBe('number');
            expect(airshipWriteID).toBe(Number(pusherWriteID) + 1);
            expect(httpsWriteID).toBe(Number(airshipWriteID) + 1);
            expect(queuedWriteID).toBe(Number(httpsWriteID) + 1);
        } finally {
            triggerSpy.mockRestore();
        }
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
