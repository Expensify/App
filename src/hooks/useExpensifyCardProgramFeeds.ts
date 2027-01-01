import {CARD_PROGRAM_KEYS} from '@libs/CardUtils';

import useExpensifyCardFeeds from './useExpensifyCardFeeds';

/**
 * The Expensify Card settings of the feeds this workspace owns or reaches through a card program.
 *
 * A domain keeps its card programs and its Travel Billing program in the same settings, and links each to workspaces on
 * its own. A workspace linked only to Travel Billing has no cards to settle, so that link doesn't count here.
 */
function useExpensifyCardProgramFeeds(policyID: string | undefined) {
    return useExpensifyCardFeeds(policyID, CARD_PROGRAM_KEYS);
}

export default useExpensifyCardProgramFeeds;
