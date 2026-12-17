/**
 * Returns the user's cards, personal ones included, merged with every workspace feed card.
 */
import type {CardList} from '@src/types/onyx';

import {personalAndWorkspaceCardListSelector} from '@selectors/Card';

import type {CardListSelector} from './useMergedCardList';

import useMergedCardList from './useMergedCardList';

function usePersonalAndWorkspaceCardList(): CardList;
function usePersonalAndWorkspaceCardList<TReturn>(selector: CardListSelector<TReturn>): TReturn;
function usePersonalAndWorkspaceCardList<TReturn>(selector?: CardListSelector<TReturn>) {
    return useMergedCardList(personalAndWorkspaceCardListSelector, selector);
}

export default usePersonalAndWorkspaceCardList;
