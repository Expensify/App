/** Who finished a workflow stage, with each source's average time, and setup rows for a workspace admin under the table. Put together from the ranking table's parts. */
import type {ChartComparison} from '@components/Search/buildChartSeries';
import type {GroupedItem, SearchChartCountDimension} from '@components/Search/types';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsTableSpec} from '@pages/Insights/dashboardSpecs';
import type {InsightsHandledByStage} from '@pages/Insights/insightsHandledByStage';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

import type {InsightsHandledBySourceIcon} from './InsightsHandledBySource';

import buildRankingTableRows from './buildRankingTableRows';
import InsightsHandledBySetupRow from './InsightsHandledBySetupRow';
import InsightsHandledBySource from './InsightsHandledBySource';
import InsightsRankingTableLayout from './InsightsRankingTableLayout';
import InsightsRankingTableRow from './InsightsRankingTableRow';
import InsightsRankingTableSkeleton from './InsightsRankingTableSkeleton';
import useHandledBySetupRows from './useHandledBySetupRows';

/** Rows the loading skeleton shows: people, agents and rules */
const SKELETON_ROW_COUNT = 3;

const SOURCE_ICONS: Record<ValueOf<typeof CONST.INSIGHTS.HANDLED_BY_SOURCE>, InsightsHandledBySourceIcon> = {
    [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: 'Users',
    [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'Bot',
    [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: 'Bolt',
};

type InsightsHandledByTableProps = {
    /** Names the table to screen readers */
    title: string;

    /** The sources, sorted by count, most first */
    data: GroupedItem[];

    /** The chart's table columns */
    tableSpec: InsightsTableSpec;

    /** What each source's count counts. Defaults to expenses. */
    countDimension?: SearchChartCountDimension;

    comparison: ChartComparison | undefined;

    /** Whether the page compares against the previous period, which adds the change column */
    isComparingPreviousPeriod: boolean;

    stage: InsightsHandledByStage;

    /** The workspaces the page's Workspace filter picked, which decide whether setup rows show */
    policyIDs: string[];

    isLoading?: boolean;
};

function InsightsHandledByTable({
    title,
    data,
    tableSpec,
    countDimension = CONST.SEARCH.CHART_COUNT_DIMENSION.EXPENSE,
    comparison,
    isComparingPreviousPeriod,
    stage,
    policyIDs,
    isLoading,
}: InsightsHandledByTableProps) {
    const styles = useThemeStyles();
    const {cardPaddingBottom} = useLayoutSpacing();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {setupRows, setupPolicyID} = useHandledBySetupRows(policyIDs, stage);
    // A row of zeros says nothing, so sources that finished no reports are left out
    const sources = data.filter((item) => item.count > 0);
    // The table draws no average, so only the previous period is compared against
    const rows = isLoading ? [] : buildRankingTableRows({data: sources, comparison: isComparingPreviousPeriod ? comparison : undefined, isComparingPreviousPeriod}).rows;

    return (
        <View style={!shouldUseNarrowLayout && [styles.pt1, cardPaddingBottom]}>
            {!!isLoading && <InsightsRankingTableSkeleton rowCount={SKELETON_ROW_COUNT} />}
            {rows.length > 0 && (
                <>
                    <InsightsRankingTableLayout.Container
                        title={title}
                        rowCount={rows.length}
                        isComparingPreviousPeriod={isComparingPreviousPeriod}
                    >
                        <InsightsRankingTableLayout.Header
                            tableSpec={tableSpec}
                            countDimension={countDimension}
                            isComparingPreviousPeriod={isComparingPreviousPeriod}
                        />
                        <InsightsRankingTableLayout.Body>
                            {rows.map((row, index) => (
                                <InsightsRankingTableRow
                                    key={row.item.keyForList}
                                    row={row}
                                    groupBy={CONST.SEARCH.GROUP_BY.HANDLED_BY}
                                    countDimension={countDimension}
                                    tableSpec={tableSpec}
                                    rowIndex={index}
                                >
                                    {row.item.groupedBy === CONST.SEARCH.GROUP_BY.HANDLED_BY && (
                                        <InsightsHandledBySource
                                            label={row.item.formattedHandledBy}
                                            iconName={SOURCE_ICONS[row.item.handledBy]}
                                        />
                                    )}
                                </InsightsRankingTableRow>
                            ))}
                        </InsightsRankingTableLayout.Body>
                    </InsightsRankingTableLayout.Container>
                    {!!setupPolicyID &&
                        setupRows.map((setupRow) => (
                            <InsightsHandledBySetupRow
                                key={setupRow}
                                type={setupRow}
                                stage={stage}
                                policyID={setupPolicyID}
                            />
                        ))}
                </>
            )}
        </View>
    );
}

export default InsightsHandledByTable;
