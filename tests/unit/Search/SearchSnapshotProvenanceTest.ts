import {search} from '@libs/actions/Search';
import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';
import StampSearchResponse from '@libs/Middleware/StampSearchResponse';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import * as OnyxUpdates from '@src/libs/actions/OnyxUpdates';
import ONYXKEYS from '@src/ONYXKEYS';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}1` as const;

jest.mock('@libs/API', () => ({
    makeRequestWithSideEffects: jest.fn(),
    waitForWrites: jest.fn(),
    write: jest.fn(),
    read: jest.fn(),
}));

describe('Search snapshot results provenance', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(waitForWrites).mockResolvedValue(undefined);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it.each([
        {
            name: 'successful nonempty response',
            jsonCode: 200,
            data: {[REPORT_KEY]: {reportID: '1'}},
            expectedUpdate: true,
        },
        {
            name: 'successful empty response',
            jsonCode: 200,
            data: {},
            expectedUpdate: true,
        },
        {
            name: 'successful response without results',
            jsonCode: 200,
            data: undefined,
            expectedUpdate: false,
        },
        {
            name: 'rejected response',
            jsonCode: 400,
            data: undefined,
            expectedUpdate: false,
        },
        {
            name: 'gap-deferred response',
            jsonCode: 200,
            data: {[REPORT_KEY]: {reportID: '1'}},
            shouldPauseQueue: true,
            expectedUpdate: false,
        },
        {
            name: 'already applied response',
            jsonCode: 200,
            data: {[REPORT_KEY]: {reportID: '1'}},
            isOldResponse: true,
            expectedUpdate: false,
        },
    ])('records only the producing query after a $name', async ({jsonCode, data, expectedUpdate, shouldPauseQueue, isOldResponse}) => {
        // Given cached rows have a known producing query and a different query is requested.
        const query = buildSearchQueryJSON('type:expense policyID!=1111 policyID!=2222');
        if (!query) {
            throw new Error('Expected a valid search query');
        }
        const previousQuery = 'type:expense policyID!=1111';
        const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
        await Onyx.merge(key, {search: {resultsInputQuery: previousQuery}});
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, isOldResponse ? 100 : 10);
        await waitForBatchedUpdates();
        jest.mocked(makeRequestWithSideEffects).mockImplementationOnce(async (command, parameters, onyxData) => {
            const request = {command, data: parameters ?? {}, ...onyxData};
            const response = createMock<Response<OnyxKey>>({
                jsonCode,
                ...(shouldPauseQueue && {previousUpdateID: 20, lastUpdateID: 21}),
                ...(isOldResponse && {previousUpdateID: 9, lastUpdateID: 10}),
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {data}}],
            });
            return SaveResponseInOnyx(StampSearchResponse(Promise.resolve(response), request, false), request, false);
        });

        // When the request settles, including a success with no usable snapshot.
        await search({
            queryJSON: query,
            searchKey: undefined,
            isLoading: false,
            skipWaitForWrites: true,
        });
        await waitForBatchedUpdates();

        // Then only returned results can replace the provenance of the cached rows.
        expect((await getOnyxValue(key))?.search.resultsInputQuery).toBe(expectedUpdate ? query.inputQuery : previousQuery);

        if (!shouldPauseQueue) {
            return;
        }

        // When the gap closes after a restart, the saved response must still carry its provenance.
        const pending = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_FROM_SERVER);
        if (!pending || pending.type !== CONST.ONYX_UPDATE_TYPES.HTTPS) {
            throw new Error('Expected a deferred Search response');
        }
        const restored = structuredClone(pending);
        expect(JSON.parse(JSON.stringify(restored))).toEqual(pending);
        expect(restored.request?.searchResultsQuery).toEqual({hash: query.hash, inputQuery: query.inputQuery});
        const observed: Array<{reportID: string | undefined; query: string | undefined}> = [];
        const connection = Onyx.connectWithoutView({
            key,
            callback: (value) => observed.push({reportID: value?.data?.[REPORT_KEY]?.reportID, query: value?.search.resultsInputQuery}),
        });
        await OnyxUpdates.apply(restored);
        await waitForBatchedUpdates();
        connection.unsubscribe();

        // Then replay applies the result and marker together, rather than losing a callback-only stamp.
        expect((await getOnyxValue(key))?.search.resultsInputQuery).toBe(query.inputQuery);
        expect((await getOnyxValue(key))?.data[REPORT_KEY]).toEqual({reportID: '1'});
        expect(observed.filter(({reportID}) => reportID === '1')).not.toHaveLength(0);
        expect(observed.filter(({reportID}) => reportID === '1').every(({query: producingQuery}) => producingQuery === query.inputQuery)).toBe(true);
    });

    it('preserves the old rows and provenance when applying a successful response fails', async () => {
        // Given cached results and a storage error before a successful response can apply.
        const query = buildSearchQueryJSON('type:expense');
        if (!query) {
            throw new Error('Expected a valid search query');
        }
        const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
        const previousQuery = 'type:expense from:200';
        await Onyx.merge(key, {search: {resultsInputQuery: previousQuery}, data: {[REPORT_KEY]: {reportID: 'old'}}});
        jest.mocked(makeRequestWithSideEffects).mockImplementationOnce(async (command, parameters, onyxData) => {
            const request = {command, data: parameters ?? {}, ...onyxData};
            const response = createMock<Response<OnyxKey>>({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                onyxData: [{onyxMethod: Onyx.METHOD.SET, key, value: {data: {[REPORT_KEY]: {reportID: 'new'}}}}],
            });
            return SaveResponseInOnyx(StampSearchResponse(Promise.resolve(response), request, false), request, false);
        });
        const update = jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('Storage unavailable'));
        try {
            // When the action handles the failed write rather than certifying rows it never stored.
            await search({queryJSON: query, searchKey: undefined, isLoading: false, skipWaitForWrites: true});
            await waitForBatchedUpdates();

            // Then neither the old row nor its producing query is replaced by the unapplied response.
            expect((await getOnyxValue(key))?.search.resultsInputQuery).toBe(previousQuery);
            expect((await getOnyxValue(key))?.data[REPORT_KEY]?.reportID).toBe('old');
        } finally {
            update.mockRestore();
        }
    });

    it('preserves provenance when the network rejects the request', async () => {
        // Given an offline cache and a transport failure before any response arrives.
        const query = buildSearchQueryJSON('type:expense status:drafts');
        if (!query) {
            throw new Error('Expected a valid search query');
        }
        const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
        await Onyx.merge(key, {search: {resultsInputQuery: 'type:expense'}});
        jest.mocked(makeRequestWithSideEffects).mockRejectedValueOnce(new Error('Network unavailable'));

        // When failure and terminal request updates run.
        await search({
            queryJSON: query,
            searchKey: undefined,
            isLoading: false,
            skipWaitForWrites: true,
        });
        await waitForBatchedUpdates();

        // Then they do not relabel the rows as results of the rejected query.
        expect((await getOnyxValue(key))?.search.resultsInputQuery).toBe('type:expense');
        expect((await getOnyxValue(key))?.search.responseJsonCode).toBe(CONST.JSON_CODE.NO_RESPONSE);
    });
});
