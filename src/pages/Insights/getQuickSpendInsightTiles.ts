/** Applies the Spend tile priorities to the current range, independent of Compare. */
import type QuickSpendInsights from '@src/types/onyx/QuickSpendInsights';
import type {QuickSpendTotals} from '@src/types/onyx/QuickSpendInsights';

type QuickSpendTile = 'card' | 'distance' | 'billable' | 'travel' | 'currency' | 'workspace' | 'uncategorized';

const MIN_TILE_COUNT = 2;
const MAX_TILE_COUNT = 3;
const MIN_FOREIGN_SHARE = 0.05;
const PRIORITY_UNCATEGORIZED_SHARE = 0.1;

function getSpendShare(amount: number, total: number): number | undefined {
    return total > 0 ? amount / total : undefined;
}

function getCardSpend(totals: QuickSpendTotals): number {
    return totals.expensifyCard + totals.otherCard;
}

function getCardShare(totals: QuickSpendTotals): number | undefined {
    const card = getCardSpend(totals);
    if (card < 0 || totals.reimbursable < 0) {
        return undefined;
    }
    return getSpendShare(card, card + totals.reimbursable);
}

function getTravelSpend(totals: QuickSpendTotals): number {
    return totals.flight + totals.hotel + totals.car + totals.train;
}

function getQuickSpendInsightTiles(data: QuickSpendInsights, isBillableEnabled: boolean): QuickSpendTile[] {
    const current = data.totals.current;
    const tiles: QuickSpendTile[] = [];
    const hasUncategorizedSpend = current.uncategorized >= 1;
    const shouldPrioritizeUncategorized = hasUncategorizedSpend && current.total > 0 && current.uncategorized >= current.total * PRIORITY_UNCATEGORIZED_SHARE;
    if (shouldPrioritizeUncategorized) {
        tiles.push('uncategorized');
    }
    if (getCardSpend(current) >= 1 && current.reimbursable >= 1) {
        tiles.push('card');
    }
    if (current.distanceCount > 0) {
        tiles.push('distance');
    }
    if (isBillableEnabled) {
        tiles.push('billable');
    }
    if (current.travelCount > 0) {
        tiles.push('travel');
    }
    if (current.total > 0 && current.foreign >= current.total * MIN_FOREIGN_SHARE) {
        tiles.push('currency');
    }
    if (data.workspaceCount > 1) {
        tiles.push('workspace');
    }
    if (hasUncategorizedSpend && !shouldPrioritizeUncategorized) {
        tiles.push('uncategorized');
    }
    return tiles.length >= MIN_TILE_COUNT ? tiles.slice(0, MAX_TILE_COUNT) : [];
}

export default getQuickSpendInsightTiles;
export {getSpendShare, getCardSpend, getCardShare, getTravelSpend};
export type {QuickSpendTile};
