/**
 * The emptiness part of the report attributes: whether each report has a visible message. The LHN filters every report
 * by it, so it is kept for all reports, and only a write to a report, its actions or its name-value pairs touches it.
 */
import {generateIsEmptyReport, isArchivedReport, isValidReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportEmptinessDerivedValue, ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

import createReportPartCache from './createReportPartCache';

const REPORT_EMPTINESS_DEPENDENCIES = [ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_ACTIONS, ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] as const;

const EMPTY_REPORT_EMPTINESS: ReportEmptinessDerivedValue = {};

function isReportEmpty(report: Report | undefined, reportNameValuePairs: OnyxCollection<ReportNameValuePairs>): boolean | undefined {
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    return generateIsEmptyReport(report, isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]));
}

const reportEmptinessCache = createReportPartCache({
    name: 'emptiness',
    dependencies: REPORT_EMPTINESS_DEPENDENCIES,
    emptyValue: EMPTY_REPORT_EMPTINESS,
    compute: ([reports, , reportNameValuePairs], {sourceValues, isFullCompute}, previousValue) => {
        if (isFullCompute || !previousValue) {
            const emptiness: ReportEmptinessDerivedValue = {};
            for (const report of Object.values(reports ?? {})) {
                const isEmpty = isReportEmpty(report ?? undefined, reportNameValuePairs);
                if (report && isEmpty !== undefined) {
                    emptiness[report.reportID] = isEmpty;
                }
            }
            return emptiness;
        }

        const changedReportIDs = new Set<string>();
        for (const [collectionKey, changedMembers] of Object.entries(sourceValues ?? {})) {
            for (const key of Object.keys(changedMembers ?? {})) {
                changedReportIDs.add(key.slice(collectionKey.length));
            }
        }
        let emptiness: ReportEmptinessDerivedValue | undefined;
        for (const reportID of changedReportIDs) {
            const isEmpty = isReportEmpty(reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] ?? undefined, reportNameValuePairs);
            if (previousValue[reportID] === isEmpty) {
                continue;
            }
            emptiness ??= {...previousValue};
            if (isEmpty === undefined) {
                delete emptiness[reportID];
            } else {
                emptiness[reportID] = isEmpty;
            }
        }
        // The map keeps its reference while no report's emptiness changed, so its readers don't re-render
        return emptiness ?? previousValue;
    },
});

/** Returns whether each report is empty. Keeps its reference until one of them changes. */
function getReportEmptiness(state: OnyxStateView): ReportEmptinessDerivedValue {
    return reportEmptinessCache.get(state);
}

/** Returns the emptiness last computed, for an event handler that reads it once. */
function getLastComputedReportEmptiness(): ReportEmptinessDerivedValue {
    return reportEmptinessCache.getLastComputed();
}

const resetReportEmptinessCache = reportEmptinessCache.reset;

export {getLastComputedReportEmptiness, getReportEmptiness, resetReportEmptinessCache};
