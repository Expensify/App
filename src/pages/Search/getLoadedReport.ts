import {hasOwnKey} from '@libs/ObjectUtils';

import type {Report} from '@src/types/onyx';

/**
 * Returns the loaded Onyx report for reportID, ignoring inherited keys on the map prototype.
 */
function getLoadedReport(onyxReports: Record<string, Report> | undefined, reportID: string | undefined): Report | undefined {
    return onyxReports && reportID && hasOwnKey(onyxReports, reportID) ? onyxReports[reportID] : undefined;
}

export default getLoadedReport;
