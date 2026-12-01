/**
 * One pass over the report collection for the Home sections that each need a slice of it. Every useOnyx subscriber
 * gets the same frozen collection snapshot for a write, so the index is cached on that object and the sections'
 * selectors share one scan per write instead of each walking every report.
 */
import {isOpenOrProcessingReport, isPolicyExpenseChat, isTripRoom} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

type HomeReportIndex = {
    /** Keys of the current user's open or processing expense reports */
    ownOpenExpenseReportKeys: string[];

    /** The current user's policy expense chat reportID per policyID */
    expenseChatReportIDByPolicyID: Record<string, string>;

    /** IDs of every trip room */
    tripRoomReportIDs: string[];
};

const EMPTY_HOME_REPORT_INDEX: HomeReportIndex = {ownOpenExpenseReportKeys: [], expenseChatReportIDByPolicyID: {}, tripRoomReportIDs: []};

const indexBySnapshot = new WeakMap<NonNullable<OnyxCollection<Report>>, {accountID: number; index: HomeReportIndex}>();

function buildHomeReportIndex(reports: NonNullable<OnyxCollection<Report>>, accountID: number): HomeReportIndex {
    const index: HomeReportIndex = {ownOpenExpenseReportKeys: [], expenseChatReportIDByPolicyID: {}, tripRoomReportIDs: []};
    // Object.keys allocates one array, where Object.entries allocates one per report: thousands per write on large accounts.
    for (const key of Object.keys(reports)) {
        const report = reports[key];
        if (!report?.reportID) {
            continue;
        }
        if (isTripRoom(report)) {
            index.tripRoomReportIDs.push(report.reportID);
            continue;
        }
        if (report.ownerAccountID !== accountID) {
            continue;
        }
        if (report.type === CONST.REPORT.TYPE.EXPENSE && isOpenOrProcessingReport(report)) {
            index.ownOpenExpenseReportKeys.push(key);
        } else if (report.policyID && isPolicyExpenseChat(report)) {
            index.expenseChatReportIDByPolicyID[report.policyID] = report.reportID;
        }
    }
    return index;
}

function getHomeReportIndex(reports: OnyxCollection<Report>, accountID: number): HomeReportIndex {
    if (!reports) {
        return EMPTY_HOME_REPORT_INDEX;
    }
    const cached = indexBySnapshot.get(reports);
    if (cached?.accountID === accountID) {
        return cached.index;
    }
    const index = buildHomeReportIndex(reports, accountID);
    indexBySnapshot.set(reports, {accountID, index});
    return index;
}

export default getHomeReportIndex;
export type {HomeReportIndex};
