import ONYXKEYS from '@src/ONYXKEYS';
import type {WorkspaceCardsList} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {buildFeedKeysWithAssignedCards} from '@selectors/Card';

import useOnyx from './useOnyx';

type FeedKeysWithAssignedCards = Record<string, true>;

function useFeedKeysWithAssignedCards(activeCardCountsByFeed?: Record<string, number>): FeedKeysWithAssignedCards | undefined {
    const feedKeysWithCardsSelector = (allWorkspaceCards: OnyxCollection<WorkspaceCardsList>) => buildFeedKeysWithAssignedCards(allWorkspaceCards);
    const [feedKeysWithCards] = useOnyx(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST, {
        selector: feedKeysWithCardsSelector,
    });

    if (!activeCardCountsByFeed) {
        return feedKeysWithCards;
    }

    const feedKeysWithActiveCards = {...feedKeysWithCards};
    for (const [feedID, count] of Object.entries(activeCardCountsByFeed)) {
        if (count > 0) {
            feedKeysWithActiveCards[feedID] = true;
        }
    }
    return feedKeysWithActiveCards;
}

export default useFeedKeysWithAssignedCards;
export type {FeedKeysWithAssignedCards};
