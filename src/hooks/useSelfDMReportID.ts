/**
 * Resolves the current user's self DM report ID reactively, as the replacement for reading it through `findSelfDMReportID` during render.
 */
import {isThread} from '@libs/ReportTypeAndStatus';
import {isSelfDM} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';

/**
 * Finds the self DM in the report collection, skipping the scan when the stored ID is already known.
 * Returns only the ID so the collection subscription compares a scalar on every report update.
 */
const selfDMReportIDSelector = (reports: OnyxCollection<Report>, storedSelfDMReportID: string | undefined) => {
    if (storedSelfDMReportID) {
        return undefined;
    }
    return Object.values(reports ?? {}).find((report) => isSelfDM(report) && !isThread(report))?.reportID;
};

/**
 * Returns the self DM report ID. The stored ID wins even when its report isn't loaded locally,
 * because the report can be filtered out of the collection while the ID is still valid.
 */
function useSelfDMReportID(): string | undefined {
    const [storedSelfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [foundSelfDMReportID] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: (reports) => selfDMReportIDSelector(reports, storedSelfDMReportID)});

    // An empty stored ID is treated as missing, matching findSelfDMReportID.
    if (storedSelfDMReportID) {
        return storedSelfDMReportID;
    }
    return foundSelfDMReportID;
}

export default useSelfDMReportID;
