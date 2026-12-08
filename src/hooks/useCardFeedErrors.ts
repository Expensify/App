import ONYXKEYS from '@src/ONYXKEYS';
import type {CardFeedErrors} from '@src/types/onyx/DerivedValues';

import {getCardFeedErrors} from '@selectors/CardFeedErrors';

import useOnyxState from './useOnyxState';

function useCardFeedErrors(): CardFeedErrors;
function useCardFeedErrors<TReturn>(selector: (cardFeedErrors: CardFeedErrors) => TReturn): TReturn;
function useCardFeedErrors<TReturn>(selector?: (cardFeedErrors: CardFeedErrors) => TReturn): CardFeedErrors | TReturn {
    return useOnyxState(
        (state) => {
            const cardFeedErrors = getCardFeedErrors(
                state[ONYXKEYS.CARD_LIST],
                state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST],
                state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER],
                state[ONYXKEYS.CURRENT_DATE],
            );
            return selector ? selector(cardFeedErrors) : cardFeedErrors;
        },
        // Derived values always read live data, so keep doing that even if a card key joins the Search snapshot keys later
        {shouldUseLiveData: true},
    );
}

export default useCardFeedErrors;
