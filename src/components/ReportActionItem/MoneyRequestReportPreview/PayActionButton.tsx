import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {PaymentMethod} from '@components/KYCWall/types';
import AnimatedSettlementButton from '@components/SettlementButton/AnimatedSettlementButton';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useHoldMenuModal from '@hooks/useHoldMenuModal';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useParticipantsInvoiceReport from '@hooks/useParticipantsInvoiceReport';
import usePayChatReportActions from '@hooks/usePayChatReportActions';
import usePayViaABA from '@hooks/usePayViaABA';
import usePayWithWiseQuote from '@hooks/usePayWithWiseQuote';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';

import {generateDefaultWorkspaceName} from '@libs/actions/Policy/Policy';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getHoldMenuAmounts from '@libs/HoldMenuUtils';
import {getTotalAmountForIOUReportPreviewButton} from '@libs/MoneyRequestReportUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {selectPartiallySetupBankAccount} from '@libs/PaymentUtils';
import {hasDynamicExternalWorkflow} from '@libs/PolicyUtils';
import {getReportOrDraftReport, hasHeldExpensesFromTransactions as hasHeldExpensesReportUtils, hasUpdatedTotal, isInvoiceReport as isInvoiceReportUtils} from '@libs/ReportUtils';

import {payInvoice} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {isActionLoadingSelector} from '@selectors/ReportMetaData';
import React from 'react';
import Onyx from 'react-native-onyx';

import {useReportPreviewActions, useReportPreviewActionState, useReportPreviewAnimationState, useReportPreviewData, useReportPreviewUIState} from './MoneyRequestReportPreviewContext';
import useReportPreviewActionButtonData from './useReportPreviewActionButtonData';

type PayActionButtonProps = {
    /** Defaults to false. Keeps the "Approved" animation grey when Approve was the grey button before it was pressed. */
    isSecondary?: boolean;
};

function PayActionButton({isSecondary = false}: PayActionButtonProps) {
    const {isBetaEnabled} = usePermissions();
    const {payWithWiseQuote} = usePayWithWiseQuote();
    const {isOffline} = useNetwork();
    const {translate} = useLocalize();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserDetails.accountID;
    const currentUserEmail = currentUserDetails.email ?? '';
    const delegateAccountID = useDelegateAccountID();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const lastWorkspaceNumber = useLastWorkspaceNumber();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const {iouReportID, chatReportID, chatReport, transactions} = useReportPreviewData();
    const {isPaidAnimationRunning, isApprovedAnimationRunning} = useReportPreviewAnimationState();
    const {stopAnimation, startPaidAnimation, onPaymentOptionsShow, onPaymentOptionsHide} = useReportPreviewActions();
    const {showHoldMenu} = useHoldMenuModal();
    const {buttonMaxWidth} = useReportPreviewUIState();
    const {reportPreviewAction, canIOUBePaid, onlyShowPayElsewhere, shouldShowPayButton, isChatReportArchived} = useReportPreviewActionState();

    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    // The button keeps loading while an action on the report is in flight, such as a payment held until the backend answers, so it can't be paid twice
    const [isPaymentInFlight] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(iouReportID)}`, {selector: isActionLoadingSelector});
    const activePolicy = usePolicy(activePolicyID);
    const actionButtonData = useReportPreviewActionButtonData(iouReportID);
    const {iouReport, policy, userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd} = actionButtonData;
    const chatReportPolicy = usePolicy(chatReport?.policyID);

    const existingB2BInvoiceReport = useParticipantsInvoiceReport(activePolicyID, CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, chatReport?.policyID);
    const getChatReportActions = usePayChatReportActions(chatReport, existingB2BInvoiceReport);
    const {payReportsViaABA, isDownloadingABAFile} = usePayViaABA();
    const canAllowSettlement = hasUpdatedTotal(iouReport, policy);

    const shouldShowOnlyPayElsewhere = !canIOUBePaid && onlyShowPayElsewhere;
    const canIOUBePaidAndApproved = canIOUBePaid;

    const formattedAmount = getTotalAmountForIOUReportPreviewButton(iouReport, policy, reportPreviewAction, transactions, convertToDisplayString);

    // Only the pay flow opens this menu. Approve surfaces its partial/full choice in the approve dropdown instead.
    const openHoldMenu = (paymentType: PaymentMethodType, methodID?: number, paymentMethod?: PaymentMethod) => {
        if (!iouReport) {
            return;
        }
        // Wait one frame so the current touch animation finishes before the modal opens
        requestAnimationFrame(() => {
            showHoldMenu({
                reportID: iouReportID,
                chatReportID,
                paymentType,
                paymentMethod,
                methodID,
                ...getHoldMenuAmounts(iouReport, shouldShowPayButton, transactions, convertToDisplayString),
                onConfirm: startPaidAnimation,
            });
        });
    };

    const runPayment = async ({paymentType: type, payAsBusiness, methodID, paymentMethod}: PaymentActionParams) => {
        if (!type) {
            return;
        }
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (type === CONST.IOU.PAYMENT_TYPE.VBBA && methodID) {
            const bankAccountList = await Onyx.get(ONYXKEYS.BANK_ACCOUNT_LIST);
            if (selectPartiallySetupBankAccount({accountData: bankAccountList?.[methodID]?.accountData, methodID, policy})) {
                return;
            }
        }

        if (hasHeldExpensesReportUtils(transactions)) {
            openHoldMenu(type, methodID, paymentMethod);
        } else if (chatReport && iouReport) {
            const [conciergeReportID, introSelected, onboarding, rules, bankAccountList] = await Onyx.multiGet([
                ONYXKEYS.CONCIERGE_REPORT_ID,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.NVP_ONBOARDING,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.BANK_ACCOUNT_LIST,
            ]);
            const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
            const isSelfTourViewed = hasSeenTourSelector(onboarding);
            const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
            const currentChatReport = getReportOrDraftReport({reportID: chatReportID}) ?? chatReport;
            if (isInvoiceReportUtils(iouReport)) {
                startPaidAnimation();
                payInvoice({
                    bankAccountList,
                    isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                    getCurrencyDecimals,
                    paymentMethodType: type,
                    chatReport: currentChatReport,
                    invoiceReport: iouReport,
                    invoiceReportTransactions: transactions,
                    introSelected,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    currentUserLocalCurrency: currentUserDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
                    payAsBusiness,
                    existingB2BInvoiceReport,
                    methodID,
                    paymentMethod,
                    activePolicy,
                    conciergeChat,
                    isSelfTourViewed,
                    defaultWorkspaceName: generateDefaultWorkspaceName(currentUserEmail, currentUserDetails.displayName, lastWorkspaceNumber, translate),
                    chatReportActions: getChatReportActions(payAsBusiness),
                    delegateAccountID,
                    isTrackIntentUser,
                    rules,
                    isChatIOUReportArchived: isChatReportArchived,
                });
            } else if (paymentMethod === CONST.PAYMENT_METHODS.ABA) {
                payReportsViaABA([iouReport], policy, {onPaid: startPaidAnimation});
            } else {
                payWithWiseQuote({
                    bankAccountList,
                    isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                    getCurrencyDecimals,
                    paymentType: type,
                    chatReport: currentChatReport,
                    iouReport,
                    iouReportTransactions: transactions,
                    introSelected,
                    currentUserAccountID,
                    currentUserLogin: currentUserDetails.login ?? '',
                    activePolicy,
                    policy,
                    chatReportPolicy,
                    isSelfTourViewed,
                    userBillingGracePeriodEnds,
                    amountOwed,
                    ownerBillingGracePeriodEnd,
                    methodID: type === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
                    isWiseReimbursementsBetaEnabled: isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS),
                    onPaid: startPaidAnimation,
                    chatReportActions: getChatReportActions(false),
                    delegateAccountID,
                    isTrackIntentUser,
                    conciergeChat,
                    rules,
                    isChatIOUReportArchived: isChatReportArchived,
                    personalDetailsByLogins: getPersonalDetailsByLogin(),
                });
            }
        }
    };

    return (
        <AnimatedSettlementButton
            onlyShowPayElsewhere={shouldShowOnlyPayElsewhere}
            isPaidAnimationRunning={isPaidAnimationRunning}
            isApprovedAnimationRunning={isApprovedAnimationRunning}
            isDEWApproval={hasDynamicExternalWorkflow(policy)}
            isSecondary={isSecondary}
            reportID={iouReportID}
            canIOUBePaid={canIOUBePaidAndApproved || isPaidAnimationRunning}
            onAnimationFinish={stopAnimation}
            chatReportID={chatReportID}
            policyID={policy?.id}
            iouReport={iouReport}
            currency={iouReport?.currency}
            wrapperStyle={buttonMaxWidth}
            onPress={runPayment}
            onPaymentOptionsShow={onPaymentOptionsShow}
            onPaymentOptionsHide={onPaymentOptionsHide}
            formattedAmount={formattedAmount}
            enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
            shouldHidePaymentOptions={!shouldShowPayButton}
            kycWallAnchorAlignment={{
                horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
            }}
            paymentMethodDropdownAnchorAlignment={{
                horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
            }}
            isDisabled={isOffline && !canAllowSettlement}
            isLoading={(!isOffline && (!canAllowSettlement || !!isPaymentInFlight)) || isDownloadingABAFile}
            sentryLabel={CONST.SENTRY_LABEL.REPORT_PREVIEW.PAY_BUTTON}
        />
    );
}

export default PayActionButton;
