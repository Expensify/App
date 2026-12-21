/**
 * Returns the open and submitted workspace expense reports, grouped by policy ID, read through useOnyxState.
 * The grouping runs once per report write and every mounted consumer shares the result, see outstandingReportsByPolicyIDSelector.
 */
import {isExpenseReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {OutstandingReportsByPolicyID} from '@src/types/onyx/Report';

import type {OnyxCollection} from 'react-native-onyx';

import {shallowEqual} from 'fast-equals';

import useOnyxState from './useOnyxState';

const NO_OUTSTANDING_REPORTS: OutstandingReportsByPolicyID = {};

// Keyed by the report collection, so every mounted consumer shares one pass over the reports per write
const outstandingReportsByReportCollection = new WeakMap<NonNullable<OnyxCollection<Report>>, OutstandingReportsByPolicyID>();
let lastOutstandingReportsByPolicyID = NO_OUTSTANDING_REPORTS;

/** Whether a report can still take expenses: an open or submitted workspace expense report that is not being deleted. */
function isOutstandingPolicyExpenseReport(report: Report): report is Report & {policyID: string} {
    return (
        isExpenseReport(report) &&
        !!report.policyID &&
        report.pendingFields?.preview !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        (report.stateNum ?? CONST.REPORT.STATE_NUM.OPEN) <= CONST.REPORT.STATE_NUM.SUBMITTED
    );
}

/**
 * Groups the outstanding expense reports by the workspace they belong to. A policy whose reports did not change
 * keeps its previous object, and so does the whole result, so consumers can compare by reference.
 */
function outstandingReportsByPolicyIDSelector(reports: OnyxCollection<Report>): OutstandingReportsByPolicyID {
    if (!reports) {
        return NO_OUTSTANDING_REPORTS;
    }
    const cachedResult = outstandingReportsByReportCollection.get(reports);
    if (cachedResult) {
        return cachedResult;
    }

    const reportsByPolicyID: Record<string, NonNullable<OnyxCollection<Report>>> = {};
    for (const [reportKey, report] of Object.entries(reports)) {
        if (!report || !isOutstandingPolicyExpenseReport(report)) {
            continue;
        }
        const reportsForPolicy = reportsByPolicyID[report.policyID] ?? {};
        reportsForPolicy[reportKey] = report;
        reportsByPolicyID[report.policyID] = reportsForPolicy;
    }

    const previousResult = lastOutstandingReportsByPolicyID;
    let isUnchanged = Object.keys(reportsByPolicyID).length === Object.keys(previousResult).length;
    const result: OutstandingReportsByPolicyID = {};
    for (const [policyID, reportsForPolicy] of Object.entries(reportsByPolicyID)) {
        const previousReportsForPolicy = previousResult[policyID];
        if (previousReportsForPolicy && shallowEqual(previousReportsForPolicy, reportsForPolicy)) {
            result[policyID] = previousReportsForPolicy;
            continue;
        }
        result[policyID] = reportsForPolicy;
        isUnchanged = false;
    }

    const stableResult = isUnchanged ? previousResult : result;
    lastOutstandingReportsByPolicyID = stableResult;
    outstandingReportsByReportCollection.set(reports, stableResult);
    return stableResult;
}

function useOutstandingReportsByPolicyID(): OutstandingReportsByPolicyID {
    return useOnyxState((state) => outstandingReportsByPolicyIDSelector(state[ONYXKEYS.COLLECTION.REPORT]), {
        // Reports are Search snapshot keys, but which reports can take expenses must not change on Search
        shouldUseLiveData: true,
        // The selector returns the previous object when nothing changed, so a deep compare of every report is not needed
        selectorEquality: Object.is,
    });
}

export default useOutstandingReportsByPolicyID;
export {outstandingReportsByPolicyIDSelector};
