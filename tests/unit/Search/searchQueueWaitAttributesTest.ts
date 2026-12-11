import {search} from '@libs/actions/Search';
import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import trackSkippableQueueWait from '@libs/Network/trackSkippableQueueWait';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {endSpanWithAttributes} from '@libs/telemetry/activeSpans';

import CONST from '@src/CONST';

jest.mock('@libs/API', () => ({
    makeRequestWithSideEffects: jest.fn(),
    waitForWrites: jest.fn(),
    write: jest.fn(),
    read: jest.fn(),
}));

jest.mock('@libs/Network/trackSkippableQueueWait', () => jest.fn());

jest.mock('@libs/telemetry/activeSpans', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/telemetry/activeSpans'),
    endSpanWithAttributes: jest.fn(),
}));

const mockedTrackSkippableQueueWait = jest.mocked(trackSkippableQueueWait);
const finishQueueWait = jest.fn(() => ({queuedCommands: 'AddComment,ReconnectApp', waitAfterBlockingWritesMs: 300}));

function getQueryJSON(query: string) {
    const queryJSON = buildSearchQueryJSON(query);
    if (!queryJSON) {
        throw new Error('Query JSON should be defined for test setup');
    }

    return queryJSON;
}

/** Holds the write queue wait open until the test resolves it. */
function holdQueueWait() {
    let resolveWait: () => void = () => {};
    jest.mocked(waitForWrites).mockImplementationOnce(
        () =>
            new Promise<unknown>((resolve) => {
                resolveWait = () => resolve(undefined);
            }),
    );
    return () => resolveWait();
}

describe('search queue wait attributes', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(waitForWrites).mockResolvedValue(undefined);
        jest.mocked(makeRequestWithSideEffects).mockResolvedValue(undefined);
        mockedTrackSkippableQueueWait.mockReturnValue({finish: finishQueueWait});
    });

    it('stamps the queued commands and the skippable time on the queue span when the wait ends', async () => {
        // Given an expense search waiting for the write queue
        const resolveWait = holdQueueWait();
        const searchPromise = search({queryJSON: getQueryJSON('type:expense'), searchKey: undefined, offset: 0, shouldCalculateTotals: false, isLoading: false});
        await Promise.resolve();

        // Then nothing is measured while it still waits
        expect(finishQueueWait).not.toHaveBeenCalled();

        // When the wait ends
        resolveWait();
        await searchPromise;

        // Then the queue span ends with what the search waited for and what the skip would have saved
        expect(endSpanWithAttributes).toHaveBeenCalledWith(expect.stringContaining(CONST.TELEMETRY.SPAN_SEARCH_DATA.QUEUE), {
            [CONST.TELEMETRY.ATTRIBUTE_QUEUED_COMMANDS]: 'AddComment,ReconnectApp',
            [CONST.TELEMETRY.ATTRIBUTE_WAIT_AFTER_EXPENSE_WRITES_MS]: 300,
        });
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(1);
    });

    it('stamps the queue span once when a caller that skips writes sends the waiting search early', async () => {
        // Given an expense search waiting for the write queue
        const resolveWait = holdQueueWait();
        const query = getQueryJSON('type:expense');
        const searchPromise = search({queryJSON: query, searchKey: undefined, offset: 0, shouldCalculateTotals: false, isLoading: false});
        await Promise.resolve();

        // When the same search comes from a caller that skips writes, which sends the waiting one right away
        search({queryJSON: query, searchKey: undefined, offset: 0, shouldCalculateTotals: false, isLoading: false, skipWaitForWrites: true});

        // Then the queue span ends at the early send, with what the search waited for until then
        expect(finishQueueWait).toHaveBeenCalledTimes(1);
        expect(endSpanWithAttributes).toHaveBeenCalledWith(expect.stringContaining(CONST.TELEMETRY.SPAN_SEARCH_DATA.QUEUE), {
            [CONST.TELEMETRY.ATTRIBUTE_QUEUED_COMMANDS]: 'AddComment,ReconnectApp',
            [CONST.TELEMETRY.ATTRIBUTE_WAIT_AFTER_EXPENSE_WRITES_MS]: 300,
        });

        // When the writes finish later
        resolveWait();
        await searchPromise;

        // Then the span is not stamped a second time
        expect(finishQueueWait).toHaveBeenCalledTimes(1);
        expect(endSpanWithAttributes).toHaveBeenCalledTimes(1);
    });

    it('starts measuring before the search waits for the queue', async () => {
        // Given an expense search
        // When it runs
        await search({queryJSON: getQueryJSON('type:expense'), searchKey: undefined, offset: 0, shouldCalculateTotals: false, isLoading: false});

        // Then the measurement starts first, so it sees the queue the search is about to wait for
        expect(mockedTrackSkippableQueueWait.mock.invocationCallOrder.at(0)).toBeLessThan(jest.mocked(waitForWrites).mock.invocationCallOrder.at(0) ?? 0);
    });

    it('measures nothing for a search that does not wait for the queue', async () => {
        // Given a search that skips the queue wait, as a stale snapshot refetch does
        // When it runs
        await search({queryJSON: getQueryJSON('type:expense'), searchKey: undefined, offset: 0, shouldCalculateTotals: false, isLoading: false, skipWaitForWrites: true});

        // Then nothing is measured, because it does not wait
        expect(mockedTrackSkippableQueueWait).not.toHaveBeenCalled();
    });

    it('measures against the writes the search type could skip', async () => {
        // Given an expense search and a chat search
        await search({queryJSON: getQueryJSON('type:expense'), searchKey: undefined, offset: 0, shouldCalculateTotals: false, isLoading: false});
        await search({queryJSON: getQueryJSON('type:chat'), searchKey: undefined, offset: 0, shouldCalculateTotals: false, isLoading: false});

        // When their measurements decide which writes count as skippable
        const canExpenseSearchSkip = mockedTrackSkippableQueueWait.mock.calls.at(0)?.[0];
        const canChatSearchSkip = mockedTrackSkippableQueueWait.mock.calls.at(1)?.[0];

        // Then the expense search counts a chat message as skippable and the chat search does not
        expect(canExpenseSearchSkip?.('AddComment')).toBe(true);
        expect(canChatSearchSkip?.('AddComment')).toBe(false);
    });
});
