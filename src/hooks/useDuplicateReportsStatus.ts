/**
 * Tells the duplicate review whether any duplicate's report is archived, settled, approved or not loaded yet, so the review can
 * decide whether Keep selected is safe.
 */
import {isArchivedPolicy} from '@libs/PolicyUtils/policyType';
import {isArchivedReport, isReportApproved, isSettled} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

type DuplicateReportsStatus = {
    hasSettledOrApprovedReport: boolean;
    hasUnloadedReport: boolean;
    hasArchivedReport: boolean;
};

function useDuplicateReportsStatus(transactions: Array<OnyxEntry<Transaction>>, keptTransaction?: OnyxEntry<Transaction>): DuplicateReportsStatus {
    return useOnyxState(
        (state) => {
            let hasSettledOrApprovedReport = false;
            let hasUnloadedReport = false;
            let hasArchivedReport = false;
            for (const transaction of [keptTransaction, ...transactions]) {
                const reportID = transaction?.reportID;
                if (!reportID || reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
                    continue;
                }
                const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                if (!report) {
                    hasUnloadedReport = true;
                    continue;
                }
                if (isSettled(report) || isReportApproved({report})) {
                    hasSettledOrApprovedReport = true;
                }
                const reportNameValuePairs = state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`];
                const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
                // Open reports retain their state when a workspace is archived, but Auth no longer permits merging them.
                if (isArchivedReport(reportNameValuePairs) && isArchivedPolicy(policy)) {
                    hasArchivedReport = true;
                }
            }
            return {hasSettledOrApprovedReport, hasUnloadedReport, hasArchivedReport};
        },
        {shouldUseLiveData: true},
    );
}

export default useDuplicateReportsStatus;
