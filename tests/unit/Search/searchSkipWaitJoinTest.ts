import {search} from '@libs/actions/Search';
import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/API', () => ({makeRequestWithSideEffects: jest.fn(), waitForWrites: jest.fn(), write: jest.fn(), read: jest.fn()}));

const mockedRequest = jest.mocked(makeRequestWithSideEffects);
const mockedWait = jest.mocked(waitForWrites);

function getQueryJSON() {
    const query = buildSearchQueryJSON('type:expense sortBy:date sortOrder:desc');
    if (!query) {
        throw new Error('Expected a search query');
    }
    return query;
}

describe('Search request that skips the write queue joining a waiting one', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedRequest.mockReset().mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
    });

    it('sends the waiting request right away instead of leaving the caller behind the writes', async () => {
        // Given a background search for a query that waits behind a slow write
        const writes = Promise.withResolvers<void>();
        mockedWait.mockReset().mockReturnValue(writes.promise);
        const queryJSON = getQueryJSON();
        const waiting = search({queryJSON, searchKey: undefined, offset: 0, isLoading: false, shouldShowLoading: false});
        await waitForBatchedUpdates();
        expect(mockedRequest).not.toHaveBeenCalled();

        // When Search asks for the same query and must not wait for writes, e.g. right after a submit
        search({queryJSON, searchKey: undefined, offset: 0, isLoading: false, skipWaitForWrites: true});
        await waitForBatchedUpdates();

        // Then the request goes out now, and only once, even after the write finishes
        expect(mockedRequest).toHaveBeenCalledTimes(1);
        writes.resolve();
        await waiting;
        expect(mockedRequest).toHaveBeenCalledTimes(1);
    });
});
