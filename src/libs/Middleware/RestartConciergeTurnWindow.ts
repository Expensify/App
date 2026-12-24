/**
 * Restarts the safety window of the Concierge thinking indicator each time a message written offline is sent, so the
 * time spent waiting for the network or for a new authToken does not count against Concierge's reply.
 */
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
