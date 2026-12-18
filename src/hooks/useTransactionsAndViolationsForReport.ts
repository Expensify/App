import {getTransactionViolations} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportTransactionsAndViolations, TransactionViolations} from '@src/types/onyx';

import {loginSelector} from '@selectors/PersonalDetails';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';
import {usePersonalDetail} from './usePersonalDetails';
import useReportTransactionsAndViolations from './useReportTransactionsAndViolations';

const DEFAULT_RETURN_VALUE: ReportTransactionsAndViolations = {transactions: {}, violations: {}};

function useTransactionsAndViolationsForReport(reportID?: string) {
    const reportTransactionsAndViolations = useReportTransactionsAndViolations(reportID);
    const currentUserDetails = useCurrentUserPersonalDetails();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [reportOwnerLogin] = usePersonalDetail(report?.ownerAccountID, loginSelector);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);

    const {transactions, violations} = reportTransactionsAndViolations ?? DEFAULT_RETURN_VALUE;

    const filteredViolations: Record<string, TransactionViolations> = {};
    for (const transactionViolationKey of Object.keys(violations)) {
        const transactionID = transactionViolationKey.split('_').at(1) ?? '';
        const transaction = transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        filteredViolations[transactionViolationKey] =
            getTransactionViolations(transaction, violations, currentUserDetails.email ?? '', currentUserDetails.accountID, report, reportOwnerLogin, policy) ?? [];
    }

    return {transactions, violations: filteredViolations, isLoaded: reportTransactionsAndViolations !== undefined};
}

export default useTransactionsAndViolationsForReport;
