import {filterTravelBillingFeedsForPolicy, getAdminExpensifyCardFeedEntries, partitionExpensifyCardFeedsForSelector} from '@libs/ExpensifyCardFeedSelectorUtils';
import type {ExpensifyCardFeedEntry, ExpensifyCardFeedProgram} from '@libs/ExpensifyCardFeedSelectorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';

/** Pass a program set to list other feeds than the default US/GB card feeds. With TRAVEL_US, feeds on another workspace's account are left out unless the policy is already linked to them. */
function useExpensifyCardFeedsForFeedSelector(
    policyID: string | undefined,
    programs?: ExpensifyCardFeedProgram[],
): {
    primaryFeeds: ExpensifyCardFeedEntry[];
    otherFeeds: ExpensifyCardFeedEntry[];
    allFeeds: ExpensifyCardFeedEntry[];
} {
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [cardSettingsCollection] = useOnyx(ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [domains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);

    if (!policyID) {
        return {primaryFeeds: [], otherFeeds: [], allFeeds: []};
    }
    const adminFeeds = getAdminExpensifyCardFeedEntries(cardSettingsCollection, policies, domains, currentUserAccountID, programs);
    const allFeeds = programs?.includes(CONST.TRAVEL.PROGRAM_TRAVEL_US) ? filterTravelBillingFeedsForPolicy(adminFeeds, policyID, policies, domains) : adminFeeds;
    const {primary, other} = partitionExpensifyCardFeedsForSelector(allFeeds, policyID);
    return {primaryFeeds: primary, otherFeeds: other, allFeeds};
}

export default useExpensifyCardFeedsForFeedSelector;
