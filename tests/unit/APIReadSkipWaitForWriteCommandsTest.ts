import * as API from '@libs/API';
import {processRequest} from '@libs/API/makeRequest';
import type * as MakeRequest from '@libs/API/makeRequest';
import {ALL_WRITE_COMMANDS} from '@libs/API/skipWaitForWriteCommands';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {waitForIdle} from '@libs/Network/SequentialQueue';

import CONST from '@src/CONST';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/Network/SequentialQueue', () => ({
    push: jest.fn(() => Promise.resolve()),
    waitForIdle: jest.fn(() => Promise.resolve()),
    flush: jest.fn(),
    claimReadGateForDeferredWrite: jest.fn(() => jest.fn()),
}));
jest.mock('@libs/API/makeRequest', () => ({
    ...jest.requireActual<typeof MakeRequest>('@libs/API/makeRequest'),
    processRequest: jest.fn(() => Promise.resolve()),
}));

const mockWaitForIdle = jest.mocked(waitForIdle);
const mockProcessRequest = jest.mocked(processRequest);

const chatWrites = [WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.RECONNECT_APP];
const paginationConfig = {resourceID: 'report', cursorID: undefined};

/* eslint-disable rulesdir/no-multiple-api-calls */
describe('API reads with skipWaitForWriteCommands', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('hands the list of a read to the queue wait', async () => {
        // Given a read that does not depend on chat writes
        // When it is made
        API.read(READ_COMMANDS.OPEN_PAYMENTS_PAGE, null, {}, {skipWaitForWriteCommands: chatWrites});
        await waitForBatchedUpdates();

        // Then the queue knows which writes it can be sent ahead of, and the read goes out after the wait
        expect(mockWaitForIdle).toHaveBeenCalledWith(chatWrites);
        expect(mockProcessRequest).toHaveBeenCalledWith(expect.objectContaining({command: READ_COMMANDS.OPEN_PAYMENTS_PAGE}), CONST.API_REQUEST_TYPE.READ);
    });

    it('waits for every write when a read passes no list', async () => {
        // Given a read made without a list
        // When it is made
        API.read(READ_COMMANDS.OPEN_PAYMENTS_PAGE, null);
        await waitForBatchedUpdates();

        // Then the queue gets no list and holds the read behind every write, as before
        expect(mockWaitForIdle).toHaveBeenCalledWith(undefined);
    });

    it('hands the list of a paginated read to the queue wait', async () => {
        // Given a paginated read that does not depend on chat writes
        // When it is made
        API.paginate(CONST.API_REQUEST_TYPE.READ, READ_COMMANDS.GET_OLDER_ACTIONS, {reportID: '1', reportActionID: '2'}, {}, paginationConfig, {
            skipWaitForWriteCommands: chatWrites,
        });
        await waitForBatchedUpdates();

        // Then the queue gets the list, and the read goes out after the wait
        expect(mockWaitForIdle).toHaveBeenCalledWith(chatWrites);
        expect(mockProcessRequest).toHaveBeenCalledWith(expect.objectContaining({command: READ_COMMANDS.GET_OLDER_ACTIONS, isPaginated: true}), CONST.API_REQUEST_TYPE.READ);
    });

    it('does not treat a paginated read list as a conflict resolver', async () => {
        // Given a paginated read with a list
        // When it is made
        API.paginate(CONST.API_REQUEST_TYPE.READ, READ_COMMANDS.GET_OLDER_ACTIONS, {reportID: '1', reportActionID: '2'}, {}, paginationConfig, {
            skipWaitForWriteCommands: ALL_WRITE_COMMANDS,
        });
        await waitForBatchedUpdates();

        // Then the list does not leak into the request the server gets
        const request = mockProcessRequest.mock.calls.at(0)?.at(0);
        expect(request).not.toHaveProperty('skipWaitForWriteCommands');
    });

    it('hands the list to the queue wait from waitForWrites', async () => {
        // Given a caller that waits for writes itself before its request
        // When it waits with a list
        await API.waitForWrites(READ_COMMANDS.SEARCH, chatWrites);

        // Then the queue gets the list
        expect(mockWaitForIdle).toHaveBeenCalledWith(chatWrites);
    });
});
