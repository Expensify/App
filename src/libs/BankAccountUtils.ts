import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type useConfirmModal from '@hooks/useConfirmModal';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ABA_BANK_DETAILS_INPUT_IDS from '@src/types/form/ABABankDetailsInputIDs';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type * as OnyxTypes from '@src/types/onyx';
import type AccountData from '@src/types/onyx/AccountData';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type PaymentMethod from '@src/types/onyx/PaymentMethod';
import type {ACHAccount} from '@src/types/onyx/Policy';
import type {ACHData} from '@src/types/onyx/ReimbursementAccount';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';

import {isCorpayCurrency} from './BankAccountFields';
import {hasOwnKey} from './ObjectUtils';

const DIRECT_BANK_ACCOUNT_CURRENCIES = new Set<string>([CONST.CURRENCY.USD, CONST.CURRENCY.AUD, CONST.CURRENCY.CAD]);

/** Responses of the additional KYB verification checks, hinting at which documents the user still needs to upload */
type KYBVerificationResponses = NonNullable<ACHData['verifications']>['externalApiResponses'];

type BankAccountConnectionStatus = {
    labelKey: TranslationPaths;
    tone: 'default' | 'success' | 'danger';
    badgeTone?: 'default' | 'success' | 'danger';
    messageKey?: TranslationPaths;
    actionKey?: TranslationPaths;
    requiresUnlockHandler?: boolean;
    requiresPlaidHandler?: boolean;
    requiresFixHandler?: boolean;
    tooltipKey?: TranslationPaths;
    brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
};

function getDefaultCompanyWebsite(session: OnyxEntry<OnyxTypes.Session>, account: OnyxEntry<OnyxTypes.Account>, shouldShowPublicDomain = false): string {
    return account?.isFromPublicDomain && !shouldShowPublicDomain ? '' : `https://www.${Str.extractEmailDomain(session?.email ?? '')}`;
}

function getLastFourDigits(bankAccountNumber: string): string {
    return bankAccountNumber ? bankAccountNumber.slice(-4) : '';
}

/**
 * Normalizes a BSB entered without a dash to match the backend's expected xxx-xxx form.
 */
function normalizeBSB(bsbNumber: string): string {
    const digits = bsbNumber.replace('-', '');
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

/**
 * Checks the format of the BSB and account number on an ABA bank account form. Empty fields get no error here, so each form reports them as required.
 */
function getABABankDetailsErrors(bsbNumber: string, accountNumber: string, translate: LocalizedTranslate): Partial<Record<ValueOf<typeof ABA_BANK_DETAILS_INPUT_IDS>, string>> {
    const errors: Partial<Record<ValueOf<typeof ABA_BANK_DETAILS_INPUT_IDS>, string>> = {};
    if (bsbNumber && !CONST.BANK_ACCOUNT.REGEX.AU_BSB_NUMBER.test(bsbNumber)) {
        errors[ABA_BANK_DETAILS_INPUT_IDS.BSB_NUMBER] = translate('bankAccount.error.bsbNumber');
    }
    if (accountNumber && !CONST.BANK_ACCOUNT.REGEX.AU_ACCOUNT_NUMBER.test(accountNumber)) {
        errors[ABA_BANK_DETAILS_INPUT_IDS.ACCOUNT_NUMBER] = translate('bankAccount.error.accountNumber');
    }
    return errors;
}

/**
 * Renders a bank account as `${friendlyBankName} xx${last4}` for Search filter
 * pickers, chips, and autocomplete suggestions. Falls back to GENERIC_BANK when
 * the bank name is missing or not in CONST.BANK_NAMES_USER_FRIENDLY.
 */
function getBankAccountSearchLabel(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): string {
    // BE returns bankName with the first letter uppercase (e.g. "Chase") but CONST.BANK_NAMES_USER_FRIENDLY keys are lowercase, so lowercase before the lookup.
    const bankName = bankAccount?.accountData?.additionalData?.bankName?.toLowerCase();
    const bankNames = CONST.BANK_NAMES_USER_FRIENDLY;
    const accountNumber = bankAccount?.accountData?.accountNumber ?? '';
    const formattedBankName = bankName && hasOwnKey(bankNames, bankName) ? bankNames[bankName] : bankNames[CONST.BANK_NAMES.GENERIC_BANK];
    const maskedNumber = accountNumber ? `xx${getLastFourDigits(accountNumber)}` : '';
    return maskedNumber ? `${formattedBankName} ${maskedNumber}` : formattedBankName;
}

function isBankAccountPartiallySetup(state: string | undefined) {
    return (
        state === CONST.BANK_ACCOUNT.STATE.SETUP ||
        state === CONST.BANK_ACCOUNT.STATE.VERIFYING ||
        state === CONST.BANK_ACCOUNT.STATE.PENDING ||
        state === CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED
    );
}

function getBankAccountState(accountData: AccountData | undefined): string | undefined {
    if (!accountData) {
        return undefined;
    }

    return accountData.state;
}

function hasBankAccountAllowDebit(accountData: AccountData | undefined): boolean {
    if (!accountData) {
        return false;
    }

    return !!accountData.allowDebit;
}

function isConnectedViaPlaid(accountData: AccountData | undefined): boolean {
    if (!accountData) {
        return false;
    }

    return !!accountData.plaidAccountID || !!accountData.additionalData?.plaidAccountID;
}

function hasBrokenPlaidConnection(accountData: AccountData | undefined): boolean {
    if (!accountData) {
        return false;
    }

    return !!accountData.additionalData?.verifications?.externalApiResponses?.plaidAssets?.needsFixing;
}

/**
 * Whether the bank account can be connected via Plaid:
 * - Provisioned as the Expensify Card settlement account; or
 * - Linked policy is on Expensify Card waitlist (NVP_EXPENSIFY_ON_CARD_WAITLIST)
 */
function canLinkPlaid(bankAccount: {isExpensifyCardSettlementAccount?: boolean; accountData?: AccountData} | null | undefined, cardOnWaitlistPolicyIDs: Set<string> | undefined): boolean {
    if (!bankAccount) {
        return false;
    }

    if (bankAccount.isExpensifyCardSettlementAccount || bankAccount.accountData?.isExpensifyCardSettlementAccount) {
        return true;
    }

    const policyID = bankAccount.accountData?.additionalData?.policyID;
    if (policyID && cardOnWaitlistPolicyIDs?.has(policyID)) {
        return true;
    }

    for (const id of bankAccount.accountData?.policyIDs ?? []) {
        if (cardOnWaitlistPolicyIDs?.has(id)) {
            return true;
        }
    }

    return false;
}

function hasInsufficientFundsError(accountData: AccountData | undefined): boolean {
    if (!accountData?.additionalData?.lastNocCode) {
        return false;
    }
    return CONST.BANK_ACCOUNT.NOC_CODE.INSUFFICIENT_FUNDS.includes(accountData.additionalData.lastNocCode);
}

function hasDebitBlockedError(accountData: AccountData | undefined): boolean {
    if (!accountData?.additionalData?.lastNocCode) {
        return false;
    }
    return CONST.BANK_ACCOUNT.NOC_CODE.DEBIT_BLOCKED.includes(accountData.additionalData.lastNocCode);
}

function getIncompleteBankAccountStatus(): BankAccountConnectionStatus {
    return {
        labelKey: 'walletPage.bankAccountStatus.incomplete',
        messageKey: 'walletPage.bankAccountStatus.finishAddingBankAccount',
        actionKey: 'walletPage.bankAccountStatus.finish',
        tone: 'danger',
        brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
    };
}

/**
 * Only the USD flow has a test transaction step, and the backend puts non-USD accounts in PENDING while they are still
 * being set up. So for those, PENDING means the setup is incomplete rather than waiting on the user to confirm test
 * transactions.
 *
 * This keys off currency rather than country because currency is what selects the flow everywhere else. See
 * ReimbursementAccountPage, which routes a PENDING account to the validation (test transaction) step only when the
 * currency is USD. An absent currency is treated as USD, matching BankAccount.getCurrency().
 */
function getBankAccountConnectionStatus(accountData: AccountData | undefined, currency?: string, canBankAccountLinkPlaid = false): BankAccountConnectionStatus | undefined {
    if (!accountData) {
        return undefined;
    }

    const {state, type, additionalData: {country = CONST.COUNTRY.US} = {}} = accountData;
    if (canBankAccountLinkPlaid && country === CONST.COUNTRY.US && state === CONST.BANK_ACCOUNT.STATE.OPEN && type === CONST.BANK_ACCOUNT.TYPE.BUSINESS) {
        if (hasBrokenPlaidConnection(accountData)) {
            return {
                requiresPlaidHandler: true,
                labelKey: 'walletPage.bankAccountStatus.active',
                messageKey: 'walletPage.bankAccountStatus.plaidBrokenReconnect',
                actionKey: 'common.actionBadge.fix',
                tone: 'danger',
                badgeTone: 'success',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            };
        }
        if (!isConnectedViaPlaid(accountData)) {
            return {
                requiresPlaidHandler: true,
                labelKey: 'walletPage.bankAccountStatus.active',
                messageKey: 'walletPage.bankAccountStatus.plaidConnectForLimit',
                actionKey: 'walletPage.bankAccountStatus.connect',
                tone: 'success',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.INFO,
            };
        }
    }

    if (state === CONST.BANK_ACCOUNT.STATE.PENDING && !!currency && currency !== CONST.CURRENCY.USD) {
        return getIncompleteBankAccountStatus();
    }

    switch (state) {
        case CONST.BANK_ACCOUNT.STATE.OPEN:
            return {
                labelKey: 'walletPage.bankAccountStatus.active',
                tone: 'success',
            };
        case CONST.BANK_ACCOUNT.STATE.SETUP:
            return getIncompleteBankAccountStatus();
        case CONST.BANK_ACCOUNT.STATE.PENDING:
            return {
                labelKey: 'walletPage.bankAccountStatus.pending',
                messageKey: 'walletPage.bankAccountStatus.confirmTestTransactions',
                actionKey: 'common.confirm',
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            };
        case CONST.BANK_ACCOUNT.STATE.VERIFYING:
            return {
                labelKey: 'walletPage.bankAccountStatus.verifying',
                tooltipKey: 'walletPage.bankAccountStatus.reviewingDocumentation',
                tone: 'default',
            };
        case CONST.BANK_ACCOUNT.STATE.LOCKED:
            return {
                labelKey: 'common.locked',
                messageKey: 'walletPage.bankAccountStatus.accountRequiresAttention',
                actionKey: 'walletPage.bankAccountStatus.unlock',
                requiresUnlockHandler: true,
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            };
        case CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED: {
            if (hasInsufficientFundsError(accountData)) {
                return {
                    labelKey: 'walletPage.bankAccountStatus.pending',
                    messageKey: 'walletPage.bankAccountStatus.insufficientFunds',
                    actionKey: 'common.actionBadge.fix',
                    requiresFixHandler: true,
                    tone: 'danger',
                    brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
                };
            }
            if (hasDebitBlockedError(accountData)) {
                return {
                    labelKey: 'walletPage.bankAccountStatus.pending',
                    messageKey: 'walletPage.bankAccountStatus.debitBlocked',
                    actionKey: 'common.actionBadge.fix',
                    requiresFixHandler: true,
                    tone: 'danger',
                    brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
                };
            }
            return {
                labelKey: 'walletPage.bankAccountStatus.pending',
                messageKey: 'walletPage.bankAccountStatus.validationFailedFallback',
                requiresFixHandler: true,
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            };
        }
        default:
            return undefined;
    }
}

/**
 * A BUSINESS account in a state that has actually been usable for paying expenses (anything other than SETUP / VERIFYING / PENDING).
 * Used by the search picker, the autocomplete suggestions, and the advanced-filter visibility gate so all three surfaces accept and count the same set of accounts.
 */
function isFilterableBankAccount(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): boolean {
    return bankAccount?.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS && !isBankAccountPartiallySetup(bankAccount?.accountData?.state);
}

/**
 * A verified (OPEN) USD business bank account that is not already set up for global reimbursements can start the Wise flow.
 * Pass the record's top-level `bankCurrency` when available, since the nested `additionalData.currency` is optional.
 */
function isBankAccountEligibleForGlobalReimbursements(accountData: AccountData | undefined, bankCurrency?: string): boolean {
    return (
        // `||` not `??`: bankCurrency can be an empty string, which should fall through to additionalData.
        (bankCurrency || accountData?.additionalData?.currency) === CONST.CURRENCY.USD &&
        accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
        // Corpay accounts are marked by their verification, Wise accounts by the flag the backend sets once Wise approves the business
        !accountData.additionalData?.verifications?.corpay &&
        accountData.additionalData?.isGlobalReimbursementEnabled !== true &&
        accountData.state === CONST.BANK_ACCOUNT.STATE.OPEN
    );
}

/**
 * Whether a payment from this account would be rejected until global reimbursements are set up, so the onboarding should open instead of paying.
 * An account without the flag counts too, because the backend only pays through global reimbursements once the flag is `true`.
 */
function shouldSetUpGlobalReimbursementsBeforePaying(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): boolean {
    return isBankAccountEligibleForGlobalReimbursements(bankAccount?.accountData, bankAccount?.bankCurrency);
}

/**
 * Whether the bank account row shows that global reimbursements are enabled. Only an explicit `true` counts, the same flag the backend checks before paying.
 */
function isGlobalReimbursementsEnabled(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): boolean {
    return bankAccount?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && bankAccount?.accountData?.additionalData?.isGlobalReimbursementEnabled === true;
}

function isCorpayNonUSBankAccount(bankAccount: OnyxEntry<OnyxTypes.BankAccount | PaymentMethod>): boolean {
    if (!bankAccount || !('bankCountry' in bankAccount) || !('accountData' in bankAccount)) {
        return false;
    }
    return bankAccount.accountData?.additionalData?.globalReimbursementProvider === CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY && bankAccount.bankCountry !== CONST.COUNTRY.US;
}

/**
 * Whether this bank account can pay a workspace whose currency is different from the account currency.
 * Only an OPEN non-US Corpay account qualifies, and only when the mismatched reimbursement currency beta is on.
 */
function canUseMismatchedCurrencyBankAccount(bankAccount: OnyxEntry<OnyxTypes.BankAccount | PaymentMethod>, isMismatchedReimbursementCurrencyBetaEnabled: boolean): boolean {
    if (!isMismatchedReimbursementCurrencyBetaEnabled || !bankAccount || !('bankCountry' in bankAccount)) {
        return false;
    }
    return isCorpayNonUSBankAccount(bankAccount) && bankAccount.accountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN;
}

function getPolicyACHAccountWithState(achAccount: OnyxEntry<ACHAccount>, reimbursementAccountAchState?: string): OnyxEntry<ACHAccount> {
    return achAccount && {...achAccount, state: achAccount.state ?? reimbursementAccountAchState};
}

/**
 * Returns the currency of the bank account linked to the workspace.
 * Uses `achAccount.bankCurrency` first, then the linked account in `bankAccountList`. Returns undefined when neither has a currency.
 */
function getPolicyBankAccountCurrency(achAccount: OnyxEntry<ACHAccount>, bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): string | undefined {
    if (achAccount?.bankCurrency) {
        return achAccount.bankCurrency;
    }
    if (!achAccount?.bankAccountID) {
        return undefined;
    }
    return bankAccountList?.[achAccount.bankAccountID]?.bankCurrency ?? undefined;
}

/**
 * Whether the bank account linked to the workspace can pay a workspace in a different currency.
 * `achAccount` has no provider or country, so when the user has a copy of the linked account in `bankAccountList`, the copy must also be a non-US Corpay account.
 * Without a copy, only the state and `bankCurrency` of `achAccount` can be checked.
 */
function canUseMismatchedCurrencyPolicyBankAccount(
    achAccount: OnyxEntry<ACHAccount>,
    isMismatchedReimbursementCurrencyBetaEnabled: boolean,
    shouldAllowLockedAccount = false,
    bankAccountList?: OnyxEntry<OnyxTypes.BankAccountList>,
): boolean {
    const isStateAllowed = achAccount?.state === CONST.BANK_ACCOUNT.STATE.OPEN || (shouldAllowLockedAccount && achAccount?.state === CONST.BANK_ACCOUNT.STATE.LOCKED);
    if (!isMismatchedReimbursementCurrencyBetaEnabled || !getPolicyBankAccountCurrency(achAccount, bankAccountList) || !isStateAllowed) {
        return false;
    }
    const linkedBankAccount = achAccount.bankAccountID ? bankAccountList?.[achAccount.bankAccountID] : undefined;
    const bankCurrency = getPolicyBankAccountCurrency(achAccount, bankAccountList) ?? '';
    if (linkedBankAccount) {
        return isCorpayNonUSBankAccount(linkedBankAccount) && !DIRECT_BANK_ACCOUNT_CURRENCIES.has(bankCurrency);
    }
    return isCorpayCurrency(bankCurrency) && !DIRECT_BANK_ACCOUNT_CURRENCIES.has(bankCurrency);
}

/**
 * Whether the bank account linked to the workspace can pay a workspace in `currency` although the account is in a different currency.
 * Returns false when the account currency is the same as `currency`, because no mismatch exists.
 */
function isPolicyBankAccountCurrencyMismatched(
    achAccount: OnyxEntry<ACHAccount>,
    currency: string | undefined,
    isMismatchedReimbursementCurrencyBetaEnabled: boolean,
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>,
    shouldAllowLockedAccount = false,
): boolean {
    return (
        canUseMismatchedCurrencyPolicyBankAccount(achAccount, isMismatchedReimbursementCurrencyBetaEnabled, shouldAllowLockedAccount, bankAccountList) &&
        getPolicyBankAccountCurrency(achAccount, bankAccountList) !== currency
    );
}

type WiseQuotePaymentParams = {
    paymentType: PaymentMethodType;
    methodID?: number;
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>;
    isWiseReimbursementsBetaEnabled: boolean;
    iouReport?: Pick<OnyxTypes.Report, 'currency' | 'nextStep'>;
    policy?: Pick<OnyxTypes.Policy, 'achAccount'>;
    wiseQuoteID?: string;
};

/** Without a chosen account the backend pays from the workspace account */
function getBankAccountIDForPayment({methodID, policy}: Pick<WiseQuotePaymentParams, 'methodID' | 'policy'>): number | undefined {
    return methodID ?? policy?.achAccount?.bankAccountID;
}

/** The business bank account a payment debits, for admins in the Wise beta */
function getBusinessBankAccountForPayment({
    paymentType,
    methodID,
    bankAccountList,
    isWiseReimbursementsBetaEnabled,
    policy,
}: Pick<WiseQuotePaymentParams, 'paymentType' | 'methodID' | 'bankAccountList' | 'isWiseReimbursementsBetaEnabled' | 'policy'>): OnyxTypes.BankAccount | undefined {
    const bankAccountID = getBankAccountIDForPayment({methodID, policy});
    if (!isWiseReimbursementsBetaEnabled || paymentType !== CONST.IOU.PAYMENT_TYPE.VBBA || !bankAccountID) {
        return undefined;
    }
    return bankAccountList?.[bankAccountID];
}

/** The Wise account a business bank account payment debits */
function getWiseBankAccountForPayment(params: WiseQuotePaymentParams): OnyxTypes.BankAccount | undefined {
    const bankAccount = getBusinessBankAccountForPayment(params);
    const isWiseAccount = isGlobalReimbursementsEnabled(bankAccount) && bankAccount?.accountData?.additionalData?.globalReimbursementProvider === CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE;
    return isWiseAccount ? bankAccount : undefined;
}

/** Whether the submitter is paid in another currency than the bank account holds */
function isPaidInDifferentCurrency(bankAccount: OnyxTypes.BankAccount, depositCurrency: string | undefined): boolean {
    // `||` instead of `??`, because bankCurrency can be an empty string, which falls through to additionalData
    const bankCurrency = bankAccount.bankCurrency || bankAccount.accountData?.additionalData?.currency;
    return !!depositCurrency && depositCurrency !== bankCurrency;
}

/**
 * Whether to ask Wise for a quote, which happens when the submitter is paid in another currency than the bank account, or the backend flags the report.
 * The backend flags reports only when the workspace account pays them, and names the deposit currency for domestic reports too.
 */
function shouldGetWiseQuote(params: WiseQuotePaymentParams): boolean {
    const bankAccount = getWiseBankAccountForPayment(params);
    if (!bankAccount) {
        return false;
    }
    const isWorkspaceAccount = getBankAccountIDForPayment(params) === params.policy?.achAccount?.bankAccountID;
    return (isWorkspaceAccount && !!params.iouReport?.nextStep?.requiresGlobalReimbursement) || isPaidInDifferentCurrency(bankAccount, params.iouReport?.nextStep?.depositCurrency);
}

/** Whether the admin confirms the Wise quote before paying, which happens when the submitter is paid in another currency than the bank account */
function shouldConfirmWiseQuoteBeforePaying(params: WiseQuotePaymentParams): boolean {
    const bankAccount = getWiseBankAccountForPayment(params);
    return !params.wiseQuoteID && !!bankAccount && isPaidInDifferentCurrency(bankAccount, params.iouReport?.nextStep?.depositCurrency);
}

/**
 * Whether the business was already submitted to Wise. Wise has a status for the business only once it was submitted.
 */
function isWiseOnboardingSubmitted(accountData: AccountData | undefined): boolean {
    return !!accountData?.additionalData?.wise?.status;
}

/**
 * Whether the admin saved part of the Wise onboarding for any of their bank accounts. The server sets Wise as the provider on the first saved page,
 * and from then on Wallet shows the account's setup so the admin can return to it.
 * An account deleted offline still counts until the server removes it, so the banners don't show up before the deletion goes through.
 */
function hasStartedWiseOnboarding(bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): boolean {
    return Object.values(bankAccountList ?? {}).some((bankAccount) => bankAccount?.accountData?.additionalData?.globalReimbursementProvider === CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE);
}

/**
 * Picks the bank account the Wallet global reimbursements banner points to: the most recently added eligible account.
 */
function getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): number | undefined {
    // Once any account has a Wise setup, Wallet shows where it stands, so the banner has nothing left to promote
    if (hasStartedWiseOnboarding(bankAccountList)) {
        return undefined;
    }

    const newest = Object.values(bankAccountList ?? {}).reduce<AccountData | undefined>((latest, bankAccount) => {
        // Accounts deleted offline stay in the list until the request syncs
        if (bankAccount.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            return latest;
        }

        const accountData = bankAccount.accountData;
        if (!accountData?.bankAccountID || !isBankAccountEligibleForGlobalReimbursements(accountData, bankAccount.bankCurrency)) {
            return latest;
        }

        if (!latest) {
            return accountData;
        }

        // `created` is a DB timestamp, so string comparison orders accounts chronologically. When two accounts share the same second, the higher bank account ID wins.
        const created = accountData.created ?? '';
        const latestCreated = latest.created ?? '';
        const isNewer = created > latestCreated || (created === latestCreated && accountData.bankAccountID > (latest.bankAccountID ?? CONST.DEFAULT_NUMBER_ID));

        return isNewer ? accountData : latest;
    }, undefined);

    return newest?.bankAccountID;
}

/**
 * Picks the bank account the Workspace Workflows global reimbursements banner points to: the workspace's connected account, when it is eligible.
 */
function getWorkspaceWiseGlobalReimbursementsBannerBankAccountID(policy: OnyxEntry<OnyxTypes.Policy>, bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): number | undefined {
    // Only "Reimburse via Expensify" pays out of the connected account, so the other choices have nothing to enable
    if (policy?.reimbursementChoice !== CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES) {
        return undefined;
    }

    const bankAccountID = policy.achAccount?.bankAccountID;
    if (!bankAccountID) {
        return undefined;
    }

    // Once any account has a Wise setup, Wallet shows where it stands, so the banner has nothing left to promote
    if (hasStartedWiseOnboarding(bankAccountList)) {
        return undefined;
    }

    // Admins without a copy of the account can't see its currency, type or verifications, so the banner stays hidden for them
    const bankAccount = bankAccountList?.[bankAccountID];
    if (bankAccount?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || !isBankAccountEligibleForGlobalReimbursements(bankAccount?.accountData, bankAccount?.bankCurrency)) {
        return undefined;
    }

    return bankAccountID;
}

/**
 * Whether the admin saved part of the account's Wise onboarding and has not submitted it yet. The server sets Wise as the provider on the first saved page,
 * and the onboarding opens only for an eligible account.
 */
function isWiseOnboardingPendingSubmit(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): boolean {
    const additionalData = bankAccount?.accountData?.additionalData;
    return (
        bankAccount?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        additionalData?.globalReimbursementProvider === CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE &&
        !additionalData.wise?.status &&
        isBankAccountEligibleForGlobalReimbursements(bankAccount?.accountData, bankAccount?.bankCurrency)
    );
}

/** Whether the Wise onboarding status waits on the admin on one of Wise's own pages, for more info on the submitted business or for the authorization to debit the bank account */
function isWiseOnboardingStatusWaitingOnAdmin(status: ValueOf<typeof CONST.WISE.ONBOARDING_STATUS> | undefined): boolean {
    return status === CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED || status === CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED;
}

/**
 * The account's Wise onboarding status as the app shows it. While the instrument from Wise's redirect is being recorded, a status waiting on the admin shows in review,
 * since on web the redirect reloads the app and the updates it missed replay before the server answers.
 */
function getDisplayedWiseOnboardingStatus(bankAccount: OnyxEntry<Pick<OnyxTypes.BankAccount, 'accountData' | 'pendingFields'>>): ValueOf<typeof CONST.WISE.ONBOARDING_STATUS> | undefined {
    const status = bankAccount?.accountData?.additionalData?.wise?.status;
    const isRecordingPaymentInstrument = !!bankAccount?.pendingFields?.[CONST.WISE.PAYMENT_INSTRUMENT_FIELD];
    return isRecordingPaymentInstrument && isWiseOnboardingStatusWaitingOnAdmin(status) ? CONST.WISE.ONBOARDING_STATUS.IN_REVIEW : status;
}

/** Whether the account's Wise onboarding is submitted and Wise is reviewing it, with nothing for the admin to do */
function isWiseOnboardingAwaitingDecision(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): boolean {
    return bankAccount?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && getDisplayedWiseOnboardingStatus(bankAccount) === CONST.WISE.ONBOARDING_STATUS.IN_REVIEW;
}

/** Whether Wise waits on the admin on one of its own pages */
function isWiseOnboardingMoreInfoNeeded(bankAccount: OnyxEntry<Pick<OnyxTypes.BankAccount, 'accountData' | 'pendingAction' | 'pendingFields'>>): boolean {
    return bankAccount?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && isWiseOnboardingStatusWaitingOnAdmin(getDisplayedWiseOnboardingStatus(bankAccount));
}

/** Whether Wise waits on the admin to authorize it to debit the bank account, rather than for more info on the business */
function isWiseDirectDebitRequired(bankAccount: OnyxEntry<Pick<OnyxTypes.BankAccount, 'accountData' | 'pendingFields'>>): boolean {
    return getDisplayedWiseOnboardingStatus(bankAccount) === CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED;
}

/** Whether the account pays cross-border reports through Wise, or will once its Wise onboarding finishes */
function isWiseEnabledOrOnboarding(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): boolean {
    const additionalData = bankAccount?.accountData?.additionalData;
    return (
        bankAccount?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        additionalData?.globalReimbursementProvider === CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE &&
        additionalData.wise?.status !== CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED
    );
}

function doesPolicyHavePartiallySetupBankAccount(bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>, policyID: string) {
    if (!bankAccountList) {
        return false;
    }

    const bankAccounts = Object.values(bankAccountList);
    const matchingBankAccount = bankAccounts.find((bankAccount) => bankAccount.accountData?.policyIDs?.includes(policyID));

    return isBankAccountPartiallySetup(matchingBankAccount?.accountData?.state);
}

function hasPartiallySetupBankAccount(bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): boolean {
    return Object.values(bankAccountList ?? {}).some((bankAccount) => isBankAccountPartiallySetup(bankAccount?.accountData?.state));
}

function hasBrokenPlaidConnectionBankAccount(bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): boolean {
    return Object.values(bankAccountList ?? {}).some((bankAccount) => hasBrokenPlaidConnection(bankAccount?.accountData));
}

function hasValidationFailedBankAccount(bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): boolean {
    return Object.values(bankAccountList ?? {}).some((bankAccount) => bankAccount?.accountData?.state === CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED);
}

const PERSONAL_INFO_STEP = {
    NAME: 1,
    ADDRESS: 2,
    PHONE: 3,
} as const;

type AdditionalData = AccountData['additionalData'];

function hasOwnerName(additionalData: AdditionalData): boolean {
    // OldDot stores firstName/lastName, NewDot stores legalFirstName/legalLastName — both are valid.
    return (!!additionalData?.firstName && !!additionalData?.lastName) || (!!additionalData?.legalFirstName && !!additionalData?.legalLastName);
}

function hasOwnerAddress(additionalData: AdditionalData): boolean {
    return !!additionalData?.addressStreet && !!additionalData?.addressCity && !!additionalData?.addressState && !!additionalData?.addressZipCode;
}

/**
 * Open US bank accounts missing addressState need a compliance prompt; reimbursements are blocked until it is filled.
 * Defaults country to US when absent — legacy US accounts may omit country, matching BankAccount.getCountry().
 */
function isBankAccountMissingAddressState(accountData: AccountData | undefined): boolean {
    if (!accountData || accountData.state !== CONST.BANK_ACCOUNT.STATE.OPEN) {
        return false;
    }

    const country = accountData.additionalData?.country ?? CONST.COUNTRY.US;
    if (country !== CONST.COUNTRY.US) {
        return false;
    }

    return !accountData.additionalData?.addressState;
}

function hasOwnerPhone(additionalData: AdditionalData): boolean {
    return !!additionalData?.companyPhone;
}

function isPersonalBankAccountMissingInfo(accountData: AccountData | undefined): boolean {
    if (accountData?.type !== CONST.BANK_ACCOUNT.TYPE.PERSONAL) {
        return false;
    }

    if (accountData.state !== CONST.BANK_ACCOUNT.STATE.OPEN) {
        return false;
    }

    // Defaults to US when absent — legacy US accounts may omit country, matching BankAccount.getCountry().
    const country = accountData.additionalData?.country ?? CONST.COUNTRY.US;
    if (country !== CONST.COUNTRY.US) {
        return false;
    }

    const {additionalData} = accountData;

    return !hasOwnerName(additionalData) || !hasOwnerAddress(additionalData) || !hasOwnerPhone(additionalData);
}

function getCompletedStepsForBankAccount(bankAccount: OnyxEntry<OnyxTypes.BankAccount>): number[] {
    if (!bankAccount) {
        return [];
    }

    const {additionalData} = bankAccount.accountData ?? {};
    const completedSteps: number[] = [];

    if (hasOwnerName(additionalData)) {
        completedSteps.push(PERSONAL_INFO_STEP.NAME);
    }
    if (hasOwnerAddress(additionalData)) {
        completedSteps.push(PERSONAL_INFO_STEP.ADDRESS);
    }
    if (hasOwnerPhone(additionalData)) {
        completedSteps.push(PERSONAL_INFO_STEP.PHONE);
    }

    return completedSteps;
}

function hasPersonalBankAccountMissingInfo(bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>): boolean {
    return Object.values(bankAccountList ?? {}).some((bankAccount) => isPersonalBankAccountMissingInfo(bankAccount?.accountData));
}

/** Compares error keys and searches for overlap. Based on the result we decide whether to gather extra file
 * @param status - status of the check
 * @param qualifiers - errors returned after the check
 * @returns boolean - whether to gather additional address verification file
 */
function isUserAddressVerificationRequired(
    status: string | undefined,
    qualifiers:
        | Array<{
              key: string;
              message: string;
          }>
        | undefined,
): boolean {
    return status !== CONST.BANK_ACCOUNT.KYB_STATUS.PASS && CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.ADDRESS.some((error) => qualifiers?.some((qualifier) => qualifier.key === error));
}

/** Compares error keys and searches for overlap. Based on the result we decide whether to gather extra file
 * @param status - status of the check
 * @param qualifiers - errors returned after the check
 * @returns boolean - whether to gather additional DOB verification file
 */
function isUserDOBVerificationRequired(
    status: string | undefined,
    qualifiers:
        | Array<{
              key: string;
              message: string;
          }>
        | undefined,
): boolean {
    return status !== CONST.BANK_ACCOUNT.KYB_STATUS.PASS && CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.DOB.some((error) => qualifiers?.some((qualifier) => qualifier.key === error));
}

/** Builds the list of KYB document inputIDs the user must upload, based on which verification checks did not pass.
 * Returns an empty array when no documents are required (e.g. automated verification passed), in which case the
 * KYB documents step should be skipped entirely.
 * @param externalApiResponses - statuses of the external verification checks from the reimbursement account
 * @returns inputIDs of the documents that still need to be uploaded
 */
function getRequiredKYBDocuments(externalApiResponses: KYBVerificationResponses): string[] {
    const requiredDocuments: string[] = [];

    const companyTaxIDStatus = externalApiResponses?.companyTaxID?.status;
    if (companyTaxIDStatus !== undefined && companyTaxIDStatus !== CONST.BANK_ACCOUNT.KYB_STATUS.PASS) {
        requiredDocuments.push(INPUT_IDS.KYB_DOCUMENTS.COMPANY_TAX_ID);
    }

    const lexisNexisStatus = externalApiResponses?.lexisNexisInstantIDResult?.status;
    if (lexisNexisStatus !== undefined && lexisNexisStatus !== CONST.BANK_ACCOUNT.KYB_STATUS.PASS) {
        requiredDocuments.push(INPUT_IDS.KYB_DOCUMENTS.NAME_CHANGE_DOCUMENT, INPUT_IDS.KYB_DOCUMENTS.COMPANY_ADDRESS_VERIFICATION);
    }

    const requestorIdentityStatus = externalApiResponses?.requestorIdentityID?.status;
    const requestorIdentityQualifiers = externalApiResponses?.requestorIdentityID?.apiResult?.qualifiers?.qualifier;
    if (isUserAddressVerificationRequired(requestorIdentityStatus, requestorIdentityQualifiers)) {
        requiredDocuments.push(INPUT_IDS.KYB_DOCUMENTS.USER_ADDRESS_VERIFICATION);
    }
    if (isUserDOBVerificationRequired(requestorIdentityStatus, requestorIdentityQualifiers)) {
        requiredDocuments.push(INPUT_IDS.KYB_DOCUMENTS.USER_DOB_VERIFICATION);
    }

    return requiredDocuments;
}

function showUnlockAlreadyRequestedModal(showConfirmModal: ReturnType<typeof useConfirmModal>['showConfirmModal'], translate: LocaleContextProps['translate']) {
    showConfirmModal({
        title: translate('bankAccount.unlockAlreadyRequestedTitle'),
        prompt: translate('bankAccount.unlockAlreadyRequestedDescription'),
        confirmText: translate('common.buttonConfirm'),
        shouldShowCancelButton: false,
    });
}

export {
    getBankAccountIDForPayment,
    getWiseBankAccountForPayment,
    getBusinessBankAccountForPayment,
    getBankAccountSearchLabel,
    isFilterableBankAccount,
    isBankAccountEligibleForGlobalReimbursements,
    shouldConfirmWiseQuoteBeforePaying,
    shouldGetWiseQuote,
    shouldSetUpGlobalReimbursementsBeforePaying,
    isGlobalReimbursementsEnabled,
    isWiseOnboardingSubmitted,
    getWiseGlobalReimbursementsBannerBankAccountID,
    getWorkspaceWiseGlobalReimbursementsBannerBankAccountID,
    isWiseOnboardingPendingSubmit,
    isWiseOnboardingAwaitingDecision,
    isWiseOnboardingMoreInfoNeeded,
    isWiseDirectDebitRequired,
    getDisplayedWiseOnboardingStatus,
    isWiseOnboardingStatusWaitingOnAdmin,
    isWiseEnabledOrOnboarding,
    getDefaultCompanyWebsite,
    getBankAccountState,
    hasBankAccountAllowDebit,
    isConnectedViaPlaid,
    hasBrokenPlaidConnection,
    canLinkPlaid,
    hasInsufficientFundsError,
    hasDebitBlockedError,
    getBankAccountConnectionStatus,
    getRequiredKYBDocuments,
    getLastFourDigits,
    normalizeBSB,
    getABABankDetailsErrors,
    hasPartiallySetupBankAccount,
    hasBrokenPlaidConnectionBankAccount,
    hasValidationFailedBankAccount,
    hasPersonalBankAccountMissingInfo,
    isBankAccountMissingAddressState,
    isBankAccountPartiallySetup,
    isUserAddressVerificationRequired,
    isUserDOBVerificationRequired,
    doesPolicyHavePartiallySetupBankAccount,
    isPersonalBankAccountMissingInfo,
    getCompletedStepsForBankAccount,
    showUnlockAlreadyRequestedModal,
    canUseMismatchedCurrencyBankAccount,
    canUseMismatchedCurrencyPolicyBankAccount,
    getPolicyACHAccountWithState,
    getPolicyBankAccountCurrency,
    isPolicyBankAccountCurrencyMismatched,
    PERSONAL_INFO_STEP,
};
export type {BankAccountConnectionStatus, KYBVerificationResponses};
