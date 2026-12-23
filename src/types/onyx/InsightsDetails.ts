import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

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

/** Summary of an Efficiency item's time in the period and its average over the previous periods */
type InsightsEfficiencyDetailsSummary = {
    /** Average time the period's reports took, in seconds, or null when no report finished the stage */
    averageDuration: number | null;

    /** Reports behind the time. For an approver, the approval steps they completed. */
    count: number;

    /** Average time per complete period before the summarized one, in seconds, or null when there's no history to average */
    average: number | null;

    /** Number of complete periods the average covers, up to a year's worth */
    averagePeriodCount: number;
};

/** Fields naming one period of an item's history, which depend on the panel's period */
type InsightsDetailsHistoryPeriodKey = {year: number; month: number} | {year: number; quarter: number} | {year: number} | {week: string} | {day: string};

/** One period of an item's recent spend or violations */
type InsightsDetailsHistoryPeriod = {
    /** Spend in the period, in the group currency's smallest unit. On Compliance, the number of violations instead. */
    total: number;

    /** Expenses in the period. On Compliance, the expenses with at least one violation. */
    count: number;
} & InsightsDetailsHistoryPeriodKey;

/** One period of an Efficiency item's recent times */
type InsightsEfficiencyHistoryPeriod = {
    /** Average time the period's reports took, in seconds, or null when no report finished the stage */
    averageDuration: number | null;

    count: number;
} & InsightsDetailsHistoryPeriodKey;

/** The field each Biggest changes item is named by, for each grouping */
type InsightsBiggestChangeItemByGroupBy = Record<typeof CONST.SEARCH.GROUP_BY.CATEGORY, {category: string}> &
    Record<typeof CONST.SEARCH.GROUP_BY.MERCHANT, {merchant: string}> &
    Record<typeof CONST.SEARCH.GROUP_BY.FROM, {accountID: number}> &
    Record<typeof CONST.SEARCH.GROUP_BY.APPROVER, {accountID: number}> &
    Record<typeof CONST.SEARCH.GROUP_BY.VIOLATION, {violation: string}> &
    Record<typeof CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.STAGES, {workflowStage: ValueOf<typeof CONST.SEARCH.WORKFLOW_STAGES>}> &
    Record<
        | typeof CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.SUBMITTERS
        | typeof CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.APPROVERS
        | typeof CONST.INSIGHTS.EFFICIENCY_BIGGEST_CHANGES_GROUP_BY.PAYERS,
        {accountID: number}
    >;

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

    /** Average time the item's reports took in the period, in seconds. Only Efficiency returns it. */
    averageDuration?: number | null;

    /** The item's spend per period before the summarized one, its violations on Compliance, or its time on Efficiency */
    average: number;
} & InsightsBiggestChangeItemByGroupBy[TGroupBy];

/** Data of one Insights Details panel */
type InsightsDetails = {
    summary?: InsightsDetailsSummary | InsightsEfficiencyDetailsSummary;

    /** The item's spend, violations or times in the summarized period and the ones before it, newest first */
    recentHistory?: Array<InsightsDetailsHistoryPeriod | InsightsEfficiencyHistoryPeriod>;

    /** Items with the largest change from their own average, largest first, keyed by grouping */
    biggestChanges?: {[TGroupBy in InsightsBiggestChangesGroupBy]?: Array<InsightsDetailsBiggestChange<TGroupBy>>};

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

export type {InsightsBiggestChangesGroupBy, InsightsDetailsBiggestChange, InsightsDetailsHistoryPeriod, InsightsDetailsSummary};
export default InsightsDetails;
