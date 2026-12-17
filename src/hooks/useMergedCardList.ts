/**
 * Reads the card list merged with every workspace feed card through useOnyxState, using the given merge selector.
 * The merge runs once per write for all mounted consumers, and each selector's output is cached per merged list.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, WorkspaceCardsList} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

type CardListSelector<TReturn> = (cardList: CardList) => TReturn;

type MergedCardListSelector = (cardList: OnyxEntry<CardList>, workspaceCardFeeds: OnyxCollection<WorkspaceCardsList>) => CardList;

// Each hook instance runs its own selector on every card write, so a selector's output is kept per merged list and
// shared by every consumer that passes the same selector
const selectedValuesByCardList = new WeakMap<CardList, WeakMap<CardListSelector<unknown>, unknown>>();

// The merge selector already returns the previous list for a merge with the same content, so a new reference is a real change
const isSameCardList = (a: unknown, b: unknown) => a === b;

function select<TReturn>(selector: CardListSelector<TReturn>, cardList: CardList): TReturn {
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

function useMergedCardList<TReturn>(mergedCardListSelector: MergedCardListSelector, selector?: CardListSelector<TReturn>): CardList | TReturn {
    return useOnyxState<CardList | TReturn>(
        (state) => {
            const cardList = mergedCardListSelector(state[ONYXKEYS.CARD_LIST], state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST]);
            return selector ? select(selector, cardList) : cardList;
        },
        // Cards are not Search snapshot keys today. Reading live data keeps Search showing current cards if they ever become one.
        // A selector can return a new object with equal content, so only the whole list skips the default deep comparison.
        {shouldUseLiveData: true, selectorEquality: selector ? undefined : isSameCardList},
    );
}

export default useMergedCardList;
export type {CardListSelector};
