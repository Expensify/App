import {isFullDownloadRequest} from '@libs/actions/RequestConflictUtils';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';

import {getBulkArchiveCleanupUpdates} from '@userActions/App';

import CONST from '@src/CONST';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import type Middleware from './types';

/** A full download settles flags left behind when the archive job or its result was lost. */
const clearStaleBulkArchives: Middleware = async (requestResponse, request) => {
    const response = await requestResponse;
    if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS || !response.onyxData?.length) {
        return response;
    }

    // Web includes previousUpdateID on a replay, but sends an OpenApp snapshot when history expires.
    const fetchesHistory = request.command === SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP || request.command === SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES;
    const isFullSnapshot = isFullDownloadRequest(request) || (fetchesHistory && response.previousUpdateID == null);
    if (!isFullSnapshot) {
        return response;
    }

    const updates = getBulkArchiveCleanupUpdates(response.onyxData);
    if (!updates.length) {
        return response;
    }

    // Keep cleanup with the snapshot so a discarded response cannot clear a pending archive.
    const onyxData = [...response.onyxData];
    (onyxData as AnyOnyxUpdate[]).unshift(...updates);
    return {...response, onyxData};
};

export default clearStaleBulkArchives;
