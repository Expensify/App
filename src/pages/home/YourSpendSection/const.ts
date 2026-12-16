const YOUR_SPEND_ROW_STATE = {
    HIDDEN: 'hidden',
    LOADING: 'loading',
    READY: 'ready',
    HIDDEN_EMPTY: 'hiddenEmpty',
} as const;

/**
 * Discriminator for a card row's artwork branch:
 *   - `EXPENSIFY` keeps the existing Expensify Card icon.
 *   - `THIRD_PARTY` switches to bank artwork (employer feed) or a Plaid institution icon.
 */
const YOUR_SPEND_CARD_KIND = {
    EXPENSIFY: 'expensify',
    THIRD_PARTY: 'thirdParty',
} as const;

// Each section shows at most this many cards. Only a section with more cards gets a "View all" menu for the rest.
const SPEND_SECTION_CARD_LIMIT = 4;

// Narrow layouts always lay stats out two per row.
const NARROW_STATS_PER_ROW = 2;

export {YOUR_SPEND_ROW_STATE, YOUR_SPEND_CARD_KIND, SPEND_SECTION_CARD_LIMIT, NARROW_STATS_PER_ROW};
