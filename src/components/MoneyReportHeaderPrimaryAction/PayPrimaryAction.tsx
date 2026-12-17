import BillPaymentButton from '@components/BillPaymentButton';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useMoneyReportHeaderModals} from '@components/MoneyReportHeaderModalsContext';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import AnimatedSettlementButton from '@components/SettlementButton/AnimatedSettlementButton';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useParticipantsInvoiceReport from '@hooks/useParticipantsInvoiceReport';
import usePayChatReportActions from '@hooks/usePayChatReportActions';
import usePayViaABA from '@hooks/usePayViaABA';
import usePayWithWiseQuote from '@hooks/usePayWithWiseQuote';
import usePermissions from '@hooks/usePermissions';
import usePolicy from '@hooks/usePolicy';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useSearchShouldCalculateTotals from '@hooks/useSearchShouldCalculateTotals';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {generateDefaultWorkspaceName} from '@libs/actions/Policy/Policy';
import {search} from '@libs/actions/Search';
import {isBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getTotalAmountForIOUReportPreviewButton} from '@libs/MoneyRequestReportUtils';
import {getIsOffline} from '@libs/NetworkState';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {selectPartiallySetupBankAccount} from '@libs/PaymentUtils';
import {hasDynamicExternalWorkflow} from '@libs/PolicyUtils';
import {canIOUBePaid as canIOUBePaidAction, hasHeldExpensesFromTransactions as hasHeldExpensesReportUtils, hasUpdatedTotal, isInvoiceReport as isInvoiceReportUtil} from '@libs/ReportUtils';

import {payInvoice} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Transaction} from '@src/types/onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {isActionLoadingSelector} from '@selectors/ReportMetaData';
import React from 'react';
import Onyx from 'react-native-onyx';

import useTransactionThreadData from './useTransactionThreadData';

type PayPrimaryActionProps = {
    reportID: string | undefined;
    chatReportID: string | undefined;
    /** Disables the Pay button, e.g. while expenses are selected */
    isDisabled?: boolean;
};

function SettlementPayPrimaryAction({reportID, chatReportID, isDisabled}: PayPrimaryActionProps) {
    const {isBetaEnabled} = usePermissions();
    const {payWithWiseQuote} = usePayWithWiseQuote();
    const {isPaidAnimationRunning, isApprovedAnimationRunning, stopAnimation, startAnimation} = usePaymentAnimationsContext();
    const {isOffline} = useNetwork();
    const {translate} = useLocalize();
    const {accountID, email, displayName, login: currentUserLogin, localCurrencyCode} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const lastWorkspaceNumber = useLastWorkspaceNumber();

    const {moneyRequestReport, chatReport, transaction} = useTransactionThreadData(reportID, chatReportID);

    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    // The button keeps loading while an action on the report is in flight, such as a payment held until the backend answers, so it can't be paid twice
    const [isPaymentInFlight] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(moneyRequestReport?.reportID)}`, {selector: isActionLoadingSelector});

    const activePolicy = usePolicy(activePolicyID);
    const chatReportPolicy = usePolicy(chatReport?.policyID);
    const invoiceReceiverPolicyID = chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined;
    const [invoiceReceiverPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`);
    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);
    const existingB2BInvoiceReport = useParticipantsInvoiceReport(activePolicyID, CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, chatReport?.policyID);
    const getChatReportActions = usePayChatReportActions(chatReport, existingB2BInvoiceReport);
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();

    const isInvoiceReport = isInvoiceReportUtil(moneyRequestReport);

    const {transactions: reportTransactionsMap} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);
    const transactions = Object.values(reportTransactionsMap);
    const nonPendingDeleteTransactions = transactions.filter((t): t is Transaction => !!t && (isOffline || t.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE));

    const canIOUBePaid = canIOUBePaidAction(
        moneyRequestReport,
        chatReport,
        policy,
        bankAccountList,
        currentUserLogin ?? '',
        accountID,
        transaction ? [transaction] : undefined,
        false,
        isChatReportArchived,
        invoiceReceiverPolicy,
    );
    const onlyShowPayElsewhere =
        !canIOUBePaid &&
        canIOUBePaidAction(
            moneyRequestReport,
            chatReport,
            policy,
            bankAccountList,
            currentUserLogin ?? '',
            accountID,
            transaction ? [transaction] : undefined,
            true,
            isChatReportArchived,
            invoiceReceiverPolicy,
        );
    const shouldShowPayButton = isPaidAnimationRunning || canIOUBePaid || onlyShowPayElsewhere;
    const canAllowSettlement = hasUpdatedTotal(moneyRequestReport, policy);
    const totalAmount = getTotalAmountForIOUReportPreviewButton(moneyRequestReport, policy, CONST.REPORT.PRIMARY_ACTIONS.PAY, nonPendingDeleteTransactions, convertToDisplayString);
    const isAnyTransactionOnHold = hasHeldExpensesReportUtils(transactions);

    const {currentSearchQueryJSON, currentSearchKey} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const {currentSearchResults} = useSearchResultsContext();
    const shouldCalculateTotals = useSearchShouldCalculateTotals(currentSearchKey, true);

    const {openHoldMenu} = useMoneyReportHeaderModals();
    const {payReportsViaABA, isDownloadingABAFile} = usePayViaABA();

    const refreshSearch = () => {
        // Read at payment time, since the Wise quote can be confirmed after the network state changes
        if (!currentSearchQueryJSON || getIsOffline()) {
            return;
        }
        search({
            searchKey: currentSearchKey,
            shouldCalculateTotals,
            offset: 0,
            queryJSON: currentSearchQueryJSON,
            isLoading: !!currentSearchResults?.search?.isLoading,
            shouldReturnTripRooms,
        });
    };

    const runPayment = async ({paymentType: type, payAsBusiness, methodID, paymentMethod}: PaymentActionParams) => {
        if (!type || !chatReport) {
            return;
        }
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (type === CONST.IOU.PAYMENT_TYPE.VBBA && selectPartiallySetupBankAccount({accountData: methodID ? bankAccountList?.[methodID]?.accountData : undefined, methodID, policy})) {
            return;
        }

        if (isAnyTransactionOnHold) {
            openHoldMenu({
                requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: type,
                paymentMethod,
                methodID,
                onConfirm: () => startAnimation(),
            });
            return;
        }

        const [conciergeReportID, introSelected, onboarding, rules, userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd] = await Onyx.multiGet([
            ONYXKEYS.CONCIERGE_REPORT_ID,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
        ]);
        const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
        const isSelfTourViewed = hasSeenTourSelector(onboarding);
        const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);

        if (isInvoiceReport) {
            startAnimation();
            payInvoice({
                bankAccountList,
                isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                getCurrencyDecimals,
                paymentMethodType: type,
                chatReport,
                invoiceReport: moneyRequestReport,
                invoiceReportTransactions: transactions,
                introSelected,
                currentUserAccountIDParam: accountID,
                currentUserEmailParam: email ?? '',
                currentUserLocalCurrency: localCurrencyCode ?? CONST.CURRENCY.USD,
                payAsBusiness,
                existingB2BInvoiceReport,
                methodID,
                paymentMethod,
                activePolicy,
                conciergeChat,
                isSelfTourViewed,
                defaultWorkspaceName: generateDefaultWorkspaceName(email ?? '', displayName, lastWorkspaceNumber, translate),
                chatReportActions: getChatReportActions(payAsBusiness),
                delegateAccountID,
                isTrackIntentUser,
                rules,
                isChatIOUReportArchived: isChatReportArchived,
            });
            return;
        }

        if (paymentMethod === CONST.PAYMENT_METHODS.ABA) {
            if (moneyRequestReport?.reportID) {
                payReportsViaABA([moneyRequestReport], policy, {onPaid: startAnimation});
            }
            return;
        }

        payWithWiseQuote({
            bankAccountList,
            isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
            getCurrencyDecimals,
            paymentType: type,
            chatReport,
            iouReport: moneyRequestReport,
            iouReportTransactions: transactions,
            introSelected,
            currentUserAccountID: accountID,
            currentUserLogin: currentUserLogin ?? '',
            activePolicy,
            policy,
            chatReportPolicy,
            isSelfTourViewed,
            userBillingGracePeriodEnds,
            amountOwed,
            ownerBillingGracePeriodEnd,
            methodID: type === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
            isWiseReimbursementsBetaEnabled: isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS),
            onPaid: startAnimation,
            onPaymentSent: refreshSearch,
            chatReportActions: getChatReportActions(false),
            delegateAccountID,
            isTrackIntentUser,
            conciergeChat,
            rules,
            isChatIOUReportArchived: isChatReportArchived,
        });
    };

    return (
        <AnimatedSettlementButton
            sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.PAY}
            isPaidAnimationRunning={isPaidAnimationRunning}
            isApprovedAnimationRunning={isApprovedAnimationRunning}
            isDEWApproval={hasDynamicExternalWorkflow(policy)}
            reportID={moneyRequestReport?.reportID}
            onAnimationFinish={stopAnimation}
            formattedAmount={totalAmount}
            canIOUBePaid
            onlyShowPayElsewhere={onlyShowPayElsewhere}
            currency={moneyRequestReport?.currency}
            policyID={moneyRequestReport?.policyID}
            chatReportID={chatReport?.reportID}
            iouReport={moneyRequestReport}
            onPress={runPayment}
            enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
            shouldHidePaymentOptions={!shouldShowPayButton}
            isDisabled={(isOffline && !canAllowSettlement) || isDisabled}
            isLoading={(!isOffline && (!canAllowSettlement || !!isPaymentInFlight)) || isDownloadingABAFile}
        />
    );
}

function PayPrimaryAction({reportID, chatReportID, isDisabled}: PayPrimaryActionProps) {
    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

    if (isBillReport(moneyRequestReport)) {
        return (
            <BillPaymentButton
                report={moneyRequestReport}
                isDisabled={isDisabled}
            />
        );
    }

    return (
        <SettlementPayPrimaryAction
            reportID={reportID}
            chatReportID={chatReportID}
            isDisabled={isDisabled}
        />
    );
}

export default PayPrimaryAction;
