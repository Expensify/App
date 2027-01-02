import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import ExpenseHeaderApprovalButton from '@components/ExpenseHeaderApprovalButton';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useReportTransactionViolations from '@hooks/useReportTransactionViolations';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {hasViolations as hasViolationsReportUtils, hasHeldExpensesFromTransactions as hasHeldExpensesReportUtils} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isActionLoadingSelector} from '@selectors/ReportMetaData';
import React from 'react';

import {useReportPreviewActionState, useReportPreviewData} from './MoneyRequestReportPreviewContext';
import useConfirmApproveReportAction from './useConfirmApproveReportAction';
import useReportPreviewActionButtonData from './useReportPreviewActionButtonData';

function ApproveActionButton() {
    const currentUserDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserDetails.accountID;
    const currentUserEmail = currentUserDetails.email ?? '';
    const {shouldShowPayButton, reportPreviewAction} = useReportPreviewActionState();

    const {iouReportID} = useReportPreviewData();

    // While the hold is being removed the amounts still leave out the held expenses, so the button waits for it to finish
    const {isOffline} = useNetwork();
    const [isActionLoading] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(iouReportID)}`, {selector: isActionLoadingSelector});

    const actionButtonData = useReportPreviewActionButtonData(iouReportID);
    const {iouReport} = actionButtonData;
    const reportTransactions = useReportTransactionsCollection(iouReport?.reportID);
    const transactions = Object.values(reportTransactions);
    const isAnyTransactionOnHold = hasHeldExpensesReportUtils(transactions);
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();

    const [transactionViolations] = useReportTransactionViolations(transactions);
    const hasViolations = hasViolationsReportUtils(iouReport?.reportID, transactionViolations, currentUserAccountID, currentUserEmail, undefined, transactions);

    const confirmApproval = useConfirmApproveReportAction(actionButtonData, transactions, hasViolations);

    return (
        <ExpenseHeaderApprovalButton
            isSecondary={reportPreviewAction === CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE_WITH_VIOLATIONS}
            isAnyTransactionOnHold={isAnyTransactionOnHold}
            isDelegateAccessRestricted={isDelegateAccessRestricted}
            onApprove={confirmApproval}
            anchorAlignment={{
                horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
            }}
            moneyRequestReport={iouReport}
            transactions={transactions}
            shouldShowPayButton={shouldShowPayButton}
            isLoading={!isOffline && !!isActionLoading}
        />
    );
}

export default ApproveActionButton;
