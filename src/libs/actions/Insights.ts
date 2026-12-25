import type {SearchQueryString, SortOrder} from '@components/Search/types';

import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';
import {getCurrentActiveServerState} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import {getAccountID} from '@libs/Network/NetworkStore';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxKey} from '@src/ONYXKEYS';
import type {
    InsightsBiggestChangesGroupBy,
    InsightsDashboardID,
    InsightsExclusionsSearchKey,
    InsightsSearchKey,
    InsightsSortOrderSearchKey,
    InsightsViolationStageSearchKey,
} from '@src/types/onyx';
import type {InsightsTagLevel} from '@src/types/onyx/InsightsDashboard';
import type {OnyxData} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import {saveSearchFilters} from './Search';
import {trackSearchSnapshotAccess} from './SearchSnapshotCache';

// The last GetInsights request sent for each dashboard key, so a slower, older response can't replace the tag levels a newer one stored
const latestTagLevelsRequestIDs = new Map<string, string>();
const pendingSpendDashboardRequests = new Map<string, Promise<void>>();
const pendingQuickSpendHistory = new Set<string>();

/**
 * Sends an Insights read command and stores the response's JSON code, which distinguishes backend errors from requests that got no response
 * @returns the response when the backend answered successfully, otherwise undefined
 */
function requestInsights<TKey extends OnyxKey>(
    command: typeof READ_COMMANDS.GET_INSIGHTS | typeof READ_COMMANDS.GET_INSIGHTS_DETAILS,
    jsonQuery: string,
    storeFailedResponse: (jsonCode: number) => Promise<void>,
    onyxData: OnyxData<TKey>,
    snapshotHashes: number[],
    shouldWaitForWrites = true,
    shouldSendRequest?: () => boolean,
): Promise<Response<TKey> | undefined> {
    trackSearchSnapshotAccess(snapshotHashes);

    return (shouldWaitForWrites ? waitForWrites(command) : Promise.resolve()).then(() => {
        if (shouldSendRequest && !shouldSendRequest()) {
            return undefined;
        }
        // API.read() hides the response code and network rejections, which are needed to tell backend errors from failed requests, same as Search
        return makeRequestWithSideEffects(command, {jsonQuery}, onyxData)
            .then((result) => {
                // The response rewrites the snapshots, so they need an access record even if they were evicted mid-flight
                trackSearchSnapshotAccess(snapshotHashes);
                if (!result || result.jsonCode === CONST.JSON_CODE.SUCCESS) {
                    return result ?? undefined;
                }
                if (typeof result.jsonCode === 'number') {
                    storeFailedResponse(result.jsonCode).catch((error: unknown) => Log.hmmm(`[Insights] failed to store the ${command} response code`, {error: String(error)}));
                }
                return undefined;
            })
            .catch((error: unknown) => {
                // A network-level rejection never reaches SaveResponseInOnyx, so failureData has to be applied here
                Log.hmmm(`[Insights] ${command} request failed`, {
                    error: String(error),
                });
                return Onyx.update(onyxData.failureData ?? []).then(() => undefined);
            });
    });
}

function isInsightsTagLevelList(value: unknown): value is InsightsTagLevel[] {
    return (
        Array.isArray(value) &&
        value.every((entry: unknown) => isRecord(entry) && typeof entry.level === 'number' && Array.isArray(entry.names) && entry.names.every((name: unknown) => typeof name === 'string'))
    );
}

/** Reads the tag levels GetInsights listed for the dashboard out of its response, rather than out of Onyx, where an older response can overwrite them before its request ID lands. */
function getResponseTagLevels<TKey extends OnyxKey>(response: Response<TKey>, key: string): InsightsTagLevel[] | undefined {
    for (const update of response.onyxData ?? []) {
        const value: unknown = update.value;
        if (update.key === key && isRecord(value) && isInsightsTagLevelList(value.tagLevels)) {
            return value.tagLevels;
        }
    }
    return undefined;
}

/**
 * @param requestID - Identifies this request, stored with its tag levels once it succeeds so the dashboard can tell its own response from one stored earlier
 * @param inputQuery - The dashboard's filters as a query string, stored with the tag levels to tell which workspaces they cover
 */
function getInsights(
    dashboard: InsightsDashboardID,
    hash: number,
    jsonQuery: string,
    snapshotHashes: number[],
    queryType: SearchDataTypes,
    requestID: string,
    inputQuery: string,
    {isHome = false, isQuickSpendHistoryRefresh = false}: {isHome?: boolean; isQuickSpendHistoryRefresh?: boolean} = {},
) {
    const accountID = getAccountID();
    const {activeServer} = getCurrentActiveServerState();
    const requestScope = JSON.stringify([activeServer, accountID, hash]);
    const shouldSerialize = !isHome && dashboard === CONST.INSIGHTS.DASHBOARD.SPEND;
    const pendingRequest = shouldSerialize ? pendingSpendDashboardRequests.get(requestScope) : undefined;
    if (isQuickSpendHistoryRefresh && pendingQuickSpendHistory.has(requestScope)) {
        return;
    }
    const shouldSendRequest = () => accountID === getAccountID() && activeServer === getCurrentActiveServerState().activeServer;
    const key = `${ONYXKEYS.COLLECTION.INSIGHTS}${dashboard}_${hash}` as const;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.INSIGHTS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                errors: null,
                responseJsonCode: null,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    for (const snapshotHash of snapshotHashes) {
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: snapshotKey,
            value: {
                errors: null,
                search: {responseJsonCode: null, errorTranslationKey: null},
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: snapshotKey,
            value: {
                search: {state: CONST.SEARCH.SNAPSHOT_STATE.LOADED, type: queryType, hash: snapshotHash},
            },
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.INSIGHTS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                // NO_RESPONSE stands for no server answer, a real error code from the response overwrites it
                responseJsonCode: CONST.JSON_CODE.NO_RESPONSE,
                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];

    const responseTagLevelsKey = `${ONYXKEYS.COLLECTION.INSIGHTS_TAG_LEVELS}${dashboard}_${hash}` as const;
    const requestedAt = Date.now();
    if (!isQuickSpendHistoryRefresh) {
        latestTagLevelsRequestIDs.set(responseTagLevelsKey, requestID);
    }
    const storeFailedResponse = (jsonCode: number) => {
        if (isQuickSpendHistoryRefresh) {
            Log.hmmm('[Insights] Quick Spend history request failed', {jsonCode});
            return Promise.resolve();
        }
        return Onyx.merge(key, {responseJsonCode: jsonCode});
    };
    const sendRequest = async () => {
        // An optional refresh can send after the user has saved a newer Compare selection.
        const query: unknown = isQuickSpendHistoryRefresh ? JSON.parse(jsonQuery) : undefined;
        const requestQuery = isRecord(query) ? JSON.stringify({...query, shouldSaveSearchFilters: false}) : jsonQuery;
        const response = await requestInsights(
            READ_COMMANDS.GET_INSIGHTS,
            requestQuery,
            storeFailedResponse,
            {optimisticData: isQuickSpendHistoryRefresh ? [] : optimisticData, successData, failureData: isQuickSpendHistoryRefresh ? [] : failureData, isHomeInsightsRequest: isHome},
            snapshotHashes,
            !isHome,
            shouldSendRequest,
        );
        if (isQuickSpendHistoryRefresh || !response || !shouldSendRequest() || latestTagLevelsRequestIDs.get(responseTagLevelsKey) !== requestID) {
            return;
        }
        latestTagLevelsRequestIDs.delete(responseTagLevelsKey);
        // The request ID and its levels are written together, so the dashboard never pairs this request's ID with levels from another response for the same filters
        await Onyx.set(responseTagLevelsKey, {requestID, requestedAt, inputQuery, tagLevels: getResponseTagLevels(response, key)});
    };
    const logRequestFailure = (error: unknown) => Log.hmmm('[Insights] could not finish GetInsights', {error: String(error)});
    if (!shouldSerialize) {
        sendRequest().catch(logRequestFailure);
        return;
    }

    // Each response replaces the dashboard record, so apply overlapping Spend requests in order.
    const request = pendingRequest ? pendingRequest.then(sendRequest, sendRequest) : sendRequest();
    pendingSpendDashboardRequests.set(requestScope, request);
    if (isQuickSpendHistoryRefresh) {
        pendingQuickSpendHistory.add(requestScope);
    }
    request
        .finally(() => {
            if (pendingSpendDashboardRequests.get(requestScope) === request) {
                pendingSpendDashboardRequests.delete(requestScope);
            }
            if (isQuickSpendHistoryRefresh) {
                pendingQuickSpendHistory.delete(requestScope);
            }
        })
        .catch(logRequestFailure);
}

/** Fetches the Details panel's sections, and fills the snapshot with its Top expenses when given the snapshot's hash */
function getInsightsDetails(hash: number, jsonQuery: string, topExpensesSnapshotHash: number | undefined) {
    const key = `${ONYXKEYS.COLLECTION.INSIGHTS_DETAILS}${hash}` as const;
    const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${topExpensesSnapshotHash}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.INSIGHTS_DETAILS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {detailsErrors: null, detailsResponseJsonCode: null, biggestChangesErrors: null, biggestChangesResponseJsonCode: null},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    if (topExpensesSnapshotHash !== undefined) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: snapshotKey,
            value: {errors: null, search: {responseJsonCode: null, errorTranslationKey: null}},
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: snapshotKey,
            value: {
                search: {state: CONST.SEARCH.SNAPSHOT_STATE.LOADED, type: CONST.SEARCH.DATA_TYPES.EXPENSE, hash: topExpensesSnapshotHash},
            },
        });
    }
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.INSIGHTS_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                detailsResponseJsonCode: CONST.JSON_CODE.NO_RESPONSE,
                detailsErrors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];
    const storeFailedResponse = (jsonCode: number) => Onyx.merge(key, {detailsResponseJsonCode: jsonCode});

    requestInsights(
        READ_COMMANDS.GET_INSIGHTS_DETAILS,
        jsonQuery,
        storeFailedResponse,
        {optimisticData, successData, failureData},
        topExpensesSnapshotHash === undefined ? [] : [topExpensesSnapshotHash],
    );
}

/** Fetches only the Details panel's Biggest changes and persists the section's grouping */
function getInsightsBiggestChanges(hash: number, jsonQuery: string, groupBy: InsightsBiggestChangesGroupBy) {
    const key = `${ONYXKEYS.COLLECTION.INSIGHTS_DETAILS}${hash}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.INSIGHTS_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {biggestChangesErrors: {[groupBy]: null}, biggestChangesResponseJsonCode: {[groupBy]: null}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.INSIGHTS_DETAILS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                biggestChangesResponseJsonCode: {[groupBy]: CONST.JSON_CODE.NO_RESPONSE},
                biggestChangesErrors: {[groupBy]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        },
    ];
    const storeFailedResponse = (jsonCode: number) => Onyx.merge(key, {biggestChangesResponseJsonCode: {[groupBy]: jsonCode}});

    requestInsights(READ_COMMANDS.GET_INSIGHTS_DETAILS, jsonQuery, storeFailedResponse, {optimisticData, failureData}, []);
}

/** Saves what Biggest changes groups by, which the next Details request fetches and sends to the backend */
function setInsightsBiggestChangesGroupBy(
    key: typeof ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY | typeof ONYXKEYS.NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY,
    groupBy: InsightsBiggestChangesGroupBy,
) {
    Onyx.set(key, groupBy);
}

function setInsightsFilters(searchKey: InsightsSearchKey, query: SearchQueryString) {
    Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[searchKey]: {query}});
}

/** Saves the items the user excluded from one chart, replacing its previous list. An empty list clears them, since the server needs a query to save. */
function saveInsightsExclusions(searchKey: InsightsExclusionsSearchKey, excludedItemKeys: string[]) {
    saveSearchFilters(searchKey, JSON.stringify(excludedItemKeys));
}

/** Saves the violation stage the user picked for one chart, so the dashboard and its panels show the same stage after a reload */
function saveInsightsViolationStage(searchKey: InsightsViolationStageSearchKey, stage: ValueOf<typeof CONST.INSIGHTS.VIOLATION_STAGE>) {
    saveSearchFilters(searchKey, stage);
}

/** Saves the sort order the user picked on one chart. The default is saved too, since the server needs a query to save. */
function saveInsightsSortOrder(searchKey: InsightsSortOrderSearchKey, sortOrder: SortOrder) {
    saveSearchFilters(searchKey, sortOrder);
}

export {
    getInsights,
    getInsightsBiggestChanges,
    getInsightsDetails,
    saveInsightsExclusions,
    saveInsightsSortOrder,
    saveInsightsViolationStage,
    setInsightsBiggestChangesGroupBy,
    setInsightsFilters,
};
