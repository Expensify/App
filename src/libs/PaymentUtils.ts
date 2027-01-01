import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import getBankIcon from '@components/Icon/BankIcons';
import type {ContinueActionParams} from '@components/KYCWall/types';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import type {BankAccountMenuItem} from '@components/Search/types';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {ThemeStyles} from '@styles/index';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {AccountData, BankAccountList, BillingGraceEndPeriod, ExportDownload, Policy, Report, Rule, Transaction, TransactionViolations} from '@src/types/onyx';
import type BankAccount from '@src/types/onyx/BankAccount';
import type Fund from '@src/types/onyx/Fund';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type PaymentMethod from '@src/types/onyx/PaymentMethod';
import type {ACHAccount} from '@src/types/onyx/Policy';
import type IconAsset from '@src/types/utils/IconAsset';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {Merge, ValueOf} from 'type-fest';

import isEmpty from 'lodash/isEmpty';

import {approveMoneyRequest} from './actions/IOU/ReportWorkflow';
import {navigateToBankAccountRoute} from './actions/ReimbursementAccount';
import {canUseMismatchedCurrencyBankAccount, isBankAccountPartiallySetup} from './BankAccountUtils';
import {getPayableBillBankAccounts} from './BillUtils';
import BankAccountModel from './models/BankAccount';
import createDynamicRoute from './Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from './Navigation/Navigation';
import {shouldRestrictUserBillableActions} from './SubscriptionUtils';

type KYCFlowEvent = PressEvent | undefined;
type TriggerKYCFlow = (params: ContinueActionParams) => void;
type AccountType = ValueOf<typeof CONST.PAYMENT_METHODS> | undefined;

type SelectPaymentTypeParams = {
    event: KYCFlowEvent;
    iouPaymentType: PaymentMethodType;
    triggerKYCFlow: TriggerKYCFlow;
    /** The policy corresponding to iouReport.policyID. Used for billing restriction checks. */
    expenseReportPolicy: OnyxEntry<Policy>;
    policy: OnyxEntry<Policy>;
    onPress: (params: PaymentActionParams) => void;
    currentAccountID: number;
    currentEmail: string;
    hasViolations: boolean;
    isASAPSubmitBetaEnabled: boolean;
    confirmApproval?: () => void;
    iouReport?: OnyxEntry<Report>;
    iouReportTransactions: Transaction[];
    rules: OnyxCollection<Rule>;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    amountOwed: OnyxEntry<number>;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    ownerLogin: string | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    allTransactionViolations: OnyxCollection<TransactionViolations>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    isChatReportArchived: boolean;
};

type BusinessBankAccountOption = {
    text: string;
    description: string;
    icon: PaymentMethod['icon'];
    iconStyles: PaymentMethod['iconStyles'];
    iconSize: PaymentMethod['iconSize'];
    methodID: number | undefined;
};

type BillBankAccountBaseOption = {
    text: string;
    description?: string;
    icon: IconAsset;
    iconStyles?: StyleProp<ViewStyle>;
    iconWidth?: number;
    iconHeight?: number;
    shouldIgnoreCompactStyle: true;
};

type BillAddBankAccountBaseOption = {
    text: string;
    icon: IconAsset;
    onSelected: () => void;
};

type GetBillBankAccountOptionsParams<TOption> = {
    currency: string | undefined;
    bankAccounts: OnyxEntry<BankAccountList>;
    policyID: string | undefined;
    bankIcon: IconAsset;
    styles: ThemeStyles;
    translate: LocalizedTranslate;
    buildBankAccountOption: (baseOption: BillBankAccountBaseOption, methodID: number | undefined) => TOption;
    buildAddBankAccountOption: (baseOption: BillAddBankAccountBaseOption) => TOption;
};

/**
 * Auth rejects a wallet transfer to a bank account that is not open or not personal. The US check matches hasExpensifyPaymentMethod.
 */
function isWalletTransferBankAccount(bankAccountJSON: BankAccount): boolean {
    const bankAccount = new BankAccountModel(bankAccountJSON);

    return (
        bankAccount.getPendingAction() !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        bankAccount.isOpen() &&
        bankAccount.getType() === CONST.BANK_ACCOUNT.TYPE.PERSONAL &&
        bankAccount.getCountry() === CONST.COUNTRY.US
    );
}

function getWalletTransferBankAccounts(bankAccountList: Record<string, BankAccount>): Record<string, BankAccount> {
    return Object.fromEntries(Object.entries(bankAccountList).filter(([, bankAccount]) => isWalletTransferBankAccount(bankAccount)));
}

/**
 * Check to see if user has either a debit card or personal US bank account added that can be used with a wallet.
 */
function hasExpensifyPaymentMethod(fundList: Record<string, Fund>, bankAccountList: Record<string, BankAccount>, shouldIncludeDebitCard = true): boolean {
    const validBankAccount = Object.values(bankAccountList).some(isWalletTransferBankAccount);

    // Hide any billing cards that are not P2P debit cards for now because you cannot make them your default method, or delete them
    const validDebitCard = Object.values(fundList).some((card) => card?.accountData?.additionalData?.isP2PDebitCard ?? false);

    return validBankAccount || (shouldIncludeDebitCard && validDebitCard);
}

function getPaymentMethodDescription(
    accountType: AccountType,
    account: BankAccount['accountData'] | Fund['accountData'] | ACHAccount,
    translate: LocalizedTranslate,
    bankCurrency?: string,
): string {
    if (account) {
        if (accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT && 'accountNumber' in account) {
            return `${bankCurrency ? `${bankCurrency} ${CONST.DOT_SEPARATOR} ` : ''}${translate('paymentMethodList.accountLastFour')} ${account.accountNumber?.slice(-4)}`;
        }
        if (accountType === CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT && 'accountNumber' in account) {
            return `${translate('paymentMethodList.accountLastFour')} ${account.accountNumber?.slice(-4)}`;
        }
        if (accountType === CONST.PAYMENT_METHODS.DEBIT_CARD && 'cardNumber' in account) {
            return `${translate('paymentMethodList.cardLastFour')} ${account.cardNumber?.slice(-4)}`;
        }
    }
    return '';
}

/**
 * Get the PaymentMethods list
 */
function formatPaymentMethods(bankAccountList: Record<string, BankAccount>, fundList: Record<string, Fund> | Fund[], styles: ThemeStyles, translate: LocalizedTranslate): PaymentMethod[] {
    const combinedPaymentMethods: PaymentMethod[] = [];

    for (const bankAccount of Object.values(bankAccountList)) {
        // Add all bank accounts besides the wallet
        if (bankAccount?.accountData?.type === CONST.BANK_ACCOUNT_TYPES.WALLET) {
            continue;
        }

        const {icon, iconSize, iconHeight, iconWidth, iconStyles} = getBankIcon({
            bankName: bankAccount?.accountData?.additionalData?.bankName,
            isCard: false,
            styles,
        });
        combinedPaymentMethods.push({
            ...bankAccount,
            description: getPaymentMethodDescription(bankAccount?.accountType, bankAccount.accountData, translate, bankAccount.bankCurrency),
            icon,
            iconSize,
            iconHeight,
            iconWidth,
            iconStyles,
        });
    }

    for (const card of Object.values(fundList)) {
        const {icon, iconSize, iconHeight, iconWidth, iconStyles} = getBankIcon({bankName: card?.accountData?.bank, isCard: true, styles});
        combinedPaymentMethods.push({
            ...card,
            description: getPaymentMethodDescription(card?.accountType, card.accountData, translate),
            icon,
            iconSize,
            iconHeight,
            iconWidth,
            iconStyles,
        });
    }

    return combinedPaymentMethods;
}

/**
 * Ensures data has the shape of AccountData so we can safely read values from it without type casting.
 */
function isAccountData(data: unknown): data is AccountData {
    return typeof data === 'object' && data !== null && 'type' in data && 'state' in data;
}

/**
 * Returns the account data only when it belongs to a bank account.
 * Debit cards are in the same payment method list, and `accountType` is optional in Onyx, so only account data that has a `type` belongs to a bank account.
 */
function getBankAccountData(accountData: BankAccount['accountData'] | Fund['accountData']) {
    return accountData && 'type' in accountData ? accountData : undefined;
}

/**
 * Returns whether a payment method's bank currency matches the given currency.
 * When no currency is provided, all methods are considered a match.
 */
function matchesCurrency(method: PaymentMethod, currency?: string): boolean {
    return !currency || ('bankCurrency' in method && method.bankCurrency === currency);
}

/**
 * Returns all valid business bank accounts for the pay menu.
 * Allows admins to pay with any business bank account they have access to, not only the workspace-linked one.
 * The workspace's default bank account is listed first when it is eligible. All other accounts keep their order.
 */
function getBusinessBankAccountOptions(
    formattedPaymentMethods: PaymentMethod[],
    currency?: string,
    defaultBankAccountID?: number,
    isMismatchedReimbursementCurrencyBetaEnabled = false,
    isCompanyPaidFXEnabled = false,
): BusinessBankAccountOption[] {
    const options = formattedPaymentMethods
        .filter((method) => {
            if (!isAccountData(method?.accountData)) {
                return false;
            }
            const accountData = method.accountData;
            return (
                accountData.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
                !accountData.additionalData?.isForABA &&
                (accountData.state === CONST.BANK_ACCOUNT.STATE.OPEN || accountData.state === CONST.BANK_ACCOUNT.STATE.LOCKED || isBankAccountPartiallySetup(accountData.state)) &&
                method?.methodID != null &&
                (matchesCurrency(method, currency) || (isCompanyPaidFXEnabled && canUseMismatchedCurrencyBankAccount(method, isMismatchedReimbursementCurrencyBetaEnabled)))
            );
        })
        .map((formattedPaymentMethod) => ({
            text: formattedPaymentMethod?.title ?? '',
            description: formattedPaymentMethod?.description ?? '',
            icon: formattedPaymentMethod?.icon,
            iconStyles: formattedPaymentMethod?.iconStyles,
            iconSize: formattedPaymentMethod?.iconSize,
            methodID: formattedPaymentMethod?.methodID,
        }));

    const defaultOption = defaultBankAccountID === undefined ? undefined : options.find((option) => option.methodID === defaultBankAccountID);
    if (!defaultOption) {
        return options;
    }

    return [defaultOption, ...options.filter((option) => option !== defaultOption)];
}

/**
 * Select a partially-setup BBA toggles either BBA setup flow to continue setup or fixing instructions when validation failed.
 *
 * @param policy - the workspace the report is paid from
 * @returns true when it navigated, meaning the caller must abandon its payment flow.
 */
function selectPartiallySetupBankAccount({
    accountData,
    methodID,
    policy,
}: {
    accountData: Pick<AccountData, 'state' | 'policyIDs'> | undefined;
    methodID: number | undefined;
    policy: OnyxEntry<Pick<Policy, 'id' | 'achAccount'>>;
}): boolean {
    if (!methodID) {
        return false;
    }

    if (accountData?.state === CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED) {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.FIX_BANK_ACCOUNT.getRoute(methodID.toString())));
        return true;
    }

    if (isBankAccountPartiallySetup(accountData?.state)) {
        // Finishing setup with a policyID connects the account to that workspace, so setup resumes in the workspace the account
        // already belongs to: the paying workspace when it is that workspace's account, otherwise the one in `policyIDs`. The backend
        // only lists workspaces the user owns there, so an admin's standalone account resumes by its ID alone and can't replace the
        // paying workspace's bank account.
        const resumePolicyID = methodID === policy?.achAccount?.bankAccountID ? policy?.id : accountData?.policyIDs?.at(0);
        const backTo = Navigation.getActiveRoute();
        navigateToBankAccountRoute(resumePolicyID ? {policyID: resumePolicyID, backTo} : {bankAccountID: methodID, backTo});
        return true;
    }

    return false;
}

function calculateWalletTransferBalanceFee(currentBalance: number, methodType: string): number {
    const transferMethodTypeFeeStructure =
        methodType === CONST.WALLET.TRANSFER_METHOD_TYPE.INSTANT ? CONST.WALLET.TRANSFER_METHOD_TYPE_FEE.INSTANT : CONST.WALLET.TRANSFER_METHOD_TYPE_FEE.ACH;
    const calculateFee = Math.ceil(currentBalance * (transferMethodTypeFeeStructure.RATE / 100));
    return Math.max(calculateFee, transferMethodTypeFeeStructure.MINIMUM_FEE);
}

/**
 * Determines the appropriate payment action based on user validation and policy restrictions.
 * It navigates users to verification pages if necessary, triggers KYC flows for specific payment methods,
 * handles direct approvals, or proceeds with basic payment processing.
 */
const selectPaymentType = (params: SelectPaymentTypeParams) => {
    const {
        event,
        iouPaymentType,
        triggerKYCFlow,
        expenseReportPolicy,
        policy,
        onPress,
        currentAccountID,
        currentEmail,
        hasViolations,
        isASAPSubmitBetaEnabled,
        confirmApproval,
        iouReport,
        iouReportTransactions,
        rules,
        userBillingGracePeriodEnds,
        amountOwed,
        ownerBillingGracePeriodEnd,
        delegateAccountID,
        isTrackIntentUser,
        ownerLogin,
        getCurrencyDecimals,
        allTransactionViolations,
        personalDetailsByLogins,
        isChatReportArchived,
    } = params;
    if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentAccountID)) {
        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
        return;
    }

    if (iouPaymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY || iouPaymentType === CONST.IOU.PAYMENT_TYPE.VBBA) {
        triggerKYCFlow({
            event,
            iouPaymentType,
            policy,
            personalBankAccountOnSuccessFallbackRoute: ROUTES.ENABLE_PAYMENTS,
        });
        return;
    }

    if (iouPaymentType === CONST.IOU.REPORT_ACTION_TYPE.APPROVE) {
        if (confirmApproval) {
            confirmApproval();
        } else {
            approveMoneyRequest({
                expenseReport: iouReport,
                expenseReportTransactions: iouReportTransactions,
                expenseReportPolicy,
                rules,
                currentUserAccountIDParam: currentAccountID,
                currentUserEmailParam: currentEmail,
                hasViolations,
                isASAPSubmitBetaEnabled,
                userBillingGracePeriodEnds,
                amountOwed,
                ownerBillingGracePeriodEnd,
                ownerLogin,
                full: true,
                delegateAccountID,
                isTrackIntentUser,
                getCurrencyDecimals,
                allTransactionViolations,
                personalDetailsByLogins,
                isChatReportArchived,
            });
        }
        return;
    }

    onPress({paymentType: iouPaymentType});
};

type ApproveActionType = Extract<ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>, 'approve'>;
type PaymentOption = PopoverMenuItem & DropdownOption<ValueOf<typeof CONST.IOU.PAYMENT_TYPE>>;
type PaymentOrApproveOption = Merge<PaymentOption, {value?: PaymentOption['value'] | ApproveActionType | typeof CONST.PAYMENT_METHODS.ABA}>;
type WorkspacePolicyPaymentOption = PopoverMenuItem & {workspacePolicy: Policy};

const isSecondaryActionAPaymentOption = (item: PopoverMenuItem): item is PaymentOption => {
    if (!('value' in item)) {
        return false;
    }
    const isPaymentInArray = Object.values(CONST.IOU.PAYMENT_TYPE).filter((type) => type === item.value);
    return isPaymentInArray.length > 0;
};

const isSecondaryActionAWorkspacePolicyOption = (item: PopoverMenuItem): item is WorkspacePolicyPaymentOption => 'workspacePolicy' in item && !!item.workspacePolicy;

/**
 * Get the appropriate payment type, policy from context (policy related to payment type), policy from payment method, and whether a payment method should be selected
 * based on the provided payment method, active admin policies, and valid business bank account options.
 */
function getActivePaymentType(
    paymentMethod: string | undefined,
    activeAdminPolicies: readonly Policy[],
    businessBankAccountOptions: BankAccountMenuItem[] | undefined,
    policyID?: string | undefined,
) {
    const isPaymentMethod = Object.values(CONST.PAYMENT_METHODS).some((method) => method === paymentMethod);

    let paymentType;
    switch (paymentMethod) {
        case CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT:
            paymentType = CONST.IOU.PAYMENT_TYPE.EXPENSIFY;
            break;
        case CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT:
            paymentType = CONST.IOU.PAYMENT_TYPE.VBBA;
            break;
        default:
            paymentType = CONST.IOU.PAYMENT_TYPE.ELSEWHERE;
            break;
    }

    // Policy related to the context ie: Policy related to opened chat
    const policyFromContext = activeAdminPolicies.find((activePolicy) => activePolicy.id === policyID);

    // Policy that is part of payment method ie: Policy when user presses on 'Pay via workspace' option
    const policyFromPaymentMethod = activeAdminPolicies.find((activePolicy) => activePolicy.id === paymentMethod);

    // When user explicitly selects "Pay Elsewhere" / "Mark as Paid" or "Pay via ABA", don't require payment method selection since payment happens outside of Expensify
    const isPaidOutsideExpensify = paymentMethod === CONST.IOU.PAYMENT_TYPE.ELSEWHERE || paymentMethod === CONST.PAYMENT_METHODS.ABA;
    const shouldSelectPaymentMethod = !isPaidOutsideExpensify && (isPaymentMethod || !isEmpty(businessBankAccountOptions));

    return {
        paymentType,
        policyFromContext,
        policyFromPaymentMethod,
        shouldSelectPaymentMethod,
    };
}

/**
 * Only Mark as paid can be queued offline. Other payment types may need KYC or bank account setup, and paying all
 * matching reports needs the server to resolve which reports the search query matches.
 */
function canPayOffline(paymentType: string | undefined, areAllMatchingItemsSelected: boolean): boolean {
    return paymentType === CONST.IOU.PAYMENT_TYPE.ELSEWHERE && !areAllMatchingItemsSelected;
}

const KNOWN_SKIPPED_ABA_REPORT_REASONS = new Set<string>(Object.values(CONST.ABA_SKIPPED_REPORT_REASON));

type SkippedABAReportsMessage = {
    /** Why the reports were left out of the ABA file */
    message: string;

    /** The reports left out for this reason, when the admin can do something about them */
    reportIDs?: string[];
};

/** Returns the reasons why reports were left out of an ABA file, each with the reports left out for it when the admin can act on them */
function getSkippedABAReportsMessages(skippedReportIDs: ExportDownload['skippedReportIDs'], translate: LocalizedTranslate): SkippedABAReportsMessage[] {
    const getReportIDs = (reason: string) => (skippedReportIDs?.[reason] ?? []).map(String);
    const messages: SkippedABAReportsMessage[] = [];
    const missingDepositAccountReportIDs = getReportIDs(CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT);
    if (missingDepositAccountReportIDs.length) {
        messages.push({message: translate('iou.submittersMissingABADepositAccount'), reportIDs: missingDepositAccountReportIDs});
    }
    // Reports with nothing to pay are purely informational, so this message doesn't link to them
    if (getReportIDs(CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY).length) {
        messages.push({message: translate('iou.reportsWithNothingToPayViaABA')});
    }
    // Fall back to a generic message if there are skipped reports where we don't have the reason in App yet
    const unknownReasonReportIDs = Object.keys(skippedReportIDs ?? {})
        .filter((reason) => !KNOWN_SKIPPED_ABA_REPORT_REASONS.has(reason))
        .flatMap(getReportIDs);
    if (unknownReasonReportIDs.length) {
        messages.push({message: translate('iou.reportsLeftOutOfABAFile'), reportIDs: unknownReasonReportIDs});
    }
    return messages;
}

/** Returns the bank payment options for a USD bill, or a fallback option to add a business bank account. */
function getBillBankAccountOptions<TOption>({
    currency,
    bankAccounts,
    policyID,
    bankIcon,
    styles,
    translate,
    buildBankAccountOption,
    buildAddBankAccountOption,
}: GetBillBankAccountOptionsParams<TOption>): TOption[] {
    // ACH payments only move USD, so bills in other currencies can only be marked as paid.
    if (currency !== CONST.CURRENCY.USD) {
        return [];
    }

    const formattedAccounts = formatPaymentMethods(getPayableBillBankAccounts(bankAccounts), {}, styles, translate);
    if (formattedAccounts.length > 0) {
        return formattedAccounts.map((bank) => {
            const isFallbackIcon = typeof bank.icon === 'number';
            return buildBankAccountOption(
                {
                    text: bank.title ?? '',
                    description: bank.description,
                    icon: isFallbackIcon ? bankIcon : bank.icon,
                    iconStyles: isFallbackIcon ? undefined : bank.iconStyles,
                    iconWidth: isFallbackIcon ? undefined : bank.iconSize,
                    iconHeight: isFallbackIcon ? undefined : bank.iconSize,
                    shouldIgnoreCompactStyle: true,
                },
                bank.methodID,
            );
        });
    }

    return [
        buildAddBankAccountOption({
            text: translate('iou.settleBusiness'),
            icon: bankIcon,
            onSelected: () => Navigation.navigate(policyID ? ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID}) : ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute()),
        }),
    ];
}

export {
    canPayOffline,
    getBillBankAccountOptions,
    getSkippedABAReportsMessages,
    hasExpensifyPaymentMethod,
    getWalletTransferBankAccounts,
    getPaymentMethodDescription,
    formatPaymentMethods,
    getBankAccountData,
    getBusinessBankAccountOptions,
    selectPartiallySetupBankAccount,
    matchesCurrency,
    calculateWalletTransferBalanceFee,
    selectPaymentType,
    isSecondaryActionAPaymentOption,
    isSecondaryActionAWorkspacePolicyOption,
    getActivePaymentType,
};
export type {KYCFlowEvent, TriggerKYCFlow, PaymentOrApproveOption, SelectPaymentTypeParams, WorkspacePolicyPaymentOption};
