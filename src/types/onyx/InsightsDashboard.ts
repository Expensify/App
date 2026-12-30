import type CONST from '@src/CONST';

import type {JsonObject, ValueOf} from 'type-fest';

import type {Errors} from './OnyxCommon';
import type QuickSpendInsights from './QuickSpendInsights';
import type {SearchWorkflowStageDurations} from './SearchResults';

/** Identifies a dashboard, paired with the query hash in the key an entry is stored under */
type InsightsDashboardID = ValueOf<typeof CONST.INSIGHTS.DASHBOARD>;

/** Identifies a dashboard to the backend, and keys the filters stored for it */
type InsightsSearchKey = ValueOf<typeof CONST.INSIGHTS.SEARCH_KEY>;

/** Key identifying a graph within a dashboard response */
type InsightsGraphKey = ValueOf<typeof CONST.INSIGHTS.GRAPH>;

/** Saved filter key holding the items the user excluded from one graph */
type InsightsExclusionsSearchKey = `${typeof CONST.INSIGHTS.EXCLUSIONS_SEARCH_KEY_PREFIX}${InsightsGraphKey}`;

/** Saved filter key holding the violation stage the user picked for one graph */
type InsightsViolationStageSearchKey = `${typeof CONST.INSIGHTS.VIOLATION_STAGE_SEARCH_KEY_PREFIX}${InsightsGraphKey}`;

/** Keys of the items the user excluded, by the graph they are excluded from */
type InsightsExclusions = Partial<Record<InsightsGraphKey, string[]>>;

/** Saved filter key holding the sort order the user picked on one graph */
type InsightsSortOrderSearchKey = `${typeof CONST.INSIGHTS.SORT_ORDER_SEARCH_KEY_PREFIX}${InsightsGraphKey}`;

/** Sort order of the graphs ranked the other way round than they declare, by graph */
type InsightsSortOrders = Partial<Record<InsightsGraphKey, ValueOf<typeof CONST.SEARCH.SORT_ORDER>>>;

/** Spend in the selected group currency, and the number of expenses behind it. */
type SpendHeadlineTotals = {
    /** Backend cents, including for zero-decimal currencies. */
    total: number;
    expenseCount: number;
};

/** Individual violations, distinct expenses they affect, and all expenses eligible for the stage. */
type ComplianceHeadlineTotals = {violations: number; flaggedExpenses: number; eligibleExpenses: number};

/** Whole-range values for one of the three headline charts. */
type InsightsHeadlineTotals = SpendHeadlineTotals | ComplianceHeadlineTotals | SearchWorkflowStageDurations;

/** Totals for the selected range and, if available, the previous range trimmed to the same number of days. */
type InsightsHeadlineSummary = {
    current: InsightsHeadlineTotals;
    previous?: SpendHeadlineTotals | Pick<ComplianceHeadlineTotals, 'violations'> | SearchWorkflowStageDurations;
};

/** Reference to graph data stored in a search snapshot */
type InsightsGraph = {
    /** Range totals returned only for a headline graph. */
    headlineSummary?: InsightsHeadlineSummary;

    /** Hash of the graph's search snapshot */
    snapshotHash?: number;

    /** Hash of the snapshot holding the data for the "Previous period" compare mode */
    previousPeriodSnapshotHash?: number;

    /** Hash of the snapshot holding the data for the "Average" compare mode */
    averageSnapshotHash?: number;

    /** Workspaces in the Top spenders ranking that its Spend link must keep in scope */
    eligiblePolicyIDs?: string[];

    /** Average group total over the selected period, in the same units as the snapshot's totals, which the "Average" compare mode draws on amount charts */
    averageAmount?: number;

    /** Average number of expenses per group over the selected period, which the "Average" compare mode draws on count charts */
    averageCount?: number;

    /** Average group duration over the selected period, in seconds, which the "Average" compare mode draws on duration charts */
    averageDuration?: number;

    /** Whether the graph's stage had reports in the date range and none of them was handled by a person, which leaves a member ranking with no one to rank */
    isFullyAutomated?: boolean;
};

/** Kind of signal an AI insight was detected from */
type AIInsightSignal = ValueOf<typeof CONST.INSIGHTS.AI_INSIGHT.SIGNAL>;

/** Values that can represent a change or an observed statistic */
type AIInsightChipValue =
    | {
          unit: typeof CONST.INSIGHTS.AI_INSIGHT.CHIP_UNIT.PERCENT;
          value: number;
      }
    | {
          unit: typeof CONST.INSIGHTS.AI_INSIGHT.CHIP_UNIT.AMOUNT;

          /** Amount in cents */
          value: number;
          currency: string;
      }
    | {
          unit: typeof CONST.INSIGHTS.AI_INSIGHT.CHIP_UNIT.DURATION;

          /** Duration in seconds */
          value: number;
      };

/** Chip showing how much an item changed */
type AIInsightChangeChip = AIInsightChipValue & {
    type: typeof CONST.INSIGHTS.AI_INSIGHT.CHIP_TYPE.CHANGE;
    direction: ValueOf<typeof CONST.INSIGHTS.AI_INSIGHT.CHIP_DIRECTION>;
};

/** Chip showing an observed statistic rather than a change */
type AIInsightNeutralChip = (
    | AIInsightChipValue
    | {
          unit: typeof CONST.INSIGHTS.AI_INSIGHT.CHIP_UNIT.COUNT;
          value: number;
      }
) & {
    type: typeof CONST.INSIGHTS.AI_INSIGHT.CHIP_TYPE.NEUTRAL;
};

/** An AI insight's statistic: a change or an observed value */
type AIInsightChip = AIInsightChangeChip | AIInsightNeutralChip;

/** Source facts kept intact for Concierge; App does not interpret the graph-specific evidence. */
type InsightsExplanationContext = {
    graphKey: InsightsGraphKey;
    groupBy:
        | typeof CONST.SEARCH.GROUP_BY.DAY
        | typeof CONST.SEARCH.GROUP_BY.WEEK
        | typeof CONST.SEARCH.GROUP_BY.MONTH
        | typeof CONST.SEARCH.GROUP_BY.QUARTER
        | typeof CONST.SEARCH.GROUP_BY.YEAR;
    signal: AIInsightSignal;
    evidence: JsonObject;
};

/** AI-written insight about the dashboard's data */
type AIInsight = {
    id: string;
    signal: AIInsightSignal;
    title: string;
    chip: AIInsightChip;
    summary: string;

    /** Message sent to Concierge when the user asks it to explain the card */
    explainPrompt: string;

    /** 1-based tag level paired with parentTagPath; absent on older cached cards */
    tagLevel?: number;

    /** Encoded ancestors for this tag; an empty string selects independent tags */
    parentTagPath?: string;

    /** Missing on cards cached before structured Explain context was introduced. */
    explainContext?: InsightsExplanationContext;
};

/** Expenses dated after the day the dashboard counts through, which every graph leaves out */
type InsightsFutureExpenses = {
    /** Number of expenses dated after that day within the date range */
    count: number;

    /** Their total in the group currency, in the same units as the snapshot's totals */
    total: number;

    /** Group currency the total is converted to */
    currency: string;
};

/** Names one tag level has across the workspaces the dashboard covers */
type InsightsTagLevel = {
    /** 1-based position in the workspaces' configured tag lists */
    level: number;

    /** Distinct non-empty names the workspaces give this level */
    names: string[];
};

/** The latest successful GetInsights request for a dashboard and its filters, with the tag levels its response listed, stored in one write so they are always read together */
type InsightsResponseTagLevels = {
    /** ID the dashboard gave the request */
    requestID: string;

    /** When the request was sent, in milliseconds since the epoch, so the newest stored levels for a set of workspaces can be found */
    requestedAt: number;

    /** The request's filters as a query string, which tells which workspaces the levels cover */
    inputQuery: string;

    /** Levels the response listed, absent when the request didn't ask for Top tags */
    tagLevels?: InsightsTagLevel[];
};

/** What the backend returns for one dashboard and set of filters */
type InsightsDashboard = {
    /** Identifies the GetInsights response that also filled the chart snapshots. */
    insightsResponseID?: string;

    /** Snapshots the response filled, keyed by the graph slot each chart's spec declares */
    graphs?: Partial<Record<InsightsGraphKey, InsightsGraph>>;

    /** Last day the graphs count expenses through, as a yyyy-MM-dd string */
    asOfDate?: string;

    /** Expenses in the date range dated after `asOfDate` */
    futureExpenses?: InsightsFutureExpenses;
    quickSpendInsights?: QuickSpendInsights;

    /** Whether the account has any expenses at all, regardless of the query, so an empty account can be told apart from filters that matched nothing */
    hasResults?: boolean;

    /** Cards drawn above the headline chart. Missing until they're written, and empty when there are none. */
    aiInsights?: AIInsight[];

    /** Identifies the scope the request asked for, exclusions included */
    aiInsightsScopeHash?: string;

    /** Identifies the scope `aiInsights` were written for, which differs from `aiInsightsScopeHash` while cards for the requested scope aren't written yet */
    aiInsightsResultScopeHash?: string;

    /** Tag levels of the workspaces in scope that have tags enabled, sent only when the Spend dashboard requests Top tags */
    tagLevels?: InsightsTagLevel[];

    /** Query the stored graphs answer */
    inputQuery?: string;

    errors?: Errors;

    /** JSON code of the failed GetInsights request stored with errors */
    responseJsonCode?: number;
};

export type {
    AIInsight,
    AIInsightChip,
    InsightsDashboardID,
    InsightsExclusions,
    InsightsExclusionsSearchKey,
    InsightsViolationStageSearchKey,
    InsightsExplanationContext,
    InsightsFutureExpenses,
    InsightsGraphKey,
    InsightsHeadlineSummary,
    InsightsResponseTagLevels,
    InsightsSearchKey,
    InsightsSortOrders,
    InsightsSortOrderSearchKey,
    InsightsTagLevel,
};
export default InsightsDashboard;
