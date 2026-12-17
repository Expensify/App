/**
 * Builds the query of the Insights chart on Home in a hook of its own, so React Compiler memoizes it.
 *
 * Inside `useInsightData` the compiler can't: the query is read again after other hooks run (for example
 * `snapshotHashes.join()`), the compiler treats those reads as possible mutations, and it drops the memoization of a
 * value that may change across a hook call. The query was then built on every render of Home, with new chart query
 * objects whenever the search query cache had dropped them, and the chart rebuilt all of its rows. A value a hook
 * returns is frozen for its caller, so `useInsightData` can read this one anywhere.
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
