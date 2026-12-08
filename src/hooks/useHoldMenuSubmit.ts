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

type UseHoldMenuSubmitParams = {
    moneyRequestReport: OnyxEntry<OnyxTypes.Report>;
    chatReport: OnyxEntry<OnyxTypes.Report>;
    requestType?: ActionHandledType;
    paymentType?: PaymentMethodType;
    paymentMethod?: PaymentMethod;
    methodID?: number;
    /** Starts hiding the menu. The returned promise settles once it has hidden, and nothing runs before that, so a modal the action opens can't stack on top of the menu */
    onClose: () => Promise<void> | void;
    onConfirm?: (full: boolean) => void;
};

function useHoldMenuSubmit({moneyRequestReport, chatReport, requestType, paymentType, paymentMethod, methodID, onClose, onConfirm}: UseHoldMenuSubmitParams) {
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

    const payOrApproveReport = async (full: boolean) => {
        const menuHidden = onClose();
        if (isDelegateAccessRestricted) {
            await menuHidden;
            showDelegateNoAccessModal();
            return;
        }
        if (isAccountLocked) {
            await menuHidden;
            showLockedAccountModal();
            return;
        }

        const animationCallback = () => onConfirm?.(full);

        // moneyRequestReport/chatReport can be lightweight versions of the report (the report list drops fields
        // like the last message text/time so it doesn't re-render on every new message). The pay/approve actions
        // restore the report on failure by merging it back in. We read the full reports once the menu has hidden,
        // so a message that arrived meanwhile isn't rolled back if the payment or approval fails.
        const getFullReports = () =>
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live, not the Search snapshot: the pay/approve failure data merges these reports back into live Onyx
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
            await menuHidden;
            const [fullMoneyRequestReport] = await getFullReports();
            const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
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
                    isTrackIntentUser,
                    allTransactionViolations: transactionViolations,
                    isChatReportArchived,
                });
            }, full);
        } else if (paymentMethod === CONST.PAYMENT_METHODS.ABA) {
            await menuHidden;
            if (moneyRequestReport?.reportID) {
                const [fullMoneyRequestReport] = await getFullReports();
                payReportsViaABA([fullMoneyRequestReport ?? moneyRequestReport], policy, {shouldReimburseHeldTransactions: full, onPaid: animationCallback});
            }
        } else if (chatReport && paymentType) {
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
            await menuHidden;
            const [fullMoneyRequestReport, fullChatReport] = await getFullReports();
            const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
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
                isTrackIntentUser,
                conciergeChat,
                rules,
                isChatIOUReportArchived: isChatReportArchived,
            });
        }
    };

    return {onSubmit: payOrApproveReport, isApprove};
}

export default useHoldMenuSubmit;
export type {ActionHandledType};
