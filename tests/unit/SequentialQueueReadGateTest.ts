import {ALL_WRITE_COMMANDS} from '@libs/API/skipWaitForWriteCommands';
import type {WriteCommand} from '@libs/API/types';
import {WRITE_COMMANDS} from '@libs/API/types';
import * as NetworkState from '@libs/NetworkState';

import ONYXKEYS from '@src/ONYXKEYS';
import type Request from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import * as SequentialQueue from '../../src/libs/Network/SequentialQueue';
import createMock from '../utils/createMock';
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
    command: 'ReconnectApp',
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
function trackIdle(skipWaitForWriteCommands?: readonly WriteCommand[]) {
    const state = {hasResolved: false};
    SequentialQueue.waitForIdle(skipWaitForWriteCommands).then(() => {
        state.hasResolved = true;
    });
    return state;
}

function makeWrite(command: WriteCommand): Request<'userMetadata'> {
    return {...request, command};
}

/** Holds every write sent to the server until the test answers it, one at a time and in order. */
function holdWritesOnServer() {
    const heldWrites: Array<() => void> = [];
    global.fetch = jest.fn(
        () =>
            new Promise<Response>((resolve) => {
                heldWrites.push(() => resolve(createMock<Response>({ok: true, json: () => Promise.resolve({jsonCode: 200})})));
            }),
    );
    return {
        answerNextWrite: async () => {
            heldWrites.shift()?.();
            await waitForBatchedUpdates();
        },
    };
}

describe('SequentialQueue.claimReadGateForDeferredWrite', () => {
    it('parks a READ until the deferred write settles its claim', async () => {
        // Given a deferred write holding the gate before reaching the queue
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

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
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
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
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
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
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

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
        const settleFirst = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
        const settleSecond = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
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
        SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
        const idle = trackIdle();
        await waitForBatchedUpdates();

        // Then the READ is not parked behind a queue that cannot drain, matching push() and flush()
        expect(idle.hasResolved).toBe(true);
    });

    it('releases a parked READ when the app goes offline mid-deferral', async () => {
        // Given a READ parked behind a deferred write while online
        SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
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
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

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
        const settleStaleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
        SequentialQueue.resetQueue();
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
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

describe('SequentialQueue.waitForIdle with skipWaitForWriteCommands', () => {
    const chatWrites = [WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.RECONNECT_APP];

    describe('queued writes', () => {
        it('does not hold a READ behind a write on its list', async () => {
            // Given a write the READ can skip, held on the server
            const server = holdWritesOnServer();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.ADD_COMMENT));
            await waitForBatchedUpdates();

            // When the READ consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it goes out without waiting for that write
            expect(idle.hasResolved).toBe(true);
            await server.answerNextWrite();
        });

        it('holds a READ behind an in-flight write that is not on its list', async () => {
            // Given a write the READ depends on, already sent and waiting for the server
            const server = holdWritesOnServer();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.REQUEST_MONEY));
            await waitForBatchedUpdates();

            // When the READ consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it waits, because its response could overwrite that write's optimistic data
            expect(idle.hasResolved).toBe(false);

            // When the server answers the write
            await server.answerNextWrite();

            // Then the READ goes out
            expect(idle.hasResolved).toBe(true);
        });

        it('holds a READ behind a queued write that is not on its list, even when a skippable write is in flight', async () => {
            // Given a skippable write in flight and a write the READ depends on queued behind it
            const server = holdWritesOnServer();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.ADD_COMMENT));
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.REQUEST_MONEY));
            await waitForBatchedUpdates();

            // When the READ consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it waits for the queued write
            expect(idle.hasResolved).toBe(false);

            // When only the skippable write is answered
            await server.answerNextWrite();

            // Then the READ still waits, the write it depends on is now in flight
            expect(idle.hasResolved).toBe(false);

            // When that write is answered too
            await server.answerNextWrite();

            // Then the READ goes out
            expect(idle.hasResolved).toBe(true);
        });

        it('lets a READ out once only writes on its list are left', async () => {
            // Given a write the READ depends on in flight, with a skippable write queued behind it
            const server = holdWritesOnServer();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.REQUEST_MONEY));
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.ADD_COMMENT));
            await waitForBatchedUpdates();
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();
            expect(idle.hasResolved).toBe(false);

            // When the server answers the write the READ depends on
            await server.answerNextWrite();

            // Then the READ goes out without waiting for the skippable write still in flight
            expect(idle.hasResolved).toBe(true);
            await server.answerNextWrite();
        });

        it('treats an empty list like no list and waits for every write', async () => {
            // Given a write in flight
            const server = holdWritesOnServer();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.ADD_COMMENT));
            await waitForBatchedUpdates();

            // When a READ that skips no write consults the gate
            const idle = trackIdle([]);
            await waitForBatchedUpdates();

            // Then it waits for that write
            expect(idle.hasResolved).toBe(false);
            await server.answerNextWrite();
            expect(idle.hasResolved).toBe(true);
        });

        it('does not hold a READ while offline', async () => {
            // Given the app is offline with a write the READ depends on queued
            setOffline(true);
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.REQUEST_MONEY));
            await waitForBatchedUpdates();

            // When the READ consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it is not held behind a queue that cannot run, like a READ without a list
            expect(idle.hasResolved).toBe(true);
        });

        it('releases a held READ when the app goes offline', async () => {
            // Given a READ held behind a write it depends on
            holdWritesOnServer();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.REQUEST_MONEY));
            await waitForBatchedUpdates();
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();
            expect(idle.hasResolved).toBe(false);

            // When the network drops
            setOffline(true);
            await waitForBatchedUpdates();

            // Then the READ is let through
            expect(idle.hasResolved).toBe(true);
        });
    });

    describe('deferred writes', () => {
        it('does not hold a READ behind a deferred write on its list', async () => {
            // Given a deferred write the READ can skip
            SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.ADD_COMMENT);

            // When the READ consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it goes out at once
            expect(idle.hasResolved).toBe(true);
        });

        it('holds a READ behind a deferred write that is not on its list', async () => {
            // Given a deferred write the READ depends on
            const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

            // When the READ consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it waits for that write
            expect(idle.hasResolved).toBe(false);

            // When the deferred write settles without reaching the queue
            settleClaim();
            await waitForBatchedUpdates();

            // Then the READ goes out
            expect(idle.hasResolved).toBe(true);
        });

        it('wakes the READ when the deferred write it waits for settles while a skippable one is still deferred', async () => {
            // Given a skippable deferred write and one the READ depends on
            SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.ADD_COMMENT);
            const settleBlockingClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();
            expect(idle.hasResolved).toBe(false);

            // When only the write the READ depends on settles
            settleBlockingClaim();
            await waitForBatchedUpdates();

            // Then the READ goes out, without waiting for every claim to be gone
            expect(idle.hasResolved).toBe(true);
        });

        it('keeps holding the READ once the deferred write lands on the queue', async () => {
            // Given a READ held behind a deferred write it depends on
            const server = holdWritesOnServer();
            const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
            const idle = trackIdle(chatWrites);

            // When the write reaches the queue and the claim settles on the same tick, as writeWhenReady does
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.REQUEST_MONEY));
            settleClaim();
            await waitForBatchedUpdates();

            // Then the READ still waits, now for the queued write
            expect(idle.hasResolved).toBe(false);

            await server.answerNextWrite();
            expect(idle.hasResolved).toBe(true);
        });

        it('still holds a READ without a list behind every deferred write', async () => {
            // Given deferred writes with different commands
            const settleChatClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.ADD_COMMENT);
            const settleExpenseClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
            const idle = trackIdle();
            await waitForBatchedUpdates();

            // When one of them settles
            settleExpenseClaim();
            await waitForBatchedUpdates();

            // Then a READ without a list keeps waiting for the other
            expect(idle.hasResolved).toBe(false);

            settleChatClaim();
            await waitForBatchedUpdates();
            expect(idle.hasResolved).toBe(true);
        });

        it('releases a held READ when resetQueue() clears the claims', async () => {
            // Given a READ held behind a deferred write it depends on
            SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();
            expect(idle.hasResolved).toBe(false);

            // When the queue is reset, as on sign out
            SequentialQueue.resetQueue();
            await waitForBatchedUpdates();

            // Then the READ is released and a new READ is not held by the wiped claim
            expect(idle.hasResolved).toBe(true);
            const nextIdle = trackIdle(chatWrites);
            await waitForBatchedUpdates();
            expect(nextIdle.hasResolved).toBe(true);
        });

        it('does not hold a READ behind a deferred write while offline', async () => {
            // Given the app is offline when a deferred write the READ depends on is claimed
            setOffline(true);
            SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

            // When the READ consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it goes out, the queue cannot run anyway
            expect(idle.hasResolved).toBe(true);
        });

        it('releases a READ held by a deferred write when the app goes offline', async () => {
            // Given a READ held behind a deferred write it depends on
            SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();
            expect(idle.hasResolved).toBe(false);

            // When the network drops
            setOffline(true);
            await waitForBatchedUpdates();

            // Then the READ is let through
            expect(idle.hasResolved).toBe(true);
        });
    });

    describe('paused queue', () => {
        it('holds a READ with an explicit list while the queue is paused with writes pending', async () => {
            // Given the client is catching up on missed updates, with only skippable writes queued
            const server = holdWritesOnServer();
            SequentialQueue.pause();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.ADD_COMMENT));
            await waitForBatchedUpdates();

            // When a READ with an explicit list consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it waits like a READ without a list, since the catch-up can change what it reads
            expect(idle.hasResolved).toBe(false);

            // When the catch-up ends and the queue runs again
            SequentialQueue.unpause();
            await waitForBatchedUpdates();

            // Then the list applies again, so the READ does not wait for the skippable write now in flight
            expect(idle.hasResolved).toBe(true);
            await server.answerNextWrite();
        });

        it('holds a READ with an explicit list behind a skippable deferred write while the queue is paused', async () => {
            // Given a paused queue and a skippable deferred write
            SequentialQueue.pause();
            const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.ADD_COMMENT);

            // When a READ with an explicit list consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it waits for the deferred write like a READ without a list
            expect(idle.hasResolved).toBe(false);

            settleClaim();
            await waitForBatchedUpdates();
            expect(idle.hasResolved).toBe(true);
        });

        it('does not hold a READ with an explicit list when the paused queue has no writes', async () => {
            // Given a paused queue with nothing queued or deferred
            SequentialQueue.pause();

            // When a READ with an explicit list consults the gate
            const idle = trackIdle(chatWrites);
            await waitForBatchedUpdates();

            // Then it goes out, there is nothing to wait for
            expect(idle.hasResolved).toBe(true);
        });
    });

    describe('every write command', () => {
        it('never holds the READ, like a READ that skips the queue', async () => {
            // Given a paused queue, a write the READ would depend on in flight and another one deferred
            holdWritesOnServer();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.REQUEST_MONEY));
            await waitForBatchedUpdates();
            SequentialQueue.pause();
            SequentialQueue.push(makeWrite(WRITE_COMMANDS.TRACK_EXPENSE));
            SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

            // When a READ that skips every write consults the gate
            const idle = trackIdle(ALL_WRITE_COMMANDS);
            await waitForBatchedUpdates();

            // Then it goes out at once
            expect(idle.hasResolved).toBe(true);
        });

        it('treats a rebuilt list of every write command the same as ALL_WRITE_COMMANDS', async () => {
            // Given a deferred write in a paused queue
            SequentialQueue.pause();
            SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

            // When a READ passes every write command in another array
            const idle = trackIdle([...ALL_WRITE_COMMANDS].reverse());
            await waitForBatchedUpdates();

            // Then it goes out at once, the rule follows the commands and not the array
            expect(idle.hasResolved).toBe(true);
        });
    });
});
