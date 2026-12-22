/** Spend aggregates for one period. Money values are in the group currency's smallest unit. */
type QuickSpendTotals = {
    total: number;
    expensifyCard: number;
    otherCard: number;
    reimbursable: number;
    excluded: number;
    distance: number;
    billable: number;
    flight: number;
    hotel: number;
    car: number;
    train: number;
    foreign: number;
    uncategorized: number;
    travelCount: number;
    uncategorizedCount: number;
    distanceCount: number;
    distanceMembers: number;
    miles: number;
    kilometers: number;

    /** Spend on the current period's leading workspace, even in the comparison periods. */
    topWorkspace: number;
};

/** One currency code or workspace ID and its converted total. */
type QuickSpendGroup = {key: string; total: number};

/** Aggregates requested by the Spend dashboard for its quick insights tiles. */
type QuickSpendInsights = {
    currency: string;
    start: string;
    end: string;
    /** History and its metadata are omitted when the request skips averages. */
    totals: Record<'current' | 'previous', QuickSpendTotals> & {history?: QuickSpendTotals};
    historyMonths?: number;
    historyDays?: number;
    averageCardShare?: number | null;
    bucketCount: number;

    /** Null when the chart shows six full calendar months. */
    daysPerBucket: number | null;

    /** Only buckets with reimbursements are populated. */
    distanceBuckets: Record<number, number>;
    currencyCount: number;
    currencies: QuickSpendGroup[];
    workspaceCount: number;
    workspaces: QuickSpendGroup[];
};

export default QuickSpendInsights;
export type {QuickSpendTotals};
