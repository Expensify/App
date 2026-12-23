import {init as initActiveClientManager} from '@libs/ActiveClientManager';

import type {OnyxInput, OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import OnyxCache from 'react-native-onyx/dist/OnyxCache';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import type {AnyRequest} from '../../src/types/onyx';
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
            expect(PersistedRequests.getOngoingRequest()).toEqual(newRequest);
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

    it('processNextRequest should not leave ongoingRequest null synchronously when clearing a previously indexed ongoing key', async () => {
        // Given a clean queue and an indexed PERSISTED_ONGOING_REQUESTS key (e.g. from storage hydration)
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        OnyxCache.addKey(ONYXKEYS.PERSISTED_ONGOING_REQUESTS);

        const originalFile = global.File;
        global.File = MockFile;

        try {
            const mockFile = new MockFile();
            const requestWithFile: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
                command: 'OpenReport',
                successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
                failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
                requestIndex: 31,
                data: {file: mockFile},
            };

            PersistedRequests.save(requestWithFile);
            await waitForBatchedUpdates();

            // When processNextRequest promotes the File request and clears the persisted ongoing key
            const nextRequest = PersistedRequests.processNextRequest();

            // Then ongoingRequest must stay populated synchronously so callers never observe a null window
            expect(nextRequest).toEqual(requestWithFile);
            expect(PersistedRequests.getOngoingRequest()).toEqual(requestWithFile);

            await waitForBatchedUpdates();
            expect(PersistedRequests.getOngoingRequest()).toEqual(requestWithFile);
        } finally {
            global.File = originalFile;
        }
    });

    it('processNextRequest should not resurrect ongoingRequest if it completes, rolls back, or clears before Onyx.multiSet settles', async () => {
        // Given a queued File request and a controlled Onyx.multiSet promise simulating slow IndexedDB writes
        PersistedRequests.clear();
        await waitForBatchedUpdates();

        const originalFile = global.File;
        global.File = MockFile;

        const originalMultiSet = Onyx.multiSet.bind(Onyx);
        const pendingMultiSets: Array<() => Promise<void>> = [];
        const multiSetMock = jest.spyOn(Onyx, 'multiSet').mockImplementation((data) => {
            if (ONYXKEYS.PERSISTED_ONGOING_REQUESTS in data && data[ONYXKEYS.PERSISTED_ONGOING_REQUESTS] === null) {
                return new Promise<void>((resolve) => {
                    pendingMultiSets.push(() => originalMultiSet(data).then(resolve));
                });
            }
            return originalMultiSet(data);
        });

        try {
            const makeFileRequest = (requestIndex: number): Request<'reportMetadata_1' | 'reportMetadata_2'> => ({
                command: 'OpenReport',
                successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
                failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
                requestIndex,
                data: {file: new MockFile()},
            });

            // When the request finishes before the processNextRequest multiSet resolves
            const completedRequest = makeFileRequest(32);
            PersistedRequests.save(completedRequest);
            await waitForBatchedUpdates();
            PersistedRequests.processNextRequest();
            PersistedRequests.endRequestAndRemoveFromQueue(completedRequest);
            await pendingMultiSets.shift()?.();
            await pendingMultiSets.shift()?.();
            await waitForBatchedUpdates();

            // Then ongoingRequest stays null instead of being resurrected to cause a duplicate upload
            expect(PersistedRequests.getOngoingRequest()).toBeNull();

            // When the request rolls back before the processNextRequest multiSet resolves
            const rolledBackRequest = makeFileRequest(33);
            PersistedRequests.save(rolledBackRequest);
            await waitForBatchedUpdates();
            PersistedRequests.processNextRequest();
            PersistedRequests.rollbackOngoingRequest();
            await pendingMultiSets.shift()?.();
            await pendingMultiSets.shift()?.();
            await waitForBatchedUpdates();

            // Then ongoingRequest stays null and only the rolled-back copy remains queued
            expect(PersistedRequests.getOngoingRequest()).toBeNull();
            expect(PersistedRequests.getAll()).toEqual([{...rolledBackRequest, isRollback: true}]);

            // When the queue is cleared (e.g. on sign-out) before the processNextRequest multiSet resolves
            PersistedRequests.processNextRequest();
            PersistedRequests.clear();
            await pendingMultiSets.shift()?.();
            await waitForBatchedUpdates();

            // Then ongoingRequest stays null instead of leaking the cleared request
            expect(PersistedRequests.getOngoingRequest()).toBeNull();
            expect(PersistedRequests.getAll()).toHaveLength(0);
        } finally {
            multiSetMock.mockRestore();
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
});

describe('PersistedRequests requests finished in another tab', () => {
    const openReportRequest: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
        command: 'OpenReport',
        data: {reportID: '1'},
        successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
        failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
        requestIndex: 60,
    };
    const otherRequest: Request<'reportMetadata_3' | 'reportMetadata_4'> = {
        command: 'CommandB',
        successData: [{key: 'reportMetadata_3', onyxMethod: 'merge', value: {}}],
        failureData: [{key: 'reportMetadata_4', onyxMethod: 'merge', value: {}}],
        requestIndex: 61,
    };

    let finishedRequests: AnyRequest[] = [];
    let queuedAgainFlags: boolean[] = [];

    beforeEach(async () => {
        await registerAsFollowerTab();
        PersistedRequests.clear();
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();
        finishedRequests = [];
        queuedAgainFlags = [];
        PersistedRequests.onOngoingRequestFinishedByOtherTab((finishedRequest, wasQueuedAgain) => {
            finishedRequests.push(finishedRequest);
            queuedAgainFlags.push(wasQueuedAgain);
        });
    });

    it('reports a request the leader tab finished', async () => {
        // Given the leader tab is sending an OpenReport
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, openReportRequest);
        await waitForBatchedUpdates();

        // When the leader clears it from the ongoing request
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then this tab is told, because the leader applied the response only in its own memory
        expect(finishedRequests.map((r) => r.requestIndex)).toEqual([60]);
        expect(queuedAgainFlags).toEqual([false]);
    });

    it('reports a request the leader put back in the queue as queued again', async () => {
        // Given the leader tab is sending an OpenReport
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, openReportRequest);
        await waitForBatchedUpdates();

        // When the leader rolls it back to retry it later
        await Onyx.multiSet({
            [ONYXKEYS.PERSISTED_REQUESTS]: [{...openReportRequest, isRollback: true}],
            [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null,
        });
        await waitForBatchedUpdates();

        // Then it is reported as queued again, because if its retries run out the leader drops it without clearing the ongoing request again
        expect(finishedRequests.map((r) => r.requestIndex)).toEqual([60]);
        expect(queuedAgainFlags).toEqual([true]);
    });

    it('does not report its own request when another tab takes over', async () => {
        // Given this tab is sending its own request
        PersistedRequests.save(openReportRequest);
        await waitForBatchedUpdates();
        PersistedRequests.processNextRequest();
        await waitForBatchedUpdates();

        // When another tab becomes the leader and starts a different request
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, otherRequest);
        await waitForBatchedUpdates();

        // Then nothing is reported, because this tab applies its own request's response itself
        expect(finishedRequests).toHaveLength(0);
    });
});
