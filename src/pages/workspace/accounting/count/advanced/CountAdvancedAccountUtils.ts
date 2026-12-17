/**
 * Picks the COUNT accounts the Advanced settings pickers list. Like Campfire's, they only list active accounts and have
 * no default, so a setting stays unset until an admin picks an account.
 */
import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {CountAccount} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

function getCountAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return policy?.connections?.count?.data?.accounts ?? [];
}

/** The accounts the bill payment and settlement account pickers list */
function getCountBankAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return getCountAccounts(policy).filter((account) => account.isActive && account.subType === CONST.COUNT_ACCOUNT_SUB_TYPE.CASH_AND_BANK);
}

/** The accounts the Consolidated Travel Billing payable account picker lists */
function getCountTravelBillingPayableAccounts(policy: OnyxEntry<Policy>): CountAccount[] {
    return getCountAccounts(policy).filter((account) => account.isActive && account.type === CONST.COUNT_ACCOUNT_TYPE.LIABILITIES);
}

/** The saved account, or undefined while none is saved or the saved one is no longer in COUNT */
function getCountAccount(policy: OnyxEntry<Policy>, accountID: string | undefined): CountAccount | undefined {
    if (!accountID) {
        return undefined;
    }
    return getCountAccounts(policy).find((account) => account.id === accountID);
}

export {getCountBankAccounts, getCountTravelBillingPayableAccounts, getCountAccount};
