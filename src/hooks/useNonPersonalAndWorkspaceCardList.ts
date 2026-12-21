/**
 * Returns the user's non-personal cards merged with every workspace feed card, read through useOnyxState.
 * The merge runs once per write for all mounted consumers, and each selector's output is shared per merged list.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList} from '@src/types/onyx';

import {nonPersonalAndWorkspaceCardListSelector} from '@selectors/Card';
import {shareResult} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

type CardListSelector<TReturn> = (cardList: CardList) => TReturn;

// shareResult() returns the previous list when a merge holds the same cards, so a new reference is a real change
const isSameCardList = (a: unknown, b: unknown) => a === b;

function useNonPersonalAndWorkspaceCardList(): CardList;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector: CardListSelector<TReturn>): TReturn;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector?: CardListSelector<TReturn>) {
    return useOnyxState(
        (state) => {
            const cardList = nonPersonalAndWorkspaceCardListSelector(state[ONYXKEYS.CARD_LIST], state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST]);
            return selector ? shareResult(selector, cardList) : cardList;
        },
        // Cards are not Search snapshot keys today. Reading live data keeps Search showing current cards if they ever become one.
        // A selector can return a new object with equal content, so only the whole list skips the default deep comparison.
        {shouldUseLiveData: true, selectorEquality: selector ? undefined : isSameCardList},
    );
}

export default useNonPersonalAndWorkspaceCardList;
