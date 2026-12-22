import {getExpensifyCardFeedsForDisplay} from '@libs/CardFeedUtils';
import {
    getCardSettings,
    hasActiveExpensifyCard,
    hasAssignedCardMatching,
    hasDisplayableAssignedCards,
    isActiveCard,
    isCard,
    isCardHiddenFromSearch,
    isCSVFeedOrExpensifyCard,
    isPersonalCard,
    mergeCardListWithWorkspaceFeeds,
} from '@libs/CardUtils';
import {filterObject} from '@libs/ObjectUtils';
import {getIsTravelBillingEnabled} from '@libs/TravelBillingUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, ExpensifyCardSettings, WorkspaceCardsList} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';

/**
 * Builds a lightweight map of "${domainID}_${feedName}" keys that have card entries.
 * A feed counts as having cards when:
 * - it has at least one assigned card object, OR
 * - it is a CSV feed, and it has at least one entry in `cardList`.
 *
 * Input key format: "cards_${domainID}_${feedName}" (e.g., "cards_12345_oauth.chase.com")
 * Output key format: "${domainID}_${feedName}" (e.g., "12345_oauth.chase.com")
 */
const buildFeedKeysWithAssignedCards = (allWorkspaceCards: OnyxCollection<WorkspaceCardsList>): Record<string, true> => {
    const result: Record<string, true> = {};

    for (const [key, cards] of Object.entries(allWorkspaceCards ?? {})) {
        if (!cards || typeof cards !== 'object') {
            continue;
        }

        const feedKey = key.replace(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST, '');
        const cardFeedName = feedKey.split('_').slice(1).join('_');
        const hasAssignedCards = Object.keys(cards).some((k) => k !== 'cardList');
        const isCSVFeed = isCSVFeedOrExpensifyCard(cardFeedName);
        const hasCardsToAssign = isCSVFeed && Object.keys(cards.cardList ?? {}).length > 0;
        if (hasAssignedCards || hasCardsToAssign) {
            result[feedKey] = true;
        }
    }

    return result;
};

/**
 * Filter out cards that are hidden from search.
 * Cards are hidden if they are not virtual and have a state that is in HIDDEN_FROM_SEARCH_STATES.
 */
const filterCardsHiddenFromSearch = (cardList: OnyxEntry<CardList>): CardList => {
    const filteredCardList: CardList = {};
    for (const card of Object.values(cardList ?? {})) {
        if (!isCard(card) || isCardHiddenFromSearch(card)) {
            continue;
        }
        filteredCardList[card.cardID] = card;
    }
    return filteredCardList;
};

/**
 * Filter out personal cards from the card list.
 * Personal cards have fundID === '0' or no fundID.
 * This selector keeps non-personal cards (fundID !== '0').
 */
const filterOutPersonalCards = (cards: OnyxEntry<CardList>): CardList => {
    return filterObject(cards ?? {}, (key, card) => !isPersonalCard(card));
};

/**
 * Get only personal cards from the card list.
 */
const getBankLinkedPersonalCards = (cards: OnyxEntry<CardList>): CardList => {
    return filterObject(
        cards ?? {},
        (key, card) => !!card && card.cardName !== CONST.COMPANY_CARDS.CARD_NAME.CASH && card.bank !== CONST.PERSONAL_CARDS.BANK_NAME.CSV && (!card.fundID || card.fundID === '0'),
    );
};

/**
 * Selects all regular (non-travel) Expensify Card feeds for display. Callers scope to a specific workspace by
 * matching a feed's `fundID` against that workspace's candidate fund IDs — its primary feed (`linkedPolicyIDs`), a
 * `preferredPolicy`-linked feed, or the policy's `policyAccountID` — via `getActiveExpensifyCardFeedID`.
 */
const expensifyCardFeedsForDisplaySelector = (allCards: OnyxEntry<CardList>) =>
    Object.values(getExpensifyCardFeedsForDisplay(allCards ?? undefined, undefined)).filter((feed) => feed.country !== CONST.TRAVEL.PROGRAM_TRAVEL_US);

/**
 * Selects the Expensify Card feed from the card list and returns the first regular (non-travel) one.
 */
const defaultExpensifyCardSelector = (allCards: OnyxEntry<CardList>) => {
    return expensifyCardFeedsForDisplaySelector(allCards).at(0);
};

// WeakMap keys for an absent input, so the cache can be keyed by every pair of inputs it is called with
const NO_CARD_LIST: CardList = {};
const NO_WORKSPACE_CARD_FEEDS: NonNullable<OnyxCollection<WorkspaceCardsList>> = {};

/**
 * Builds a selector that merges the card list with every workspace feed card. Every mounted consumer shares one merge
 * per write. A merge equal to the last one returns the last object, so a write that leaves the merged list unchanged
 * doesn't make consumers re-run their own selectors.
 */
function createMergedCardListSelector(shouldFilterOutPersonalCards: boolean) {
    // Keyed by the inputs, not a "last input" slot, so callers that pass different inputs at the same time don't
    // evict each other's result
    const resultsByInputs = new WeakMap<NonNullable<OnyxCollection<WorkspaceCardsList>>, WeakMap<CardList, CardList>>();
    let lastResult: CardList | undefined;

    return (cardList: OnyxEntry<CardList>, workspaceCardFeeds: OnyxCollection<WorkspaceCardsList>): CardList => {
        // Both inputs are gone after sign-out, so drop the last list instead of keeping the previous account's cards in memory
        if (!cardList && !workspaceCardFeeds) {
            lastResult = undefined;
        }

        const workspaceCardFeedsKey = workspaceCardFeeds ?? NO_WORKSPACE_CARD_FEEDS;
        const cardListKey = cardList ?? NO_CARD_LIST;

        let resultsByCardList = resultsByInputs.get(workspaceCardFeedsKey);
        if (!resultsByCardList) {
            resultsByCardList = new WeakMap();
            resultsByInputs.set(workspaceCardFeedsKey, resultsByCardList);
        }
        const cachedResult = resultsByCardList.get(cardListKey);
        if (cachedResult) {
            return cachedResult;
        }

        const mergedCardList = mergeCardListWithWorkspaceFeeds(workspaceCardFeeds ?? CONST.EMPTY_OBJECT, cardList, shouldFilterOutPersonalCards);
        const result = lastResult && deepEqual(mergedCardList, lastResult) ? lastResult : mergedCardList;
        lastResult = result;
        resultsByCardList.set(cardListKey, result);
        return result;
    };
}

/**
 * The user's cards, personal ones included, plus every workspace feed card.
 */
const personalAndWorkspaceCardListSelector = createMergedCardListSelector(false);

/**
 * The user's non-personal cards plus every workspace feed card.
 */
const nonPersonalAndWorkspaceCardListSelector = createMergedCardListSelector(true);

type CardListSelector<TReturn> = (cardList: CardList) => TReturn;

// Each hook instance runs its own selector on every card write, so a selector's output is kept per merged list and
// shared by every consumer that passes the same selector
const selectedValuesByCardList = new WeakMap<CardList, WeakMap<CardListSelector<unknown>, unknown>>();

/**
 * Runs a consumer's selector on a merged card list, reusing its earlier output for the same list.
 */
function selectFromMergedCardList<TReturn>(selector: CardListSelector<TReturn>, cardList: CardList): TReturn {
    let selectedValues = selectedValuesByCardList.get(cardList);
    if (!selectedValues) {
        selectedValues = new WeakMap();
        selectedValuesByCardList.set(cardList, selectedValues);
    }
    if (selectedValues.has(selector)) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the value was stored by this selector
        return selectedValues.get(selector) as TReturn;
    }
    const value = selector(cardList);
    selectedValues.set(selector, value);
    return value;
}

// The merge selectors already return the previous list for a merge with the same content, so a new reference is a real change
const isSameMergedCardList = (a: unknown, b: unknown) => a === b;

/**
 * Returns a selector that picks a single card from the card list by card ID.
 */
const cardByIdSelector = (cardID: string) => (cardList: OnyxEntry<CardList>) => cardList?.[cardID];

const isExpensifyCardContinuousReconciliationEnabledSelector = (value: boolean | string | undefined): boolean | undefined => {
    return typeof value === 'string' ? value === '1' : value;
};

/**
 * Determines whether a workspace has at least one active Expensify Card.
 * Intended to run against a single WorkspaceCardsList entry subscribed by its exact
 * `cards_${workspaceAccountID}_${CONST.EXPENSIFY_CARD.BANK}` key. It drops the `cardList` of cards still available to
 * assign and any inactive cards, then checks whether an active Expensify Card remains. Reducing to a boolean in the
 * selector keeps consumers from re-rendering on unrelated card changes.
 */
const hasIssuedExpensifyCardSelector = (cardsList: OnyxEntry<WorkspaceCardsList>): boolean =>
    hasAssignedCardMatching(cardsList, (card) => card.bank === CONST.EXPENSIFY_CARD.BANK && isActiveCard(card));

/** Reduces the card list to a boolean so consumers don't re-render on unrelated card changes. */
const hasActiveExpensifyCardSelector = (cardList: OnyxEntry<CardList>): boolean => hasActiveExpensifyCard(cardList ?? undefined);

/** Reduces the card list to whether the Wallet shows any assigned card, so the Wallet page doesn't re-render on unrelated card changes. */
const hasDisplayableAssignedCardsSelector = (cardList: OnyxEntry<CardList>): boolean => hasDisplayableAssignedCards(cardList ?? undefined);

/** Whether the workspace's US travel program has Consolidated Travel Billing on, so pages subscribe to that flag instead of the whole card settings */
const isTravelBillingEnabledSelector = (cardSettings: OnyxEntry<ExpensifyCardSettings>): boolean => getIsTravelBillingEnabled(getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US));

const selectNoCardList = (): CardList | undefined => undefined;

const selectNoWorkspaceCardsLists = (): OnyxCollection<WorkspaceCardsList> => undefined;

export {
    filterCardsHiddenFromSearch,
    filterOutPersonalCards,
    defaultExpensifyCardSelector,
    expensifyCardFeedsForDisplaySelector,
    cardByIdSelector,
    buildFeedKeysWithAssignedCards,
    getBankLinkedPersonalCards,
    isExpensifyCardContinuousReconciliationEnabledSelector,
    hasIssuedExpensifyCardSelector,
    hasActiveExpensifyCardSelector,
    nonPersonalAndWorkspaceCardListSelector,
    hasDisplayableAssignedCardsSelector,
    personalAndWorkspaceCardListSelector,
    selectNoCardList,
    selectNoWorkspaceCardsLists,
    isTravelBillingEnabledSelector,
    selectFromMergedCardList,
    isSameMergedCardList,
};
export type {CardListSelector};
