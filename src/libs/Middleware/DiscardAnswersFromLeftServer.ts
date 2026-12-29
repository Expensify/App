/**
 * Drops the outcome of requests sent to a server whose database is separate from the active server's, so requests still
 * in flight during a server switch can't write the old server's data, retry on the new server, or reauthenticate there.
 */
import {doServersShareDatabase, getCurrentActiveServerState} from '@libs/ApiUtils';
import Log from '@libs/Log';
import {getSentRequestState} from '@libs/Request';

import CONST from '@src/CONST';
import type Request from '@src/types/onyx/Request';
import type {PaginatedRequest} from '@src/types/onyx/Request';

import type {OnyxKey} from 'react-native-onyx';

import type Middleware from './types';

/** Fails a request sent to a server the app has since left, dropping its Onyx data */
function throwIfSentToLeftServer<TKey extends OnyxKey>(request: Request<TKey> | PaginatedRequest<TKey>) {
    const sentServer = getSentRequestState(request)?.server;
    const {activeServer} = getCurrentActiveServerState();
    if (!sentServer || doServersShareDatabase(sentServer, activeServer)) {
        return;
    }

    Log.info('[DiscardAnswersFromLeftServer] Dropping the outcome of a request sent to a server the app has switched away from', false, {
        command: request.command,
        sentServer,
        activeServer,
    });

    // Reauthentication swallows the error below for reads, so SaveResponseInOnyx would still apply this data
    request.successData = undefined;
    request.failureData = undefined;
    request.finallyData = undefined;

    // Failing as cancelled makes the queue drop a write without retrying it on the new server
    const error = new Error('The request was sent to a server the app has switched away from');
    error.name = CONST.ERROR.REQUEST_CANCELLED;
    throw error;
}

const DiscardAnswersFromLeftServer: Middleware = async (requestResponse, request) => {
    try {
        return await requestResponse;
    } finally {
        // Throwing here replaces the response and any error alike, so a failure from the old server can't apply its failureData,
        // retry the write on the new server, or reauthenticate there on an HTTP 407
        throwIfSentToLeftServer(request);
    }
};

export default DiscardAnswersFromLeftServer;
