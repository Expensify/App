/** Combines report and action errors for one report, reusing its cached errors during startup deferral. */
import {getLastComputedReportAttributes, selectReportAttributesLocale} from '@libs/ReportAttributesCache';
import {getAllReportErrors, isArchivedReport, isValidReport} from '@libs/ReportUtils';
import selectOnyxCollection from '@libs/selectOnyxCollection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxStateView} from 'react-native-onyx';

import {selectReportByID} from '@selectors/Report';

import useOnyxValue from './useOnyxValue';

function selectReportErrors(state: OnyxStateView, reportID: string | undefined) {
    const report = selectReportByID(state, reportID);
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        return getLastComputedReportAttributes().reports[report.reportID]?.reportErrors;
    }
    return getAllReportErrors(
        report,
        state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`],
        selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION),
        state[ONYXKEYS.SESSION]?.accountID ?? CONST.DEFAULT_NUMBER_ID,
        state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
        isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]),
        selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT),
        {reportActions: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS), locale: selectReportAttributesLocale(state)},
    );
}

function useReportErrors(reportID: string | undefined) {
    return useOnyxValue((state) => selectReportErrors(state, reportID));
}

export default useReportErrors;
