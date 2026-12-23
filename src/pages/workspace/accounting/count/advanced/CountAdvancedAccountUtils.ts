/**
 * Picks the COUNT accounts the Advanced settings pickers list. Like Campfire's, they only list active accounts and have
 * no default, so a setting stays unset until an admin picks an account. Hidden accounts, and accounts that can't be
 * posted to, are left out too.
 */
import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {CountAccount} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

function getCountAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return policy?.connections?.count?.data?.accounts ?? [];
}

const BANK_SUB_TYPES = new Set<string>([CONST.COUNT_ACCOUNT_SUB_TYPE.CASH_AND_BANK, CONST.COUNT_ACCOUNT_SUB_TYPE.CASH_AND_BANK_IN_WORDS, CONST.COUNT_ACCOUNT_SUB_TYPE.BANK]);

// The same subtypes Campfire, Zoho Books and Digits list for the Travel Billing payable account
const TRAVEL_BILLING_PAYABLE_SUB_TYPES = new Set<string>([CONST.COUNT_ACCOUNT_SUB_TYPE.CREDIT_CARDS, CONST.COUNT_ACCOUNT_SUB_TYPE.CURRENT_LIABILITIES]);

function isSelectableCountAccount(account: CountAccount): boolean {
    return !!account.isActive && !account.isHidden && !!account.isPostable;
}

/**
 * Settlements and Travel Billing are paid in USD. The backend rejects them unless the COUNT workspace runs in USD, whatever the
 * account's currency, and an account with a currency of its own must be in USD too.
 */
function isUSDCountAccount(account: CountAccount, policy: OnyxEntry<Policy>): boolean {
    const isWorkspaceInUSD = policy?.connections?.count?.data?.workspace?.currency === CONST.CURRENCY.USD;
    return isWorkspaceInUSD && (!account.currency || account.currency === CONST.CURRENCY.USD);
}

/** The accounts the bill payment account picker lists */
function getCountBankAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return getCountAccounts(policy).filter((account) => isSelectableCountAccount(account) && !!account.subType && BANK_SUB_TYPES.has(account.subType));
}

/** The accounts the Expensify Card and Consolidated Travel Billing settlement account pickers list: the USD bank accounts */
function getCountSettlementBankAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return getCountBankAccounts(policy).filter((account) => isUSDCountAccount(account, policy));
}

/** The accounts the Consolidated Travel Billing payable account picker lists: USD credit card and other current liability accounts */
function getCountTravelBillingPayableAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return getCountAccounts(policy).filter(
        (account) => isSelectableCountAccount(account) && !!account.subType && TRAVEL_BILLING_PAYABLE_SUB_TYPES.has(account.subType) && isUSDCountAccount(account, policy),
    );
}

/** The saved account, or undefined while none is saved or the saved one is no longer in COUNT */
function getCountAccount(policy: OnyxEntry<Policy>, accountID: string | undefined): CountAccount | undefined {
    if (!accountID) {
        return undefined;
    }
    return getCountAccounts(policy).find((account) => account.id === accountID);
}

export {getCountBankAccounts, getCountSettlementBankAccounts, getCountTravelBillingPayableAccounts, getCountAccount};
