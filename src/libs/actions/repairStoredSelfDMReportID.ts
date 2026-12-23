import {findSelfDMReport, isSelfDM} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

let allReports: OnyxCollection<Report>;
let sessionAccountID: number | undefined;
let storedSelfDMReportID: string | undefined;

/** Repairs the stored self-DM ID when no chat is behind it, e.g. after an optimistic self-DM was deleted. */
function repairStoredSelfDMReportID() {
    if (!allReports || !storedSelfDMReportID || !sessionAccountID || isSelfDM(allReports[`${ONYXKEYS.COLLECTION.REPORT}${storedSelfDMReportID}`])) {
        return;
    }
    const selfDMReport = findSelfDMReport(allReports, sessionAccountID);
    if (!selfDMReport) {
        return;
    }
    Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReport.reportID);
}

// These values are only read by the repair, never for rendering, so connectWithoutView() is used.
Onyx.connectWithoutView({
    key: ONYXKEYS.SELF_DM_REPORT_ID,
    // The repair does not run here, because the report behind a new ID can still be on its way to Onyx
    callback: (value) => {
        storedSelfDMReportID = value;
    },
});

Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        sessionAccountID = value?.accountID;
        repairStoredSelfDMReportID();
    },
});

Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value) => {
        allReports = value;
        repairStoredSelfDMReportID();
    },
});

export default {};
