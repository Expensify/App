import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import ExpenseHeaderApprovalButton from '@components/ExpenseHeaderApprovalButton';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailsByLogin from '@hooks/usePersonalDetailsByLogin';
import usePolicy from '@hooks/usePolicy';
import usePolicyApprovalRules from '@hooks/usePolicyApprovalRules';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {canIOUBePaid as canIOUBePaidAction, getNextApproverAccountID, hasHeldExpensesFromTransactions as hasHeldExpensesReportUtils, isReportOwner} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isActionLoadingSelector} from '@selectors/ReportMetaData';
import React from 'react';

import useConfirmApproval from './useConfirmApproval';

type ApprovePrimaryActionProps = {
    reportID: string | undefined;
    chatReportID: string | undefined;
    /** Disables the Approve button, e.g. while expenses are selected */
    isDisabled?: boolean;
};

function ApprovePrimaryAction({reportID, chatReportID, isDisabled}: ApprovePrimaryActionProps) {
    const {startApprovedAnimation} = usePaymentAnimationsContext();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserDetails.accountID;
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();

    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const activePolicy = usePolicy(activePolicyID);
    const [iouReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [expenseReportPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(iouReport?.policyID)}`);
    const policyApprovalRules = usePolicyApprovalRules(iouReport?.policyID);
    const personalDetailsByLogins = usePersonalDetailsByLogin();

    // While the hold is being removed the amounts still leave out the held expenses, so the button waits for it to finish
    const {isOffline} = useNetwork();
    const [isActionLoading] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(reportID)}`, {selector: isActionLoadingSelector});

    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);
    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);
    const [invoiceReceiverPolicy] = useOnyx(
        `${ONYXKEYS.COLLECTION.POLICY}${iouReport?.invoiceReceiver && 'policyID' in iouReport.invoiceReceiver ? iouReport.invoiceReceiver.policyID : ''}`,
    );

    const nextApproverAccountID = getNextApproverAccountID(iouReport, policyApprovalRules, personalDetailsByLogins);
    const isSubmitterSameAsNextApprover = isReportOwner(iouReport) && (nextApproverAccountID === iouReport?.ownerAccountID || iouReport?.managerID === iouReport?.ownerAccountID);
    const isBlockSubmitDueToPreventSelfApproval = isSubmitterSameAsNextApprover && expenseReportPolicy?.preventSelfApproval;

    const {transactions: reportTransactions} = useTransactionsAndViolationsForReport(reportID);
    const transactions = Object.values(reportTransactions);
    const isAnyTransactionOnHold = hasHeldExpensesReportUtils(transactions);
    const canIOUBePaid = canIOUBePaidAction(
        iouReport,
        chatReport,
        activePolicy,
        bankAccountList,
        currentUserDetails.login ?? '',
        currentUserAccountID,
        transactions,
        false,
        isChatReportArchived,
        invoiceReceiverPolicy,
    );
    const onlyShowPayElsewhere =
        !canIOUBePaid &&
        canIOUBePaidAction(
            iouReport,
            chatReport,
            activePolicy,
            bankAccountList,
            currentUserDetails.login ?? '',
            currentUserAccountID,
            transactions,
            true,
            isChatReportArchived,
            invoiceReceiverPolicy,
        );
    const shouldShowPayButton = canIOUBePaid || onlyShowPayElsewhere;

    const {approveExpenseReport} = useConfirmApproval(reportID, startApprovedAnimation, isChatReportArchived);

    return (
        <ExpenseHeaderApprovalButton
            sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.APPROVE}
            isAnyTransactionOnHold={isAnyTransactionOnHold}
            isDelegateAccessRestricted={isDelegateAccessRestricted}
            onApprove={approveExpenseReport}
            shouldPassMenuHidden
            anchorAlignment={{
                horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
            }}
            moneyRequestReport={iouReport}
            transactions={transactions}
            shouldShowPayButton={shouldShowPayButton}
            isDisabled={!!isBlockSubmitDueToPreventSelfApproval || isDisabled}
            isLoading={!isOffline && !!isActionLoading}
        />
    );
}

export default ApprovePrimaryAction;
