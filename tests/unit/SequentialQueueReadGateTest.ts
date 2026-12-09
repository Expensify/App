import {WRITE_COMMANDS} from '@libs/API/types';
import * as NetworkState from '@libs/NetworkState';

import ONYXKEYS from '@src/ONYXKEYS';
import type Request from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import * as SequentialQueue from '../../src/libs/Network/SequentialQueue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/ActiveClientManager', () => ({
    isClientTheLeader: jest.fn(() => true),
    isReady: jest.fn(() => Promise.resolve()),
    init: jest.fn(),
    getLogTab: jest.fn(),
}));

// Kept apart from SequentialQueueTest so no pushed request has moved the shared gate before a test starts.

const request: Request<'userMetadata'> = {
    command: WRITE_COMMANDS.RECONNECT_APP,
    successData: [{key: 'userMetadata', onyxMethod: 'set', value: {accountID: 1234}}],
    failureData: [{key: 'userMetadata', onyxMethod: 'set', value: {}}],
};

let mockFetch: MockFetch;
let offlineSpy: jest.SpyInstance<boolean, []>;
let networkStateListeners: Array<() => void>;

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(() => {
    mockFetch = TestHelper.createGlobalFetchMock();
    global.fetch = mockFetch;
    offlineSpy = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(false);
    networkStateListeners = [];
    jest.spyOn(NetworkState, 'subscribe').mockImplementation((callback) => {
        networkStateListeners.push(callback);
        return () => {
            networkStateListeners = networkStateListeners.filter((listener) => listener !== callback);
        };
    });
    return Onyx.clear().then(waitForBatchedUpdates);
});

afterEach(() => {
    jest.restoreAllMocks();
    SequentialQueue.resetQueue();
});

/** Flips the network and notifies the listeners `waitForIdle()` subscribes to, the way NetworkState would. */
function setOffline(isOffline: boolean) {
    offlineSpy.mockReturnValue(isOffline);
    for (const listener of Array.from(networkStateListeners)) {
        listener();
    }
}

/** Starts a READ-style wait on the gate. `hasResolved` lets a test assert the wait has *not* settled yet. */
function trackIdle() {
    const state = {hasResolved: false};
    SequentialQueue.waitForIdle().then(() => {
        state.hasResolved = true;
    });
    return state;
}

describe('SequentialQueue.claimReadGateForDeferredWrite', () => {
    it('parks a READ until the deferred write settles its claim', async () => {
        // Given a deferred write holding the gate before reaching the queue
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();

        // When a READ consults the gate in that window
        const idle = trackIdle();
        await waitForBatchedUpdates();

        // Then it waits, exactly as it would behind a queued write
        expect(idle.hasResolved).toBe(false);

        // When the write never reaches the queue and the claim is settled
        settleClaim();
        await waitForBatchedUpdates();

        // Then the READ proceeds
        expect(idle.hasResolved).toBe(true);
    });

    it('keeps waiting on the queue once the deferred write lands there', async () => {
        // Given a READ parked behind a deferred write
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();
        const idle = trackIdle();
        mockFetch.pause();

        // When the write reaches the queue and the claim settles, as writeWhenReady does on the same tick
        SequentialQueue.push(request);
        settleClaim();
        await waitForBatchedUpdates();

        // Then the READ is still parked. The handover has no gap: waitForIdle() only reads the queue's own
        // gate after the claim settles, by which point push() has closed it again for the in-flight write.
        expect(idle.hasResolved).toBe(false);

        // When the queue drains
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then the READ proceeds
        expect(idle.hasResolved).toBe(true);
    });

    it('survives unrelated queue activity resolving the queue gate mid-deferral', async () => {
        // Given a deferred write holding the gate, with nothing pushed yet
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();
        const idle = trackIdle();

        // When something else flushes in that window and finds no requests, because the deferred write has
        // not been pushed, so it resolves the queue's own gate
        SequentialQueue.flush();
        await waitForBatchedUpdates();

        // Then the claim is untouched. It is a separate gate precisely so that no queue path can read an
        // empty queue as "nothing is coming" and let through the READs this write must be ordered before.
        expect(idle.hasResolved).toBe(false);

        settleClaim();
        await waitForBatchedUpdates();
        expect(idle.hasResolved).toBe(true);
    });

    it('survives an unrelated write draining to completion mid-deferral', async () => {
        // Given a deferred write holding the gate
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();

        // When an ordinary write lands during the deferral and runs to completion, so the queue resolves
        // its own gate from the drain path rather than from the empty-queue branch above
        SequentialQueue.push(request);
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();

        // Then a READ firing afterwards still parks. The drain says nothing about the deferred write,
        // which is not on the queue yet - reading it as "all writes are done" is what #99805 was.
        const idle = trackIdle();
        await waitForBatchedUpdates();
        expect(idle.hasResolved).toBe(false);

        settleClaim();
        await waitForBatchedUpdates();
        expect(idle.hasResolved).toBe(true);
    });

    it('waits for every outstanding claim, not just the first one to settle', async () => {
        // Given two deferred writes, each holding the gate
        const settleFirst = SequentialQueue.claimReadGateForDeferredWrite();
        const settleSecond = SequentialQueue.claimReadGateForDeferredWrite();
        const idle = trackIdle();
        await waitForBatchedUpdates();
        expect(idle.hasResolved).toBe(false);

        // When only the first settles
        settleFirst();
        await waitForBatchedUpdates();

        // Then the READ stays parked: the second write is still deferred and would be raced otherwise
        expect(idle.hasResolved).toBe(false);

        // When the second settles too
        settleSecond();
        await waitForBatchedUpdates();

        // Then the READ proceeds
        expect(idle.hasResolved).toBe(true);
    });

    it('does not park READs while offline', async () => {
        // Given the app is offline, where the queue is not running
        setOffline(true);

        // When a deferred write claims the gate and a READ consults it
        SequentialQueue.claimReadGateForDeferredWrite();
        const idle = trackIdle();
        await waitForBatchedUpdates();

        // Then the READ is not parked behind a queue that cannot drain, matching push() and flush()
        expect(idle.hasResolved).toBe(true);
    });

    it('releases a parked READ when the app goes offline mid-deferral', async () => {
        // Given a READ parked behind a deferred write while online
        SequentialQueue.claimReadGateForDeferredWrite();
        const idle = trackIdle();
        await waitForBatchedUpdates();
        expect(idle.hasResolved).toBe(false);

        // When the network drops before the barrier settles
        setOffline(true);
        await waitForBatchedUpdates();

        // Then the READ is let through rather than held for the rest of the deferral
        expect(idle.hasResolved).toBe(true);
    });

    it('parks READs again when the app comes back online mid-deferral', async () => {
        // Given a deferred write claimed while offline, which parks nothing
        setOffline(true);
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();

        // When the network comes back while the barrier is still waiting
        setOffline(false);
        const idle = trackIdle();
        await waitForBatchedUpdates();

        // Then the claim applies again: the queue can run now, so a READ must not overtake the write
        expect(idle.hasResolved).toBe(false);

        settleClaim();
        await waitForBatchedUpdates();
        expect(idle.hasResolved).toBe(true);
    });

    it('does not let a claim wiped by resetQueue() settle a later one', async () => {
        // Given a claim that outlives a reset, and a fresh claim taken after it
        const settleStaleClaim = SequentialQueue.claimReadGateForDeferredWrite();
        SequentialQueue.resetQueue();
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();
        const idle = trackIdle();

        // When the wiped claim finally settles
        settleStaleClaim();
        await waitForBatchedUpdates();

        // Then it does not decrement the live claim's count. Sharing one counter across a reset would open
        // the gate here while the second write is still deferred.
        expect(idle.hasResolved).toBe(false);

        settleClaim();
        await waitForBatchedUpdates();
        expect(idle.hasResolved).toBe(true);
    });
});

const skippableWrite: Request<'userMetadata'> = {...request, command: WRITE_COMMANDS.ADD_COMMENT};
const blockingWrite: Request<'userMetadata'> = {...request, command: WRITE_COMMANDS.REQUEST_MONEY};

/** Starts a wait that skips AddComment. `hasResolved` lets a test assert the wait has *not* settled yet. */
function trackSkippableWrites() {
    const state = {hasResolved: false};
    SequentialQueue.waitForSkippableWrites((command) => command === skippableWrite.command).then(() => {
        state.hasResolved = true;
    });
    return state;
}

/** Answers the request in flight and holds the next one the queue sends. */
async function respondToInFlightRequest() {
    const responded = mockFetch.resume();
    mockFetch.pause();
    await responded;
    await waitForBatchedUpdates();
}

describe('SequentialQueue.waitForSkippableWrites', () => {
    it('resolves at once when the queue is empty', async () => {
        // Given nothing on the queue
        // When a READ checks it
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();

        // Then there is nothing to wait for
        expect(skippable.hasResolved).toBe(true);
    });

    it('resolves while a skippable write is in flight, without releasing READs that wait for every write', async () => {
        // Given a skippable write in flight
        mockFetch.pause();
        SequentialQueue.push(skippableWrite);
        await waitForBatchedUpdates();

        // When READs of both kinds start waiting
        const skippable = trackSkippableWrites();
        const idle = trackIdle();
        await waitForBatchedUpdates();

        // Then only the one that skips the write would go, the other still waits for the queue
        expect(skippable.hasResolved).toBe(true);
        expect(idle.hasResolved).toBe(false);

        // When the write responds
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then the other READ goes too
        expect(idle.hasResolved).toBe(true);
    });

    it('waits for a blocking write queued before a skippable one', async () => {
        // Given a blocking write in flight with a skippable write queued behind it
        mockFetch.pause();
        SequentialQueue.push(blockingWrite);
        SequentialQueue.push(skippableWrite);
        await waitForBatchedUpdates();
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();

        // Then the READ waits for the blocking write
        expect(skippable.hasResolved).toBe(false);

        // When the blocking write responds and the skippable one is sent
        await respondToInFlightRequest();

        // Then the READ stops waiting, while the skippable write is still in flight
        expect(skippable.hasResolved).toBe(true);
        expect(SequentialQueue.isRunning()).toBe(true);
    });

    it('stops waiting when a conflicting request removes the blocking write from the queue', async () => {
        // Given a skippable write in flight with a blocking write queued behind it
        mockFetch.pause();
        SequentialQueue.push(skippableWrite);
        await waitForBatchedUpdates();
        SequentialQueue.push(blockingWrite);
        await waitForBatchedUpdates();
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();
        expect(skippable.hasResolved).toBe(false);

        // When a new request's conflict check deletes the blocking write without taking its place
        SequentialQueue.push({
            ...request,
            checkAndFixConflictingRequest: (persistedRequests) => ({
                conflictAction: {
                    type: 'delete',
                    indices: [persistedRequests.findIndex((persistedRequest) => persistedRequest.command === blockingWrite.command)],
                    pushNewRequest: false,
                },
            }),
        });
        await waitForBatchedUpdates();

        // Then the READ stops waiting, while the skippable write is still in flight
        expect(skippable.hasResolved).toBe(true);
        expect(SequentialQueue.isRunning()).toBe(true);
    });

    it('keeps waiting while a failed blocking write waits to be retried', async () => {
        // Given a blocking write whose first attempt fails on the network, and a retry delay the test ends by hand
        let endRetryDelay: () => void = () => {};
        jest.spyOn(SequentialQueue.sequentialQueueRequestThrottle, 'sleep').mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    endRetryDelay = resolve;
                }),
        );
        mockFetch.pause();
        mockFetch.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));
        SequentialQueue.push(blockingWrite);
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();

        // When the failed attempt has settled and the queue waits to retry it
        // Then the READ still waits, because the write goes back on the queue
        expect(skippable.hasResolved).toBe(false);

        // When the retry is sent and succeeds
        endRetryDelay();
        await waitForBatchedUpdates();
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then the READ stops waiting
        expect(skippable.hasResolved).toBe(true);
    });

    it('waits for a write deferred while it was already waiting', async () => {
        // Given a READ waiting for a blocking write in flight
        mockFetch.pause();
        SequentialQueue.push(blockingWrite);
        await waitForBatchedUpdates();
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();

        // When a deferred write claims the gate and the blocking write then responds
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();
        await respondToInFlightRequest();

        // Then the READ waits for the deferred write
        expect(skippable.hasResolved).toBe(false);

        // When the claim settles without a write reaching the queue
        settleClaim();
        await waitForBatchedUpdates();

        // Then the READ stops waiting
        expect(skippable.hasResolved).toBe(true);
    });

    it('stops waiting when the queue is reset', async () => {
        // Given a READ waiting for a blocking write in flight
        mockFetch.pause();
        SequentialQueue.push(blockingWrite);
        await waitForBatchedUpdates();
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();

        // When the queue is reset, as on sign-out
        SequentialQueue.resetQueue();
        await waitForBatchedUpdates();

        // Then the READ stops waiting, because nothing is left to wait for
        expect(skippable.hasResolved).toBe(true);
    });

    it('waits while the queue is paused, even with only skippable writes on it', async () => {
        // Given a paused queue holding a skippable write
        mockFetch.pause();
        SequentialQueue.push(skippableWrite);
        await waitForBatchedUpdates();
        SequentialQueue.pause();
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();

        // Then the READ waits, because a paused queue is applying updates the response must not race with
        expect(skippable.hasResolved).toBe(false);

        // When the queue unpauses
        SequentialQueue.unpause();
        await waitForBatchedUpdates();

        // Then the READ stops waiting
        expect(skippable.hasResolved).toBe(true);
    });

    it('waits for a deferred write that has not reached the queue yet', async () => {
        // Given a deferred write holding the gate, which carries no command to check
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite();

        // When a READ starts waiting
        const skippable = trackSkippableWrites();
        await waitForBatchedUpdates();

        // Then it waits for the deferred write
        expect(skippable.hasResolved).toBe(false);

        // When the claim settles without a write reaching the queue
        settleClaim();
        await waitForBatchedUpdates();

        // Then the READ stops waiting
        expect(skippable.hasResolved).toBe(true);
    });

    it('keeps waiting through an offline blip while a blocking write is in flight, as waitForIdle() does', async () => {
        // Given a READ of each kind waiting for a blocking write in flight
        mockFetch.pause();
        SequentialQueue.push(blockingWrite);
        await waitForBatchedUpdates();
        const skippable = trackSkippableWrites();
        const idle = trackIdle();
        await waitForBatchedUpdates();

        // When the app goes offline and back, which does not end the request in flight
        setOffline(true);
        await waitForBatchedUpdates();
        setOffline(false);
        await waitForBatchedUpdates();

        // Then both READs still wait, so the blocking write is not counted as skippable time
        expect(skippable.hasResolved).toBe(false);
        expect(idle.hasResolved).toBe(false);

        // When the write responds
        await mockFetch.resume();
        await waitForBatchedUpdates();

        // Then both READs go
        expect(skippable.hasResolved).toBe(true);
        expect(idle.hasResolved).toBe(true);
    });
});

describe('SequentialQueue.waitForIdle', () => {
    it('does not hold a READ for a write pushed right after it', async () => {
        // Given a network that keeps every write in flight
        mockFetch.pause();

        // When a READ checks the gate and a write is pushed on the next line
        const idle = trackIdle();
        SequentialQueue.push(blockingWrite);
        await waitForBatchedUpdates();

        // Then the READ goes without waiting for that write, because it was made first
        expect(idle.hasResolved).toBe(true);
    });
});
