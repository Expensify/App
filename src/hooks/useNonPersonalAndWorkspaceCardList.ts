/**
 * Returns the user's non-personal cards merged with every workspace feed card, read through useOnyxState.
 * The merge runs once per write for all mounted consumers, and each selector's output is cached per merged list.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList} from '@src/types/onyx';

import {nonPersonalAndWorkspaceCardListSelector} from '@selectors/Card';

import useOnyxState from './useOnyxState';

type CardListSelector<TReturn> = (cardList: CardList) => TReturn;

// Each hook instance runs its own selector on every card write, so a selector's output is kept per merged list and
// shared by every consumer that passes the same selector
const selectedValuesByCardList = new WeakMap<CardList, WeakMap<CardListSelector<unknown>, unknown>>();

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

function useNonPersonalAndWorkspaceCardList(): CardList;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector: CardListSelector<TReturn>): TReturn;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector?: CardListSelector<TReturn>) {
    return useOnyxState(
        (state) => {
            const cardList = nonPersonalAndWorkspaceCardListSelector(state[ONYXKEYS.CARD_LIST], state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST]);
            return selector ? select(selector, cardList) : cardList;
        },
        // The removed OnyxDerived key always read live data. Cards are not snapshot keys today, so this keeps that if they become one
        {shouldUseLiveData: true},
    );
}

export default useNonPersonalAndWorkspaceCardList;
