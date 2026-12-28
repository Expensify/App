/**
 * Finds the Digits account a company card feed exports to: the feed's own account when the admin picked one, and the
 * company card account otherwise. The company card account can be a computed default, so the feed's default follows it.
 */
import type {Policy} from '@src/types/onyx';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {DigitsAccount} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import getDigitsCompanyCardAccount from './getDigitsCompanyCardAccount';

function getDigitsCardProgramAccount(policy: OnyxEntry<Policy>, feedKey: CardFeedWithNumber | undefined): DigitsAccount | undefined {
    const feedAccountID = feedKey ? policy?.connections?.digits?.config?.export?.cardProgramAccounts?.[feedKey] : undefined;
    if (feedAccountID) {
        return policy?.connections?.digits?.data?.accounts?.find((account) => account.id === feedAccountID);
    }
    return getDigitsCompanyCardAccount(policy);
}

export default getDigitsCardProgramAccount;
