/**
 * Builds the query of the Insights chart on Home in a hook of its own, so React Compiler memoizes it.
 */
import type {InsightsChartSpec} from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {buildHomeInsightsJsonQuery} from '@pages/Insights/insightsQueries';
import type {HomeInsightsQuery} from '@pages/Insights/insightsQueries';

import type {InsightsExclusions} from '@src/types/onyx';

type HomeInsightsQueryResult = {
    query: HomeInsightsQuery | undefined;

    /** The snapshot hashes as one string, which keeps its value while the hashes do */
    snapshotHashesKey: string | undefined;
};

/** Returns the same query for the same chart, filters, exclusions and last day, and builds a new one when any of them changes. */
function useHomeInsightsQuery(chart: InsightsChartSpec, filters: InsightsFilters, exclusions: InsightsExclusions | undefined, lastDay: string): HomeInsightsQueryResult {
    // This hook calls no other hooks, so React Compiler only compiles it when asked to
    'use memo';

    const query = buildHomeInsightsJsonQuery(chart, filters, exclusions, lastDay);
    return {query, snapshotHashesKey: query?.snapshotHashes.join(',')};
}

export default useHomeInsightsQuery;
