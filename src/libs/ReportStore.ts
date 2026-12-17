/**
 * Report and report draft collections for non-React code that ReportUtils imports (ReportActionsUtils, TransactionUtils, Parser).
 * Those modules would form an import cycle by importing ReportUtils, so this module must never import ReportUtils.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

let allReports: OnyxCollection<Report>;
let reportIDToNameMap: Record<string, string> = {};

// connectWithoutView is justified: Parser, ReportActionsUtils and TransactionUtils read reports outside React, and getting them from ReportUtils would form an import cycle.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value) => {
        allReports = value;

        // Clear the map so removed reports don’t linger
        reportIDToNameMap = {};

        if (!value) {
            return;
        }

        for (const report of Object.values(value)) {
            if (!report) {
                continue;
            }
            reportIDToNameMap[report.reportID] = report.reportName ?? report.reportID;
        }
    },
});

let allReportDrafts: OnyxCollection<Report>;

// connectWithoutView is justified: getReportOrDraftReport in ReportUtils and ReportActionsUtils read drafts outside React, and ReportActionsUtils can't import ReportUtils.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT_DRAFT,
    callback: (value) => (allReportDrafts = value),
});

function getReportFromStore(reportID: string | undefined): OnyxEntry<Report> {
    return allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
}

function getReportDraftFromStore(reportID: string | undefined): OnyxEntry<Report> {
    return allReportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportID}`];
}

function getReportIDToNameMap(): Record<string, string> {
    return reportIDToNameMap;
}

export {getReportDraftFromStore, getReportFromStore, getReportIDToNameMap};
