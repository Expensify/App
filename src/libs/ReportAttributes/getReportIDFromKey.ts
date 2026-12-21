import ONYXKEYS from '@src/ONYXKEYS';

/** Returns the reportID of a `report_<reportID>` key */
function getReportIDFromKey(reportKey: string): string {
    return reportKey.slice(ONYXKEYS.COLLECTION.REPORT.length);
}

export default getReportIDFromKey;
