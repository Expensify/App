import {search} from '@libs/actions/Search';
import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import {getLatestErrorMessage} from '@libs/ErrorUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {isSearchDataLoaded} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';
import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/API', () => ({
    makeRequestWithSideEffects: jest.fn(),
    waitForWrites: jest.fn(),
    write: jest.fn(),
    read: jest.fn(),
}));

// A jsonCode that is not 200, so the request resolves down the failure branch of applyHTTPSOnyxUpdates.
const FAILURE_JSON_CODE = 500;

function getQueryJSON() {
    const queryJSON = buildSearchQueryJSON('');
    if (!queryJSON) {
        throw new Error('Query JSON should be defined for test setup');
    }

    return queryJSON;
}

/** Read the {optimisticData, successData, failureData, finallyData} that search() handed to the API layer. */
function getCapturedSearchOnyxData(): NonNullable<Parameters<typeof makeRequestWithSideEffects>[2]> {
    const lastCall = jest.mocked(makeRequestWithSideEffects).mock.calls.at(-1);
    if (!lastCall) {
        throw new Error('makeRequestWithSideEffects was not called');
    }
    return lastCall[2] ?? {};
}

/**
 * Replays a captured search request the way applyHTTPSOnyxUpdates does: optimisticData first, then any server
 * onyxData, then successData (jsonCode 200) or failureData (non-200), and finallyData last regardless of jsonCode.
 * This lets us assert the terminal snapshot state that the real API application order would produce.
 */
async function simulateResolvedRequest({jsonCode, serverOnyxData}: {jsonCode: number; serverOnyxData?: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>}) {
    const {optimisticData, successData, failureData, finallyData} = getCapturedSearchOnyxData();

    await Onyx.update(optimisticData ?? []);
    if (serverOnyxData) {
        await Onyx.update(serverOnyxData);
    }
    if (jsonCode === CONST.JSON_CODE.SUCCESS) {
        await Onyx.update(successData ?? []);
    } else {
        await Onyx.update(failureData ?? []);
    }
    await Onyx.update(finallyData ?? []);
    await waitForBatchedUpdates();
}

describe('search snapshot terminal state', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(waitForWrites).mockResolvedValue(undefined);
        jest.mocked(makeRequestWithSideEffects).mockResolvedValue(undefined);
        await Onyx.clear();
    });

    it('marks the snapshot loading optimistically while a request is in flight', async () => {
        const queryJSON = getQueryJSON();

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        const {optimisticData} = getCapturedSearchOnyxData();
        await Onyx.update(optimisticData ?? []);
        await waitForBatchedUpdates();

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADING);
    });

    it('settles the snapshot to loaded through finally data', async () => {
        const queryJSON = getQueryJSON();

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        const {optimisticData, finallyData} = getCapturedSearchOnyxData();
        await Onyx.update(optimisticData ?? []);
        await Onyx.update(finallyData ?? []);
        await waitForBatchedUpdates();

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
        expect(snapshot?.search?.hash).toBe(queryJSON.hash);
    });

    it('resolves the snapshot to loaded on a successful response', async () => {
        const queryJSON = getQueryJSON();

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await simulateResolvedRequest({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            serverOnyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`,
                    value: {search: {hasResults: true}},
                },
            ],
        });

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
        expect(snapshot?.search?.hash).toBe(queryJSON.hash);
        expect(snapshot?.search?.hasResults).toBe(true);
    });

    it('resolves the snapshot to loaded with errors on a failed response', async () => {
        const queryJSON = getQueryJSON();

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await simulateResolvedRequest({jsonCode: FAILURE_JSON_CODE});

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
        expect(snapshot?.search?.hash).toBe(queryJSON.hash);
        expect(snapshot?.errors).toBeDefined();
    });

    it('reaches a terminal state when a successful response resolves without any snapshot data', async () => {
        const queryJSON = getQueryJSON();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`, {
            search: {
                hash: queryJSON.hash,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            },
        });

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        // The bug scenario: a 200 response that writes no server onyxData at all.
        await simulateResolvedRequest({jsonCode: CONST.JSON_CODE.SUCCESS});

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
        // The hash lets the UI match this completed request to the current query.
        expect(snapshot?.search?.hash).toBe(queryJSON.hash);
        expect(isSearchDataLoaded(snapshot, queryJSON)).toBe(true);
    });

    it('resolves the snapshot to loaded without an error when the API layer skips failureData for a 460 response', async () => {
        const queryJSON = getQueryJSON();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`, {
            search: {
                hash: queryJSON.hash,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
                sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            },
        });

        jest.mocked(makeRequestWithSideEffects).mockImplementationOnce(async (_command, _parameters, onyxData) => {
            await Onyx.update(onyxData?.optimisticData ?? []);
            await Onyx.update(onyxData?.finallyData ?? []);
            return {jsonCode: CONST.JSON_CODE.ADMIN_REQUIRED};
        });

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await waitForBatchedUpdates();

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
        expect(snapshot?.search?.isLoading).toBe(false);
        expect(snapshot?.errors).toBeUndefined();
        expect(isSearchDataLoaded(snapshot, queryJSON)).toBe(true);
    });

    it('persists the failing jsonCode so a reload can still classify the failure', async () => {
        const queryJSON = getQueryJSON();
        jest.mocked(makeRequestWithSideEffects).mockImplementationOnce(async (_command, _parameters, onyxData) => {
            await Onyx.update(onyxData?.optimisticData ?? []);
            await Onyx.update(onyxData?.failureData ?? []);
            await Onyx.update(onyxData?.finallyData ?? []);
            return {jsonCode: CONST.JSON_CODE.INVALID_SEARCH_QUERY};
        });

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await waitForBatchedUpdates();

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.errors).toBeDefined();
        expect(snapshot?.search?.responseJsonCode).toBe(CONST.JSON_CODE.INVALID_SEARCH_QUERY);
    });

    it.each([
        [CONST.SEARCH.QUERY_ERROR_UUID.TOO_MANY_KEYWORDS, 'search.searchResults.tooManyKeywords'],
        [CONST.SEARCH.QUERY_ERROR_UUID.UNSUPPORTED_FILTER_FOR_TYPE, 'search.searchResults.unsupportedFilterForType'],
    ] as const)('keeps the localized reason for a rejected search (%s)', async (UUID, translationKey) => {
        // Given a query rejected by the server with a recognized validation error
        const queryJSON = getQueryJSON();
        jest.mocked(makeRequestWithSideEffects).mockImplementationOnce(async (_command, _parameters, onyxData) => {
            await Onyx.update(onyxData?.optimisticData ?? []);
            await Onyx.update(onyxData?.failureData ?? []);
            await Onyx.update(onyxData?.finallyData ?? []);
            return {jsonCode: CONST.JSON_CODE.INVALID_SEARCH_QUERY, UUID};
        });

        // When the failed response is saved
        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await waitForBatchedUpdates();

        // Then the persisted error contains the specific message displayed by Search
        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(getLatestErrorMessage(snapshot)).toBe(translateLocal(translationKey));
        expect(snapshot?.search?.errorTranslationKey).toBe(translationKey);
        expect(snapshot?.search?.responseJsonCode).toBe(CONST.JSON_CODE.INVALID_SEARCH_QUERY);
    });

    it.each([
        ['type:expense-report groupBy:category', 'search.searchResults.unsupportedGrouping'],
        ['type:expense-report view:bar', 'search.searchResults.unsupportedGrouping'],
        ['type:expense-report group-by:violation', 'search.searchResults.unsupportedGrouping'],
        ['type:expense status:drafts reportID:0', 'search.searchResults.invalidReportID'],
        ['type:expense is:unreported', 'search.searchResults.unsupportedFilter'],
        ['type:chat sortBy:date sortOrder:desc status:all category:abcd', 'search.searchResults.unsupportedFilterForType'],
        ['type:constructor category:food', 'search.searchResults.unsupportedFilterForType'],
        ['type:expense-report status:approved exported:never date<2026-08-01 expense-type:cash', 'search.searchResults.unsupportedFilterForType'],
        ['type:expense-report merchant*:MVV', 'search.searchResults.unsupportedFilterForType'],
        ['type:expense-report reimbursable:yes', 'search.searchResults.unsupportedFilterForType'],
        ['type:expense-report amount:1014.60', 'search.searchResults.unsupportedFilterForType'],
        ['type:expense workflowStage:created-submitted', 'search.searchResults.unsupportedFilterForType'],
        [`type:expense-report ${Array.from({length: 77}, (_, index) => `R00${String(index).padStart(9, '0')}`).join(' ')}`, 'search.searchResults.tooManyKeywords'],
    ] as const)('rejects invalid query %s before sending it', async (inputQuery, translationKey) => {
        // Given a raw query that fails local validation
        const queryJSON = buildSearchQueryJSON(inputQuery);
        if (!queryJSON) {
            throw new Error('Query JSON should be defined for test setup');
        }

        // When the user submits the query
        const jsonCode = await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await waitForBatchedUpdates();

        // Then the page settles with an actionable error without making an API request
        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(makeRequestWithSideEffects).not.toHaveBeenCalled();
        expect(jsonCode).toBe(CONST.JSON_CODE.INVALID_SEARCH_QUERY);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
        expect(snapshot?.search?.isLoading).toBe(false);
        expect(getLatestErrorMessage(snapshot)).toBe(translateLocal(translationKey));
        expect(snapshot?.search?.errorTranslationKey).toBe(translationKey);
    });

    it.each([
        Array.from({length: CONST.SEARCH.MAX_KEYWORD_TOKENS}, (_, index) => `word${index}`).join(' '),
        'type:EXPENSE groupBy:category',
        'type:expense-report group-by:paid-by',
        'type:CHAT is:unread',
    ])('sends supported query %s to the server', async (inputQuery) => {
        // Given a supported query, including the keyword boundary and suggested alternatives
        const queryJSON = buildSearchQueryJSON(inputQuery);
        if (!queryJSON) {
            throw new Error('Query JSON should be defined for test setup');
        }

        // When the user submits the query
        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});

        // Then validation allows the server to perform the search
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(1);
    });

    it('rejects keyword filters on trip room searches before sending them', async () => {
        // Given a trip query with a keyword when trip rooms are enabled
        const queryJSON = buildSearchQueryJSON('type:trip sortBy:date sortOrder:desc max');
        if (!queryJSON) {
            throw new Error('Query JSON should be defined for test setup');
        }

        // When the search runs in trip rooms mode
        const jsonCode = await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.TRIPS, offset: 0, isLoading: false, shouldReturnTripRooms: true});
        await waitForBatchedUpdates();

        // Then it settles locally with an unsupported filter error without calling the server
        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(makeRequestWithSideEffects).not.toHaveBeenCalled();
        expect(jsonCode).toBe(CONST.JSON_CODE.INVALID_SEARCH_QUERY);
        expect(snapshot?.search?.errorTranslationKey).toBe('search.searchResults.unsupportedFilterForType');
    });

    it('does not write a response code in failureData', async () => {
        // Given a request whose failureData has been applied
        const queryJSON = getQueryJSON();
        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        const {optimisticData, failureData} = getCapturedSearchOnyxData();
        await Onyx.update(optimisticData ?? []);
        await Onyx.update(failureData ?? []);
        await waitForBatchedUpdates();

        // Then the errors carry no code yet. failureData cannot know the code, and a guessed NO_RESPONSE rendered the
        // "Refresh needed" copy for a frame before the real code replaced it (#101615)
        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.errors).toBeDefined();
        expect(snapshot?.search?.responseJsonCode).toBeUndefined();
    });

    it('records NO_RESPONSE when the failed response carries no numeric jsonCode', async () => {
        // Given a response the API layer treats as a failure (not 200) but that has no numeric code to classify it with
        const queryJSON = getQueryJSON();
        jest.mocked(makeRequestWithSideEffects).mockImplementationOnce(async (_command, _parameters, onyxData) => {
            await Onyx.update(onyxData?.optimisticData ?? []);
            await Onyx.update(onyxData?.failureData ?? []);
            await Onyx.update(onyxData?.finallyData ?? []);
            return {};
        });

        // When the request resolves
        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await waitForBatchedUpdates();

        // Then the errors still get a code, otherwise the error view would hold its skeleton waiting for one that never comes
        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.errors).toBeDefined();
        expect(snapshot?.search?.responseJsonCode).toBe(CONST.JSON_CODE.NO_RESPONSE);
    });

    it('does not persist a jsonCode for a successful response', async () => {
        const queryJSON = getQueryJSON();
        jest.mocked(makeRequestWithSideEffects).mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.SUCCESS});

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await waitForBatchedUpdates();

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.responseJsonCode).toBeUndefined();
    });

    it('clears a previously persisted jsonCode when a new request starts', async () => {
        const queryJSON = getQueryJSON();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`, {
            search: {responseJsonCode: CONST.JSON_CODE.INVALID_SEARCH_QUERY, errorTranslationKey: 'search.searchResults.tooManyKeywords'},
        });

        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        const {optimisticData} = getCapturedSearchOnyxData();
        await Onyx.update(optimisticData ?? []);
        await waitForBatchedUpdates();

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.responseJsonCode).toBeUndefined();
        expect(snapshot?.search?.errorTranslationKey).toBeUndefined();
    });

    it('deduplicates concurrent requests for the same hash and offset', async () => {
        const queryJSON = getQueryJSON();
        let resolveRequest: ((value: Awaited<ReturnType<typeof makeRequestWithSideEffects>>) => void) | undefined;
        jest.mocked(makeRequestWithSideEffects).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveRequest = resolve;
                }),
        );

        const firstRequest = search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await Promise.resolve();
        const duplicateRequest = search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});
        await Promise.resolve();

        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(1);

        resolveRequest?.({jsonCode: CONST.JSON_CODE.SUCCESS});
        await Promise.all([firstRequest, duplicateRequest]);
    });

    it('resolves the snapshot to loaded with errors when the request promise rejects', async () => {
        const queryJSON = getQueryJSON();
        jest.mocked(makeRequestWithSideEffects).mockRejectedValueOnce(new Error('Network request failed'));

        // The failure class this field exists to eliminate: no HTTP response at all (offline/timeout), so
        // nothing in the API layer ever applies failureData for it unless search() catches the rejection itself.
        // search() also swallows the rejection (APP-5J) so it never floats into onunhandledrejection, so this
        // must resolve rather than reject.
        await expect(search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false})).resolves.toBeUndefined();
        await waitForBatchedUpdates();

        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.state).toBe(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
        expect(snapshot?.errors).toBeDefined();
        // There is no response to read a code from, but the errors still need one so the error view can
        // classify them after a reload. NO_RESPONSE records "failed without a usable code" rather than leaving a gap.
        expect(snapshot?.search?.responseJsonCode).toBe(CONST.JSON_CODE.NO_RESPONSE);
    });

    it('records the query string on the snapshot even when the response replaces the search info', async () => {
        // Given a search with a non-empty query. IOU optimistic updates read `search.inputQuery` to decide
        // which loaded snapshots a new expense belongs in, so every searched snapshot must carry it.
        const queryJSON = buildSearchQueryJSON('type:expense from:3');
        if (!queryJSON) {
            throw new Error('Query JSON should be defined for test setup');
        }
        await search({queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, offset: 0, isLoading: false});

        // When only the optimistic data has been applied, as when the request is still queued offline
        const {optimisticData} = getCapturedSearchOnyxData();
        await Onyx.update(optimisticData ?? []);
        await waitForBatchedUpdates();

        // Then the query is already on the snapshot
        const optimisticSnapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(optimisticSnapshot?.search?.inputQuery).toBe(queryJSON.inputQuery);

        // When the server response replaces the whole snapshot, dropping the client-only query
        await simulateResolvedRequest({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            serverOnyxData: [
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`,
                    value: {search: {hasResults: true}},
                },
            ],
        });

        // Then finallyData writes the query back
        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const);
        expect(snapshot?.search?.inputQuery).toBe(queryJSON.inputQuery);
    });
});
