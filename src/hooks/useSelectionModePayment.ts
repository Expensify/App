import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {KYCWallContext} from '@components/KYCWall/KYCWallContext';
import type {PaymentMethod} from '@components/KYCWall/types';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import {payInvoice} from '@libs/actions/IOU/PayMoneyRequest';
import {openPaymentMethods} from '@libs/actions/PaymentMethods';
import {generateDefaultWorkspaceName} from '@libs/actions/Policy/Policy';
import {isBillReport as isBillReportUtil} from '@libs/BillUtils';
import deferModalPresentationAfterPopoverDismiss from '@libs/deferModalPresentationAfterPopoverDismiss';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getIsOffline} from '@libs/NetworkState';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import type {KYCFlowEvent, TriggerKYCFlow, WorkspacePolicyPaymentOption} from '@libs/PaymentUtils';
import {selectPaymentType} from '@libs/PaymentUtils';
import {sortPoliciesByName} from '@libs/PolicyUtils';
import {hasRequestFromCurrentAccount} from '@libs/ReportActionsUtils';
import {hasHeldExpensesFromTransactions, hasViolations as hasViolationsReportUtils, isInvoiceReport as isInvoiceReportUtil, isIOUReport as isIOUReportUtil} from '@libs/ReportUtils';
import refreshSearchAfterReportAction from '@libs/SearchRefreshUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import truncate from 'lodash/truncate';
import {useContext, useEffect, useRef} from 'react';

import type {ActionHandledType} from './useHoldMenuSubmit';

import useActiveAdminPolicies from './useActiveAdminPolicies';
import useBillPaymentOptions from './useBillPaymentOptions';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useLastWorkspaceNumber from './useLastWorkspaceNumber';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import useParticipantsInvoiceReport from './useParticipantsInvoiceReport';
import usePayChatReportActions from './usePayChatReportActions';
import usePaymentOptions from './usePaymentOptions';
import usePayViaABA from './usePayViaABA';
import usePayWithWiseQuote from './usePayWithWiseQuote';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import {usePersonalDetail} from './usePersonalDetails';
import usePolicy from './usePolicy';
import useReportIsArchived from './useReportIsArchived';
import useSearchShouldCalculateTotals from './useSearchShouldCalculateTotals';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';
import useVerifyAccountAndResume from './useVerifyAccountAndResume';

type HoldMenuOpenParams = {
    requestType: ActionHandledType;
    paymentType: PaymentMethodType;
    paymentMethod?: PaymentMethod;
    methodID?: number;
};

type UseSelectionModePaymentParams = {
    reportID: string | undefined;
    transactions: OnyxTypes.Transaction[];
    formattedAmount: string;
    shouldHidePaymentOptions: boolean;
    onlyShowPayElsewhere: boolean;
    hasPayAction: boolean;
    allExpensesSelected: boolean;
    onHoldMenuOpen: (params: HoldMenuOpenParams) => void;
    onPaymentComplete: () => void;
    onPaid?: () => void;
    confirmApproval: () => void;
};

function useSelectionModePayment({
    reportID,
    transactions,
    formattedAmount,
    shouldHidePaymentOptions,
    onlyShowPayElsewhere,
    hasPayAction,
    allExpensesSelected,
    onHoldMenuOpen,
    onPaymentComplete,
    onPaid,
    confirmApproval,
}: UseSelectionModePaymentParams) {
    const {translate, localeCompare} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {isBetaEnabled} = usePermissions();
    const {payWithWiseQuote} = usePayWithWiseQuote();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const activeAdminPolicies = useActiveAdminPolicies();
    const lastWorkspaceNumber = useLastWorkspaceNumber();

    const {currentSearchQueryJSON, currentSearchKey} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const {currentSearchResults} = useSearchResultsContext();
    const shouldCalculateTotals = useSearchShouldCalculateTotals(currentSearchKey, true);

    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const [ownerLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const {payReportsViaABA} = usePayViaABA();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [isSelfTourViewed = false] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const {accountID, login: currentUserLogin, displayName, localCurrencyCode} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const email = session?.email;

    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
    const activePolicy = usePolicy(activePolicyID);
    const chatReportPolicy = usePolicy(chatReport?.policyID);
    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);
    const existingB2BInvoiceReport = useParticipantsInvoiceReport(activePolicyID, CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, chatReport?.policyID);
    const getChatReportActions = usePayChatReportActions(chatReport, existingB2BInvoiceReport);

    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const kycWallRef = useContext(KYCWallContext);

    // Store the pending payment and resume it after the user validates, instead of dropping it on the way to the magic-code screen.
    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume((retry?: () => void) => retry?.());

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Cash', 'ArrowRight', 'Building'] as const);

    const hasViolations = hasViolationsReportUtils(moneyRequestReport?.reportID, allTransactionViolations, accountID, email ?? '');
    const isBillReport = isBillReportUtil(moneyRequestReport);
    const isInvoiceReport = isInvoiceReportUtil(moneyRequestReport);
    const isAnyTransactionOnHold = hasHeldExpensesFromTransactions(transactions);

    const presentBlockingAction = (action: () => void, deferBlockingPresentation: boolean) => {
        if (deferBlockingPresentation) {
            deferModalPresentationAfterPopoverDismiss(action);
        } else {
            action();
        }
    };

    const shouldBlockAction = (paymentMethodType?: PaymentMethodType, deferBlockingPresentation = false, retry?: () => void) => {
        if (isDelegateAccessRestricted) {
            presentBlockingAction(showDelegateNoAccessModal, deferBlockingPresentation);
            return true;
        }
        if (isAccountLocked) {
            presentBlockingAction(showLockedAccountModal, deferBlockingPresentation);
            return true;
        }
        if (!isUserValidated && paymentMethodType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
            presentBlockingAction(() => verifyAccountAndResume(retry), deferBlockingPresentation);
            return true;
        }
        return false;
    };

    const runPaymentAction = (paymentMethodType: PaymentMethodType | undefined, deferBlockingPresentation: boolean, action: () => void) => {
        if (shouldBlockAction(paymentMethodType, deferBlockingPresentation, action)) {
            return;
        }
        action();
    };

    const confirmPaymentRef = useRef<(params: PaymentActionParams) => void>(() => {});

    const confirmPayment = ({paymentType: type, payAsBusiness, methodID, paymentMethod}: PaymentActionParams) => {
        if (!type || !chatReport) {
            return;
        }

        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (isAnyTransactionOnHold) {
            const openPayHoldMenu = () =>
                onHoldMenuOpen({
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: type,
                    paymentMethod,
                    methodID: type === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
                });

            // Verify before opening the hold menu for Pay via ABA,since it isn't verified before reaching here like other payment methods
            if (paymentMethod === CONST.PAYMENT_METHODS.ABA && !isUserValidated) {
                presentBlockingAction(() => verifyAccountAndResume(openPayHoldMenu), true);
                return;
            }
            openPayHoldMenu();
            return;
        }

        if (isInvoiceReport) {
            payInvoice({
                bankAccountList,
                isASAPSubmitBetaEnabled,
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
        } else if (paymentMethod === CONST.PAYMENT_METHODS.ABA) {
            if (moneyRequestReport?.reportID) {
                payReportsViaABA([moneyRequestReport], policy, {onPaid});
            }
        } else {
            payWithWiseQuote({
                bankAccountList,
                getCurrencyDecimals,
                isASAPSubmitBetaEnabled,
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
                onPaid,
                onPaymentSent: () =>
                    refreshSearchAfterReportAction({
                        currentSearchQueryJSON,
                        currentSearchKey,
                        shouldCalculateTotals,
                        // Read at payment time, since the Wise quote can be confirmed after the network state changes
                        isOffline: getIsOffline(),
                        isLoading: !!currentSearchResults?.search?.isLoading,
                        shouldReturnTripRooms,
                    }),
                chatReportActions: getChatReportActions(false),
                delegateAccountID,
                isTrackIntentUser,
                conciergeChat,
                rules,
                isChatIOUReportArchived: isChatReportArchived,
            });
        }

        onPaymentComplete();
    };

    useEffect(() => {
        confirmPaymentRef.current = confirmPayment;
    });

    // The selection menus have no hook for when their pay options open, so the payment methods are loaded when selection mode can pay instead
    useEffect(() => {
        if (!hasPayAction) {
            return;
        }
        openPaymentMethods();
    }, [hasPayAction]);

    const billPaymentOptions = useBillPaymentOptions({
        report: isBillReport ? moneyRequestReport : undefined,
        onPaymentComplete,
    });

    const paymentButtonOptions = usePaymentOptions({
        currency: moneyRequestReport?.currency,
        iouReport: moneyRequestReport,
        chatReportID: chatReport?.reportID,
        formattedAmount,
        policyID: moneyRequestReport?.policyID,
        onPress: (params: PaymentActionParams) => confirmPaymentRef.current(params),
        shouldHidePaymentOptions: shouldHidePaymentOptions || isBillReport,
        shouldShowApproveButton: false,
        shouldDisableApproveButton: false,
        onlyShowPayElsewhere: isBillReport ? false : onlyShowPayElsewhere,
    });

    const workspacePolicyOptions = (() => {
        if (!isIOUReportUtil(moneyRequestReport)) {
            return [];
        }
        const hasPersonalPaymentOption = paymentButtonOptions.some((opt) => opt.value === CONST.IOU.PAYMENT_TYPE.EXPENSIFY);
        if (!hasPersonalPaymentOption || !activeAdminPolicies.length) {
            return [];
        }
        const canUseBusinessBankAccount = !!moneyRequestReport?.reportID && !hasRequestFromCurrentAccount(moneyRequestReport, accountID ?? CONST.DEFAULT_NUMBER_ID);
        if (!canUseBusinessBankAccount) {
            return [];
        }
        return sortPoliciesByName(activeAdminPolicies, localeCompare);
    })();

    const handleWorkspaceSelected = (wp: OnyxTypes.Policy) => {
        runPaymentAction(undefined, true, () => kycWallRef.current?.continueAction?.({policy: wp}));
    };

    const paymentSubMenuItems: PopoverMenuItem[] = (() => {
        if (isBillReport) {
            // Omit value so SelectionBulkActionBar's KYCWall handler does not intercept bill options that handle payment in onSelected.
            return billPaymentOptions.map(({value, ...item}) => item);
        }
        if (!workspacePolicyOptions.length) {
            return Object.values(paymentButtonOptions);
        }
        const result: PopoverMenuItem[] = [];
        for (const opt of Object.values(paymentButtonOptions)) {
            result.push(opt);
            if (opt.value === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
                for (const wp of workspacePolicyOptions) {
                    const workspacePolicyItem: WorkspacePolicyPaymentOption = {
                        text: translate('iou.payWithPolicy', truncate(wp.name, {length: CONST.ADDITIONAL_ALLOWED_CHARACTERS}), ''),
                        icon: expensifyIcons.Building,
                        sentryLabel: CONST.SENTRY_LABEL.PAY_MENU.OPTION.PAY_WITH_WORKSPACE,
                        workspacePolicy: wp,
                    };
                    result.push(workspacePolicyItem);
                }
            }
        }
        return result;
    })();

    const invokePaymentSelect = (event: KYCFlowEvent, iouPaymentType: PaymentMethodType, triggerKYCFlow: TriggerKYCFlow) => {
        selectPaymentType({
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            getCurrencyDecimals,
            event,
            iouPaymentType,
            triggerKYCFlow,
            policy,
            onPress: confirmPayment,
            currentAccountID: accountID,
            currentEmail: email ?? '',
            hasViolations,
            isASAPSubmitBetaEnabled,
            confirmApproval,
            iouReport: moneyRequestReport,
            iouReportTransactions: transactions,
            rules,
            userBillingGracePeriodEnds,
            amountOwed,
            ownerBillingGracePeriodEnd,
            expenseReportPolicy: policy,
            isTrackIntentUser,
            ownerLogin,
            delegateAccountID,
            allTransactionViolations,
            isChatReportArchived,
        });
    };

    const onSelectionModePaymentSelect = (event: KYCFlowEvent, iouPaymentType: PaymentMethodType, triggerKYCFlow: TriggerKYCFlow) => {
        runPaymentAction(iouPaymentType, true, () => invokePaymentSelect(event, iouPaymentType, triggerKYCFlow));
    };

    const selectionModeKYCSuccess = (type?: PaymentMethodType) => {
        confirmPayment({paymentType: type});
    };

    const hasActualPaymentOptions = paymentButtonOptions.some((opt) => Object.values(CONST.IOU.PAYMENT_TYPE).some((type) => type === opt.value));
    // Bills handle payment through their own menu options without KYCWall, so selection dropdowns stay plain ButtonWithDropdownMenu.
    const hasPayInSelectionMode = !isBillReport && allExpensesSelected && hasPayAction && hasActualPaymentOptions;

    return {
        confirmPayment,
        runPaymentAction,
        invokePaymentSelect,
        onSelectionModePaymentSelect,
        selectionModeKYCSuccess,
        paymentSubMenuItems,
        handleWorkspaceSelected,
        hasPayInSelectionMode,
        hasActualPaymentOptions,
        isAnyTransactionOnHold,
        isInvoiceReport,
        kycWallRef,
    };
}

export default useSelectionModePayment;
