/** Detects the current user's rejected expenses without counting expenses visible only as an approver. */
import getSelectedTransactionOwnerAccountID from '@libs/getSelectedTransactionOwnerAccountID';
import {hasReportBeenRejectedToSubmitter, isCurrentUserSubmitter} from '@libs/ReportUtils';
import {isExpenseUnreported} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Report, Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {accountIDSelector, emailSelector} from '@selectors/Session';
// Suggested-search visibility must use live data, not the currently displayed search snapshot.
// eslint-disable-next-line no-restricted-imports
import {useOnyx} from 'react-native-onyx';

import useNonPersonalAndWorkspaceCardList from './useNonPersonalAndWorkspaceCardList';

type RejectedTransactionsLocation = {
    hasUnreportedRejectedTransaction: boolean;
    reportIDs: string[];
};

const noExpenseDataSelector = (): undefined => undefined;

// Approvers also retain violations for expenses they rejected, including expenses moved out of a report.
const getRejectedTransactionIDs = (allTransactionViolations: OnyxCollection<TransactionViolations>, currentUserEmail: string | undefined): string[] =>
    Object.entries(allTransactionViolations ?? {})
        .filter(([, transactionViolations]) =>
            transactionViolations?.some(
                (violation) => violation.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE && (!currentUserEmail || violation.data?.rejectedBy !== currentUserEmail),
            ),
        )
        .map(([key]) => key.replace(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, ''));

// Violations have no submitter, so join rejected transactions to their reports to check ownership.
const getRejectedTransactionsLocation = (
    allTransactions: OnyxCollection<Transaction>,
    rejectedTransactionIDs: string[],
    currentUserAccountID: number | undefined,
    cardList: OnyxEntry<CardList>,
    nonPersonalAndWorkspaceCards: OnyxEntry<CardList>,
): RejectedTransactionsLocation => {
    const location: RejectedTransactionsLocation = {hasUnreportedRejectedTransaction: false, reportIDs: []};
    for (const transactionID of rejectedTransactionIDs) {
        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (!transaction) {
            continue;
        }
        // Rejection on an instantly submitted report moves the expense back to the owner's unreported expenses.
        if (!transaction.reportID || isExpenseUnreported(transaction)) {
            // Admins can see members' unreported card expenses, which belong to the cardholder.
            const ownerAccountID = getSelectedTransactionOwnerAccountID(
                transactionID,
                {reportID: transaction.reportID, transaction},
                {cardList, nonPersonalAndWorkspaceCards, allReports: undefined},
            );
            if (ownerAccountID === undefined || ownerAccountID === currentUserAccountID) {
                location.hasUnreportedRejectedTransaction = true;
            }
            continue;
        }
        location.reportIDs.push(transaction.reportID);
    }
    return location;
};

// Whole-report rejections do not add per-transaction violations.
const hasOwnRejectedReportSelector =
    (currentUserAccountID: number | undefined, rejectedTransactionReportIDs: string[], shouldWatch: boolean) =>
    (allReports: OnyxCollection<Report>): boolean => {
        if (!shouldWatch || !currentUserAccountID) {
            return false;
        }

        const rejectedReportIDs = new Set(rejectedTransactionReportIDs);
        return Object.values(allReports ?? {}).some(
            (report) => isCurrentUserSubmitter(report, currentUserAccountID) && (hasReportBeenRejectedToSubmitter(report) || (!!report?.reportID && rejectedReportIDs.has(report.reportID))),
        );
    };

function useHasRejectedExpense(shouldWatch = true): boolean {
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [email] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    // The ownership join needs IDs from both collections. Raw reads avoid deep-comparing intermediate ID arrays.
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {selector: shouldWatch ? undefined : noExpenseDataSelector});
    const [transactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {selector: shouldWatch ? undefined : noExpenseDataSelector});
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST, {selector: shouldWatch ? undefined : noExpenseDataSelector});
    const nonPersonalAndWorkspaceCards = useNonPersonalAndWorkspaceCardList((cards): CardList | undefined => (shouldWatch ? cards : undefined));
    const rejectedTransactionIDs = shouldWatch ? getRejectedTransactionIDs(transactionViolations, email) : [];
    const rejectedTransactionsLocation = getRejectedTransactionsLocation(transactions, rejectedTransactionIDs, accountID, cardList, nonPersonalAndWorkspaceCards);
    const [hasOwnRejectedReport = false] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: hasOwnRejectedReportSelector(accountID, rejectedTransactionsLocation.reportIDs, shouldWatch),
    });

    return !!accountID && (rejectedTransactionsLocation.hasUnreportedRejectedTransaction || hasOwnRejectedReport);
}

export default useHasRejectedExpense;
