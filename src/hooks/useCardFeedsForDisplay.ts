import type {CardFeedForDisplay} from '@libs/CardFeedUtils';
import {getCardFeedsForDisplayPerPolicy, getExpensifyCardFeedsForDisplay} from '@libs/CardFeedUtils';
import {getPolicyLinkedExpensifyCardFeedIDs} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useFeedKeysWithAssignedCards from './useFeedKeysWithAssignedCards';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useNonPersonalAndWorkspaceCardList from './useNonPersonalAndWorkspaceCardList';
import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';

function isRegularExpensifyCardFeed(feed: CardFeedForDisplay) {
    return feed.feed === CONST.EXPENSIFY_CARD.BANK && feed.country !== CONST.TRAVEL.PROGRAM_TRAVEL_US;
}

function getDefaultCardFeed(
    availableFeeds: CardFeedForDisplay[],
    activeWorkspaceFeedIDs: ReadonlySet<string>,
    activeCardCountsByFeed: Record<string, number> | undefined,
    localeCompare: (a: string, b: string) => number,
): CardFeedForDisplay | undefined {
    const getPriority = (feed: CardFeedForDisplay) => {
        if (!activeWorkspaceFeedIDs.has(feed.id)) {
            return 0;
        }
        return isRegularExpensifyCardFeed(feed) ? 2 : 1;
    };

    // Prefer the user's active workspace so a busier feed elsewhere doesn't take over when a workspace feed is visible.
    const compareFeeds = (a: CardFeedForDisplay, b: CardFeedForDisplay) =>
        getPriority(b) - getPriority(a) ||
        (activeCardCountsByFeed?.[b.id] ?? 0) - (activeCardCountsByFeed?.[a.id] ?? 0) ||
        Number(isRegularExpensifyCardFeed(b)) - Number(isRegularExpensifyCardFeed(a)) ||
        localeCompare(a.name, b.name) ||
        localeCompare(a.id, b.id);

    let bestFeed: CardFeedForDisplay | undefined;
    for (const feed of availableFeeds) {
        if (!bestFeed || compareFeeds(feed, bestFeed) < 0) {
            bestFeed = feed;
        }
    }
    return bestFeed;
}

function useCardFeedsByPolicy() {
    const {translate} = useLocalize();
    const [activeCardCountsByFeed] = useOnyx(ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED);
    const feedKeysWithCards = useFeedKeysWithAssignedCards(activeCardCountsByFeed);
    return useOnyxState(
        (state) => getCardFeedsForDisplayPerPolicy(state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER], translate, feedKeysWithCards, state[ONYXKEYS.COLLECTION.POLICY]),
        {shouldUseLiveData: true},
    );
}

function useCardFeedsForDisplay() {
    const {localeCompare, translate} = useLocalize();
    const {isOffline} = useNetwork();
    const cardFeedsByPolicy = useCardFeedsByPolicy();
    const cardListExpensifyFeeds = useNonPersonalAndWorkspaceCardList((cards) => getExpensifyCardFeedsForDisplay(cards, translate));
    // The active workspace may be missing from the current Search snapshot.
    const {defaultCardFeed, isWaitingForCardFeedData} = useOnyxState(
        (state) => {
            if (state[ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA] == null && !isOffline) {
                return {defaultCardFeed: undefined, isWaitingForCardFeedData: true};
            }

            const activeCardCountsByFeed = state[ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED];
            const activePolicyID = state[ONYXKEYS.NVP_ACTIVE_POLICY_ID];
            const activeWorkspaceAccountID = activePolicyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`]?.policyAccountID?.toString() : undefined;
            const activeWorkspaceFeedIDs = new Set(activePolicyID ? cardFeedsByPolicy[activePolicyID]?.map((feed) => feed.id) : []);
            const countedExpensifyFeeds = getExpensifyCardFeedsForDisplay(undefined, translate, undefined, undefined, undefined, Object.keys(activeCardCountsByFeed ?? {}));
            const expensifyFeeds = Object.values({...cardListExpensifyFeeds, ...countedExpensifyFeeds});
            for (const feed of expensifyFeeds) {
                if (!activePolicyID || !isRegularExpensifyCardFeed(feed)) {
                    continue;
                }

                const settings = state[`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${feed.fundID}`];
                if (feed.fundID === activeWorkspaceAccountID || (settings && getPolicyLinkedExpensifyCardFeedIDs(settings, feed.fundID, activePolicyID).includes(feed.id))) {
                    activeWorkspaceFeedIDs.add(feed.id);
                }
            }

            const availableFeeds = [...expensifyFeeds, ...Object.values(cardFeedsByPolicy).flat()];
            return {defaultCardFeed: getDefaultCardFeed(availableFeeds, activeWorkspaceFeedIDs, activeCardCountsByFeed, localeCompare), isWaitingForCardFeedData: false};
        },
        {shouldUseLiveData: true},
    );
    return {defaultCardFeed, cardFeedsByPolicy, isWaitingForCardFeedData};
}

export default useCardFeedsForDisplay;
export {getDefaultCardFeed, useCardFeedsByPolicy};
