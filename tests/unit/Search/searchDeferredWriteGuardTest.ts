import {search} from '@libs/actions/Search';
import {processRequest} from '@libs/API/makeRequest';
import type * as MakeRequest from '@libs/API/makeRequest';
import {ALL_WRITE_COMMANDS} from '@libs/API/skipWaitForWriteCommands';
import {WRITE_COMMANDS} from '@libs/API/types';
import * as NetworkState from '@libs/NetworkState';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import * as SequentialQueue from '../../../src/libs/Network/SequentialQueue';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

// Only the network call is stubbed. The wait goes through the real API.waitForWrites and the real queue gate.
jest.mock('@libs/API/makeRequest', () => ({
    ...jest.requireActual<typeof MakeRequest>('@libs/API/makeRequest'),
    processRequest: jest.fn(),
}));

const mockedRequest = jest.mocked(processRequest);

function getQueryJSON() {
    const queryJSON = buildSearchQueryJSON('type:expense');
    if (!queryJSON) {
        throw new Error('Expected a search query');
    }
    return queryJSON;
}

describe('Search while a submitted expense write is deferred', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(false);
        mockedRequest.mockReset().mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        SequentialQueue.resetQueue();
    });

    it('sends a search that skips every write without waiting for the deferred write', async () => {
        // Given a submitted expense whose write is deferred until Search shows results
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

        // When the Search page requests the results, skipping every write as it does while that write is deferred
        search({queryJSON: getQueryJSON(), searchKey: undefined, offset: 0, isLoading: false, skipWaitForWriteCommands: ALL_WRITE_COMMANDS});
        await waitForBatchedUpdates();

        // Then the request goes out now. Waiting would stall until the write's safety timeout, because the write
        // is only released after Search shows the results this request brings.
        expect(mockedRequest).toHaveBeenCalledTimes(1);
        settleClaim();
    });

    it('holds an expense search with its own list behind the deferred expense write', async () => {
        // Given a submitted expense whose write is deferred
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);

        // When an expense search with the default list is requested
        search({queryJSON: getQueryJSON(), searchKey: undefined, offset: 0, isLoading: false});
        await waitForBatchedUpdates();

        // Then it waits, because the new expense changes its results
        expect(mockedRequest).not.toHaveBeenCalled();

        // When the deferred write settles
        settleClaim();
        await waitForBatchedUpdates();

        // Then the search goes out
        expect(mockedRequest).toHaveBeenCalledTimes(1);
    });

    it('joins a search that skips every write to a waiting one, so it is not stalled by the deferred write', async () => {
        // Given an expense search already waiting for the deferred expense write
        const settleClaim = SequentialQueue.claimReadGateForDeferredWrite(WRITE_COMMANDS.REQUEST_MONEY);
        const queryJSON = getQueryJSON();
        search({queryJSON, searchKey: undefined, offset: 0, isLoading: false});
        await waitForBatchedUpdates();
        expect(mockedRequest).not.toHaveBeenCalled();

        // When the Search page asks for the same query, skipping every write
        search({queryJSON, searchKey: undefined, offset: 0, isLoading: false, skipWaitForWriteCommands: ALL_WRITE_COMMANDS});
        await waitForBatchedUpdates();

        // Then the waiting request goes out now, once
        expect(mockedRequest).toHaveBeenCalledTimes(1);
        settleClaim();
        await waitForBatchedUpdates();
        expect(mockedRequest).toHaveBeenCalledTimes(1);
    });
});
