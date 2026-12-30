/**
 * Finds the COUNT accounts that company card expenses export to: the accounts a card can export to, the company card
 * account, and the account of one card feed. Also pairs each card feed with its own card list for the export pages.
 */
import {findMatchingCards} from '@libs/CardFeedUtils';
import {getCardFeedWithDomainID, splitCardFeedWithDomainID} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, WorkspaceCardsList} from '@src/types/onyx';
import type {CardFeedWithDomainID, CardFeedWithNumber, CombinedCardFeed, CombinedCardFeeds} from '@src/types/onyx/CardFeeds';
import type {CountAccount} from '@src/types/onyx/Policy';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type CardFeedWithCards = {
    cardFeed: CombinedCardFeed;
    feedWithDomainID: CardFeedWithDomainID;

    /** The cards of this feed in this feed's domain */
    cardsList: OnyxEntry<WorkspaceCardsList>;
};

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

/** Builds the Onyx key that holds every card of one company card feed in one domain */
function getCardsListKey(feedWithDomainID: CardFeedWithDomainID) {
    const splitFeedName = splitCardFeedWithDomainID(feedWithDomainID);
    return `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${splitFeedName?.domainID}_${splitFeedName?.feedName}` as const;
}

/**
 * Pairs each card feed that has cards with its own card list. Reading only the feed's own list keeps a page with many
 * feeds from going through every card once per feed, and keeps the same bank feed connected in another domain from
 * adding that domain's cards, which the feed's card list page doesn't show.
 */
function getCardFeedsWithCards(cardFeeds: OnyxEntry<CombinedCardFeeds>, cardLists: OnyxCollection<WorkspaceCardsList>): CardFeedWithCards[] {
    return Object.values(cardFeeds ?? {}).flatMap((cardFeed) => {
        const feedWithDomainID = getCardFeedWithDomainID(cardFeed.feed, cardFeed.domainID ?? CONST.DEFAULT_MISSING_ID);
        const cardsList = cardLists?.[getCardsListKey(feedWithDomainID)];
        if (findMatchingCards({[feedWithDomainID]: cardFeed}, {[feedWithDomainID]: cardsList}, cardFeed.feed).length === 0) {
            return [];
        }
        return [{cardFeed, feedWithDomainID, cardsList}];
    });
}

export {isCountCardExportAccount, getCountCompanyCardAccount, getCountCardProgramAccount, getCardsListKey, getCardFeedsWithCards};
