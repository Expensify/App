/**
 * Splits the stats of a Home spend section into grid rows, following the design's per-count layouts.
 */
import {NARROW_STATS_PER_ROW, WIDE_MAX_STATS_PER_ROW} from './const';

const CARDS_ON_OWN_ROW_COUNT = 3;

const EVEN_SPLIT_STAT_COUNT = 4;

type GetStatRowsParams<T> = {
    /** Reimbursable totals, always laid out before the cards */
    totals: T[];

    /** Card stats, already sorted and capped */
    cards: T[];

    shouldUseNarrowLayout: boolean;

    /** A wide screen whose section is too narrow for three stats per row */
    isTooNarrowForWideRows?: boolean;
};

function chunk<T>(items: T[], size: number): T[][] {
    const rows: T[][] = [];
    for (let index = 0; index < items.length; index += size) {
        rows.push(items.slice(index, index + size));
    }
    return rows;
}

function getStatRows<T>({totals, cards, shouldUseNarrowLayout, isTooNarrowForWideRows = false}: GetStatRowsParams<T>): T[][] {
    // Narrow layouts keep the cards on their own rows so a card never sits next to a total.
    if (shouldUseNarrowLayout) {
        return [...chunk(totals, NARROW_STATS_PER_ROW), ...chunk(cards, NARROW_STATS_PER_ROW)];
    }

    // A squeezed wide section keeps two per row but still fills each row from the left, as the design asks.
    if (isTooNarrowForWideRows) {
        return chunk([...totals, ...cards], NARROW_STATS_PER_ROW);
    }

    // Three cards fill a row of their own, so the totals sit above them.
    if (totals.length > 0 && cards.length === CARDS_ON_OWN_ROW_COUNT) {
        return [totals, cards];
    }

    const stats = [...totals, ...cards];
    // Four stats split 2+2 instead of 3+1, as the design asks.
    return chunk(stats, stats.length === EVEN_SPLIT_STAT_COUNT ? NARROW_STATS_PER_ROW : WIDE_MAX_STATS_PER_ROW);
}

export default getStatRows;
