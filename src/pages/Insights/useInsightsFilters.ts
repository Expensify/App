import useOnyx from '@hooks/useOnyx';

import {setInsightsFilters} from '@libs/actions/Insights';
import {saveSearchFilters} from '@libs/actions/Search';
import {getPolicyIDOrDefault} from '@libs/PolicyUtils';
import {getLastSearchQuery} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsDashboardID, InsightsSearchKey} from '@src/types/onyx';

import type {InsightsFilters} from './insightsFilters';

import INSIGHTS_DASHBOARD_SPECS from './dashboardSpecs';
import {parseInsightsFilters} from './insightsFilterParsing';
import DEFAULT_INSIGHTS_FILTERS from './insightsFilters';
import {getQueryGroupBy} from './insightsGroupByUtils';
import {buildInsightsQueryString} from './insightsQueries';

type UseInsightsFiltersResult = {
    /** Page-level filters every chart on the dashboard is narrowed by */
    filters: InsightsFilters;

    /** Filters the dashboard starts from before any selection is stored, which a control's Reset returns to */
    defaultFilters: InsightsFilters;

    /** Stores the selection a control owns, merged with the rest of the dashboard's filters */
    setFilters: (update: Partial<InsightsFilters>) => void;
};

/** Reads and parses the filters stored for the dashboard. */
function useStoredInsightsFilters(searchKey: InsightsSearchKey) {
    const [storedQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {
        selector: (searchFilters) => getLastSearchQuery(searchFilters, searchKey),
    });
    const parsedFilters = parseInsightsFilters(storedQuery);
    return {storedQuery, parsedFilters};
}

/**
 * @param shouldSkipFetch - Whether the page won't call GetInsights for these filters, so a change to them has to be saved on its own
 */
function useInsightsFilters(dashboard: InsightsDashboardID, shouldSkipFetch?: (next: InsightsFilters) => boolean): UseInsightsFiltersResult {
    const {searchKey} = INSIGHTS_DASHBOARD_SPECS[dashboard];
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    // Only the currency is read, so other edits to the default workspace don't render the page
    const [activePolicyCurrency] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getPolicyIDOrDefault(activePolicyID)}`, {
        selector: (policy) => policy?.outputCurrency,
    });

    const {storedQuery, parsedFilters} = useStoredInsightsFilters(searchKey);

    const defaultFilters: InsightsFilters = {
        ...DEFAULT_INSIGHTS_FILTERS[dashboard],
        defaultGroupBy: DEFAULT_INSIGHTS_FILTERS[dashboard].groupBy,
        groupCurrency: activePolicyCurrency ?? CONST.CURRENCY.USD,
    };
    // A stored query leaves Compare out when it's off, so the default only applies before filters are stored.
    const storedFilters: InsightsFilters = {...defaultFilters, compare: storedQuery ? undefined : defaultFilters.compare, ...parsedFilters};
    const filters: InsightsFilters = {
        ...storedFilters,
        ...(dashboard === CONST.INSIGHTS.DASHBOARD.SPEND && {tagLevel: storedFilters.tagLevel ?? CONST.INSIGHTS.DEFAULT_TAG_LEVEL}),
    };

    // What GetInsights fetches, so two selections that fetch the same thing can be told apart from ones that need a new request. Leaves out the display-only parts: the Compare mode every response already covers, and Running total, which resolves to its bucket here.
    const fetchedQuery = (dashboardFilters: InsightsFilters) => buildInsightsQueryString({...dashboardFilters, groupBy: getQueryGroupBy(dashboardFilters), compare: undefined});

    const setFilters = (update: Partial<InsightsFilters>) => {
        const next = {...filters, ...update};
        const query = buildInsightsQueryString(next);
        // GetInsights persists the filters as a side effect, so a change it won't fetch for (Compare mode, a Running total toggle that keeps the same bucket, or any change the page skips fetching for) is saved on its own instead.
        if (fetchedQuery(next) === fetchedQuery(filters) || shouldSkipFetch?.(next)) {
            saveSearchFilters(searchKey, query);
            return;
        }
        setInsightsFilters(searchKey, query);
    };

    return {
        filters,
        defaultFilters,
        setFilters,
    };
}

export default useInsightsFilters;
