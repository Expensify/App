/**
 * Returns the confirm-approval handler for the report-preview Approve button, handling delegate-access and
 * locked-account restrictions and the approveMoneyRequest call. The partial/full choice for reports with held expenses is
 * surfaced up front by `ExpenseHeaderApprovalButton`, so it arrives here as the `full` flag.
 */
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';

import useConfirmApproveReportViolations from '@hooks/useConfirmApproveReportViolations';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';

import {hasHeldExpensesFromTransactions} from '@libs/ReportUtils';
import {filterRulesForPolicy} from '@libs/RuleUtils';

import {approveMoneyRequest} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';

import type useReportPreviewActionButtonData from './useReportPreviewActionButtonData';

import {useReportPreviewActions, useReportPreviewActionState} from './MoneyRequestReportPreviewContext';

function useConfirmApproveReportAction(actionButtonData: ReturnType<typeof useReportPreviewActionButtonData>, transactions: Transaction[], hasViolations: boolean) {
    const currentUserDetails = useCurrentUserPersonalDetails();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {isBetaEnabled} = usePermissions();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {startApprovedAnimation} = useReportPreviewActions();
    const {isChatReportArchived} = useReportPreviewActionState();
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: (allRules) => filterRulesForPolicy(allRules, actionButtonData.iouReport?.policyID)});
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);

    const {iouReport, policy, ownerLogin, userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd, delegateAccountID} = actionButtonData;
    const confirmApproveReportViolations = useConfirmApproveReportViolations({report: iouReport, policy});

    return (full = true) => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
        } else if (isAccountLocked) {
            showLockedAccountModal();
        } else {
            const approveReport = () => {
                approveMoneyRequest({
                    personalDetailsByLogins: getPersonalDetailsByLogin(),
                    getCurrencyDecimals,
                    expenseReport: iouReport,
                    expenseReportTransactions: transactions,
                    expenseReportPolicy: policy,
                    rules,
                    currentUserAccountIDParam: currentUserDetails.accountID,
                    currentUserEmailParam: currentUserDetails.email ?? '',
                    hasViolations,
                    isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                    userBillingGracePeriodEnds,
                    amountOwed,
                    ownerBillingGracePeriodEnd,
                    ownerLogin,
                    full,
                    onApproved: startApprovedAnimation,
                    delegateAccountID,
                    isTrackIntentUser,
                    allTransactionViolations,
                    isChatReportArchived,
                });
            };
            // Only reports with held expenses are approved from a menu, which has to close before the modal can open.
            confirmApproveReportViolations(approveReport, full, {shouldDeferForPopoverDismiss: hasHeldExpensesFromTransactions(transactions)});
        }
    };
}

export default useConfirmApproveReportAction;
