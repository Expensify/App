import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {getConnectedIntegration, hasDynamicExternalWorkflow} from '@libs/PolicyUtils';
import {hasPendingDEWSubmit} from '@libs/ReportActionsUtils';
import getReportPreviewAction from '@libs/ReportPreviewActionUtils';
import {canIOUBePaid, isExportInProgress} from '@libs/ReportUtils';
import {filterRulesForPolicy} from '@libs/RuleUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {loginSelector} from '@src/selectors/PersonalDetails';
import {reportPreviewPolicySelector} from '@src/selectors/Policy';
import type {Policy, Report, Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type {ReportPreviewActionState} from './MoneyRequestReportPreviewContext';

type UseReportPreviewActionDecisionParams = {
    iouReportID: string | undefined;
    chatReportID: string | undefined;
    iouReport: OnyxEntry<Report>;
    chatReport: OnyxEntry<Report>;
    invoiceReceiverPolicy: OnyxEntry<Policy>;
    transactions: Transaction[];
    transactionViolations: OnyxCollection<TransactionViolations>;

    /** Whether a payment of the IOU report waits for the payee to add a bank account */
    isWaitingOnBankAccount: boolean;
    isPaidAnimationRunning: boolean;
    isApprovedAnimationRunning: boolean;
    isSubmittingAnimationRunning: boolean;
};

function useReportPreviewActionDecision({
    iouReportID,
    chatReportID,
    iouReport,
    chatReport,
    invoiceReceiverPolicy,
    transactions,
    transactionViolations,
    isWaitingOnBankAccount,
    isPaidAnimationRunning,
    isApprovedAnimationRunning,
    isSubmittingAnimationRunning,
}: UseReportPreviewActionDecisionParams): ReportPreviewActionState {
    const currentUserDetails = useCurrentUserPersonalDetails();
    const isIouReportArchived = useReportIsArchived(iouReportID);
    const isChatReportArchived = useReportIsArchived(chatReportID);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${iouReport?.policyID}`, {selector: reportPreviewPolicySelector});
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [iouReportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${iouReportID}`);
    const [isExpenseReportExportInProgress] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {selector: isExportInProgress});
    const [ownerLogin] = usePersonalDetail(iouReport?.ownerAccountID, loginSelector);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: (allRules) => filterRulesForPolicy(allRules, iouReport?.policyID)});

    const isDEWPolicy = hasDynamicExternalWorkflow(policy);
    const isDEWSubmitPending = hasPendingDEWSubmit(iouReportMetadata, isDEWPolicy);
    const connectedIntegration = getConnectedIntegration(policy);

    const isIOUPayable = canIOUBePaid(
        iouReport,
        chatReport,
        policy,
        bankAccountList,
        currentUserDetails.login ?? '',
        currentUserDetails.accountID,
        transactions,
        false,
        isChatReportArchived,
        isWaitingOnBankAccount,
        invoiceReceiverPolicy,
    );
    const onlyShowPayElsewhere =
        !isIOUPayable &&
        canIOUBePaid(
            iouReport,
            chatReport,
            policy,
            bankAccountList,
            currentUserDetails.login ?? '',
            currentUserDetails.accountID,
            transactions,
            true,
            isChatReportArchived,
            isWaitingOnBankAccount,
            invoiceReceiverPolicy,
        );
    const shouldShowPayButton = isPaidAnimationRunning || isIOUPayable || onlyShowPayElsewhere;

    const reportPreviewAction = getReportPreviewAction({
        isReportArchived: isIouReportArchived || isChatReportArchived,
        currentUserAccountID: currentUserDetails.accountID,
        currentUserLogin: currentUserDetails.login ?? '',
        report: iouReport,
        policy,
        transactions,
        bankAccountList,
        invoiceReceiverPolicy,
        isPaidAnimationRunning,
        isApprovedAnimationRunning,
        isSubmittingAnimationRunning,
        isDEWSubmitPending,
        violationsData: transactionViolations,
        reportMetadata: iouReportMetadata,
        isExportInProgress: isExpenseReportExportInProgress,
        ownerLogin,
        rules,
        isWaitingOnBankAccount,
    });

    return {reportPreviewAction, canIOUBePaid: isIOUPayable, onlyShowPayElsewhere, shouldShowPayButton, connectedIntegration, isChatReportArchived};
}

export default useReportPreviewActionDecision;
