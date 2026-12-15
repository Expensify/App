/**
 * Drops answers to requests sent to a server whose database is separate from the active server's,
 * so requests still in flight during a server switch can't write the old server's data.
 */
import {doServersShareDatabase, getCurrentActiveServerState} from '@libs/ApiUtils';
import Log from '@libs/Log';
import {getSentServer} from '@libs/Request';

import CONST from '@src/CONST';

import type Middleware from './types';

const DiscardAnswersFromLeftServer: Middleware = async (requestResponse, request) => {
    const response = await requestResponse;
    const sentServer = getSentServer(request);
    const {activeServer} = getCurrentActiveServerState();
    if (!sentServer || doServersShareDatabase(sentServer, activeServer)) {
        return response;
    }

    Log.info('[DiscardAnswersFromLeftServer] Dropping an answer from a server the app has switched away from', false, {command: request.command, sentServer, activeServer});

    // Resolving with no response would still apply the request's own failureData. A cancelled request applies nothing,
    // and the queue drops it without retrying it on the new server.
    const error = new Error('The answer came from a server the app has switched away from');
    error.name = CONST.ERROR.REQUEST_CANCELLED;
    throw error;
};

export default DiscardAnswersFromLeftServer;
