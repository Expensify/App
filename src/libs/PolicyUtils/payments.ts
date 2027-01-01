/**
 * The workspace reimburser and payer, the reimbursement choice, and auto-pay availability.
 * Extracted from PolicyUtils/index.ts to keep that file smaller.
 */
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {isCorpayCurrency} from '@libs/BankAccountFields';
import {canUseMismatchedCurrencyPolicyBankAccount, getPolicyACHAccountWithState} from '@libs/BankAccountUtils';
import {getAccountIDsByLogins} from '@libs/PersonalDetailsUtils';
import {getPolicyReimburserEmail} from '@libs/PolicyPaymentUtils';

import CONST from '@src/CONST';
import type {BankAccount, BankAccountList, OnyxInputOrEntry, Policy} from '@src/types/onyx';

import type {NullishDeep, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {canMemberWrite, isPolicyAdmin} from './permissions';
import {isGroupPolicy} from './policyType';

/**
 * Resolve the email of the workspace's Authorized Payer (reimburser), matching the canonical resolution used across the app.
 * Returns undefined when reimbursement is disabled or no payer can be resolved.
 */
function getReimburserEmail(policy: OnyxEntry<Policy>): string | undefined {
    if (!policy) {
        return undefined;
    }

    const reimbursementChoice = getReimbursementChoice(policy);
    const isAutoReimbursement = reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
    const isManualReimbursement = reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;

    // Reimbursement is disabled for this workspace.
    if (!isAutoReimbursement && !isManualReimbursement) {
        return undefined;
    }

    return getPolicyReimburserEmail(policy) ?? (isManualReimbursement ? policy.owner : undefined);
}

/**
 * Payer fields to merge into the successData of an ownership transfer. The backend keeps the former payer when the
 * workspace has a bank account, so only reassign when there is none and the outgoing owner is the resolved payer.
 */
function getOwnerChangePayerSuccessData(policy: OnyxEntry<Policy>, newOwnerLogin: string): NullishDeep<Policy> {
    if (!policy || policy.achAccount?.bankAccountID || getReimburserEmail(policy) !== policy.owner) {
        return {};
    }

    return {
        ...(policy.reimburser ? {reimburser: newOwnerLogin} : {}),
        ...(policy.achAccount?.reimburser ? {achAccount: {reimburser: newOwnerLogin}} : {}),
    };
}

function isPolicyPayer(policy: OnyxEntry<Policy>, currentUserLogin: string | undefined): boolean {
    if (!policy) {
        return false;
    }

    const isAdmin = policy.role === CONST.POLICY.ROLE.ADMIN;
    const reimbursementChoice = getReimbursementChoice(policy);
    const isAutoReimbursement = reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
    const isManualReimbursement = reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;

    // Reimbursement is disabled for this workspace.
    if (!isAutoReimbursement && !isManualReimbursement) {
        return false;
    }

    const reimburserEmail = getReimburserEmail(policy);

    // No designated reimburser means any workspace admin can pay.
    if (!reimburserEmail) {
        return isAdmin;
    }

    const canPayOnPolicy = isAdmin || (!!currentUserLogin && canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS));

    return canPayOnPolicy && currentUserLogin === reimburserEmail;
}

/**
 * Whether an admin/payments admin who isn't the designated workspace payer can still pay reports on the policy.
 * Unlike `isPolicyPayer`/`isPayer`, this must not drive active prompting (badges, GBRs, next steps, pay to-dos), which stay payer-only.
 */
function canAdminPayReport(policy: OnyxInputOrEntry<Policy>, currentUserLogin: string): boolean {
    const reimbursementChoice = getReimbursementChoice(policy);
    const isReimbursementConfigured =
        reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES || reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;

    return isGroupPolicy(policy) && isReimbursementConfigured && canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS);
}

/**
 * Resolves a workspace's reimbursement choice to one of the three values in `CONST.POLICY.REIMBURSEMENT_CHOICES`.
 * Comparing the raw field instead makes a workspace reporting a deprecated value look like it has reimbursement
 * disabled, which hides Pay on its approved reports.
 */
function getReimbursementChoice(policy: OnyxInputOrEntry<Policy>): ValueOf<typeof CONST.POLICY.REIMBURSEMENT_CHOICES> | undefined {
    switch (policy?.reimbursementChoice) {
        case CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO:
            return CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
        case CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL:
            return CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
        default:
            return policy?.reimbursementChoice;
    }
}

/**
 * Whether the server will refuse to switch this workspace to `currency` because the workspace uses Direct reimbursement.
 * Checking first lets the currency picker explain the block instead of sending a change that the server rejects.
 */
function isCurrencyChangeBlockedByDirectReimbursement(
    policy: OnyxInputOrEntry<Policy>,
    currency: string,
    isMismatchedReimbursementCurrencyBetaEnabled = false,
    bankAccountList?: OnyxEntry<BankAccountList>,
    reimbursementAccountAchState?: string,
): boolean {
    if (getReimbursementChoice(policy) !== CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES || currency === policy?.outputCurrency) {
        return false;
    }

    const achAccount = getPolicyACHAccountWithState(policy?.achAccount, reimbursementAccountAchState);
    if (canUseMismatchedCurrencyPolicyBankAccount(achAccount, isMismatchedReimbursementCurrencyBetaEnabled, false, bankAccountList)) {
        return !isCorpayCurrency(currency);
    }

    const allowedCurrencies: readonly string[] = CONST.CURRENCIES_ALLOWED_ON_DIRECT_WORKSPACE_CHANGE;
    return !allowedCurrencies.includes(currency);
}

function arePaymentsEnabled(policy: OnyxInputOrEntry<Policy>): boolean {
    return getReimbursementChoice(policy) !== CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
}

/**
 * Deselected countries can remain in Onyx with falsy values, so only truthy entries count as selected.
 */
function hasReimbursementCountries(policy: OnyxInputOrEntry<Policy>): boolean {
    return Object.values(policy?.reimbursement?.countries ?? {}).some((value) => !!value);
}

/** Whether the workspace has everything auto-pay approved reports needs: workflows, direct reimbursements, and a business bank account. */
function isAutoPayApprovedReportsAvailable(policy: OnyxInputOrEntry<Policy>): boolean {
    return !!policy?.areWorkflowsEnabled && getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES && !!policy?.achAccount?.bankAccountID;
}

/**
 * Returns the accountID of the policy reimburser, if not available returns -1.
 */
function getReimburserAccountID(policy: OnyxEntry<Policy>, personalDetailsByLogins: PersonalDetailsByLogin): number {
    const reimburserEmail = policy?.achAccount?.reimburser ?? policy?.owner ?? '';
    return reimburserEmail ? (getAccountIDsByLogins([reimburserEmail], personalDetailsByLogins).at(0) ?? -1) : -1;
}

/** The workspace's AU withdrawal account, which ABA files pay from */
function getABAWithdrawalAccount(policy: OnyxInputOrEntry<Policy>) {
    return policy?.reimbursement?.countries?.[CONST.COUNTRY.AU];
}

/**
 * The current user's copy of the workspace's AU withdrawal account, or undefined when it isn't shared with them.
 * It's matched by BSB and account number, since the policy only has the ID of whoever connected the account.
 */
function getAccessibleABAWithdrawalAccount(policy: OnyxInputOrEntry<Policy>, bankAccountList: OnyxEntry<BankAccountList>): BankAccount | undefined {
    const {routingNumber, accountNumber} = getABAWithdrawalAccount(policy) ?? {};
    if (!routingNumber || !accountNumber) {
        return undefined;
    }

    return Object.values(bankAccountList ?? {}).find(
        (bankAccount) =>
            bankAccount?.accountData?.routingNumber === routingNumber &&
            bankAccount.accountData.accountNumber === accountNumber &&
            bankAccount.accountData.state === CONST.BANK_ACCOUNT.STATE.OPEN,
    );
}

/**
 * Whether the workspace's AU withdrawal account was set up to pay with ABA files, so its members only need the ABA deposit account form
 */
function isPolicyPayingViaABA(policy: OnyxInputOrEntry<Policy>): boolean {
    return !!getABAWithdrawalAccount(policy)?.additionalData?.isForABA;
}

/**
 * Whether the current user can pay the workspace's reports via ABA
 */
function canPayViaABA(policy: OnyxInputOrEntry<Policy>, isPayViaABABetaEnabled: boolean, bankAccountList: OnyxEntry<BankAccountList>): boolean {
    const withdrawalAccount = getABAWithdrawalAccount(policy);

    // Accounts set up through Corpay don't have the bank user ID and company name that the ABA file needs
    const isCorpayAccount = !!withdrawalAccount?.additionalData?.verifications?.corpay;

    return (
        isPayViaABABetaEnabled &&
        isPolicyAdmin(policy) &&
        policy?.outputCurrency === CONST.CURRENCY.AUD &&
        withdrawalAccount?.state === CONST.BANK_ACCOUNT.STATE.OPEN &&
        !isCorpayAccount &&
        !!getAccessibleABAWithdrawalAccount(policy, bankAccountList)
    );
}

/** Get the ISO codes of the workspace's reimbursement countries, leaving out countries waiting to be deleted */
function getReimbursementCountryISOs(countries: NonNullable<Policy['reimbursement']>['countries']): string[] {
    return Object.entries(countries ?? {})
        .filter(([, country]) => country?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map(([countryISO]) => countryISO);
}

/**
 * Get the country of the workspace's bank account from the user's bank account list. Returns undefined when the list
 * doesn't have the account, because only its owner has it there.
 */
function getPolicyBankAccountCountry(policy: OnyxEntry<Policy>, bankAccountList: OnyxEntry<BankAccountList>): string | undefined {
    const achBankAccountID = policy?.achAccount?.bankAccountID;
    const achBankAccount = achBankAccountID ? bankAccountList?.[achBankAccountID] : undefined;
    if (!achBankAccount) {
        return undefined;
    }

    // Some accounts only have the top-level bankCountry, and legacy US accounts can omit the country entirely
    return achBankAccount.accountData?.additionalData?.country ?? achBankAccount.bankCountry ?? CONST.COUNTRY.US;
}

/**
 * Get the countries the workspace has a withdrawal account in. The server never removes these from the workspace's
 * reimbursement countries, so they can't be deselected.
 *
 * @param policyBankAccountCountry - the country of the workspace's bank account, from `getPolicyBankAccountCountry`
 */
function getReimbursementAccountCountries(policy: OnyxEntry<Policy>, policyBankAccountCountry: string | undefined): string[] {
    const countries = Object.entries(policy?.reimbursement?.countries ?? {})
        .filter(([, country]) => !!country?.bankAccountID)
        .map(([countryISO]) => countryISO);

    if (!policy?.achAccount?.bankAccountID) {
        return countries;
    }

    // An admin who doesn't own the bank account can't read its country, but a USD workspace's account is always in the US
    const achAccountCountry = policyBankAccountCountry ?? (policy.outputCurrency === CONST.CURRENCY.USD ? CONST.COUNTRY.US : undefined);
    if (!achAccountCountry || countries.includes(achAccountCountry)) {
        return countries;
    }
    return [...countries, achAccountCountry];
}

export {
    getABAWithdrawalAccount,
    getReimburserEmail,
    getOwnerChangePayerSuccessData,
    isPolicyPayer,
    canAdminPayReport,
    getReimbursementChoice,
    isCurrencyChangeBlockedByDirectReimbursement,
    arePaymentsEnabled,
    hasReimbursementCountries,
    isAutoPayApprovedReportsAvailable,
    getReimburserAccountID,
    getAccessibleABAWithdrawalAccount,
    isPolicyPayingViaABA,
    canPayViaABA,
    getReimbursementCountryISOs,
    getPolicyBankAccountCountry,
    getReimbursementAccountCountries,
};
