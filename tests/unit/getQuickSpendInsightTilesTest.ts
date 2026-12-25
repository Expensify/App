import getQuickSpendInsightTiles from '@pages/Insights/getQuickSpendInsightTiles';

import type QuickSpendInsights from '@src/types/onyx/QuickSpendInsights';
import type {QuickSpendTotals} from '@src/types/onyx/QuickSpendInsights';

const EMPTY: QuickSpendTotals = {
    total: 0,
    expensifyCard: 0,
    otherCard: 0,
    reimbursable: 0,
    excluded: 0,
    distance: 0,
    billable: 0,
    flight: 0,
    hotel: 0,
    car: 0,
    train: 0,
    foreign: 0,
    uncategorized: 0,
    travelCount: 0,
    uncategorizedCount: 0,
    distanceCount: 0,
    distanceMembers: 0,
    miles: 0,
    kilometers: 0,
    topWorkspace: 0,
};

function makeData(current: Partial<QuickSpendTotals>): QuickSpendInsights {
    return {
        currency: 'USD',
        start: '2026-11-01',
        end: '2026-11-30',
        historyMonths: 0,
        historyDays: 0,
        averageCardShare: null,
        bucketCount: 6,
        daysPerBucket: 5,
        distanceBuckets: {},
        currencyCount: 1,
        currencies: [],
        workspaceCount: 1,
        workspaces: [],
        totals: {current: {...EMPTY, ...current}, previous: EMPTY, history: EMPTY},
    };
}

describe('getQuickSpendInsightTiles', () => {
    it('shows no row until two tiles qualify', () => {
        // Given billable tracking is enabled even though no spend is billable
        const noDistance = makeData({total: 100});
        const withDistance = makeData({total: 100, distanceCount: 1});

        // When the dashboard picks tiles for each range
        const oneTile = getQuickSpendInsightTiles(noDistance, true);
        const twoTiles = getQuickSpendInsightTiles(withDistance, true);

        // Then the row appears only when both the distance and billable tiles qualify
        expect(oneTile).toEqual([]);
        expect(twoTiles).toEqual(['distance', 'billable']);
    });

    it('puts Uncategorized first at 10% and limits the row to three tiles', () => {
        // Given card, distance, billable, and uncategorized tiles all qualify
        const qualifyingSpend = {total: 1000, expensifyCard: 300, reimbursable: 700, distanceCount: 1};

        // When uncategorized spend moves from just below to exactly 10%
        const belowThreshold = getQuickSpendInsightTiles(makeData({...qualifyingSpend, uncategorized: 99}), true);
        const atThreshold = getQuickSpendInsightTiles(makeData({...qualifyingSpend, uncategorized: 100}), true);

        // Then Uncategorized takes the first slot and Billable drops out of the row
        expect(belowThreshold).toEqual(['card', 'distance', 'billable']);
        expect(atThreshold).toEqual(['uncategorized', 'card', 'distance']);
    });
});
