import {filterAmexDirectParentCard, getCompanyCardFeed, getCompanyFeeds, getSelectedFeed, normalizeCardName} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList} from '@src/types/onyx';
import type Card from '@src/types/onyx/Card';
import type {AssignableCardsList} from '@src/types/onyx/Card';
import type {CardFeedsStatusByDomainID, CombinedCardFeeds, CompanyCardFeedWithDomainID, CompanyCardFeedWithNumber, CompanyFeeds} from '@src/types/onyx/CardFeeds';
import isLoadingOnyxValue from '@src/types/utils/isLoadingOnyxValue';

import type {ResultMetadata} from 'react-native-onyx';

import type {CombinedCardFeed} from './useCardFeeds';

import useCardFeeds from './useCardFeeds';
import useCardsList from './useCardsList';
import useOnyx from './useOnyx';

type CompanyCardEntry = {
    cardName: string;
    encryptedCardNumber: string;
    isAssigned: boolean;
    assignedCard?: Card;
};

/** cardList entries with the lookups built from them once, so resolving each assigned card doesn't scan the whole cardList. */
type CardListIndex = {
    cardListEntries: Array<[string, string]>;
    cardListEncryptedCardNumbers: Set<string>;
    cardListEntryByNormalizedName: Map<string, [string, string]>;
};

type UseCompanyCardsProps = {
    policyID: string | undefined;
    feedName?: CompanyCardFeedWithDomainID;
};

type UseCompanyCardsResult = Partial<{
    bankName: CompanyCardFeedWithNumber;
    feedName: CompanyCardFeedWithDomainID;
    cardList: AssignableCardsList;
    assignedCards: CardList;
    companyCardEntries: CompanyCardEntry[];
    workspaceCardFeedsStatus: CardFeedsStatusByDomainID;
    allCardFeeds: CombinedCardFeeds;
    companyCardFeeds: CompanyFeeds;
    selectedFeed: CombinedCardFeed;
}> & {
    isInitiallyLoadingFeeds: boolean;
    isNoFeed: boolean;
    isFeedPending: boolean;
    isFeedAdded: boolean;

    onyxMetadata: {
        cardListMetadata: ResultMetadata;
        allCardFeedsMetadata: ResultMetadata;
        lastSelectedFeedMetadata: ResultMetadata;
    };
};

/**
 * Splits a masked card name like `379699XXXXX1008` into the digits shown before and after the masked part.
 * Names without a masked part, such as an old-format `1008`, have no known visible digits.
 */
function getVisibleCardDigits(cardName: string): {leadingDigits: string; trailingDigits: string} {
    const [, leadingDigits = '', trailingDigits = ''] = /^(\d*)\D+(\d*)$/.exec(cardName) ?? [];
    return {leadingDigits, trailingDigits};
}

/**
 * Two masked names can only belong to the same card when the digits each one shows agree, so
 * `379212XXXXX1008` and `379699XXXXX1008` are different cards even though both end in 1008.
 */
function areVisibleCardDigitsCompatible(cardName: string, otherCardName: string): boolean {
    const digits = getVisibleCardDigits(cardName);
    const otherDigits = getVisibleCardDigits(otherCardName);
    const areLeadingDigitsCompatible = digits.leadingDigits.startsWith(otherDigits.leadingDigits) || otherDigits.leadingDigits.startsWith(digits.leadingDigits);
    const areTrailingDigitsCompatible = digits.trailingDigits.endsWith(otherDigits.trailingDigits) || otherDigits.trailingDigits.endsWith(digits.trailingDigits);
    return areLeadingDigitsCompatible && areTrailingDigitsCompatible;
}

/**
 * Indexes cardList entries by their name once special characters are removed, keeping the first entry for each name.
 */
function getCardListEntriesByNormalizedName(cardListEntries: Array<[string, string]>): Map<string, [string, string]> {
    const cardListEntryByNormalizedName = new Map<string, [string, string]>();
    for (const entry of cardListEntries) {
        const normalizedName = normalizeCardName(entry[0]);
        if (!cardListEntryByNormalizedName.has(normalizedName)) {
            cardListEntryByNormalizedName.set(normalizedName, entry);
        }
    }
    return cardListEntryByNormalizedName;
}

/**
 * Finds the cardList entry whose name matches the card's name once special characters are removed.
 */
function findCardListEntryByName(cardName: string | undefined, cardListEntryByNormalizedName: Map<string, [string, string]>): [string, string] | undefined {
    const normalizedCardName = cardName ? normalizeCardName(cardName) : undefined;
    return normalizedCardName ? cardListEntryByNormalizedName.get(normalizedCardName) : undefined;
}

/**
 * Resolves an assigned card to its corresponding cardList entry using a cascading lookup:
 * 1. encryptedCardNumber — exact match against cardList values
 * 2. cardName — normalized name match against cardList keys
 * 3. lastFourPAN — last-4-digit suffix match (only when exactly 1 cardList entry matches and its visible digits agree with the card's name)
 *
 * The name and lastFourPAN lookups skip entries that another cardholder's card matches by encryptedCardNumber or by name,
 * because those entries already belong to a different card.
 */
function resolveCardListEntry(
    card: Card,
    {cardListEntries, cardListEncryptedCardNumbers, cardListEntryByNormalizedName}: CardListIndex,
    accountIDsByLinkedEncryptedCardNumber: Map<string, number | undefined>,
): Card {
    const {cardName, encryptedCardNumber, lastFourPAN} = card;

    // Using || instead of ?? because an empty-string lastFourPAN should fall through to cardName
    const panSuffix = lastFourPAN || cardName;

    const isLinkedByEncrypted = encryptedCardNumber && cardListEncryptedCardNumbers.has(encryptedCardNumber);
    if (isLinkedByEncrypted) {
        return card;
    }

    const isLinkedToOtherCardholder = (entryEncryptedCardNumber: string) =>
        accountIDsByLinkedEncryptedCardNumber.has(entryEncryptedCardNumber) && accountIDsByLinkedEncryptedCardNumber.get(entryEncryptedCardNumber) !== card.accountID;

    const matchedByName = findCardListEntryByName(cardName, cardListEntryByNormalizedName);
    if (matchedByName) {
        return isLinkedToOtherCardholder(matchedByName[1]) ? card : {...card, encryptedCardNumber: matchedByName[1]};
    }

    if (!panSuffix) {
        return card;
    }

    const [matchedCard, ...otherMatchedCards] = cardListEntries.filter(([name]) => name.endsWith(panSuffix)).slice(0, 2);

    // If there are other matched cards, return the original card.
    if (otherMatchedCards.length > 0) {
        return card;
    }

    if (matchedCard && (isLinkedToOtherCardholder(matchedCard[1]) || (cardName && !areVisibleCardDigitsCompatible(cardName, matchedCard[0])))) {
        return card;
    }

    const [name = cardName, encrypted = encryptedCardNumber] = matchedCard ?? [];
    return {...card, cardName: name, encryptedCardNumber: encrypted};
}

/**
 * Builds a list of card entries by starting from assignedCards (source of truth for assignments),
 * then filling in remaining unassigned cards from accountList/cardList.
 */
function buildCompanyCardEntries(
    accountList: string[] | undefined,
    cardList: AssignableCardsList | undefined,
    assignedCards: CardList,
    feedName?: CompanyCardFeedWithDomainID,
): CompanyCardEntry[] {
    const existingNames = new Set<string>();
    const existingEncryptedCardNumbers = new Set<string>();
    const entriesMap = new Map<string, CompanyCardEntry>();

    const cardListEntries = Object.entries(cardList ?? {});
    const cardListEncryptedCardNumbers = new Set(Object.values(cardList ?? {}));
    const cardListEntryByNormalizedName = getCardListEntriesByNormalizedName(cardListEntries);
    const cardListIndex: CardListIndex = {cardListEntries, cardListEncryptedCardNumbers, cardListEntryByNormalizedName};

    // Cards linked to a cardList entry by encryptedCardNumber or by exact name have priority over cards that just match by last four even if the latter comes first in the list.
    // An encryptedCardNumber link wins over a name match, since it identifies the card for certain.
    const accountIDsByLinkedEncryptedCardNumber = new Map<string, number | undefined>();
    for (const card of Object.values(assignedCards)) {
        if (card?.encryptedCardNumber && cardListEncryptedCardNumbers.has(card.encryptedCardNumber)) {
            accountIDsByLinkedEncryptedCardNumber.set(card.encryptedCardNumber, card.accountID);
            continue;
        }

        const matchedByName = findCardListEntryByName(card?.cardName, cardListEntryByNormalizedName);
        if (matchedByName && !accountIDsByLinkedEncryptedCardNumber.has(matchedByName[1])) {
            accountIDsByLinkedEncryptedCardNumber.set(matchedByName[1], card?.accountID);
        }
    }

    // Phase 1: Assigned cards first — these are the source of truth.
    // Previously assigned parent cards are kept visible so admins can manage/unassign them.
    for (const card of Object.values(assignedCards)) {
        if (!card?.cardName) {
            continue;
        }

        const {cardName = card.cardName, encryptedCardNumber = card.cardName} = resolveCardListEntry(card, cardListIndex, accountIDsByLinkedEncryptedCardNumber);
        const normalizedName = normalizeCardName(cardName);
        const cardEntryID = encryptedCardNumber ?? normalizedName;

        // Records that resolve to the same entry are only the same card when they belong to the same cardholder.
        // Another cardholder's card is a different card, so it keeps its own row and number instead of being hidden,
        // keyed by cardholder so that cardholder's other records of the card still collapse into that row.
        const resolvedEntry = entriesMap.get(cardEntryID);
        const isOtherCardholdersEntry = !!resolvedEntry && resolvedEntry.assignedCard?.accountID !== card.accountID;
        const entryKey = isOtherCardholdersEntry ? `${cardEntryID}:${card.accountID}` : cardEntryID;
        const entryCardName = isOtherCardholdersEntry ? card.cardName : cardName;
        const entryEncryptedCardNumber = isOtherCardholdersEntry ? (card.encryptedCardNumber ?? card.cardName) : encryptedCardNumber;

        const existingEntry = entriesMap.get(entryKey);
        const isRicherRecord = card.lastFourPAN && !existingEntry?.assignedCard?.lastFourPAN;

        // Skip duplicate when two assigned-card records (e.g. old-format + new-format) resolve to the same cardList entry.
        if (!existingEntry || isRicherRecord) {
            entriesMap.set(entryKey, {cardName: entryCardName, encryptedCardNumber: entryEncryptedCardNumber, isAssigned: true, assignedCard: card});
        }

        existingNames.add(normalizeCardName(entryCardName));
        existingEncryptedCardNumbers.add(entryEncryptedCardNumber);
    }

    // Phase 2: Add remaining unassigned cards. cardList first so its encryptedCardNumber takes precedence.
    for (const [cardName, encryptedCardNumber] of cardListEntries) {
        const normalizedName = normalizeCardName(cardName);

        if (existingNames.has(normalizedName) || existingEncryptedCardNumbers.has(encryptedCardNumber)) {
            continue;
        }

        entriesMap.set(encryptedCardNumber, {cardName, encryptedCardNumber, isAssigned: false});
        existingNames.add(normalizedName);
        existingEncryptedCardNumbers.add(encryptedCardNumber);
    }

    for (const cardName of filterAmexDirectParentCard(accountList ?? [], feedName)) {
        const normalizedName = normalizeCardName(cardName);
        const encryptedCardNumber = cardList?.[cardName] ?? cardName;

        if (existingNames.has(normalizedName) || existingEncryptedCardNumbers.has(encryptedCardNumber)) {
            continue;
        }

        entriesMap.set(normalizedName, {cardName, encryptedCardNumber, isAssigned: false});
        existingNames.add(normalizedName);
    }

    return Array.from(entriesMap.values());
}

function useCompanyCards({policyID, feedName: feedNameProp}: UseCompanyCardsProps): UseCompanyCardsResult {
    // If an empty string is passed, we need to use an invalid key to avoid fetching the whole collection.
    const policyIDKey = policyID || CONST.DEFAULT_MISSING_ID;

    const [lastSelectedFeed, lastSelectedFeedMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyIDKey}`);
    const [allCardFeeds, allCardFeedsMetadata, , workspaceCardFeedsStatus] = useCardFeeds(policyID);

    const feedName = feedNameProp ?? getSelectedFeed(lastSelectedFeed, allCardFeeds);
    const bankName = feedName ? getCompanyCardFeed(feedName) : undefined;

    const [cardsList, cardListMetadata] = useCardsList(feedName);

    const companyCardFeeds = getCompanyFeeds(allCardFeeds);
    const selectedFeed = feedName && companyCardFeeds[feedName];

    const {cardList, ...assignedCards} = cardsList ?? {};
    const companyCardEntries = buildCompanyCardEntries(selectedFeed?.accountList, cardList, assignedCards, feedName);

    const onyxMetadata = {
        cardListMetadata,
        allCardFeedsMetadata,
        lastSelectedFeedMetadata,
    };

    const isInitiallyLoadingFeeds = isLoadingOnyxValue(allCardFeedsMetadata);
    const isNoFeed = !selectedFeed && !isInitiallyLoadingFeeds;
    const isFeedPending = !!selectedFeed?.pending;
    const isFeedAdded = !isInitiallyLoadingFeeds && !isFeedPending && !isNoFeed;

    if (!policyID) {
        return {onyxMetadata, isInitiallyLoadingFeeds, isNoFeed, isFeedPending, isFeedAdded};
    }

    return {
        allCardFeeds,
        feedName,
        companyCardFeeds,
        cardList,
        assignedCards,
        companyCardEntries,
        workspaceCardFeedsStatus,
        selectedFeed,
        bankName,
        onyxMetadata,
        isInitiallyLoadingFeeds,
        isNoFeed,
        isFeedPending,
        isFeedAdded,
    };
}

export default useCompanyCards;
export type {UseCompanyCardsResult};
