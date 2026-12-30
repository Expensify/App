import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import KYCWall from '@components/KYCWall';
import {KYCWallContext} from '@components/KYCWall/KYCWallContext';
import type {ContinueActionParams, PaymentMethod} from '@components/KYCWall/types';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import RenderHTML from '@components/RenderHTML';

import useActiveAdminPolicies from '@hooks/useActiveAdminPolicies';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import useReportBankPaySkippedModal from '@hooks/useReportBankPaySkippedModal';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {createWorkspace, generateDefaultWorkspaceName, isCurrencySupportedForDirectReimbursement, isCurrencySupportedForGlobalReimbursement} from '@libs/actions/Policy/Policy';
import {navigateToBankAccountRoute} from '@libs/actions/ReimbursementAccount';
import {getLastPolicyBankAccountID, getLastPolicyPaymentMethod} from '@libs/actions/Search';
import {isBankAccountPartiallySetup, showUnlockAlreadyRequestedModal} from '@libs/BankAccountUtils';
import Navigation from '@libs/Navigation/Navigation';
import {formatPaymentMethods, getActivePaymentType, getBankAccountData, getBusinessBankAccountOptions, matchesCurrency} from '@libs/PaymentUtils';
import {canAccessPolicyBankAccount} from '@libs/PolicyPaymentUtils';
import {canPayViaABA, isPaidGroupPolicy, isPolicyAdmin, sortPoliciesByName} from '@libs/PolicyUtils';
import {hasRequestFromCurrentAccount} from '@libs/ReportActionsUtils';
import {
    doesReportBelongToWorkspace,
    isBusinessInvoiceRoom,
    isExpenseReport as isExpenseReportUtil,
    isIndividualInvoiceRoom as isIndividualInvoiceRoomUtil,
    isInvoiceReport as isInvoiceReportUtil,
    isIOUReport,
} from '@libs/ReportUtils';
import useSettlementButtonPaymentMethods from '@libs/SettlementButtonUtils';
import shouldPopoverUseScrollView from '@libs/shouldPopoverUseScrollView';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import {clearPersonalBankAccount, pressLockedBankAccount} from '@userActions/BankAccounts';
import {openPaymentMethods} from '@userActions/PaymentMethods';
import {navigateToConciergeChat} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import truncate from 'lodash/truncate';
import React, {useContext} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type SettlementButtonProps from './types';

type TriggerKYCFlow = (params: ContinueActionParams) => void;

function SettlementButton({
    addDebitCardRoute = ROUTES.IOU_SEND_ADD_DEBIT_CARD,
    kycWallAnchorAlignment = {
        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, // button is at left, so horizontal anchor is at LEFT
        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP, // we assume that popover menu opens below the button, anchor is at TOP
    },
    paymentMethodDropdownAnchorAlignment = {
        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT, // caret for dropdown is at right, so horizontal anchor is at RIGHT
        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP, // we assume that popover menu opens below the button, anchor is at TOP
    },
    size = CONST.BUTTON_SIZE.MEDIUM,
    chatReportID = '',
    currency = CONST.CURRENCY.USD,
    enablePaymentsRoute,
    iouReport,
    isDisabled = false,
    stayNormalOnDisable = false,
    isLoading = false,
    formattedAmount = '',
    onPress,
    pressOnEnter = false,
    policyID = '-1',
    shouldHidePaymentOptions = false,
    style,
    disabledStyle,
    shouldShowPersonalBankAccountOption = false,
    enterKeyEventListenerPriority = 0,
    useKeyboardShortcuts = false,
    onPaymentOptionsShow,
    onPaymentOptionsHide,
    onlyShowPayElsewhere,
    wrapperStyle,
    shouldUseShortForm = false,
    hasOnlyHeldExpenses = false,
    sentryLabel,
}: SettlementButtonProps) {
    const icons = useMemoizedLazyExpensifyIcons(['CheckCircle', 'Bank', 'Cash', 'Wallet', 'Building', 'User']);
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {isOffline} = useNetwork();
    const policy = usePolicy(policyID);
    const {accountID, email = '', displayName} = useCurrentUserPersonalDetails();
    const lastWorkspaceNumber = useLastWorkspaceNumber();

    // The app would crash due to subscribing to the entire report collection if chatReportID is an empty string. So we should have a fallback ID here.
    // eslint-disable-next-line rulesdir/no-default-id-values
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID || CONST.DEFAULT_NUMBER_ID}`);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const reportBelongsToWorkspace = policyID ? doesReportBelongToWorkspace(chatReport, policyID, conciergeReportID) : false;
    const policyIDKey = reportBelongsToWorkspace ? policyID : (iouReport?.policyID ?? CONST.POLICY.ID_FAKE);
    const [userWallet] = useOnyx(ONYXKEYS.USER_WALLET);
    const hasActivatedWallet = userWallet?.tierName === CONST.WALLET.TIER_NAME.GOLD || userWallet?.tierName === CONST.WALLET.TIER_NAME.PLATINUM;
    const paymentMethods = useSettlementButtonPaymentMethods(hasActivatedWallet, translate);
    const [lastPaymentMethods] = useOnyx(ONYXKEYS.NVP_LAST_PAYMENT_METHOD);
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);

    const reportType = iouReport?.type;
    const paymentReportType = reportType === CONST.REPORT.TYPE.IOU || reportType === CONST.REPORT.TYPE.EXPENSE || reportType === CONST.REPORT.TYPE.INVOICE ? reportType : undefined;
    const lastPaymentMethod = paymentReportType ? getLastPolicyPaymentMethod(policyIDKey, personalPolicyID, lastPaymentMethods, paymentReportType, isIOUReport(iouReport)) : undefined;

    const lastBankAccountID = getLastPolicyBankAccountID(policyIDKey, lastPaymentMethods, paymentReportType);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const invoiceReceiverPolicyID = chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined;
    const invoiceReceiverPolicy = usePolicy(invoiceReceiverPolicyID);
    const activePolicy = usePolicy(activePolicyID);
    const activeAdminPolicies = useActiveAdminPolicies();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();
    const reportID = iouReport?.reportID;
    const personalPolicy = usePolicy(personalPolicyID);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const bankAccount = bankAccountList?.[lastBankAccountID ?? CONST.DEFAULT_NUMBER_ID];
    const isExpenseReport = isExpenseReportUtil(iouReport);
    // whether the user has single policy and the expense is p2p
    const hasSinglePolicy = !isExpenseReport && activeAdminPolicies.length === 1;
    const hasMultiplePolicies = !isExpenseReport && activeAdminPolicies.length > 1;
    const formattedPaymentMethods = formatPaymentMethods(bankAccountList ?? {}, fundList ?? {}, styles, translate);
    const hasIntentToPay =
        ((formattedPaymentMethods.length === 1 && isIOUReport(iouReport)) ||
            (canAccessPolicyBankAccount(policy, bankAccountList) &&
                (policy?.achAccount?.state === CONST.BANK_ACCOUNT.STATE.OPEN || policy?.achAccount?.state === CONST.BANK_ACCOUNT.STATE.LOCKED))) &&
        !lastPaymentMethod;
    const {isBetaEnabled} = usePermissions();
    // eslint-disable-next-line rulesdir/no-default-id-values
    const [unlockRequestedAt] = useOnyx(`${ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED}${policy?.achAccount?.bankAccountID ?? CONST.DEFAULT_NUMBER_ID}`);

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const isPayInvoiceViaExpensifyBetaEnabled = isBetaEnabled(CONST.BETAS.PAY_INVOICE_VIA_EXPENSIFY);
    const isPayViaABABetaEnabled = isBetaEnabled(CONST.BETAS.PAY_VIA_ABA);
    const isMismatchedReimbursementCurrencyBetaEnabled = isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY);

    const isInvoiceReport = (!isEmptyObject(iouReport) && isInvoiceReportUtil(iouReport)) || false;

    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const kycWallRef = useContext(KYCWallContext);
    const {showConfirmModal} = useConfirmModal();
    const shouldShowPayWithExpensifyOption = !shouldHidePaymentOptions;
    const shouldShowPayElsewhereOption = !shouldHidePaymentOptions && !isInvoiceReport;
    const isBankAccountLocked = canAccessPolicyBankAccount(policy, bankAccountList) && policy?.achAccount?.state === CONST.BANK_ACCOUNT.STATE.LOCKED;
    const {isBankPayBlocked, showReportBankPaySkippedModal} = useReportBankPaySkippedModal({bankAccountList, report: iouReport, policy, onlyShowPayElsewhere});

    function getLatestPersonalBankAccount() {
        return formattedPaymentMethods.filter((ba) => getBankAccountData(ba.accountData)?.type === CONST.BANK_ACCOUNT.TYPE.PERSONAL);
    }

    // The guards checked after the account-validation gate. Also re-checked when a payment
    // interrupted by account validation resumes, since the validation gate skipped them.
    const checkForPostValidationBlockers = () => {
        if (isBankAccountLocked) {
            if (unlockRequestedAt) {
                showUnlockAlreadyRequestedModal(showConfirmModal, translate);
            } else {
                showConfirmModal({
                    title: translate('bankAccount.lockedBankAccount'),
                    prompt: (
                        <View style={[styles.renderHTML, styles.flexRow]}>
                            <RenderHTML html={translate('bankAccount.youCantPayThis')} />
                        </View>
                    ),
                    confirmText: translate('bankAccount.unlockBankAccount'),
                    cancelText: translate('common.cancel'),
                    shouldDisableConfirmButtonWhenOffline: true,
                }).then(async ({action}) => {
                    if (action !== ModalActions.CONFIRM) {
                        return;
                    }
                    if (policy?.achAccount?.bankAccountID === undefined) {
                        return;
                    }
                    const [initiatingBankAccountUnlock, introSelected, onboarding] = await Onyx.multiGet([
                        ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
                        ONYXKEYS.NVP_INTRO_SELECTED,
                        ONYXKEYS.NVP_ONBOARDING,
                    ]);
                    pressLockedBankAccount(policy?.achAccount?.bankAccountID, translate, conciergeReportID, delegateAccountID, initiatingBankAccountUnlock);
                    const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
                    navigateToConciergeChat({conciergeReportID, introSelected, currentUserAccountID, isSelfTourViewed, hasCompletedGuidedSetupFlow, conciergePersonalDetails});
                });
            }
            return true;
        }

        if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
            return true;
        }

        return false;
    };

    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume((retry?: () => void | Promise<void>) => {
        // The validation gate returned before these guards could run, so apply them to the resumed.
        if (checkForPostValidationBlockers()) {
            return;
        }
        retry?.();
    });

    const checkForNecessaryAction = (paymentMethodType?: PaymentMethodType, retry?: () => void | Promise<void>, paymentMethod?: PaymentMethod) => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return true;
        }

        if (isAccountLocked) {
            showLockedAccountModal();
            return true;
        }

        // Paying elsewhere doesn't need a validated account, except Pay via ABA, as it downloads a payment file
        if (!isUserValidated && (paymentMethodType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE || paymentMethod === CONST.PAYMENT_METHODS.ABA)) {
            verifyAccountAndResume(retry);
            return true;
        }

        return checkForPostValidationBlockers();
    };

    const runPaymentAction = (paymentMethodType: PaymentMethodType | undefined, action: () => void | Promise<void>, paymentMethod?: PaymentMethod, bankAccountID?: number) => {
        const isABAPayment = paymentMethod === CONST.PAYMENT_METHODS.ABA;
        if (isBankPayBlocked && (paymentMethodType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE || isABAPayment)) {
            showReportBankPaySkippedModal({bankAccountID, isABAPayment});
            return;
        }
        if (checkForNecessaryAction(paymentMethodType, action, paymentMethod)) {
            return;
        }
        action();
    };

    const shortFormPayElsewhereButton = {
        text: translate('iou.pay'),
        icon: icons.CheckCircle,
        value: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
        shouldUpdateSelectedIndex: false,
        sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.PAYMENT_MENU.PAY_ELSEWHERE,
    };

    const personalBankAccountList = getLatestPersonalBankAccount();
    const businessBankAccountOptionList = getBusinessBankAccountOptions(
        formattedPaymentMethods,
        currency,
        policy?.achAccount?.bankAccountID,
        isMismatchedReimbursementCurrencyBetaEnabled,
        !!policy?.globalReimbursementFXPreferCompany,
    );
    const businessBankAccountOptions =
        isExpenseReport && businessBankAccountOptionList.length
            ? businessBankAccountOptionList.map((account) => ({...account, value: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT}))
            : undefined;

    const canUseWallet = !isExpenseReport && !isInvoiceReport && isCurrencySupportedForGlobalReimbursement(currency);
    const canUseBusinessBankAccount = isExpenseReport || (isIOUReport(iouReport) && reportID && !hasRequestFromCurrentAccount(iouReport, accountID ?? CONST.DEFAULT_NUMBER_ID));
    const canUsePersonalBankAccount = shouldShowPersonalBankAccountOption || isIOUReport(iouReport);
    const isPersonalOnlyOption = canUsePersonalBankAccount && !canUseBusinessBankAccount;

    let paymentButtonOptions: Array<DropdownOption<string>>;

    if (onlyShowPayElsewhere && !isBankPayBlocked) {
        paymentButtonOptions = [shouldUseShortForm ? shortFormPayElsewhereButton : paymentMethods[CONST.IOU.PAYMENT_TYPE.ELSEWHERE]];
    } else {
        const buttonOptions: Array<DropdownOption<string>> = [];

        // To achieve the one tap pay experience we need to choose the correct payment type as default.
        if (canUseWallet) {
            if (personalBankAccountList.length && canUsePersonalBankAccount) {
                buttonOptions.push({
                    text: translate('iou.settleWallet', ''),
                    value: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
                    icon: icons.Wallet,
                    sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.PAYMENT_MENU.PERSONAL,
                });
            } else if (canUsePersonalBankAccount) {
                buttonOptions.push(paymentMethods[CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT]);
            }

            if (activeAdminPolicies.length === 0 && !isPersonalOnlyOption) {
                buttonOptions.push(paymentMethods[CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT]);
            }
        }

        const shouldShowBusinessBankAccountOptions = isExpenseReport && shouldShowPayWithExpensifyOption && !isPersonalOnlyOption;
        const shouldShowPayViaABAOption = isExpenseReport && !shouldHidePaymentOptions && canPayViaABA(policy, isPayViaABABetaEnabled, bankAccountList);

        if (shouldShowBusinessBankAccountOptions) {
            if (businessBankAccountOptionList.length === 0) {
                // An ABA account is also a business account, so no need to show the generic pay via business account option
                if (!shouldShowPayViaABAOption) {
                    buttonOptions.push(paymentMethods[CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT]);
                }
            } else {
                for (const account of businessBankAccountOptionList) {
                    buttonOptions.push({
                        text: account.text,
                        icon: typeof account.icon === 'number' ? icons.Bank : account.icon,
                        additionalIconStyles: typeof account.icon === 'number' ? undefined : account.iconStyles,
                        iconWidth: typeof account.icon === 'number' ? undefined : account.iconSize,
                        iconHeight: typeof account.icon === 'number' ? undefined : account.iconSize,
                        value: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
                        description: account.description,
                        shouldIgnoreCompactStyle: true,
                        sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.PAYMENT_MENU.BUSINESS_BANK_ACCOUNT,
                        onSelected: () =>
                            runPaymentAction(
                                CONST.IOU.PAYMENT_TYPE.VBBA,
                                () =>
                                    onPress({
                                        paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                                        payAsBusiness: true,
                                        methodID: account.methodID,
                                        paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
                                    }),
                                CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
                                account.methodID,
                            ),
                    });
                }
            }
        }

        if ((hasMultiplePolicies || hasSinglePolicy) && canUseWallet && !isPersonalOnlyOption) {
            const sortedActiveAdminPolicies = sortPoliciesByName(activeAdminPolicies, localeCompare);
            for (const p of sortedActiveAdminPolicies) {
                const policyName = p.name;
                buttonOptions.push({
                    text: translate('iou.payWithPolicy', truncate(policyName, {length: CONST.ADDITIONAL_ALLOWED_CHARACTERS}), ''),
                    icon: icons.Building,
                    value: p.id,
                    shouldUpdateSelectedIndex: false,
                    sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.PAYMENT_MENU.PAY_WITH_WORKSPACE,
                });
            }
        }

        if (shouldShowPayViaABAOption) {
            buttonOptions.push({
                ...paymentMethods[CONST.PAYMENT_METHODS.ABA],
                // The file is downloaded straight from the API, which can't be queued for when the user is back online
                disabled: isOffline,
                onSelected: () =>
                    runPaymentAction(
                        CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                        () => onPress({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, paymentMethod: CONST.PAYMENT_METHODS.ABA}),
                        CONST.PAYMENT_METHODS.ABA,
                    ),
            });
        }

        if (shouldShowPayElsewhereOption) {
            buttonOptions.push({
                ...paymentMethods[CONST.IOU.PAYMENT_TYPE.ELSEWHERE],
                ...(!buttonOptions.length && shouldUseShortForm ? {text: translate('iou.pay')} : {}),
            });
        }

        if (isInvoiceReport) {
            const showPayViaExpensifyOptions = isPayInvoiceViaExpensifyBetaEnabled && isCurrencySupportedForGlobalReimbursement(currency);
            const hasActivePolicyAsAdmin = !!activePolicy && isPolicyAdmin(activePolicy) && isPaidGroupPolicy(activePolicy);

            const isActivePolicyCurrencySupported = isCurrencySupportedForDirectReimbursement(activePolicy?.outputCurrency ?? '');
            const isUserCurrencySupported = isCurrencySupportedForDirectReimbursement(personalPolicy?.outputCurrency ?? CONST.CURRENCY.USD);
            const isInvoiceReceiverPolicyCurrencySupported = isCurrencySupportedForDirectReimbursement(invoiceReceiverPolicy?.outputCurrency ?? '');

            const canUseActivePolicy = hasActivePolicyAsAdmin && isActivePolicyCurrencySupported;
            // For business invoice receivers, we use the receiver policy to pay, so validate the receiver policy's currency
            // For individual receivers, allow if user has an active admin policy with supported currency OR user's local currency is supported
            const isPolicyCurrencySupported = invoiceReceiverPolicy ? isInvoiceReceiverPolicyCurrencySupported : canUseActivePolicy || isUserCurrencySupported;

            const getPaymentSubItems = (payAsBusiness: boolean) => {
                const requiredAccountType = payAsBusiness ? CONST.BANK_ACCOUNT.TYPE.BUSINESS : CONST.BANK_ACCOUNT.TYPE.PERSONAL;

                return formattedPaymentMethods
                    .filter((method) => {
                        const accountData = getBankAccountData(method.accountData);
                        const isPartiallySetup = isBankAccountPartiallySetup(accountData?.state);
                        return accountData?.type === requiredAccountType && !accountData?.additionalData?.isForABA && !isPartiallySetup && matchesCurrency(method, currency);
                    })
                    .map((formattedPaymentMethod) => ({
                        text: formattedPaymentMethod?.title ?? '',
                        description: formattedPaymentMethod?.description ?? '',
                        icon: formattedPaymentMethod?.icon,
                        shouldUpdateSelectedIndex: true,
                        sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.INVOICE_PAYMENT_MENU.BANK_ACCOUNT,
                        onSelected: () =>
                            runPaymentAction(CONST.IOU.PAYMENT_TYPE.EXPENSIFY, () =>
                                onPress({
                                    paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                                    payAsBusiness,
                                    methodID: formattedPaymentMethod.methodID,
                                    paymentMethod: formattedPaymentMethod.accountType,
                                }),
                            ),
                        iconStyles: formattedPaymentMethod?.iconStyles,
                        iconHeight: formattedPaymentMethod?.iconSize,
                        iconWidth: formattedPaymentMethod?.iconSize,
                        value: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                    }));
            };

            const navigateToBusinessBankAccountRoute = async () => {
                if (chatReport?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS) {
                    navigateToBankAccountRoute({policyID: chatReport?.invoiceReceiver?.policyID});
                    return;
                }

                // Currency only decides whether direct reimbursement is offered, so it must not gate reuse here:
                // the setup flow we navigate to next is what brings the workspace to a supported currency.
                if (hasActivePolicyAsAdmin) {
                    navigateToBankAccountRoute({policyID: activePolicy.id});
                    return;
                }

                const [introSelected, onboarding] = await Onyx.multiGet([ONYXKEYS.NVP_INTRO_SELECTED, ONYXKEYS.NVP_ONBOARDING]);
                const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
                const {policyID: createdPolicyID} = createWorkspace({
                    introSelected,
                    activePolicy,
                    conciergeChat,
                    currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                    currentUserEmailParam: email,
                    currency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
                    isSelfTourViewed: guidedSetupAndTourStatusSelector(onboarding).isSelfTourViewed,
                    hasActiveAdminPolicies: !!activeAdminPolicies.length,
                    hasOwnedPaidPolicy,
                    policyName: generateDefaultWorkspaceName(email, displayName, lastWorkspaceNumber, translate),
                    delegateAccountID,
                });
                navigateToBankAccountRoute({policyID: createdPolicyID});
            };

            const getInvoicesOptions = (payAsBusiness: boolean) => {
                const addBankAccountItem = {
                    text: translate('bankAccount.addBankAccount'),
                    icon: icons.Bank,
                    sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.INVOICE_PAYMENT_MENU.ADD_BANK_ACCOUNT,
                    onSelected: () => {
                        if (payAsBusiness) {
                            navigateToBusinessBankAccountRoute();
                        } else {
                            clearPersonalBankAccount();
                            Navigation.navigate(ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute());
                        }
                    },
                    value: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                };
                return [
                    ...(showPayViaExpensifyOptions ? getPaymentSubItems(payAsBusiness) : []),
                    ...(showPayViaExpensifyOptions && isPolicyCurrencySupported ? [addBankAccountItem] : []),
                    {
                        text: translate('iou.payElsewhere', ''),
                        icon: icons.Cash,
                        value: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                        shouldUpdateSelectedIndex: true,
                        sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.INVOICE_PAYMENT_MENU.PAY_ELSEWHERE,
                        onSelected: () => runPaymentAction(CONST.IOU.PAYMENT_TYPE.ELSEWHERE, () => onPress({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, payAsBusiness})),
                    },
                ];
            };

            if (isIndividualInvoiceRoomUtil(chatReport)) {
                // Gate default so main split button never triggers Pay via Expensify when beta is off (or currency unsupported).
                let invoiceDefaultValue = lastPaymentMethod ?? CONST.IOU.PAYMENT_TYPE.ELSEWHERE;
                if (showPayViaExpensifyOptions && (hasIntentToPay || lastPaymentMethod === CONST.IOU.PAYMENT_TYPE.EXPENSIFY)) {
                    invoiceDefaultValue = CONST.IOU.PAYMENT_TYPE.EXPENSIFY;
                } else if (lastPaymentMethod === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
                    invoiceDefaultValue = CONST.IOU.PAYMENT_TYPE.ELSEWHERE;
                }
                buttonOptions.push({
                    text: translate('iou.settlePersonal', formattedAmount),
                    icon: icons.User,
                    value: invoiceDefaultValue,
                    backButtonText: translate('iou.individual'),
                    sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.PAYMENT_MENU.INVOICE_INDIVIDUAL,
                    subMenuItems: getInvoicesOptions(false),
                });
                buttonOptions.push({
                    text: translate('iou.settleBusiness', formattedAmount),
                    icon: icons.Building,
                    value: invoiceDefaultValue,
                    backButtonText: translate('iou.business'),
                    sentryLabel: CONST.SENTRY_LABEL.SETTLEMENT_BUTTON.PAYMENT_MENU.INVOICE_BUSINESS,
                    subMenuItems: getInvoicesOptions(true),
                });
            } else {
                // If there is pay as business option, we should show the submenu items instead.
                buttonOptions.push(...getInvoicesOptions(true));
            }
        }

        paymentButtonOptions = buttonOptions;
    }

    const selectPaymentType = (iouPaymentType: PaymentMethodType) => {
        if (isInvoiceReport) {
            // if user has intent to pay, we should get the only bank account information to pay the invoice.
            if (hasIntentToPay && isPayInvoiceViaExpensifyBetaEnabled) {
                const currentBankInformation = formattedPaymentMethods.at(0);
                // With no payment method loaded there is no account to pay from, so don't start a payment.
                if (!currentBankInformation) {
                    return;
                }
                onPress({
                    paymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                    payAsBusiness: getBankAccountData(currentBankInformation.accountData)?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                    methodID: currentBankInformation.methodID,
                    paymentMethod: currentBankInformation.accountType,
                });
                return;
            }

            const isBusinessInvoice = bankAccount?.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS || isBusinessInvoiceRoom(chatReport);
            if (iouPaymentType === CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
                onPress({paymentType: iouPaymentType, payAsBusiness: isBusinessInvoice});
                return;
            }
            onPress({
                paymentType: iouPaymentType,
                payAsBusiness: isBusinessInvoice,
                methodID: lastBankAccountID,
                paymentMethod: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
                policyID: policyIDKey,
            });
        } else {
            onPress({paymentType: iouPaymentType, payAsBusiness: false});
        }
    };

    const selectPaymentMethod = (paymentType: PaymentMethodType, triggerKYCFlow: TriggerKYCFlow, paymentMethod?: PaymentMethod, selectedPolicy?: Policy) => {
        const shouldContinueKYCAfterAddingBankAccount = paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY || paymentType === CONST.IOU.PAYMENT_TYPE.VBBA;

        triggerKYCFlow({
            iouPaymentType: paymentType,
            paymentMethod,
            policy: selectedPolicy,
            personalBankAccountOnSuccessFallbackRoute: shouldContinueKYCAfterAddingBankAccount ? ROUTES.ENABLE_PAYMENTS : undefined,
        });
    };

    const executePaymentSelection = (selectedOption: string, triggerKYCFlow: TriggerKYCFlow, activePaymentType: ReturnType<typeof getActivePaymentType>) => {
        const {paymentType, policyFromPaymentMethod, policyFromContext, shouldSelectPaymentMethod} = activePaymentType;
        const isPayingWithMethod = paymentType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE;

        if (!!policyFromPaymentMethod || (shouldSelectPaymentMethod && isPayingWithMethod)) {
            // A workspace option's value is a policy ID, not a payment method, so it passes no payment method.
            const paymentMethod = Object.values(CONST.PAYMENT_METHODS).find((method) => method === selectedOption);
            selectPaymentMethod(paymentType, triggerKYCFlow, paymentMethod, policyFromPaymentMethod ?? policyFromContext);
            return;
        }

        // Workspace and bank account options are handled above, so every option left here is a payment type.
        const selectedPaymentType = Object.values(CONST.IOU.PAYMENT_TYPE).find((type) => type === selectedOption);
        if (selectedPaymentType) {
            selectPaymentType(selectedPaymentType);
        }
    };

    const handlePaymentSelection = (selectedOption: string, triggerKYCFlow: TriggerKYCFlow) => {
        const activePaymentType = getActivePaymentType(selectedOption, activeAdminPolicies, businessBankAccountOptions, policyIDKey);

        runPaymentAction(activePaymentType.paymentType, () => executePaymentSelection(selectedOption, triggerKYCFlow, activePaymentType));
    };

    let customText: string;
    if (shouldUseShortForm) {
        customText = translate('iou.pay');
    } else {
        customText = translate('iou.settlePayment', formattedAmount);
    }

    const handlePaymentOptionsShow = () => {
        openPaymentMethods();
        onPaymentOptionsShow?.();
    };

    const popoverUseScrollView = shouldPopoverUseScrollView(paymentButtonOptions);

    return (
        <KYCWall
            ref={kycWallRef}
            onSuccessfulKYC={(paymentType) => onPress({paymentType})}
            enablePaymentsRoute={enablePaymentsRoute}
            addDebitCardRoute={addDebitCardRoute}
            isDisabled={isOffline}
            source={CONST.KYC_WALL_SOURCE.REPORT}
            chatReportID={chatReportID}
            addBankAccountRoute={isExpenseReport ? () => ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: iouReport?.policyID, backTo: Navigation.getActiveRoute()}) : undefined}
            iouReport={iouReport}
            anchorAlignment={kycWallAnchorAlignment}
            shouldShowPersonalBankAccountOption={shouldShowPersonalBankAccountOption}
        >
            {(triggerKYCFlow, buttonRef) => (
                <ButtonWithDropdownMenu<string>
                    onOptionsMenuShow={handlePaymentOptionsShow}
                    onOptionsMenuHide={onPaymentOptionsHide}
                    buttonRef={buttonRef}
                    shouldAlwaysShowDropdownMenu
                    customText={customText}
                    menuHeaderText={isInvoiceReport ? translate('workspace.invoices.paymentMethods.chooseInvoiceMethod') : undefined}
                    isSplitButton={false}
                    isDisabled={isDisabled}
                    stayNormalOnDisable={stayNormalOnDisable}
                    isLoading={isLoading}
                    variant={!hasOnlyHeldExpenses ? CONST.BUTTON_VARIANT.SUCCESS : undefined}
                    pressOnEnter={pressOnEnter}
                    options={paymentButtonOptions}
                    onPress={() => {}}
                    onOptionSelected={(option) => handlePaymentSelection(option.value, triggerKYCFlow)}
                    style={style}
                    shouldUseShortForm={shouldUseShortForm}
                    shouldPopoverUseScrollView={popoverUseScrollView}
                    containerStyles={paymentButtonOptions.length > 5 ? styles.settlementButtonListContainer : {}}
                    wrapperStyle={wrapperStyle}
                    disabledStyle={disabledStyle}
                    size={size}
                    anchorAlignment={paymentMethodDropdownAnchorAlignment}
                    enterKeyEventListenerPriority={enterKeyEventListenerPriority}
                    useKeyboardShortcuts={useKeyboardShortcuts}
                    shouldUseModalPaddingStyle={paymentButtonOptions.length <= 5}
                    sentryLabel={sentryLabel}
                />
            )}
        </KYCWall>
    );
}

export default SettlementButton;
