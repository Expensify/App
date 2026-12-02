import type {InsightsChartStage, InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import type {InsightsExplanationContext, InsightsGraphKey, InsightsSearchKey} from './InsightsDashboard';

type SidePanel = {
    /** Whether the Side Panel is open on large screens */
    open: boolean;

    /** Whether the Side Panel is open on small screens */
    openNarrowScreen: boolean;

    /** Whether the Side Panel should always show the Concierge report, ignoring the admins room override */
    forceConcierge: boolean;

    /** The report the Side Panel shows instead of the Concierge chat it defaults to */
    reportID?: string;

    /** Positions a preloaded answer at its beginning instead of the bottom of its thread. */
    reportActionID?: string;
};

/** Insights dashboard and filters the user was looking at when they asked Concierge about it */
type InsightsScope = Pick<InsightsFilters, 'policyIDs' | 'date' | 'groupCurrency' | 'tagLevel'> & {
    searchKey: InsightsSearchKey;
    insight?: InsightsExplanationContext;
    chart?: {
        graphKey: InsightsGraphKey;
        /** The dashboard's time bucket, including when the chart groups by merchant, person or stage. */
        groupBy: InsightsTimeGroupBy;
        /** The comparison shown on screen, or the selected comparison while the chart is loading. */
        compare?: InsightsFilters['compare'];
        isRunningTotal: boolean;
        /** Workflow stages eligible for this chart in the selected workspaces. */
        stages?: Array<InsightsChartStage['workflowStage']>;
    };

    /** Violation stage the explained Compliance chart counts. AI cards leave it out, since they cover both stages. */
    violationStage?: InsightsViolationStage;

    /** Encoded ancestor path when explaining a specific dependent tag. */
    tagParent?: string;
};

/**
 * Describes the context of what the user was viewing when they sent a message from the Side Panel.
 * Sent to the backend so Concierge can tailor its response to the user's current context.
 */
type SidePanelContext = {
    reportID?: string;
    selectedTransactionIDs?: string;
    selectedReportIDs?: string;
    insightsScope?: InsightsScope;

    /** The workspace whose page the user has open. Sent only when no report is on screen, since a report carries its own workspace. */
    policyID?: string;
};

export default SidePanel;
export type {InsightsScope, SidePanelContext};
