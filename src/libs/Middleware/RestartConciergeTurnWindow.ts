/** Restarts the Concierge thinking window on every send of a message written offline, so waiting for the network or a new authToken does not use it up. */
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';

import type Middleware from './types';

const RestartConciergeTurnWindow: Middleware = (requestResponse, request) => {
    const reportActionID = request.data?.reportActionID;
    if (request.initiatedOffline && request.conciergeProcessingReportID && typeof reportActionID === 'string') {
        AgentZeroOptimisticStore.restartTurnWindow(reportActionID);
    }

    return requestResponse;
};

export default RestartConciergeTurnWindow;
