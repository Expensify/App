import deepReplaceKeysAndValues from '@libs/deepReplaceKeysAndValues';

import type {AnyRequest} from '@src/types/onyx/Request';

/** Optimistic report IDs the server answered with a preexisting report. Onyx keeps the optimistic ID until the queue drains, so new requests can still carry it. */
const preexistingReportIDs = new Map<string, string>();

function registerPreexistingReportID(optimisticReportID: string, preexistingReportID: string) {
    if (optimisticReportID === preexistingReportID) {
        return;
    }
    preexistingReportIDs.set(optimisticReportID, preexistingReportID);
}

/** Points the request at the preexisting reports, because the server returns a 404 for the optimistic IDs. */
function replaceOptimisticReportIDs<TRequest extends Pick<AnyRequest, 'data'>>(request: TRequest): TRequest {
    if (!request.data || preexistingReportIDs.size === 0) {
        return request;
    }
    let data: AnyRequest['data'] = request.data;
    for (const [optimisticReportID, preexistingReportID] of preexistingReportIDs) {
        data = deepReplaceKeysAndValues(data, optimisticReportID, preexistingReportID);
    }
    return {...request, data};
}

function clearPreexistingReportIDs() {
    preexistingReportIDs.clear();
}

export {clearPreexistingReportIDs, registerPreexistingReportID, replaceOptimisticReportIDs};
