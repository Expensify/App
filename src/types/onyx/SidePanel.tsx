import type {SortOrder} from '@components/Search/types';

import type {InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import type {InsightsHandledByStage} from '@pages/Insights/insightsHandledByStage';

import type {InsightsExclusions, InsightsExplanationContext, InsightsGraphKey, InsightsSearchKey} from './InsightsDashboard';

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

    /** Violation stage the explained Compliance chart counts. AI cards leave it out, since they cover both stages. */
    violationStage?: InsightsViolationStage;

    /** Stage the explained Handled by chart counts, so each stage gets its own answer */
    handledByStage?: InsightsHandledByStage;

    /** Encoded ancestor path when explaining a specific dependent tag. */
    tagParent?: string;

    /** Items the user excluded from the explained chart, so the answer covers only the items it shows. AI cards leave it out, since the backend already skips cards about excluded items. */
    exclusions?: InsightsExclusions;

    /** Graph the explained chart shows, set for charts whose list depends on the sort order */
    graphKey?: InsightsGraphKey;

    /** Order the explained chart ranks its items in, so the answer describes the list it shows. Charts ranked one way only leave it out. */
    sortOrder?: SortOrder;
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
