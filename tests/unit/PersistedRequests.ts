import {init as initActiveClientManager} from '@libs/ActiveClientManager';

import type {OnyxInput, OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import type Request from '../../src/types/onyx/Request';

import * as PersistedRequests from '../../src/libs/actions/PersistedRequests';
import ONYXKEYS from '../../src/ONYXKEYS';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@libs/ActiveClientManager', () => jest.requireActual<Record<string, unknown>>('../../src/libs/ActiveClientManager/index.ts'));

// These cases cover web, where a request holding a File can't be stored, and Jest would otherwise load the native variant
jest.mock('@libs/canPersistRequest', () => jest.requireActual<Record<string, unknown>>('../../src/libs/canPersistRequest/index.ts'));

async function registerAsFollowerTab() {
    initActiveClientManager();
    await waitForBatchedUpdates();
    const activeClients = await OnyxUtils.get(ONYXKEYS.ACTIVE_CLIENTS);
    await Onyx.set(ONYXKEYS.ACTIVE_CLIENTS, [...(activeClients ?? []), 'newer-tab']);
    await waitForBatchedUpdates();
}

const request: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
    command: 'OpenReport',
    successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
    failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
    requestIndex: 1,
};

class MockFile extends Blob {
    name = 'mock-file';

    source = 'mock-file';

    lastModified = 0;

    webkitRelativePath = '';

    public constructor(fileBits: BlobPart[] = [], fileName = 'mock-file', options?: FilePropertyBag) {
        super(fileBits, options);
        this.name = fileName;
        this.lastModified = options?.lastModified ?? 0;
    }
}

beforeAll(() =>
    Onyx.init({
        keys: ONYXKEYS,
        evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
    }),
);

beforeEach(() => {
    wrapOnyxWithWaitForBatchedUpdates(Onyx);
    PersistedRequests.clear();
    PersistedRequests.save(request);
});

afterEach(() => {
    PersistedRequests.clear();
    Onyx.clear();
});

describe('PersistedRequests', () => {
    it('save a request without conflicts', () => {
        PersistedRequests.save(request);
        expect(PersistedRequests.getAll().length).toBe(2);
    });

    it('remove a request from the PersistedRequests array', () => {
        PersistedRequests.endRequestAndRemoveFromQueue(request);
        expect(PersistedRequests.getAll().length).toBe(0);
    });

    it('when process the next request, queue should be empty', () => {
        const nextRequest = PersistedRequests.processNextRequest();
        expect(PersistedRequests.getAll().length).toBe(0);
        expect(nextRequest).toEqual(request);
    });

    it('when onyx persist the request, it should remove from the list the ongoing request', () => {
        expect(PersistedRequests.getAll().length).toBe(1);
        const request2: Request<'reportMetadata_3' | 'reportMetadata_4'> = {
            command: 'AddComment',
            successData: [{key: 'reportMetadata_3', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_4', onyxMethod: 'merge', value: {}}],
            requestIndex: 2,
        };
        PersistedRequests.save(request2);
        PersistedRequests.processNextRequest();
        return waitForBatchedUpdates().then(() => {
            expect(PersistedRequests.getAll().length).toBe(1);
            expect(PersistedRequests.getAll().at(0)).toEqual(request2);
        });
    });

    it('update the request at the given index with new data', () => {
        const newRequest: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
            command: 'OpenReport',
            successData: [{key: 'reportMetadata_1', onyxMethod: 'set', value: {}}],
            failureData: [{key: 'reportMetadata_2', onyxMethod: 'set', value: {}}],
            requestIndex: 3,
        };
        PersistedRequests.update(0, newRequest);
        expect(PersistedRequests.getAll().at(0)).toEqual(newRequest);
    });

    it('update the ongoing request with new data', () => {
        const newRequest: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
            command: 'OpenReport',
            successData: [{key: 'reportMetadata_1', onyxMethod: 'set', value: {}}],
            failureData: [{key: 'reportMetadata_2', onyxMethod: 'set', value: {}}],
            requestIndex: 4,
        };
        PersistedRequests.updateOngoingRequest(newRequest);
        expect(PersistedRequests.getOngoingRequest()).toEqual(newRequest);
    });

    it('updateOngoingRequest should clear persisted ongoing request when data contains a File/Blob', async () => {
        PersistedRequests.processNextRequest();
        await waitForBatchedUpdates();

        const originalFile = global.File;
        global.File = MockFile;

        try {
            const mockFile = new MockFile();
            const newRequest: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
                command: 'OpenReport',
                successData: [{key: 'reportMetadata_1', onyxMethod: 'set', value: {}}],
                failureData: [{key: 'reportMetadata_2', onyxMethod: 'set', value: {}}],
                requestIndex: 5,
                data: {file: mockFile},
            };

            PersistedRequests.updateOngoingRequest(newRequest);
            await waitForBatchedUpdates();

            expect(PersistedRequests.getOngoingRequest()).toEqual(newRequest);
            expect((await OnyxUtils.get(ONYXKEYS.PERSISTED_ONGOING_REQUESTS)) == null).toBe(true);
        } finally {
            global.File = originalFile;
        }
    });

    it('when removing a request should update the persistedRequests queue and clear the ongoing request', () => {
        PersistedRequests.processNextRequest();
        expect(PersistedRequests.getOngoingRequest()).toEqual(request);
        PersistedRequests.endRequestAndRemoveFromQueue(request);
        expect(PersistedRequests.getOngoingRequest()).toBeNull();
        expect(PersistedRequests.getAll().length).toBe(0);
    });
});

// Issue: https://github.com/Expensify/App/issues/80759
describe('PersistedRequests persistence guarantees', () => {
    // BUG: processNextRequest() moves the first request from the queue to
    // ongoingRequest (in-memory only). The request is only persisted to
    // PERSISTED_ONGOING_REQUESTS on disk when persistWhenOngoing is true —
    // but no production code ever sets this flag. Every write request in the
    // app uses the default (false), so ALL ongoing requests are unprotected.
    // If the app dies while a request is in-flight, the ongoing request is
    // lost from memory and has no disk backup. On restart, the deduplicate check
    // in the connect callback (PersistedRequests.ts:53-67) cannot detect
    // that this request was already being processed.
    it('Issue 3a: ongoing request should be persisted to disk (persistWhenOngoing is never set in production)', () =>
        waitForBatchedUpdates().then(() => {
            // The request from beforeEach has no persistWhenOngoing — same as every
            // write request in production. No code path ever sets it to true.
            expect(request.persistWhenOngoing).toBeUndefined();
            expect(PersistedRequests.getAll()).toHaveLength(1);

            // Move the request from queue to ongoingRequest
            PersistedRequests.processNextRequest();

            // In-memory: request is now ongoingRequest, queue is empty
            expect(PersistedRequests.getOngoingRequest()).toEqual(request);
            expect(PersistedRequests.getAll()).toHaveLength(0);

            return waitForBatchedUpdates().then(async () => {
                // FIX: processNextRequest() now always persists ongoingRequest to disk
                // via Onyx.multiSet, regardless of the persistWhenOngoing flag.
                const diskOngoing = await OnyxUtils.get(ONYXKEYS.PERSISTED_ONGOING_REQUESTS);
                expect(diskOngoing).toEqual(expect.objectContaining({command: 'OpenReport'}));
            });
        }));

    // BUG: processNextRequest() at PersistedRequests.ts:264-266 does
    // persistedRequests = persistedRequests.slice(1) but never writes the
    // updated queue back to ONYXKEYS.PERSISTED_REQUESTS via Onyx.set().
    // The disk update only happens much later when endRequestAndRemoveFromQueue()
    // is called after successful processing. Between these two points, in-memory
    // and disk are diverged — if the app crashes, the disk state is stale.
    it('Issue 3c: in-memory queue should match disk after processNextRequest()', () => {
        const requestB: Request<'reportMetadata_3' | 'reportMetadata_4'> = {
            command: 'AddComment',
            successData: [{key: 'reportMetadata_3', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_4', onyxMethod: 'merge', value: {}}],
            requestIndex: 2,
        };

        PersistedRequests.save(requestB);

        // Wait for both saves (beforeEach + this one) to settle on disk
        return waitForBatchedUpdates().then(() => {
            // Both requests are in memory and on disk
            expect(PersistedRequests.getAll()).toHaveLength(2);

            // processNextRequest moves first request to ongoingRequest
            PersistedRequests.processNextRequest();

            // In-memory: only requestB remains
            expect(PersistedRequests.getAll()).toHaveLength(1);

            // Read disk state directly to see what's actually persisted
            return waitForBatchedUpdates().then(async () => {
                const diskRequests = await OnyxUtils.get(ONYXKEYS.PERSISTED_REQUESTS);
                const diskArray = diskRequests ?? [];

                // FIX: processNextRequest() now persists the updated queue to disk
                // via Onyx.multiSet. Disk matches in-memory — only requestB remains.
                expect(diskArray).toHaveLength(1);
            });
        });
    });

    it('processNextRequest should keep the in-memory ongoing request when data contains a File/Blob', async () => {
        PersistedRequests.clear();
        await waitForBatchedUpdates();

        const originalFile = global.File;
        global.File = MockFile;

        try {
            const mockFile = new MockFile();
            const requestWithFile: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
                command: 'OpenReport',
                successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
                failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
                requestIndex: 30,
                data: {file: mockFile},
            };

            PersistedRequests.save(requestWithFile);
            await waitForBatchedUpdates();

            const nextRequest = PersistedRequests.processNextRequest();
            await waitForBatchedUpdates();

            expect(nextRequest).toEqual(requestWithFile);
            expect(PersistedRequests.getOngoingRequest()).toEqual(requestWithFile);
            expect((await OnyxUtils.get(ONYXKEYS.PERSISTED_ONGOING_REQUESTS)) == null).toBe(true);
        } finally {
            global.File = originalFile;
        }
    });

    // BUG: save() at PersistedRequests.ts:124-134 does a read-modify-write
    // on the in-memory array and fires Onyx.set() without awaiting. The connect
    // callback at PersistedRequests.ts:32 (persistedRequests = diskRequests)
    // blindly overwrites the in-memory state with whatever disk returns.
    // When Onyx.set() calls resolve out of order, the last callback to fire
    // wins, permanently losing any data from the overwritten write.
    it('Issue 4: rapid concurrent saves should not lose requests due to out-of-order persistence', async () => {
        // Start fresh — clear the request added by beforeEach
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll()).toHaveLength(0);

        // Intercept Onyx.set for PERSISTED_REQUESTS so we can control resolution order
        type CapturedSet = {triggerRealSet: () => Promise<void>};
        const capturedSets: CapturedSet[] = [];
        const originalSet = Onyx.set.bind(Onyx);
        const setMock = jest.spyOn(Onyx, 'set').mockImplementation(<TKey extends OnyxKey>(key: TKey, value: OnyxInput<TKey>) => {
            if (key === ONYXKEYS.PERSISTED_REQUESTS && Array.isArray(value) && value.length > 0) {
                return new Promise<void>((resolvePromise) => {
                    capturedSets.push({
                        triggerRealSet: () => originalSet(key, value).then(resolvePromise),
                    });
                });
            }
            return originalSet(key, value);
        });

        try {
            const requestA: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
                command: 'CommandA',
                successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
                failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
                requestIndex: 10,
            };

            const requestB: Request<'reportMetadata_3' | 'reportMetadata_4'> = {
                command: 'CommandB',
                successData: [{key: 'reportMetadata_3', onyxMethod: 'merge', value: {}}],
                failureData: [{key: 'reportMetadata_4', onyxMethod: 'merge', value: {}}],
                requestIndex: 11,
            };

            // save(requestA): in-memory = [A], Onyx.set([A]) captured but not executed
            PersistedRequests.save(requestA);
            expect(PersistedRequests.getAll()).toHaveLength(1);

            // save(requestB): in-memory = [A, B], Onyx.set([A, B]) captured but not executed
            PersistedRequests.save(requestB);
            expect(PersistedRequests.getAll()).toHaveLength(2);

            // Two Onyx.set calls were captured
            expect(capturedSets).toHaveLength(2);

            // Resolve in REVERSE order to simulate out-of-order disk I/O:
            // First, resolve the second set: Onyx.set([A, B])
            await capturedSets.at(1)?.triggerRealSet();
            await waitForBatchedUpdates();

            // Connect callback fired with [A, B] — both requests present
            expect(PersistedRequests.getAll()).toHaveLength(2);

            // Now resolve the first set: Onyx.set([A]) — this is the STALE write
            await capturedSets.at(0)?.triggerRealSet();
            await waitForBatchedUpdates();

            // FIX: After initialization, the connect callback is a no-op.
            // In-memory state is authoritative and not overwritten by stale disk callbacks.
            // Both requests survive regardless of Onyx.set() resolution order.
            expect(PersistedRequests.getAll()).toHaveLength(2);
        } finally {
            setMock.mockRestore();
        }
    });

    it('Follower tab should reconcile processed requests from leader via cross-tab callback', async () => {
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll()).toHaveLength(0);

        const requestA: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
            command: 'CommandA',
            successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
            requestIndex: 20,
        };
        const requestB: Request<'reportMetadata_3' | 'reportMetadata_4'> = {
            command: 'CommandB',
            successData: [{key: 'reportMetadata_3', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_4', onyxMethod: 'merge', value: {}}],
            requestIndex: 21,
        };

        PersistedRequests.save(requestA);
        PersistedRequests.save(requestB);
        await waitForBatchedUpdates();
        expect(PersistedRequests.getAll()).toHaveLength(2);

        // Reset the pending write counter before simulating a cross-tab event.
        // In production, cross-tab updates arrive via storage events which are
        // independent of Onyx.set promise timing, so the counter is always 0.
        // In tests, promise resolution timing is unpredictable relative to
        // Onyx callbacks, so we reset explicitly.
        PersistedRequests.resetPendingWritesForTest();

        // Simulate a cross-tab callback: leader processed requestA and removed it.
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [requestB]);
        await waitForBatchedUpdates();

        // The follower should have reconciled: requestA removed from memory
        expect(PersistedRequests.getAll()).toHaveLength(1);
        expect(PersistedRequests.getAll().at(0)).toEqual(requestB);

        // Save a new request — it should NOT re-add requestA to disk
        const requestC: Request<'reportMetadata_5' | 'reportMetadata_6'> = {
            command: 'CommandC',
            successData: [{key: 'reportMetadata_5', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_6', onyxMethod: 'merge', value: {}}],
            requestIndex: 22,
        };
        PersistedRequests.save(requestC);
        await waitForBatchedUpdates();

        expect(PersistedRequests.getAll()).toHaveLength(2);
        expect(PersistedRequests.getAll().map((r) => r.command)).toEqual(['CommandB', 'CommandC']);
    });

    it('Follower tab should not write its stale copy back to storage when it merges a request from another tab', async () => {
        // Given a follower tab that holds two requests
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        const requestA: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
            command: 'CommandA',
            successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
            requestIndex: 40,
        };
        const requestB: Request<'reportMetadata_3' | 'reportMetadata_4'> = {
            command: 'CommandB',
            successData: [{key: 'reportMetadata_3', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_4', onyxMethod: 'merge', value: {}}],
            requestIndex: 41,
        };
        const requestC: Request<'reportMetadata_5' | 'reportMetadata_6'> = {
            command: 'CommandC',
            successData: [{key: 'reportMetadata_5', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_6', onyxMethod: 'merge', value: {}}],
            requestIndex: 42,
        };
        PersistedRequests.save(requestA);
        PersistedRequests.save(requestB);
        await waitForBatchedUpdates();

        // When another tab writes a queue where requestA was already sent and requestC was added
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [requestB, requestC]);
        await waitForBatchedUpdates();

        // Then storage keeps that queue, so the sent requestA is not brought back and sent twice
        expect(await OnyxUtils.get(ONYXKEYS.PERSISTED_REQUESTS)).toEqual([requestB, requestC]);
    });

    it('Follower tab should stop waiting for the initial load of a report once the leader answers its OpenReport', async () => {
        // Given a follower tab that queued OpenReport and marked the report as loading in its own memory-only state
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        const openReportRequest: Request<'reportMetadata_1'> = {
            command: 'OpenReport',
            data: {reportID: '99'},
            requestIndex: 50,
        };
        PersistedRequests.save(openReportRequest);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When the leader takes the request off the shared queue to send it
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: openReportRequest});
        await waitForBatchedUpdates();

        // Then the report still counts as loading, because the response hasn't arrived yet
        const loadingStateWhileSent = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingStateWhileSent?.isLoadingInitialReportActions).toBe(true);

        // When the leader gets the response and clears the ongoing request, which clears the loading flag only in its own memory
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then the follower stops treating the report as loading, so a report opened on a linked message doesn't stay on the skeleton
        const loadingStateAfterResponse = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingStateAfterResponse?.isLoadingInitialReportActions).toBe(false);
    });

    it('Follower tab should keep waiting for a linked action until the leader response reaches it', async () => {
        // Given a follower tab that opened a report on a linked action it doesn't have, and the leader took that OpenReport
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        const linkedReportActionID = '500';
        const openReportRequest: Request<'reportMetadata_1'> = {command: 'OpenReport', data: {reportID: '99', reportActionID: linkedReportActionID}, requestIndex: 55};
        PersistedRequests.save(openReportRequest);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: openReportRequest});
        await waitForBatchedUpdates();

        // When the leader's "request done" reaches this tab before its report actions, which cross-tab sync doesn't order
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then the report still counts as loading, so the linked action isn't treated as missing and dropped
        const loadingStateBeforeActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingStateBeforeActions?.isLoadingInitialReportActions).toBe(true);

        // When the report actions with the linked action arrive
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}99`, {
            [linkedReportActionID]: {reportActionID: linkedReportActionID, actionName: 'ADDCOMMENT', created: '2026-12-01 00:00:00.000'},
        });
        await waitForBatchedUpdates();

        // Then the follower ends the load, so the report opens on the linked action
        const loadingStateAfterActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingStateAfterActions?.isLoadingInitialReportActions).toBe(false);
    });

    it('Follower tab should end the load at once when the linked action arrived before the leader said the request is done', async () => {
        // Given a follower tab waiting on a linked action whose OpenReport the leader took
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        const linkedReportActionID = '600';
        const openReportRequest: Request<'reportMetadata_1'> = {command: 'OpenReport', data: {reportID: '98', reportActionID: linkedReportActionID}, requestIndex: 56};
        PersistedRequests.save(openReportRequest);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}98`, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: openReportRequest});
        await waitForBatchedUpdates();

        // When the report actions reach this tab first and the "request done" comes after
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}98`, {
            [linkedReportActionID]: {reportActionID: linkedReportActionID, actionName: 'ADDCOMMENT', created: '2026-12-01 00:00:00.000'},
        });
        await waitForBatchedUpdates();
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then the follower ends the load without waiting for another change
        const loadingState = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}98`);
        expect(loadingState?.isLoadingInitialReportActions).toBe(false);
    });

    it('Follower tab should keep waiting while another OpenReport for the same report is still queued', async () => {
        // Given a follower tab with two queued OpenReport requests for the same report
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        const firstOpenReport: Request<'reportMetadata_1'> = {command: 'OpenReport', data: {reportID: '99'}, requestIndex: 60};
        const secondOpenReport: Request<'reportMetadata_1'> = {command: 'OpenReport', data: {reportID: '99'}, requestIndex: 61};
        PersistedRequests.save(firstOpenReport);
        PersistedRequests.save(secondOpenReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When the leader sends and answers only the first one
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [secondOpenReport], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: firstOpenReport});
        await waitForBatchedUpdates();
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then the report still counts as loading, because the second request hasn't been answered yet
        const loadingStateAfterFirst = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingStateAfterFirst?.isLoadingInitialReportActions).toBe(true);

        // When the leader sends and answers the second one too
        PersistedRequests.resetPendingWritesForTest();
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: secondOpenReport});
        await waitForBatchedUpdates();
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then the follower stops treating the report as loading
        const loadingStateAfterSecond = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingStateAfterSecond?.isLoadingInitialReportActions).toBe(false);
    });

    it('Follower tab should keep waiting while the leader retries its OpenReport', async () => {
        // Given a follower tab whose OpenReport the leader has taken off the shared queue and sent
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        const openReportRequest: Request<'reportMetadata_1'> = {command: 'OpenReport', data: {reportID: '99'}, requestIndex: 70};
        PersistedRequests.save(openReportRequest);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: openReportRequest});
        await waitForBatchedUpdates();

        // When the request fails with a retryable error and the leader puts it back at the front of the queue
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [{...openReportRequest, isRollback: true}], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null});
        await waitForBatchedUpdates();

        // Then the report still counts as loading, so a report the tab doesn't have yet isn't shown as not found during the retry
        const loadingState = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingState?.isLoadingInitialReportActions).toBe(true);
    });

    it("Follower tab should not end the load of a report it didn't open itself", async () => {
        // Given a follower tab that has merged an OpenReport another tab queued for a report this tab has only marked as loading
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`, {isLoadingInitialReportActions: true});
        const otherTabOpenReport: Request<'reportMetadata_1'> = {command: 'OpenReport', data: {reportID: '99'}, requestIndex: 80};
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [otherTabOpenReport]);
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When the leader sends and answers that request
        await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: otherTabOpenReport});
        await waitForBatchedUpdates();
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then this tab leaves its own loading state alone, because a report screen that never fetched should still fetch
        const loadingState = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}99`);
        expect(loadingState?.isLoadingInitialReportActions).toBe(true);
    });
});
