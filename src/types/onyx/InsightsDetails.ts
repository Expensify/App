import type CONST from '@src/CONST';

import type {Errors} from './OnyxCommon';

/** Summary of the period and the item's average over the previous periods */
type InsightsDetailsSummary = {
    /** Spend in the period, in the group currency's smallest unit. On Compliance, the number of violations instead. */
    total: number;

    /** Expenses in the period. On Compliance, the expenses with at least one violation. */
    count: number;

    /**
     * The item's percentage of all spend in the period.
     * On Spend over time, the period's percentage of all spend in the Date range instead.
     * On Compliance, the violation rate: flagged expenses as a percentage of all the item's expenses.
     * Missing on Compliance when the backend lacks full data on which expenses were on the report.
     */
    shareOfTotal?: number;

    /** Total per complete period before the summarized one, or null when there's no history to average */
    average: number | null;

    /** Number of complete periods the average covers, up to a year's worth */
    averagePeriodCount: number;
};

/** One period of an item's recent spend or violations, identified by fields that depend on the panel's period */
type InsightsDetailsHistoryPeriod = {
    /** Spend in the period, in the group currency's smallest unit. On Compliance, the number of violations instead. */
    total: number;

    /** Expenses in the period. On Compliance, the expenses with at least one violation. */
    count: number;
} & ({year: number; month: number} | {year: number; quarter: number} | {year: number} | {week: string} | {day: string});

/** The field each Biggest changes item is named by, for each grouping */
type InsightsBiggestChangeItemByGroupBy = Record<typeof CONST.SEARCH.GROUP_BY.CATEGORY, {category: string}> &
    Record<typeof CONST.SEARCH.GROUP_BY.MERCHANT, {merchant: string}> &
    Record<typeof CONST.SEARCH.GROUP_BY.FROM, {accountID: number}> &
    Record<typeof CONST.SEARCH.GROUP_BY.APPROVER, {accountID: number}> &
    Record<typeof CONST.SEARCH.GROUP_BY.VIOLATION, {violation: string}>;

/** What the Biggest changes section groups the period's spend or violations by */
type InsightsBiggestChangesGroupBy = keyof InsightsBiggestChangeItemByGroupBy;

/** One item of the Biggest changes section, with its spend or violations in the summarized period and its own average */
type InsightsDetailsBiggestChange<TGroupBy extends InsightsBiggestChangesGroupBy = InsightsBiggestChangesGroupBy> = {
    /** Spend in the period, in the currency's smallest unit. Missing on Compliance. */
    total?: number;

    /** Expenses in the period, or violations on Compliance */
    count: number;

    /** Missing on Compliance */
    currency?: string;

    /** The item's spend per period before the summarized one, or its violations on Compliance */
    average: number;
} & InsightsBiggestChangeItemByGroupBy[TGroupBy];

/** What the Breakdown section lists: submitters on a violation type's panel, violation types on a member's */
type InsightsBreakdownGroupBy = typeof CONST.SEARCH.GROUP_BY.FROM | typeof CONST.SEARCH.GROUP_BY.VIOLATION;

/** The item's violations across the Date range, broken down by the other dimension, most violations first */
type InsightsDetailsBreakdown = {
    groupBy: InsightsBreakdownGroupBy;
    items: Array<
        {
            /** Expense-level violations, leaving out report-level ones */
            count: number;

            /** Percentage of the panel's item's violations */
            shareOfTotal: number;
        } & ({accountID: number} | {violation: string})
    >;
};

/** Data of one Insights Details panel */
type InsightsDetails = {
    summary?: InsightsDetailsSummary;

    /** The item's spend or violations in the summarized period and the ones before it, newest first */
    recentHistory?: InsightsDetailsHistoryPeriod[];

    /** Items with the largest change from their own average, largest first, keyed by grouping */
    biggestChanges?: {[TGroupBy in InsightsBiggestChangesGroupBy]?: Array<InsightsDetailsBiggestChange<TGroupBy>>};

    breakdown?: InsightsDetailsBreakdown;

    /** Errors of the request for the whole panel */
    detailsErrors?: Errors;

    /** JSON code of the failed request for the whole panel */
    detailsResponseJsonCode?: number;

    /** Errors of a request for Biggest changes alone, which leave the other sections on screen */
    biggestChangesErrors?: Partial<Record<InsightsBiggestChangesGroupBy, Errors>>;

    /** JSON code of the failed request for Biggest changes alone */
    biggestChangesResponseJsonCode?: Partial<Record<InsightsBiggestChangesGroupBy, number>>;

    /** Workspaces in the Top spenders panel that View all must keep in scope */
    eligiblePolicyIDs?: string[];
};

export type {InsightsBiggestChangesGroupBy, InsightsBreakdownGroupBy, InsightsDetailsBiggestChange, InsightsDetailsBreakdown, InsightsDetailsHistoryPeriod, InsightsDetailsSummary};
export default InsightsDetails;
