import {init as initActiveClientManager} from '@libs/ActiveClientManager';

import type {OnyxInput, OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';
import Storage from 'react-native-onyx/dist/storage';

import type {AnyRequest} from '../../src/types/onyx';
import type Request from '../../src/types/onyx/Request';

import * as PersistedRequests from '../../src/libs/actions/PersistedRequests';
import {resolveEditCommentWithNewAddCommentRequest} from '../../src/libs/actions/RequestConflictUtils';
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

    it('should write the edited text to storage when a queued comment is edited', async () => {
        // Given a comment waiting in the queue
        PersistedRequests.clear();
        const comment: AnyRequest = {command: 'AddComment', data: {reportActionID: '5', reportComment: 'original'}, requestIndex: 30};
        PersistedRequests.save(comment);
        await waitForBatchedUpdates();
        const setItem = jest.spyOn(Storage, 'setItem').mockClear();

        // When it is edited before it is sent
        const {conflictAction} = resolveEditCommentWithNewAddCommentRequest(PersistedRequests.getAll(), {reportID: '1', reportActionID: '5', reportComment: 'edited'}, '5', 0);
        if (conflictAction.type !== 'replace' || !conflictAction.request) {
            throw new Error('The edit should replace the queued comment');
        }
        await PersistedRequests.update(conflictAction.index, conflictAction.request);

        // Then storage gets the edited text, so it is still the one sent after the app restarts
        expect(setItem).toHaveBeenCalledWith(ONYXKEYS.PERSISTED_REQUESTS, [expect.objectContaining({data: {reportID: '1', reportActionID: '5', reportComment: 'edited'}})]);
    });

    it('Follower tab should take over a queued request that another tab changed', async () => {
        // Given a follower tab with a queued comment
        await registerAsFollowerTab();
        PersistedRequests.clear();
        const comment: AnyRequest = {command: 'AddComment', data: {reportActionID: '5', reportComment: 'original'}, requestIndex: 31};
        PersistedRequests.save(comment);
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When another tab edits the comment
        const editedComment: AnyRequest = {...comment, data: {reportActionID: '5', reportComment: 'edited'}};
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [editedComment]);
        await waitForBatchedUpdates();

        // Then this tab holds the edited comment, so it sends that one if it becomes the leader
        expect(PersistedRequests.getAll()).toEqual([editedComment]);
    });

    it('Follower tab should take over a changed request that arrives together with a new one', async () => {
        // Given a follower tab with a queued comment
        await registerAsFollowerTab();
        PersistedRequests.clear();
        const comment: AnyRequest = {command: 'AddComment', data: {reportActionID: '5', reportComment: 'original'}, requestIndex: 32};
        PersistedRequests.save(comment);
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When another tab edits the comment and sends a second one, and both changes reach this tab in a single update
        const editedComment: AnyRequest = {...comment, data: {reportActionID: '5', reportComment: 'edited'}};
        const secondComment: AnyRequest = {command: 'AddComment', data: {reportActionID: '6', reportComment: 'second'}, requestIndex: 33};
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [editedComment, secondComment]);
        await waitForBatchedUpdates();

        // Then this tab holds the edited comment and the second one
        expect(PersistedRequests.getAll()).toEqual([editedComment, secondComment]);
    });

    it('Follower tab should keep its own request when another tab queued a different one with the same index', async () => {
        // Given a follower tab with a queued comment
        await registerAsFollowerTab();
        PersistedRequests.clear();
        const comment: AnyRequest = {command: 'AddComment', data: {reportActionID: '5', reportComment: 'mine'}, requestIndex: 34};
        PersistedRequests.save(comment);
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When storage holds another comment whose index is the same, because each tab counts its own requests
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [{command: 'AddComment', data: {reportActionID: '6', reportComment: 'theirs'}, requestIndex: 34}]);
        await waitForBatchedUpdates();

        // Then this tab still holds its own comment
        expect(PersistedRequests.getAll()).toEqual([comment]);
    });

    it('Follower tab should leave requests without an index alone when another tab changes one of them', async () => {
        // Given a follower tab with a comment and its edit, both without an index
        await registerAsFollowerTab();
        PersistedRequests.clear();
        const comment: AnyRequest = {command: 'AddComment', data: {reportActionID: '5', reportComment: 'original'}};
        const edit: AnyRequest = {command: 'UpdateComment', data: {reportActionID: '5', reportComment: 'edited'}};
        PersistedRequests.save(comment);
        PersistedRequests.save(edit);
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When another tab changes the edit
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [comment, {...edit, data: {reportActionID: '5', reportComment: 'edited again'}}]);
        await waitForBatchedUpdates();

        // Then both are still queued, because nothing tells which of the two was changed
        expect(PersistedRequests.getAll()).toEqual([comment, edit]);
    });

    it('Follower tab should leave non-comment requests alone when their stored copy differs', async () => {
        // Given a follower tab with a queued RequestMoney whose in-memory receipt carries a receiptTraceId
        await registerAsFollowerTab();
        PersistedRequests.clear();
        const expense: AnyRequest = {command: 'RequestMoney', data: {reportActionID: '5', receipt: {receiptTraceId: 'trace-1'}}, requestIndex: 36};
        PersistedRequests.save(expense);
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When storage echoes a copy without receiptTraceId
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [{...expense, data: {reportActionID: '5', receipt: {}}}]);
        await waitForBatchedUpdates();

        // Then this tab keeps its original RequestMoney object and receiptTraceId
        expect(PersistedRequests.getAll()).toEqual([expense]);
    });

    it('Follower tab should take over an edited AddTextAndAttachment even when removing attachments turns it into AddComment', async () => {
        // Given a follower tab with a queued comment with an attachment
        await registerAsFollowerTab();
        PersistedRequests.clear();
        const comment: AnyRequest = {command: 'AddTextAndAttachment', data: {reportActionID: '5', reportComment: 'original'}, requestIndex: 37};
        PersistedRequests.save(comment);
        await waitForBatchedUpdates();
        PersistedRequests.resetPendingWritesForTest();

        // When another tab edits it and removes all attachments
        const editedComment: AnyRequest = {command: 'AddComment', data: {reportActionID: '5', reportComment: 'edited'}, requestIndex: 37};
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [editedComment]);
        await waitForBatchedUpdates();

        // Then this tab takes over the edited AddComment
        expect(PersistedRequests.getAll()).toEqual([editedComment]);
    });

    it('rollbackOngoingRequest should not change the queue array in place', async () => {
        // Given a request being sent and another one waiting, in an array Onyx also holds in its cache
        const waitingRequest: AnyRequest = {command: 'AddComment', data: {reportActionID: '5'}, requestIndex: 35};
        PersistedRequests.save(waitingRequest);
        PersistedRequests.processNextRequest();
        await waitForBatchedUpdates();
        const queueBeforeRollback = PersistedRequests.getAll();

        // When the request being sent is put back in the queue
        PersistedRequests.rollbackOngoingRequest();

        // Then it is first in a new array and the old one is unchanged
        expect(PersistedRequests.getAll()).toEqual([{...request, isRollback: true}, waitingRequest]);
        expect(queueBeforeRollback).toEqual([waitingRequest]);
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
