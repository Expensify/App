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

// Narrowest column a stat gets before the grid falls back to the narrow layout, about as wide as a column on a phone,
// so an amount fits without running into the stat next to it.
const MIN_STAT_COLUMN_WIDTH = 138;

// The most stats a wide-layout row can hold.
const WIDE_MAX_STATS_PER_ROW = 3;

// A limit bar squeezed narrower than this is too small to point a tooltip at.
const MIN_LIMIT_BAR_TOOLTIP_ANCHOR_WIDTH = 24;

const SPEND_STAT_GRID_ROW_BREAK_TEST_ID = 'spend-stat-grid-row-break';

export {
    YOUR_SPEND_ROW_STATE,
    YOUR_SPEND_CARD_KIND,
    SPEND_SECTION_CARD_LIMIT,
    NARROW_STATS_PER_ROW,
    MIN_STAT_COLUMN_WIDTH,
    WIDE_MAX_STATS_PER_ROW,
    MIN_LIMIT_BAR_TOOLTIP_ANCHOR_WIDTH,
    SPEND_STAT_GRID_ROW_BREAK_TEST_ID,
};
