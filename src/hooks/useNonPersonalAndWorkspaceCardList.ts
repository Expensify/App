/**
 * Returns the user's non-personal cards merged with every workspace feed card.
 */
import type {CardList} from '@src/types/onyx';

import {nonPersonalAndWorkspaceCardListSelector} from '@selectors/Card';

import type {CardListSelector} from './useMergedCardList';

import useMergedCardList from './useMergedCardList';

function useNonPersonalAndWorkspaceCardList(): CardList;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector: CardListSelector<TReturn>): TReturn;
function useNonPersonalAndWorkspaceCardList<TReturn>(selector?: CardListSelector<TReturn>) {
    return useMergedCardList(nonPersonalAndWorkspaceCardListSelector, selector);
}

export default useNonPersonalAndWorkspaceCardList;
