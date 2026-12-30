/** Gives the plot placeholder of an Insights chart card what it needs to take the same space as the chart. */
import type {ChartStackStage} from '@components/Search/buildStackedSeries';
import type {SearchGroupBy} from '@components/Search/types';

import type {getChartViewForComparison} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import type {NonEmptyTuple} from 'type-fest';

import {createContext} from 'react';

type InsightsChartPlotContextValue = {
    view: ReturnType<typeof getChartViewForComparison>;
    groupBy: SearchGroupBy;
    compare: InsightsFilters['compare'];

    /** The card's own table in its loading state, for a chart shown as a table */
    table: React.ReactNode;
    stackStages: NonEmptyTuple<ChartStackStage> | undefined;

    /** Whether a data table shows below the plot */
    shouldShowTable: boolean;
    skeletonRowCount: number;
};

const InsightsChartPlotContext = createContext<InsightsChartPlotContextValue | null>(null);

export default InsightsChartPlotContext;
