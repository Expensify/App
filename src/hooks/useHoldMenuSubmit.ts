import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {PaymentMethod} from '@components/KYCWall/types';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';

import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {hasViolations as hasViolationsReportUtils} from '@libs/ReportUtils';

import {approveMoneyRequest} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {OnyxEntry} from 'react-native-onyx';

import {delegateEmailSelector} from '@selectors/Account';
import {hasSeenTourSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import Onyx from 'react-native-onyx';

import useConfirmApproveReportViolations from './useConfirmApproveReportViolations';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useOnyx from './useOnyx';
import usePayChatReportActions from './usePayChatReportActions';
import usePayViaABA from './usePayViaABA';
import usePayWithWiseQuote from './usePayWithWiseQuote';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import {usePersonalDetail} from './usePersonalDetails';
import usePolicy from './usePolicy';
import useReportIsArchived from './useReportIsArchived';
import useReportTransactions from './useReportTransactions';

type ActionHandledType = DeepValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE.PAY | typeof CONST.IOU.REPORT_ACTION_TYPE.APPROVE>;

/** Pays or approves the report, or shows why the user can't */
type RunPayOrApprove = () => void | Promise<void>;

type UseHoldMenuSubmitParams = {
    moneyRequestReport: OnyxEntry<OnyxTypes.Report>;
    chatReport: OnyxEntry<OnyxTypes.Report>;
    requestType?: ActionHandledType;
    paymentType?: PaymentMethodType;
    paymentMethod?: PaymentMethod;
    methodID?: number;
    onConfirm?: (full: boolean) => void;
};

function useHoldMenuSubmit({moneyRequestReport, chatReport, requestType, paymentType, paymentMethod, methodID, onConfirm}: UseHoldMenuSubmitParams) {
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const activePolicy = usePolicy(activePolicyID);
    const policy = usePolicy(moneyRequestReport?.policyID);
    const chatReportPolicy = usePolicy(chatReport?.policyID);
    const moneyRequestReportTransactions = useReportTransactions(moneyRequestReport?.reportID);
    const getChatReportActions = usePayChatReportActions(chatReport, undefined);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [ownerLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);
    const {isBetaEnabled} = usePermissions();
    const {payWithWiseQuote} = usePayWithWiseQuote();
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const currentUserDetails = useCurrentUserPersonalDetails();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const delegateAccountID = useDelegateAccountID();
    const isChatReportArchived = useReportIsArchived(chatReport?.reportID ?? moneyRequestReport?.chatReportID);
    const {payReportsViaABA} = usePayViaABA();
    const hasViolations = hasViolationsReportUtils(moneyRequestReport?.reportID, transactionViolations, currentUserDetails.accountID, currentUserDetails.email ?? '');

    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();

    const isApprove = requestType === CONST.IOU.REPORT_ACTION_TYPE.APPROVE;
    const confirmApproveReportViolations = useConfirmApproveReportViolations({
        report: moneyRequestReport,
        policy,
        transactions: moneyRequestReportTransactions,
        violationsCollection: transactionViolations,
    });

    /** Reads Onyx at the press and returns the payment or approval, which the hold menu runs once it has hidden */
    const payOrApproveReport = async (full: boolean): Promise<RunPayOrApprove> => {
        if (isDelegateAccessRestricted) {
            return showDelegateNoAccessModal;
        }
        if (isAccountLocked) {
            return showLockedAccountModal;
        }

        const animationCallback = () => onConfirm?.(full);

        // moneyRequestReport/chatReport can be lightweight versions of the report (the report list drops fields
        // like the last message text/time so it doesn't re-render on every new message). The pay/approve actions
        // restore the report on failure by merging it back in. We read the full reports once the menu has hidden,
        // so a message that arrived meanwhile isn't rolled back if the payment or approval fails.
        const getFullReports = () =>
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getReportOrDraftReport, which read live reports through a module-level Onyx.connect
            Onyx.multiGet([`${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReport?.reportID}`, `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`]);

        if (isApprove) {
            const [userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd, rules, introSelected, account] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.ACCOUNT,
            ]);
            return async () => {
                const [fullMoneyRequestReport] = await getFullReports();
                confirmApproveReportViolations(() => {
                    approveMoneyRequest({
                        personalDetailsByLogins: getPersonalDetailsByLogin(),
                        getCurrencyDecimals,
                        expenseReport: fullMoneyRequestReport ?? moneyRequestReport,
                        expenseReportTransactions: moneyRequestReportTransactions,
                        rules,
                        currentUserAccountIDParam: currentUserDetails.accountID,
                        currentUserEmailParam: currentUserDetails.email ?? '',
                        hasViolations,
                        isASAPSubmitBetaEnabled,
                        userBillingGracePeriodEnds,
                        amountOwed,
                        ownerBillingGracePeriodEnd,
                        ownerLogin,
                        full,
                        onApproved: animationCallback,
                        expenseReportPolicy: policy,
                        delegateEmail: delegateEmailSelector(account),
                        delegateAccountID,
                        isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
                        allTransactionViolations: transactionViolations,
                        isChatReportArchived,
                    });
                }, full);
            };
        }
        if (paymentMethod === CONST.PAYMENT_METHODS.ABA) {
            if (!moneyRequestReport?.reportID) {
                return () => {};
            }
            return async () => {
                const [fullMoneyRequestReport] = await getFullReports();
                payReportsViaABA([fullMoneyRequestReport ?? moneyRequestReport], policy, {shouldReimburseHeldTransactions: full, onPaid: animationCallback});
            };
        }
        if (!chatReport || !paymentType) {
            return () => {};
        }
        const [bankAccountList, userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd, rules, introSelected, onboarding, conciergeChat] = await Onyx.multiGet([
            ONYXKEYS.BANK_ACCOUNT_LIST,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
        ]);
        return async () => {
            const [fullMoneyRequestReport, fullChatReport] = await getFullReports();
            payWithWiseQuote({
                bankAccountList,
                isASAPSubmitBetaEnabled,
                getCurrencyDecimals,
                paymentType,
                chatReport: fullChatReport ?? chatReport,
                iouReport: fullMoneyRequestReport ?? moneyRequestReport,
                iouReportTransactions: moneyRequestReportTransactions,
                introSelected,
                currentUserAccountID: currentUserDetails.accountID,
                currentUserLogin: currentUserDetails.login ?? '',
                full,
                activePolicy,
                policy,
                chatReportPolicy,
                isSelfTourViewed: hasSeenTourSelector(onboarding),
                userBillingGracePeriodEnds,
                amountOwed,
                ownerBillingGracePeriodEnd,
                methodID,
                isWiseReimbursementsBetaEnabled: isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS),
                onPaid: animationCallback,
                chatReportActions: getChatReportActions(false),
                delegateAccountID,
                isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
                conciergeChat,
                rules,
                isChatIOUReportArchived: isChatReportArchived,
            });
        };
    };

    return {onSubmit: payOrApproveReport, isApprove};
}

export default useHoldMenuSubmit;
export type {ActionHandledType, RunPayOrApprove};
