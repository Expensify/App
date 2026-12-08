import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';

import useConfirmApproveReportViolations from '@hooks/useConfirmApproveReportViolations';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportApprovalWarningData from '@hooks/useReportApprovalWarningData';

import {isBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isSubmitPolicy} from '@libs/PolicyUtils';
import {hasHeldExpensesFromTransactions as hasHeldExpensesReportUtils, hasViolations as hasViolationsReportUtils} from '@libs/ReportUtils';

import {approveMoneyRequest} from '@userActions/IOU/ReportWorkflow';
import type AdditionalPayOnyxData from '@userActions/IOU/types/AdditionalPayOnyxData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {delegateEmailSelector} from '@selectors/Account';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import {autoReportedRejectedExpenseViolationsSelector} from '@selectors/TransactionViolations';
// eslint-disable-next-line no-restricted-imports -- Violations must be live, not from the Search snapshot.
import Onyx, {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

type UseConfirmApprovalOptions = {
    getAdditionalOnyxData?: () => AdditionalPayOnyxData;
    fallbackReport?: OnyxEntry<Report>;
    fallbackPolicy?: OnyxEntry<Policy>;
    fallbackTransactions?: Transaction[];
    /** Search warnings used only when no live violation entry is available. */
    fallbackViolations?: OnyxCollection<TransactionViolations>;
};

function useConfirmApproval(
    reportID: string | undefined,
    startApprovedAnimation: () => void,
    isChatReportArchived: boolean,
    {getAdditionalOnyxData, fallbackReport, fallbackPolicy, fallbackTransactions, fallbackViolations}: UseConfirmApprovalOptions = {},
) {
    const {accountID, email} = useCurrentUserPersonalDetails();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {isBetaEnabled} = usePermissions();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();

    const [liveReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const moneyRequestReport = liveReport ?? fallbackReport;
    const [livePolicy] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const policy = livePolicy ?? fallbackPolicy;
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [delegateEmail] = useOnyx(ONYXKEYS.ACCOUNT, {selector: delegateEmailSelector});
    const delegateAccountID = useDelegateAccountID();
    const [ownerLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);
    const {transactions, violations: warningViolations, liveViolations: transactionViolations} = useReportApprovalWarningData(reportID, fallbackTransactions, fallbackViolations);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const hasViolations = hasViolationsReportUtils(moneyRequestReport?.reportID, transactionViolations, accountID, email ?? '', undefined, transactions);
    const isAnyTransactionOnHold = hasHeldExpensesReportUtils(transactions);
    const confirmApproveReportViolations = useConfirmApproveReportViolations({
        report: moneyRequestReport,
        policy,
        transactions,
        violationsCollection: warningViolations,
    });

    // The approved animation keeps Pay as the primary action until AnimatedSettlementButton ends it. Bills don't show
    // Pay, so nothing would end the animation on a bill.
    const shouldAnimateApproval = !isBillReport(moneyRequestReport);

    const onApprove = (full: boolean) => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        confirmApproveReportViolations(() => {
            if (shouldAnimateApproval && !isSubmitPolicy(policy)) {
                startApprovedAnimation();
            }
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live: replaces a useOnyx read of this key that never went through the snapshot redirection
            Onyx.get(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS).then((allViolations) => {
                // Approving also recomputes the chat's hasOutstandingChildRequest, which checks sibling reports' transactions for auto-reported rejected expenses.
                const autoReportedRejectedExpenseViolations = autoReportedRejectedExpenseViolationsSelector(allViolations);
                approveMoneyRequest({
                    personalDetailsByLogins: getPersonalDetailsByLogin(),
                    getCurrencyDecimals,
                    expenseReport: moneyRequestReport,
                    expenseReportTransactions: transactions,
                    expenseReportPolicy: policy,
                    rules,
                    currentUserAccountIDParam: accountID,
                    currentUserEmailParam: email ?? '',
                    hasViolations,
                    isASAPSubmitBetaEnabled,
                    userBillingGracePeriodEnds,
                    amountOwed,
                    ownerBillingGracePeriodEnd,
                    ownerLogin,
                    full,
                    onApproved: shouldAnimateApproval ? startApprovedAnimation : undefined,
                    delegateEmail,
                    delegateAccountID,
                    isTrackIntentUser,
                    allTransactionViolations: {...autoReportedRejectedExpenseViolations, ...transactionViolations},
                    additionalOnyxData: getAdditionalOnyxData?.(),
                    isChatReportArchived,
                });
            });
        }, full);
    };

    // When there are held expenses the partial/full choice is surfaced up front via the settlement button's approve
    // submenu, so this always approves the full report (used for the non-held case and as a safe fallback).
    const confirmApproval = () => onApprove(true);

    // The report and transactions are returned so callers render the approve options from the same data that gets approved.
    return {confirmApproval, onApprove, isAnyTransactionOnHold, moneyRequestReport, transactions};
}

export default useConfirmApproval;
