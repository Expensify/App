import trackSkippableQueueWait from '@libs/Network/trackSkippableQueueWait';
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

function createWrite(command: string): Request<'userMetadata'> {
    return {
        command,
        successData: [{key: 'userMetadata', onyxMethod: 'set', value: {accountID: 1234}}],
        failureData: [{key: 'userMetadata', onyxMethod: 'set', value: {}}],
    };
}

const canSkipAddComment = (command: string) => command === 'AddComment';

let mockFetch: MockFetch;
let now: number;

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(() => {
    mockFetch = TestHelper.createGlobalFetchMock();
    global.fetch = mockFetch;
    mockFetch.pause();
    jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(false);
    now = 1000;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    return Onyx.clear().then(waitForBatchedUpdates);
});

afterEach(async () => {
    await mockFetch.resume();
    jest.restoreAllMocks();
    SequentialQueue.resetQueue();
});

/** Answers the request in flight and holds the next one the queue sends. */
async function respondToInFlightRequest() {
    const responded = mockFetch.resume();
    mockFetch.pause();
    await responded;
    await waitForBatchedUpdates();
}

describe('trackSkippableQueueWait', () => {
    it('reports nothing for a READ that did not wait', async () => {
        // Given an empty queue
        // When a READ starts and ends its wait
        const queueWait = trackSkippableQueueWait(canSkipAddComment);
        await waitForBatchedUpdates();

        // Then there are no commands and no time to save
        expect(queueWait.finish()).toEqual({queuedCommands: '', waitAfterBlockingWritesMs: 0});
    });

    it('reports nothing for writes queued offline, where the READ does not wait for them', async () => {
        // Given writes queued while offline, which the queue does not send
        jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);
        SequentialQueue.push(createWrite('RequestMoney'));
        SequentialQueue.push(createWrite('AddComment'));
        await waitForBatchedUpdates();

        // When a READ starts and ends its wait
        const queueWait = trackSkippableQueueWait(canSkipAddComment);
        await waitForBatchedUpdates();

        // Then the backlog is not reported, because the READ went without waiting for it
        expect(queueWait.finish()).toEqual({queuedCommands: '', waitAfterBlockingWritesMs: 0});
    });

    it('lists every command the READ waited for, including writes queued during the wait, sorted and without repeats', async () => {
        // Given two writes on the queue when the READ starts waiting
        SequentialQueue.push(createWrite('RequestMoney'));
        SequentialQueue.push(createWrite('AddComment'));
        await waitForBatchedUpdates();
        const queueWait = trackSkippableQueueWait(canSkipAddComment);

        // When more writes are queued while it waits, one of them a command it already saw
        SequentialQueue.push(createWrite('OpenReport'));
        SequentialQueue.push(createWrite('AddComment'));
        await respondToInFlightRequest();
        await respondToInFlightRequest();
        await respondToInFlightRequest();
        await respondToInFlightRequest();

        // Then each command appears once, in a fixed order, so equal queues group together in Sentry
        expect(queueWait.finish().queuedCommands).toBe('AddComment,OpenReport,RequestMoney');
    });

    it('measures the time from the moment only skippable writes were left to the end of the wait', async () => {
        // Given a blocking write in flight with a skippable write behind it
        SequentialQueue.push(createWrite('RequestMoney'));
        SequentialQueue.push(createWrite('AddComment'));
        await waitForBatchedUpdates();
        const queueWait = trackSkippableQueueWait(canSkipAddComment);
        await waitForBatchedUpdates();

        // When the blocking write responds 500 ms later, and the skippable one 800 ms after that
        now = 1500;
        await respondToInFlightRequest();
        now = 2300;
        await respondToInFlightRequest();

        // Then a READ skipping AddComment would have saved the last 800 ms
        expect(queueWait.finish().waitAfterBlockingWritesMs).toBe(800);
    });

    it('measures up to the moment the real wait ends, as search() reads it', async () => {
        // Given a blocking write in flight with a skippable write behind it, and a READ that reads the result when the queue wait ends
        SequentialQueue.push(createWrite('RequestMoney'));
        SequentialQueue.push(createWrite('AddComment'));
        await waitForBatchedUpdates();
        const queueWait = trackSkippableQueueWait(canSkipAddComment);
        const result = SequentialQueue.waitForIdle().then(() => queueWait.finish());
        await waitForBatchedUpdates();

        // When the blocking write responds 500 ms later, and the skippable one 800 ms after that
        now = 1500;
        await respondToInFlightRequest();
        now = 2300;
        await respondToInFlightRequest();

        // Then the saving covers the time the READ spent behind the skippable write only
        expect((await result).waitAfterBlockingWritesMs).toBe(800);
    });

    it('measures the whole wait when only skippable writes were on the queue', async () => {
        // Given only a skippable write in flight
        SequentialQueue.push(createWrite('AddComment'));
        await waitForBatchedUpdates();
        const queueWait = trackSkippableQueueWait(canSkipAddComment);
        await waitForBatchedUpdates();

        // When it responds 600 ms later
        now = 1600;
        await respondToInFlightRequest();

        // Then the whole wait was skippable
        expect(queueWait.finish().waitAfterBlockingWritesMs).toBe(600);
    });

    it('reports no saving when the wait ends before only skippable writes are left', async () => {
        // Given a blocking write in flight
        SequentialQueue.push(createWrite('RequestMoney'));
        await waitForBatchedUpdates();
        const queueWait = trackSkippableQueueWait(canSkipAddComment);
        await waitForBatchedUpdates();

        // When the wait ends 400 ms later while the write is still in flight
        now = 1400;

        // Then skipping AddComment would not have helped
        expect(queueWait.finish().waitAfterBlockingWritesMs).toBe(0);
    });
});
