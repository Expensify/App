import {getCombinedCardFeedsFromAllFeeds, getWorkspaceCardFeedsStatus} from '@libs/CardFeedUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardFeeds, CardFeedsStatusByDomainID, CombinedCardFeed, CombinedCardFeeds, CompanyCardFeedWithDomainID} from '@src/types/onyx';

import type {ResultMetadata} from 'react-native-onyx';

import useFeedKeysWithAssignedCards from './useFeedKeysWithAssignedCards';
import useOnyx from './useOnyx';
import useWorkspaceAccountID from './useWorkspaceAccountID';

/**
 * This is a custom hook that combines workspace and domain card feeds for a given policy.
 *
 * This hook:
 * - Gets all available feeds (ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER) from Onyx.
 * - Extracts and compiles card feeds data including only feeds where the `preferredPolicy` matches the `policyID`.
 *
 * @param policyID - The workspace policyID to filter and construct card feeds for.
 * @returns -
 *   A tuple containing:
 *     1. Combined workspace and domain card feeds specific to the given policyID (or `undefined` if unavailable).
 *     2. The result metadata from the Onyx collection fetch.
 *     3. Card feeds specific to the given policyID (or `undefined` if unavailable).
 *     4. Card feed status by domain ID.
 *     5. Workspace account ID for the policy.
 */
const useCardFeeds = (policyID: string | undefined): [CombinedCardFeeds | undefined, ResultMetadata, CardFeeds | undefined, CardFeedsStatusByDomainID, number] => {
    const workspaceAccountID = useWorkspaceAccountID(policyID);
    const [allFeeds, allFeedsResult] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const feedKeysWithCards = useFeedKeysWithAssignedCards();
    const defaultFeed = allFeeds?.[`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${workspaceAccountID}`];

    const upperPolicyID = policyID?.toUpperCase();

    let workspaceFeeds: CombinedCardFeeds | undefined;
    if (policyID && allFeeds) {
        const shouldIncludeFeedPredicate = (combinedCardFeed: CombinedCardFeed) => {
            const validLinkedPolicyIDs = combinedCardFeed?.linkedPolicyIDs?.filter(Boolean);
            if (validLinkedPolicyIDs?.length) {
                return validLinkedPolicyIDs.some((linkedPolicyID) => linkedPolicyID.toUpperCase() === upperPolicyID);
            }
            return combinedCardFeed.preferredPolicy
                ? combinedCardFeed.preferredPolicy === policyID
                : workspaceAccountID !== CONST.DEFAULT_NUMBER_ID && combinedCardFeed.domainID === workspaceAccountID;
        };
        workspaceFeeds = getCombinedCardFeedsFromAllFeeds(allFeeds, shouldIncludeFeedPredicate, feedKeysWithCards);
    }

    const workspaceCardFeedsStatus = getWorkspaceCardFeedsStatus(allFeeds);

    return [workspaceFeeds, allFeedsResult, defaultFeed, workspaceCardFeedsStatus, workspaceAccountID];
};

export default useCardFeeds;
export type {CombinedCardFeeds, CompanyCardFeedWithDomainID, CombinedCardFeed};
