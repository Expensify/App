/** Keeps Search result provenance with its rows when Onyx defers or discards a response. */
import {READ_COMMANDS} from '@libs/API/types';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import type Middleware from './types';

const StampSearchResponse: Middleware = async (requestResponse, request) => {
    const response = await requestResponse;
    const query = request.searchResultsQuery;
    if (request.command !== READ_COMMANDS.SEARCH || response?.jsonCode !== CONST.JSON_CODE.SUCCESS || !query?.inputQuery || !response.onyxData?.length) {
        return response;
    }

    const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`;
    const onyxData = response.onyxData.map((update) => {
        const value: unknown = update.value;
        if (update.key !== snapshotKey || (update.onyxMethod !== Onyx.METHOD.SET && update.onyxMethod !== Onyx.METHOD.MERGE) || !isRecord(value) || !isRecord(value.data)) {
            return update;
        }

        const refreshedFromGroups = Object.fromEntries(
            Object.entries(value.data)
                .filter(
                    ([key, group]) =>
                        key.startsWith(CONST.SEARCH.GROUP_PREFIX) &&
                        isRecord(group) &&
                        typeof group.count === 'number' &&
                        typeof group.total === 'number' &&
                        Number.isFinite(group.count) &&
                        Number.isFinite(group.total),
                )
                .map(([key]) => [key, null]),
        );
        // A complete first page can also establish that an invalidated group no longer has any matching expenses.
        const hasCompleteFirstPage = isRecord(value.search) && value.search.offset === 0 && value.search.hasMoreResults === false;
        const groupInvalidation: {invalidatedFromGroups?: Record<string, null> | null} = {};
        if (hasCompleteFirstPage) {
            groupInvalidation.invalidatedFromGroups = null;
        } else if (Object.keys(refreshedFromGroups).length > 0) {
            groupInvalidation.invalidatedFromGroups = refreshedFromGroups;
        }

        // A separate write can certify old rows before a deferred response lands, or outlive a discarded snapshot.
        const stampedUpdate = {...update};
        Object.assign(stampedUpdate, {value: {...value, search: {...(isRecord(value.search) ? value.search : {}), resultsInputQuery: query.inputQuery, ...groupInvalidation}}});
        return stampedUpdate;
    });
    return {...response, onyxData};
};

export default StampSearchResponse;
