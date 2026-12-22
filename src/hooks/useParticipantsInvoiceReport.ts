import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import {isArchivedNonExpenseReport, isArchivedReport, isInvoiceRoom} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportNameValuePairs} from '@src/types/onyx';
import type {InvoiceReceiverType} from '@src/types/onyx/Report';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

function isParticipantsInvoiceRoom(
    report: OnyxEntry<Report>,
    reportNameValuePairs: OnyxEntry<ReportNameValuePairs>,
    receiverID: string | number | undefined,
    receiverType: InvoiceReceiverType,
): report is Report {
    if (!report || !isInvoiceRoom(report)) {
        return false;
    }

    const isReportArchived = isArchivedReport(reportNameValuePairs);
    if (isArchivedNonExpenseReport(report, isReportArchived)) {
        return false;
    }

    return (
        report.invoiceReceiver?.type === receiverType &&
        (('accountID' in report.invoiceReceiver && report.invoiceReceiver.accountID === receiverID) ||
            ('policyID' in report.invoiceReceiver && report.invoiceReceiver.policyID === receiverID))
    );
}

function getParticipantsInvoiceReport(
    allReports: OnyxCollection<Report> | undefined,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs> | undefined,
    receiverID: string | number | undefined,
    receiverType: InvoiceReceiverType,
    policyID?: string,
): OnyxEntry<Report> {
    if (!allReports || !reportNameValuePairs) {
        return undefined;
    }

    return Object.values(allReports).find(
        (report) =>
            report?.policyID === policyID &&
            isParticipantsInvoiceRoom(report, reportNameValuePairs[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`], receiverID, receiverType),
    );
}

/**
 * Returns the invoice room of a workspace for one receiver. It reads the workspace's report IDs from the Onyx index and
 * then only those reports, so the caller doesn't re-render on a write to a report of another workspace.
 */
function useParticipantsInvoiceReport(receiverID: string | number | undefined, receiverType: InvoiceReceiverType, policyID?: string): OnyxEntry<Report> {
    const isOnSearch = useIsOnSearch();

    return useOnyxState((state) => {
        // On Search the reports come from the Search snapshot, which the index can't answer for, and a report without a workspace isn't indexed.
        if (isOnSearch || !policyID) {
            return getParticipantsInvoiceReport(state[ONYXKEYS.COLLECTION.REPORT], state[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS], receiverID, receiverType, policyID);
        }
        for (const reportID of state[`${ONYXKEYS.INDEXES.REPORT_IDS_BY_POLICY_ID}${policyID}`] ?? []) {
            const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
            if (isParticipantsInvoiceRoom(report, state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`], receiverID, receiverType)) {
                return report;
            }
        }
        return undefined;
    });
}

export default useParticipantsInvoiceReport;
export {getParticipantsInvoiceReport};
