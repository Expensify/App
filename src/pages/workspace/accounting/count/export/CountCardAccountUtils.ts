/**
 * Finds the COUNT accounts that company card expenses export to: the accounts a card can export to, the company card
 * account, and the account of one card feed.
 */
import type {Policy} from '@src/types/onyx';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {CountAccount} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

/** Card expenses land in an active bank or credit card account, so ledger-only accounts like Accounts Payable aren't offered */
function isCountCardExportAccount(account: CountAccount): boolean {
    return !!account.isActive && !!account.isPhysicalAccount;
}

/** The account company card expenses export to, or undefined while none is saved or the saved one is no longer in COUNT */
function getCountCompanyCardAccount(policy: OnyxEntry<Policy>): CountAccount | undefined {
    const creditCardAccountID = policy?.connections?.count?.config?.export?.creditCardAccountID;
    if (!creditCardAccountID) {
        return undefined;
    }
    return policy?.connections?.count?.data?.accounts?.find((account) => account.id === creditCardAccountID);
}

/** The account a company card feed exports to: the feed's own account when the admin picked one, and the company card account otherwise */
function getCountCardProgramAccount(policy: OnyxEntry<Policy>, feedKey: CardFeedWithNumber | undefined): CountAccount | undefined {
    const feedAccountID = feedKey ? policy?.connections?.count?.config?.export?.cardProgramAccounts?.[feedKey] : undefined;
    if (feedAccountID) {
        return policy?.connections?.count?.data?.accounts?.find((account) => account.id === feedAccountID);
    }
    return getCountCompanyCardAccount(policy);
}

export {isCountCardExportAccount, getCountCompanyCardAccount, getCountCardProgramAccount};
