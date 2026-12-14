/** Tracks visible messages for a report and reuses the cached result during startup deferral. */
import {getLastComputedReportAttributes} from '@libs/ReportAttributesCache';
import {generateIsEmptyReport, isArchivedReport, isValidReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxStateView} from 'react-native-onyx';

import {selectReportByID} from '@selectors/Report';

import useOnyxValue from './useOnyxValue';

function selectIsEmptyReport(state: OnyxStateView, reportID: string | undefined): boolean | undefined {
    const report = selectReportByID(state, reportID);
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        return getLastComputedReportAttributes().reports[report.reportID]?.isEmpty;
    }
    const isArchived = isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]);
    if (report.lastMessageText) {
        return false;
    }
    const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}` as const;
    return generateIsEmptyReport(report, isArchived, {
        reportActions: {[actionsKey]: state[actionsKey]},
        currentUserAccountID: state[ONYXKEYS.SESSION]?.accountID,
    });
}

function useReportIsEmpty(reportID: string | undefined): boolean | undefined {
    return useOnyxValue((state) => selectIsEmptyReport(state, reportID));
}

export default useReportIsEmpty;
