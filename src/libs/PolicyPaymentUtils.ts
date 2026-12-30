import type {BankAccount, BankAccountList, OnyxInputOrEntry, PersonalDetailsList, Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * The policy fields that identify the workspace bank account and who pays from it. Components that only attribute a
 * payment subscribe to this shape (see `policyPaymentAttributionSelector`) instead of the whole policy.
 */
type PolicyPaymentAttribution = Pick<Policy, 'achAccount' | 'reimburser'>;

/**
 * The workspace's connected bank account as it appears in the current user's own `bankAccountList`, or undefined when
 * the account is not shared with them.
 */
function getAccessiblePolicyBankAccount(policy: OnyxEntry<PolicyPaymentAttribution>, bankAccountList: OnyxEntry<BankAccountList>): BankAccount | undefined {
    const policyBankAccountID = policy?.achAccount?.bankAccountID;

    if (!policyBankAccountID) {
        return undefined;
    }

    return bankAccountList?.[policyBankAccountID];
}

/**
 * Whether the user can actually pay from the workspace's connected bank account. This gates every place that would
 * otherwise default a payment to `policy.achAccount`. Paying with, or displaying, an account the user has no access to
 * is always wrong. See `getAccessiblePolicyBankAccount` for why `bankAccountList` is the authority.
 */
function canAccessPolicyBankAccount(policy: OnyxEntry<PolicyPaymentAttribution>, bankAccountList: OnyxEntry<BankAccountList>): boolean {
    return !!getAccessiblePolicyBankAccount(policy, bankAccountList);
}

/**
 * The email of the workspace's designated payer. Payer changes are pushed to achAccount.reimburser, while
 * policy.reimburser only refreshes when the Search page loads, so it is only the fallback for policies without achAccount.
 */
function getPolicyReimburserEmail(policy: OnyxInputOrEntry<PolicyPaymentAttribution>): string | undefined {
    return policy?.achAccount?.reimburser ?? policy?.reimburser ?? undefined;
}

// Share the login index across rows using the same immutable Onyx snapshot, so each row avoids scanning the list.
const accountIDsByLoginCache = new WeakMap<PersonalDetailsList, Map<string, number>>();

function getPolicyReimburserAccountID(policy: OnyxEntry<PolicyPaymentAttribution>, personalDetails: OnyxEntry<PersonalDetailsList>): number | undefined {
    const reimburserEmail = getPolicyReimburserEmail(policy);
    if (!reimburserEmail || !personalDetails) {
        return undefined;
    }

    let accountIDsByLogin = accountIDsByLoginCache.get(personalDetails);
    if (!accountIDsByLogin) {
        accountIDsByLogin = new Map();
        for (const details of Object.values(personalDetails)) {
            if (!details?.login) {
                continue;
            }
            accountIDsByLogin.set(details.login, details.accountID);
        }
        accountIDsByLoginCache.set(personalDetails, accountIDsByLogin);
    }

    return accountIDsByLogin.get(reimburserEmail);
}

/**
 * Whether a payment made by `payerAccountID` can be assumed to have been funded by the workspace's connected bank
 * account.
 */
function wasPaidWithPolicyBankAccount(policy: OnyxEntry<PolicyPaymentAttribution>, payerAccountID: number | undefined, reimburserAccountID: number | undefined): boolean {
    const reimburserEmail = getPolicyReimburserEmail(policy);

    // Without a designated payer, any admin pays from the workspace account, so it is the right guess.
    if (!reimburserEmail) {
        return true;
    }

    // The viewer may not have the payer's personal details loaded. We can't rule the payer out, so keep the workspace
    // account instead of hiding it for everyone who hasn't interacted with the payer.
    if (reimburserAccountID === undefined) {
        return true;
    }

    return !!payerAccountID && reimburserAccountID === payerAccountID;
}

export {getPolicyReimburserAccountID, getPolicyReimburserEmail, canAccessPolicyBankAccount, getAccessiblePolicyBankAccount, wasPaidWithPolicyBankAccount};

export type {PolicyPaymentAttribution};
