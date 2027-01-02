import {READ_COMMANDS} from '@libs/API/types';
import StampSearchResponse from '@libs/Middleware/StampSearchResponse';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

const HASH = 123;
const SNAPSHOT_KEY = `${ONYXKEYS.COLLECTION.SNAPSHOT}${HASH}` as const;
const INPUT_QUERY = 'type:expense policyID!=1111 policyID!=2222';
const GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}200` as const;
const request = createMock<Request<OnyxKey>>({command: READ_COMMANDS.SEARCH, searchResultsQuery: {hash: HASH, inputQuery: INPUT_QUERY}});

describe('StampSearchResponse', () => {
    it.each([Onyx.METHOD.SET, Onyx.METHOD.MERGE])('keeps provenance inside a %s snapshot without mutating the response', async (onyxMethod) => {
        // Given one matching snapshot and another snapshot whose ownership must stay untouched.
        const response = createMock<Response<OnyxKey>>({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            onyxData: [
                {onyxMethod, key: SNAPSHOT_KEY, value: {search: {count: 0}, data: {}}},
                {onyxMethod, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}456`, value: {data: {}}},
            ],
        });
        const original = structuredClone(response);

        // When the response is prepared, before SaveResponseInOnyx may defer or discard its application.
        const stamped = await StampSearchResponse(Promise.resolve(response), request, false);

        // Then returned rows carry their query even if applied later, and other snapshots and the original response are unchanged.
        expect(stamped?.onyxData?.[0].value).toEqual({search: {count: 0, resultsInputQuery: INPUT_QUERY}, data: {}});
        expect(stamped?.onyxData?.[1]).toBe(response.onyxData?.[1]);
        expect(response).toEqual(original);
    });

    it.each([
        {name: 'failed response', jsonCode: CONST.JSON_CODE.EXP_ERROR, hasData: true, hasQuery: true, command: READ_COMMANDS.SEARCH},
        {name: 'missing data', jsonCode: CONST.JSON_CODE.SUCCESS, hasData: false, hasQuery: true, command: READ_COMMANDS.SEARCH},
        {name: 'missing client metadata', jsonCode: CONST.JSON_CODE.SUCCESS, hasData: true, hasQuery: false, command: READ_COMMANDS.SEARCH},
        {name: 'another command', jsonCode: CONST.JSON_CODE.SUCCESS, hasData: true, hasQuery: true, command: READ_COMMANDS.GET_INSIGHTS},
    ])('does not certify a $name', async ({jsonCode, hasData, hasQuery, command}) => {
        // Given a response that cannot prove which query produced usable Search rows.
        const response = createMock<Response<OnyxKey>>({jsonCode, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: SNAPSHOT_KEY, value: hasData ? {data: {}} : {search: {count: 0}}}]});
        const original = structuredClone(response);

        // When that response passes through the middleware.
        const stamped = await StampSearchResponse(Promise.resolve(response), {...request, command, searchResultsQuery: hasQuery ? request.searchResultsQuery : undefined}, false);

        // Then no marker is invented or written separately from returned rows.
        expect(stamped).toEqual(original);
    });

    it.each([
        {offset: 0, hasMoreResults: false, data: {}, expected: null},
        {offset: 0, hasMoreResults: true, data: {[GROUP_KEY]: {accountID: 200, count: 2, total: 6000, currency: 'USD'}}, expected: {[GROUP_KEY]: null}},
        {offset: 50, hasMoreResults: false, data: {[GROUP_KEY]: {accountID: 200, count: 2, total: 6000, currency: 'USD'}}, expected: {[GROUP_KEY]: null}},
        {offset: 0, hasMoreResults: true, data: {[GROUP_KEY]: {pendingAction: null}}, expected: undefined},
    ])('releases only aggregates established by the successful page: $offset/$hasMoreResults', async ({offset, hasMoreResults, data, expected}) => {
        // Given a successful Search may return one group, or prove that its complete first page has no groups.
        const response = createMock<Response<OnyxKey>>({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: SNAPSHOT_KEY, value: {search: {offset, hasMoreResults}, data}}],
        });
        const original = structuredClone(response);

        // When the response is stamped before it can be deferred alongside other writes.
        const stamped = await StampSearchResponse(Promise.resolve(response), request, false);

        // Then returned groups may be updated again, while absent groups on partial pages remain invalidated.
        expect(stamped?.onyxData?.[0].value).toEqual({search: {offset, hasMoreResults, resultsInputQuery: INPUT_QUERY, invalidatedFromGroups: expected}, data});
        expect(response).toEqual(original);
    });

    it('leaves a discarded snapshot and a rejected transport untouched', async () => {
        // Given the stale-response middleware removed the snapshot, or transport failed before returning rows.
        const response = {jsonCode: CONST.JSON_CODE.SUCCESS, onyxData: []};
        const error = new Error('Network unavailable');

        // When the remaining response or rejection reaches this middleware.
        const stamped = await StampSearchResponse(Promise.resolve(response), request, false);

        // Then a discarded response is not recreated and transport errors keep their original handling.
        expect(stamped).toBe(response);
        await expect(StampSearchResponse(Promise.reject(error), request, false)).rejects.toBe(error);
    });
});
