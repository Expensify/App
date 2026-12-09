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
const finishQueueWait = jest.fn(() => ({queuedCommands: 'AddComment,ReconnectApp', skippableMs: 300}));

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
            [CONST.TELEMETRY.ATTRIBUTE_SKIPPABLE_WAIT_MS]: 300,
        });
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(1);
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
