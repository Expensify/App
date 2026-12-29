import {getVisibleCompanyCardFeedsForSelector} from '@libs/CardFeedUtils';
import type {CardFeedForDisplay} from '@libs/CardFeedUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import {buildFeedKeysWithAssignedCards} from '@selectors/Card';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';
import useOnyxState from './useOnyxState';

/** Shares admin-visible feed subscriptions while letting each caller select only the result it needs. */
function useVisibleCompanyCardFeeds<T>(select: (feeds: Array<CardFeedForDisplay<CompanyCardFeedWithNumber>>) => T, enabled = true): T {
    const {translate} = useLocalize();
    const {accountID} = useCurrentUserPersonalDetails();

    return useOnyxState((state) => {
        if (!enabled) {
            return select([]);
        }
        const allWorkspaceCards = state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST];
        const feedKeysWithCards = allWorkspaceCards ? buildFeedKeysWithAssignedCards(allWorkspaceCards) : undefined;
        return select(
            getVisibleCompanyCardFeedsForSelector(
                state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER],
                translate,
                feedKeysWithCards,
                state[ONYXKEYS.COLLECTION.POLICY],
                state[ONYXKEYS.COLLECTION.DOMAIN],
                accountID,
            ),
        );
    });
}

export default useVisibleCompanyCardFeeds;
