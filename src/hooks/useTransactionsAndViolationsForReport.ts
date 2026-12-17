import {getTransactionViolations} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {TransactionViolations} from '@src/types/onyx';
import type {ReportTransactionsAndViolations, ReportTransactionsAndViolationsDerivedValue} from '@src/types/onyx/DerivedValues';

import {loginSelector} from '@selectors/PersonalDetails';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';
import {usePersonalDetail} from './usePersonalDetails';

const DEFAULT_RETURN_VALUE: ReportTransactionsAndViolations = {transactions: {}, violations: {}};

function useTransactionsAndViolationsForReport(reportID?: string) {
    const reportTransactionsAndViolationsSelector = (allReportsTransactionsAndViolations: ReportTransactionsAndViolationsDerivedValue | undefined) => {
        if (allReportsTransactionsAndViolations === undefined) {
            return undefined;
        }
        return reportID ? (allReportsTransactionsAndViolations[reportID] ?? DEFAULT_RETURN_VALUE) : DEFAULT_RETURN_VALUE;
    };
    const [reportTransactionsAndViolations] = useOnyx(ONYXKEYS.DERIVED.REPORT_TRANSACTIONS_AND_VIOLATIONS, {selector: reportTransactionsAndViolationsSelector});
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
