import {isOtherCompanyCardFeed} from '@libs/CardFeedUtils';

import type {CompanyFeeds} from '@src/types/onyx/CardFeeds';

import useVisibleCompanyCardFeeds from './useVisibleCompanyCardFeeds';

/** Derives linkable-feed availability without loading selector icons or rebuilding company-card rows. */
function useHasOtherCompanyCardFeeds(policyID: string, companyCardFeeds: CompanyFeeds | undefined, enabled = true): boolean {
    const upperPolicyID = policyID.toUpperCase();

    return useVisibleCompanyCardFeeds((feeds) => feeds.some((feed) => isOtherCompanyCardFeed(feed, upperPolicyID, companyCardFeeds)), enabled);
}

export default useHasOtherCompanyCardFeeds;
