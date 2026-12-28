import BillPaymentButton from '@components/BillPaymentButton';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
import SettlementButton from '@components/SettlementButton';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useNetwork from '@hooks/useNetwork';
import useOnyx, {getSnapshotKeyData} from '@hooks/useOnyx';
import {getParticipantsInvoiceReport} from '@hooks/useParticipantsInvoiceReport';
import {useReportPaymentContext} from '@hooks/usePaymentContext';
import usePayViaABA from '@hooks/usePayViaABA';
import usePayWithWiseQuote from '@hooks/usePayWithWiseQuote';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportIsWaitingOnBankAccount from '@hooks/useReportIsWaitingOnBankAccount';
import useReportWithTransactionsAndViolations from '@hooks/useReportWithTransactionsAndViolations';
import useThemeStyles from '@hooks/useThemeStyles';

import {payInvoice} from '@libs/actions/IOU/PayMoneyRequest';
import {getChatReportWithFallback, getSearchPayOnyxData} from '@libs/actions/Search';
import {isBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import {selectPartiallySetupBankAccount} from '@libs/PaymentUtils';
import {canIOUBePaid, getReimbursableTotal, isIndividualInvoiceRoom, isInvoiceReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import React from 'react';
import Onyx from 'react-native-onyx';

type PayActionCellProps = {
    isLoading: boolean;
    policyID: string;
    reportID: string;
    hash?: number;
    amount?: number;
    shouldDisablePointerEvents?: boolean;
    chatReport: OnyxEntry<Report>;
};

function PayActionCell({isLoading, policyID, reportID, hash, amount, shouldDisablePointerEvents, chatReport}: PayActionCellProps) {
    const styles = useThemeStyles();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const {payWithWiseQuote} = usePayWithWiseQuote();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {currentSearchKey} = useSearchQueryContext();
    const [iouReport, transactions] = useReportWithTransactionsAndViolations(reportID);
    const policy = usePolicy(policyID);
    const {payReportsViaABA, isDownloadingABAFile} = usePayViaABA();
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const invoiceReceiverPolicyID = chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined;
    const invoiceReceiverPolicy = usePolicy(invoiceReceiverPolicyID);
    const {
        currentUserLogin,
        currentUserAccountID,
        email,
        localCurrencyCode,
        isASAPSubmitBetaEnabled,
        isWiseReimbursementsBetaEnabled,
        activePolicyID,
        activePolicy,
        defaultWorkspaceName,
        chatReportPolicy,
        delegateAccountID,
    } = useReportPaymentContext({
        chatReportPolicyID: chatReport?.policyID,
    });

    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);
    const isWaitingOnBankAccount = useReportIsWaitingOnBankAccount(reportID);
    const canBePaid = canIOUBePaid(
        iouReport,
        chatReport,
        policy,
        bankAccountList,
        currentUserLogin ?? '',
        currentUserAccountID,
        transactions,
        false,
        isChatReportArchived,
        isWaitingOnBankAccount,
        invoiceReceiverPolicy,
    );
    const shouldOnlyShowElsewhere =
        !canBePaid &&
        canIOUBePaid(
            iouReport,
            chatReport,
            policy,
            bankAccountList,
            currentUserLogin ?? '',
            currentUserAccountID,
            transactions,
            true,
            isChatReportArchived,
            isWaitingOnBankAccount,
            invoiceReceiverPolicy,
        );

    const {currency} = iouReport ?? {};

    const runPayment = async ({paymentType: type, payAsBusiness, methodID, paymentMethod}: PaymentActionParams) => {
        if (!type || !reportID || !hash || !amount) {
            Log.info('[SearchPay] Dropping row pay: missing required data', false, {
                hasPaymentType: !!type,
                reportID,
                hasHash: !!hash,
                hasAmount: !!amount,
            });
            return;
        }

        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (type === CONST.IOU.PAYMENT_TYPE.VBBA && selectPartiallySetupBankAccount({accountData: methodID ? bankAccountList?.[methodID]?.accountData : undefined, methodID, policy})) {
            return;
        }

        const additionalOnyxData = getSearchPayOnyxData(hash, reportID);

        const readPaymentInputs = async () => {
            const [conciergeReportID, rules, introSelected, onboarding, userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd] = await Onyx.multiGet([
                ONYXKEYS.CONCIERGE_REPORT_ID,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.NVP_ONBOARDING,
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ]);
            const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
            return {
                conciergeChat,
                rules,
                introSelected,
                userBillingGracePeriodEnds,
                amountOwed,
                ownerBillingGracePeriodEnd,
                isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                isSelfTourViewed: hasSeenTourSelector(onboarding),
            };
        };

        if (isInvoiceReport(iouReport)) {
            // Invoice payments rely on the invoice room data, so they can't proceed without the chat report.
            if (!chatReport) {
                Log.info('[SearchPay] Dropping invoice row pay: chat report is not loaded', false, {reportID});
                return;
            }
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live, not the Search snapshot the old useOnyx read outside to-do lists: payInvoice builds optimistic data against live keys, so the invoice room lookup tries live reports and name-value pairs first and the snapshot only when live has no match
            const [allReports, reportNameValuePairs] = await Onyx.multiGet([ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]);
            const receiverPolicyID = invoiceReceiverPolicyID ?? chatReport?.policyID;
            let existingB2BInvoiceReport = getParticipantsInvoiceReport(allReports, reportNameValuePairs, activePolicyID, CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, receiverPolicyID);
            const snapshot = !existingB2BInvoiceReport && hash !== undefined ? await Onyx.get(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`) : undefined;
            if (snapshot) {
                existingB2BInvoiceReport = getParticipantsInvoiceReport(
                    getSnapshotKeyData<typeof ONYXKEYS.COLLECTION.REPORT, OnyxCollection<Report>>(snapshot, ONYXKEYS.COLLECTION.REPORT),
                    getSnapshotKeyData<typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, OnyxCollection<ReportNameValuePairs>>(snapshot, ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS),
                    activePolicyID,
                    CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                    receiverPolicyID,
                );
            }

            // getPayMoneyRequestParams resolves the chat report from `chatReport` but swaps to `existingB2BInvoiceReport`
            // when paying an individual invoice room as a business. `payAsBusiness` is only known at click time, so pick
            // the right report's actions here in the function scope.
            const shouldUseB2BInvoiceReport = !!payAsBusiness && !!existingB2BInvoiceReport && isIndividualInvoiceRoom(chatReport);
            const chatReportActionsID = getNonEmptyStringOnyxID(shouldUseB2BInvoiceReport ? existingB2BInvoiceReport?.reportID : chatReport?.reportID);
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live, not the Search snapshot the old useOnyx read outside to-do lists: the payment updates the report preview in live report actions, so it must find it there
            const chatReportActions = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportActionsID}`);

            const {conciergeChat, rules, introSelected, isTrackIntentUser, isSelfTourViewed} = await readPaymentInputs();
            payInvoice({
                bankAccountList,
                isASAPSubmitBetaEnabled,
                getCurrencyDecimals,
                paymentMethodType: type,
                chatReport,
                invoiceReport: iouReport,
                invoiceReportTransactions: transactions,
                introSelected,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: email ?? '',
                currentUserLocalCurrency: localCurrencyCode ?? CONST.CURRENCY.USD,
                payAsBusiness,
                existingB2BInvoiceReport,
                methodID,
                paymentMethod,
                activePolicy,
                conciergeChat,
                isSelfTourViewed,
                defaultWorkspaceName,
                additionalOnyxData,
                chatReportActions,
                delegateAccountID,
                isTrackIntentUser,
                rules,
                isChatIOUReportArchived: isChatReportArchived,
            });
            return;
        }

        if (paymentMethod === CONST.PAYMENT_METHODS.ABA) {
            payReportsViaABA([{reportID, ownerAccountID: iouReport?.ownerAccountID}], policy);
            return;
        }

        // The chat report is only needed for optimistic chat updates, so when it isn't loaded, pay with a fallback
        // built from the known IDs and let the server fill in the chat data.
        const fallbackChatReportID = iouReport?.chatReportID ?? iouReport?.parentReportID;
        const fallbackPolicyID = iouReport?.policyID ?? policyID;
        const {chatReport: chatReportForPayment, isFallbackChatReport} = getChatReportWithFallback(chatReport, fallbackChatReportID, fallbackPolicyID);
        if (!chatReportForPayment) {
            Log.info('[SearchPay] Dropping row pay: chat report is not loaded and no chatReportID is available', false, {reportID});
            return;
        }

        const {conciergeChat, rules, introSelected, userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd, isTrackIntentUser, isSelfTourViewed} = await readPaymentInputs();
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live, not the Search snapshot the old useOnyx read outside to-do lists: the payment updates the report preview in live report actions, so it must find it there
        const chatReportActions = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(chatReport?.reportID)}`);
        payWithWiseQuote({
            bankAccountList,
            isASAPSubmitBetaEnabled,
            getCurrencyDecimals,
            paymentType: type,
            chatReport: chatReportForPayment,
            isFallbackChatReport,
            iouReport,
            iouReportTransactions: transactions,
            introSelected,
            currentUserAccountID,
            currentUserLogin: currentUserLogin ?? '',
            activePolicy,
            policy,
            chatReportPolicy,
            isSelfTourViewed,
            userBillingGracePeriodEnds,
            amountOwed,
            ownerBillingGracePeriodEnd,
            methodID: type === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
            isWiseReimbursementsBetaEnabled,
            additionalOnyxData,
            chatReportActions,
            delegateAccountID,
            isTrackIntentUser,
            conciergeChat,
            rules,
            isChatIOUReportArchived: isChatReportArchived,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        });
    };

    // A bill has no parent chat, so it pays with BillPaymentButton instead of SettlementButton.
    if (isBillReport(iouReport)) {
        return (
            <BillPaymentButton
                report={iouReport}
                size={CONST.BUTTON_SIZE.SMALL}
                style={[styles.w100, shouldDisablePointerEvents && styles.pointerEventsNone]}
                wrapperStyle={[styles.w100]}
                isDisabled={isOffline || shouldDisablePointerEvents}
                stayNormalOnDisable={shouldDisablePointerEvents}
                getAdditionalOnyxData={hash === undefined ? undefined : () => getSearchPayOnyxData(hash, reportID, currentSearchKey)}
            />
        );
    }

    return (
        <SearchScopeProvider isOnSearch={false}>
            <SettlementButton
                shouldUseShortForm
                size={CONST.BUTTON_SIZE.SMALL}
                currency={currency}
                formattedAmount={convertToDisplayString(Math.abs(getReimbursableTotal(iouReport)), currency)}
                policyID={policyID || iouReport?.policyID}
                iouReport={iouReport}
                chatReportID={iouReport?.chatReportID}
                enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
                onPress={runPayment}
                style={[styles.w100, shouldDisablePointerEvents && styles.pointerEventsNone]}
                wrapperStyle={[styles.w100]}
                shouldShowPersonalBankAccountOption={!policyID && !iouReport?.policyID}
                isDisabled={isOffline || shouldDisablePointerEvents}
                stayNormalOnDisable={shouldDisablePointerEvents}
                isLoading={isLoading || isDownloadingABAFile}
                onlyShowPayElsewhere={shouldOnlyShowElsewhere}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.ACTION_CELL_ACTION.PAY}
            />
        </SearchScopeProvider>
    );
}

export default PayActionCell;
