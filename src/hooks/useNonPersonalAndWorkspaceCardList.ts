/**
 * Returns the user's non-personal cards merged with every workspace feed card, read through useOnyxState.
 * The merge runs once per write for all mounted consumers, and each selector's output is cached per merged list.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList} from '@src/types/onyx';

import type {CardListSelector} from '@selectors/Card';

import {isSameMergedCardList, nonPersonalAndWorkspaceCardListSelector, selectFromMergedCardList} from '@selectors/Card';

import useOnyxState from './useOnyxState';

function useNonPersonalAndWorkspaceCardList(): CardList;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector: CardListSelector<TReturn>): TReturn;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector?: CardListSelector<TReturn>) {
    return useOnyxState(
        (state) => {
            const cardList = nonPersonalAndWorkspaceCardListSelector(state[ONYXKEYS.CARD_LIST], state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST]);
            return selector ? selectFromMergedCardList(selector, cardList) : cardList;
        },
        // Cards are not Search snapshot keys today. Reading live data keeps Search showing current cards if they ever become one.
        // A selector can return a new object with equal content, so only the whole list skips the default deep comparison.
        {shouldUseLiveData: true, selectorEquality: selector ? undefined : isSameMergedCardList},
    );
}

export default useNonPersonalAndWorkspaceCardList;
