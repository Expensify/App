/**
 * The Concierge DM threads that the Concierge page lists, and when each one last changed.
 * The nav bar checks them on every report change, so this list updates from the changed reports and doesn't walk every report.
 */
import {getConciergeThreadLastActivity} from '@libs/ConciergeConversationUtils';

import createOnyxDerivedValueConfig from '@userActions/OnyxDerived/createOnyxDerivedValueConfig';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ConciergeThreadsDerivedValue} from '@src/types/onyx';
import type Report from '@src/types/onyx/Report';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection} from 'react-native-onyx';

function buildLastActivities(reports: NonNullable<OnyxCollection<Report>>, conciergeReportID: string, currentUserAccountID: number): ConciergeThreadsDerivedValue['lastActivities'] {
    const lastActivities: ConciergeThreadsDerivedValue['lastActivities'] = {};
    for (const report of Object.values(reports)) {
        const lastActivity = getConciergeThreadLastActivity(report, conciergeReportID, currentUserAccountID);
        if (report?.reportID && lastActivity !== undefined) {
            lastActivities[report.reportID] = lastActivity;
        }
    }
    return lastActivities;
}

export default createOnyxDerivedValueConfig({
    key: ONYXKEYS.DERIVED.RAM_ONLY_CONCIERGE_THREADS,
    // Telling whether the user left a thread needs their accountID
    dependencies: [ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.CONCIERGE_REPORT_ID, ONYXKEYS.SESSION],
    compute: ([reports, conciergeReportID, session], {sourceValues, currentValue}) => {
        const currentUserAccountID = session?.accountID;
        if (!reports || !conciergeReportID || !currentUserAccountID) {
            return currentValue && !currentValue.conciergeReportID && isEmptyObject(currentValue.lastActivities) ? currentValue : {lastActivities: {}};
        }

        // The first compute has no changes to apply, so it builds the list from every report
        if (!currentValue || !sourceValues || currentValue.conciergeReportID !== conciergeReportID || currentValue.accountID !== currentUserAccountID) {
            return {lastActivities: buildLastActivities(reports, conciergeReportID, currentUserAccountID), conciergeReportID, accountID: currentUserAccountID};
        }

        const reportUpdates = sourceValues[ONYXKEYS.COLLECTION.REPORT];
        if (!reportUpdates) {
            return currentValue;
        }

        let updatedLastActivities: ConciergeThreadsDerivedValue['lastActivities'] | undefined;
        for (const reportKey of Object.keys(reportUpdates)) {
            const reportID = reportKey.slice(ONYXKEYS.COLLECTION.REPORT.length);
            // A changed entry only has the fields that changed, so read the whole report
            const lastActivity = getConciergeThreadLastActivity(reports[reportKey], conciergeReportID, currentUserAccountID);
            if (currentValue.lastActivities[reportID] === lastActivity) {
                continue;
            }
            updatedLastActivities ??= {...currentValue.lastActivities};
            if (lastActivity === undefined) {
                delete updatedLastActivities[reportID];
            } else {
                updatedLastActivities[reportID] = lastActivity;
            }
        }

        return updatedLastActivities ? {...currentValue, lastActivities: updatedLastActivities} : currentValue;
    },
});
