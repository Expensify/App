/**
 * Splits the stats of a Home spend section into grid rows, following the design's per-count layouts.
 */
import {NARROW_STATS_PER_ROW, SPEND_SECTION_CARD_LIMIT} from './const';

// Wide layout row sizes, indexed by stat count, from the design's per-count table.
const WIDE_ROW_SIZES: number[][] = [[], [1], [2], [3], [2, 2], [2, 3], [3, 3]];

const CARDS_ON_OWN_ROW_COUNT = 3;

type GetStatRowsParams<T> = {
    /** Reimbursable totals, always laid out before the cards */
    totals: T[];

    /** Card stats, already sorted and capped */
    cards: T[];

    shouldUseNarrowLayout: boolean;
};

function chunk<T>(items: T[], size: number): T[][] {
    const rows: T[][] = [];
    for (let index = 0; index < items.length; index += size) {
        rows.push(items.slice(index, index + size));
    }
    return rows;
}

function splitBySizes<T>(items: T[], sizes: number[]): T[][] {
    const rows: T[][] = [];
    let start = 0;
    for (const size of sizes) {
        rows.push(items.slice(start, start + size));
        start += size;
    }
    return rows;
}

function getStatRows<T>({totals, cards, shouldUseNarrowLayout}: GetStatRowsParams<T>): T[][] {
    // Narrow layouts keep the cards on their own rows so a card never sits next to a total.
    if (shouldUseNarrowLayout) {
        return [...chunk(totals, NARROW_STATS_PER_ROW), ...chunk(cards, NARROW_STATS_PER_ROW)];
    }

    // Three cards fill a row of their own, so the totals sit above them.
    if (totals.length > 0 && cards.length === CARDS_ON_OWN_ROW_COUNT) {
        return [totals, cards];
    }

    // A lone total with four cards would leave a card sharing its row, so the total stays alone and the cards
    // make two rows of two, the same way three cards keep a row of their own.
    if (totals.length === 1 && cards.length === SPEND_SECTION_CARD_LIMIT) {
        return [totals, ...chunk(cards, NARROW_STATS_PER_ROW)];
    }

    const stats = [...totals, ...cards];
    const sizes = WIDE_ROW_SIZES.at(stats.length);
    if (!sizes) {
        return chunk(stats, CARDS_ON_OWN_ROW_COUNT);
    }
    return splitBySizes(stats, sizes);
}

export default getStatRows;
