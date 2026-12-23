/** Biggest changes section of the Details panel, listing the items whose spend or violations in the period moved furthest from their own average. */
import ChartErrorState from '@components/Search/ChartErrorState';
import ChartOfflineState from '@components/Search/ChartOfflineState';
import type {ChartPeriod} from '@components/Search/comparisonBuckets';
import Text from '@components/Text';

import useHoveredRowSeparators from '@hooks/useHoveredRowSeparators';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {InsightsBiggestChangesGroupBy, InsightsDashboardID, InsightsDetailsBiggestChange, InsightsDetailsSummary} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {InsightsBiggestChangesGroupByOption} from './getInsightsBiggestChangesGroupByOptions';
import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import getInsightsAverageComparison, {INSIGHTS_AVERAGE_COMPARISON} from './getInsightsAverageComparison';
import InsightsBiggestChangeRow from './InsightsBiggestChangeRow';
import InsightsBiggestChangesControl from './InsightsBiggestChangesControl';
import InsightsBiggestChangesSkeleton from './InsightsBiggestChangesSkeleton';
import {getBiggestChangeItemKey} from './insightsDetailsItem';
import InsightsDetailsSectionHeader from './InsightsDetailsSectionHeader';
import {INSIGHTS_DETAILS_SECTION_STATE} from './insightsDetailsSectionState';

type InsightsBiggestChangesProps = {
    dashboardID: InsightsDashboardID;

    /** Largest change first */
    changes: InsightsDetailsBiggestChange[] | undefined;

    /** The panel's Summary, which tells whether there's enough history to compare against */
    summary: InsightsDetailsSummary | undefined;

    groupByOption: InsightsBiggestChangesGroupByOption;
    groupByOptions: InsightsBiggestChangesGroupByOption[];
    onGroupByChange: (groupBy: InsightsBiggestChangesGroupBy) => void;
    state: InsightsDetailsSectionState;
    onRetry: () => void;

    /** Passed on to the panels the rows open */
    asOfDate: string | undefined;

    /** The period the panel summarizes, which the panels the rows open cover too */
    period: ChartPeriod;
    periodGroupBy: InsightsTimeGroupBy;
    violationStage: InsightsViolationStage | undefined;
};

/**
 * Spenders only cover workspaces where the user can see what other members spend, and Compliance lists
 * submitters and approvers only once they have three prior active months to compare against
 */
function getEmptyMessage(dashboardID: InsightsDashboardID, groupBy: InsightsBiggestChangesGroupBy): TranslationPaths {
    if (dashboardID !== CONST.INSIGHTS.DASHBOARD.COMPLIANCE) {
        return 'insightsPage.noSpenderData';
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.FROM) {
        return 'insightsPage.noSubmittersWithHistory';
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.APPROVER) {
        return 'insightsPage.noApproversWithHistory';
    }
    return 'insightsPage.noViolationData';
}

function InsightsBiggestChanges({
    dashboardID,
    changes,
    summary,
    groupByOption,
    groupByOptions,
    onGroupByChange,
    state,
    onRetry,
    asOfDate,
    period,
    periodGroupBy,
    violationStage,
}: InsightsBiggestChangesProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isSeparatorAfterRowHidden, getRowHoverHandlers} = useHoveredRowSeparators();
    const rows = changes?.slice(0, CONST.INSIGHTS.BIGGEST_CHANGES_LIMIT) ?? [];

    const comparison = summary ? getInsightsAverageComparison(summary) : undefined;
    const isEmptyWithoutSpend = state === INSIGHTS_DETAILS_SECTION_STATE.READY && rows.length === 0 && summary?.count === 0 && summary.average === 0;

    // Hidden whenever the Summary shows no average: for years, and without enough history
    if (periodGroupBy === CONST.SEARCH.GROUP_BY.YEAR || comparison?.type === INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY || isEmptyWithoutSpend) {
        return null;
    }

    return (
        <View style={[styles.highlightBG, styles.borderRadiusComponentLarge, styles.overflowHidden]}>
            <InsightsDetailsSectionHeader title={translate('insightsPage.biggestChanges')}>
                <InsightsBiggestChangesControl
                    option={groupByOption}
                    options={groupByOptions}
                    onChange={onGroupByChange}
                />
            </InsightsDetailsSectionHeader>
            <View style={styles.borderTop}>
                {state === INSIGHTS_DETAILS_SECTION_STATE.OFFLINE && <ChartOfflineState />}
                {(state === INSIGHTS_DETAILS_SECTION_STATE.STALE || state === INSIGHTS_DETAILS_SECTION_STATE.ERROR) && (
                    <View style={styles.pt5}>
                        <ChartErrorState
                            isStale={state === INSIGHTS_DETAILS_SECTION_STATE.STALE}
                            onRetry={onRetry}
                        />
                    </View>
                )}
                {state === INSIGHTS_DETAILS_SECTION_STATE.LOADING && <InsightsBiggestChangesSkeleton />}
                {state === INSIGHTS_DETAILS_SECTION_STATE.READY && rows.length === 0 && (
                    <Text
                        variant="label"
                        style={[styles.textSupporting, styles.p4]}
                    >
                        {translate(getEmptyMessage(dashboardID, groupByOption.groupBy))}
                    </Text>
                )}
                {state === INSIGHTS_DETAILS_SECTION_STATE.READY &&
                    rows.map((change, index) => (
                        <View
                            key={getBiggestChangeItemKey(change)}
                            // The separators touching the hovered row disappear, so the rounded hover background doesn't sit between two lines.
                            // A hidden separator keeps its height, so hovering a row doesn't shift the rows below.
                            style={[styles.ph4, index < rows.length - 1 && styles.borderBottom, isSeparatorAfterRowHidden(index) && styles.borderTransparent]}
                        >
                            <InsightsBiggestChangeRow
                                dashboardID={dashboardID}
                                change={change}
                                groupByOption={groupByOption}
                                asOfDate={asOfDate}
                                period={period}
                                periodGroupBy={periodGroupBy}
                                violationStage={violationStage}
                                {...getRowHoverHandlers(index)}
                            />
                        </View>
                    ))}
            </View>
        </View>
    );
}

export default InsightsBiggestChanges;
