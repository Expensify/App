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

function isSelectableCountAccount(account: CountAccount): boolean {
    return !!account.isActive && !account.isHidden && !!account.isPostable;
}

/** The accounts the bill payment account picker lists */
function getCountBankAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return getCountAccounts(policy).filter((account) => isSelectableCountAccount(account) && account.subType === CONST.COUNT_ACCOUNT_SUB_TYPE.CASH_AND_BANK);
}

/**
 * The accounts the Expensify Card and Consolidated Travel Billing settlement account pickers list. Settlements are paid in
 * USD, and COUNT accounts carry no currency of their own, so only a COUNT workspace that runs in USD has accounts to offer.
 */
function getCountSettlementBankAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    if (policy?.connections?.count?.data?.workspace?.currency !== CONST.CURRENCY.USD) {
        return [];
    }
    return getCountBankAccounts(policy);
}

/**
 * The accounts the Consolidated Travel Billing payable account picker lists. Like Campfire's, it's meant for credit card and
 * other current liability accounts. COUNT's names for those subtypes aren't known yet, so it lists every liability except
 * Accounts Payable, which Campfire leaves out too.
 */
function getCountTravelBillingPayableAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return getCountAccounts(policy).filter(
        (account) => isSelectableCountAccount(account) && account.type === CONST.COUNT_ACCOUNT_TYPE.LIABILITIES && account.subType !== CONST.COUNT_ACCOUNT_SUB_TYPE.ACCOUNTS_PAYABLE,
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
