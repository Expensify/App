/** Derives linkable-feed availability without loading selector icons or rebuilding company-card rows. */
import {getVisibleCompanyCardFeedsForSelector, isOtherCompanyCardFeed} from '@libs/CardFeedUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyFeeds} from '@src/types/onyx/CardFeeds';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useFeedKeysWithAssignedCards from './useFeedKeysWithAssignedCards';
import useLocalize from './useLocalize';
import useOnyxState from './useOnyxState';

function useHasOtherCompanyCardFeeds(policyID: string, companyCardFeeds: CompanyFeeds | undefined): boolean {
    const {translate} = useLocalize();
    const {accountID} = useCurrentUserPersonalDetails();
    const feedKeysWithCards = useFeedKeysWithAssignedCards();
    const upperPolicyID = policyID.toUpperCase();

    return useOnyxState((state) =>
        getVisibleCompanyCardFeedsForSelector(
            state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER],
            translate,
            feedKeysWithCards,
            state[ONYXKEYS.COLLECTION.POLICY],
            state[ONYXKEYS.COLLECTION.DOMAIN],
            accountID,
        ).some((feed) => isOtherCompanyCardFeed(feed, upperPolicyID, companyCardFeeds)),
    );
}

export default useHasOtherCompanyCardFeeds;
