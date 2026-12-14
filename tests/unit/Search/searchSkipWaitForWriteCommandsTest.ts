import {search} from '@libs/actions/Search';
import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import {ALL_WRITE_COMMANDS} from '@libs/API/skipWaitForWriteCommands';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/API', () => ({makeRequestWithSideEffects: jest.fn(), waitForWrites: jest.fn(), write: jest.fn(), read: jest.fn()}));

const mockedRequest = jest.mocked(makeRequestWithSideEffects);
const mockedWait = jest.mocked(waitForWrites);

const EXPENSE_SEARCH_SKIPPED_WRITES = [WRITE_COMMANDS.READ_NEWEST_ACTION, WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.ADD_EMOJI_REACTION, WRITE_COMMANDS.RECONNECT_APP];

function getQueryJSON(query: string) {
    const queryJSON = buildSearchQueryJSON(query);
    if (!queryJSON) {
        throw new Error('Expected a search query');
    }
    return queryJSON;
}

/** The writes the last search said it can be sent ahead of, sorted so the order of the list does not matter */
function getLastSkippedWrites() {
    const skippedWrites = mockedWait.mock.calls.at(-1)?.[1];
    return skippedWrites ? [...skippedWrites].sort() : skippedWrites;
}

describe('Search and the writes it skips', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedWait.mockReset().mockResolvedValue(undefined);
        mockedRequest.mockReset().mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
    });

    it('sends an expense search ahead of chat writes and reconnects', async () => {
        // Given an expense search, whose results no chat write or reconnect can change on the server
        const queryJSON = getQueryJSON('type:expense');

        // When it is requested
        await search({queryJSON, searchKey: undefined, offset: 0, isLoading: false});

        // Then it waits only for the other writes
        expect(mockedWait).toHaveBeenCalledWith(READ_COMMANDS.SEARCH, expect.any(Array));
        expect(getLastSkippedWrites()).toEqual([...EXPENSE_SEARCH_SKIPPED_WRITES].sort());
        expect(mockedRequest).toHaveBeenCalledTimes(1);
    });

    it.each(['type:expense-report', 'type:chat', 'type:invoice', 'type:trip', 'type:task'])('waits for every write in a %s search', async (query) => {
        // Given a search of another type, where a chat write can change the results (e.g. a report's last message)
        const queryJSON = getQueryJSON(query);

        // When it is requested
        await search({queryJSON, searchKey: undefined, offset: 0, isLoading: false});

        // Then it skips no write
        expect(mockedWait).toHaveBeenCalledTimes(1);
        expect(getLastSkippedWrites() ?? []).toEqual([]);
    });

    it('uses the list the caller passes over the one for the query type', async () => {
        // Given an expense search whose caller only skips reconnects
        const queryJSON = getQueryJSON('type:expense');

        // When it is requested
        await search({queryJSON, searchKey: undefined, offset: 0, isLoading: false, skipWaitForWriteCommands: [WRITE_COMMANDS.RECONNECT_APP]});

        // Then the queue gets the caller's list
        expect(getLastSkippedWrites()).toEqual([WRITE_COMMANDS.RECONNECT_APP]);
    });

    it('sends the request at once, without consulting the queue, when the caller skips every write', async () => {
        // Given a write queue that never drains
        mockedWait.mockReset().mockReturnValue(new Promise(() => {}));
        const queryJSON = getQueryJSON('type:expense');

        // When a caller that skips every write requests the search
        search({queryJSON, searchKey: undefined, offset: 0, isLoading: false, skipWaitForWriteCommands: ALL_WRITE_COMMANDS});

        // Then the request goes out on the same tick, like a search that skipped the queue
        expect(mockedRequest).toHaveBeenCalledTimes(1);
        expect(mockedWait).not.toHaveBeenCalled();
        await waitForBatchedUpdates();
    });
});
