import useLocalize from '@hooks/useLocalize';
import usePersonalAndWorkspaceCardList from '@hooks/usePersonalAndWorkspaceCardList';

import {getCardDescription} from '@libs/CardUtils';

import CONST from '@src/CONST';
import {filterCardsHiddenFromSearch} from '@src/selectors/Card';

function useFilterCardValue(value: string[]): string {
    const {translate} = useLocalize();
    const searchCards = usePersonalAndWorkspaceCardList(filterCardsHiddenFromSearch);

    const cardNames = Object.values(searchCards)
        .filter((card) => value.includes(card.cardID.toString()))
        .map((card) => getCardDescription(card, translate));
    if (value.includes(CONST.SEARCH.NO_CARD)) {
        cardNames.unshift(translate('search.filters.noCard'));
    }

    return cardNames.join(', ');
}

export default useFilterCardValue;
