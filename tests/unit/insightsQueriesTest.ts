import type {SearchCompareMode} from '@components/Search/types';

import {buildFilterFormValuesFromQuery, buildQueryStringFromFilterFormValues, buildSearchQueryJSON, buildSearchQueryString, getFilterFromQuery} from '@libs/SearchQueryUtils';
import {isSearchDataLoaded} from '@libs/SearchUIUtils';

import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {INSIGHTS_RUNNING_TOTAL_GROUP_BY} from '@pages/Insights/insightsFilters';
import type {InsightsQuery, GetInsightsPayload} from '@pages/Insights/insightsQueries';
import buildInsightsJsonQuery, {
    buildHomeInsightsJsonQuery,
    applyInsightsFilters,
    buildExcludedCardSpendQuery,
    buildFutureExpensesQueryString,
    buildInsightsQueryString,
    buildOtherSortOrderQueryJSON,
    buildRecentHistoryQueryString,
    buildTopExpensesQueryJSON,
    scopeInsightsDrillDownQuery,
} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import type SearchResults from '@src/types/onyx/SearchResults';

const FILTERS: InsightsFilters = {
    date: {preset: CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE},
    policyIDs: [],
    groupBy: CONST.SEARCH.GROUP_BY.MONTH,
    groupCurrency: 'USD',
    tagLevel: 1,
};

const SPEND_SPEC = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];
const COMPLIANCE_SPEC = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.COMPLIANCE];
const EFFICIENCY_SPEC = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY];

/** Returns the Compliance supporting chart stored under the given graph key. */
function getComplianceChart(graphKey: string) {
    const chart = COMPLIANCE_SPEC.supportingCharts.find((supportingChart) => supportingChart.graphKey === graphKey);
    if (!chart) {
        throw new Error(`No Compliance chart for ${graphKey}`);
    }
    return chart;
}

/** Reads back the payload a built request sends to the backend. */
function parsePayload(request: Pick<InsightsQuery, 'jsonQuery'> | undefined): GetInsightsPayload | undefined {
    if (!request) {
        return undefined;
    }

    const payload: unknown = JSON.parse(request.jsonQuery);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return payload as GetInsightsPayload;
}

/** The snapshot hashes expected of every chart on the spend dashboard, taken from what the chart declares. */
function buildExpectedHashes(filters: InsightsFilters) {
    return Object.fromEntries(
        [SPEND_SPEC.headlineChart, ...SPEND_SPEC.supportingCharts].map((chart) => {
            const getHashOf = (compare?: SearchCompareMode) => {
                const hash = buildSearchQueryJSON(applyInsightsFilters(chart, filters, compare))?.hash;
                return hash !== undefined && chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_SPENDERS ? -1 - hash : hash;
            };
            return [
                chart.graphKey,
                {
                    snapshotHash: getHashOf(),
                    previousPeriodSnapshotHash: getHashOf(CONST.SEARCH.COMPARE.PREVIOUS_PERIOD),
                    averageSnapshotHash: chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS ? getHashOf(CONST.SEARCH.COMPARE.AVERAGE) : undefined,
                },
            ];
        }),
    );
}

describe('insightsQueries', () => {
    it('opens only non-reimbursable expenses without a card in the tile’s scope', () => {
        // Given a dashboard filtered to a workspace
        const filters = {...FILTERS, policyIDs: ['A1']};

        // When its excluded card spend link opens the expense list
        const queryString = buildExcludedCardSpendQuery(filters, '2026-11-01', '2026-11-03', 'CAD');
        const query = buildSearchQueryJSON(queryString);

        // Then Search receives both payment filters with the tile's dates, workspace, and currency
        expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID).value).toEqual([CONST.SEARCH.NO_CARD]);
        expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE).value).toEqual([CONST.SEARCH.BOOLEAN.NO]);
        expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID).value).toEqual(['A1']);
        expect(getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY).value).toEqual(['CAD']);
        expect(queryString).toContain('date>=2026-11-01');
        expect(queryString).toContain('date<=2026-11-03');
        if (!query) {
            throw new Error('Expected a valid Search query');
        }
        const reopened = buildQueryStringFromFilterFormValues(buildFilterFormValuesFromQuery(query, {}, {}, undefined, undefined, {}, {}));
        expect(getFilterFromQuery(buildSearchQueryJSON(reopened), CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID).value).toEqual([CONST.SEARCH.NO_CARD]);
    });

    describe('buildInsightsJsonQuery', () => {
        it('keeps every Top spenders snapshot separate from ordinary Search', () => {
            // Given a Top spenders chart with a matching grouped Search query
            const [chart] = SPEND_SPEC.supportingCharts;
            const searchHashes = [undefined, CONST.SEARCH.COMPARE.PREVIOUS_PERIOD].map((compare) => buildSearchQueryJSON(applyInsightsFilters(chart, FILTERS, compare))?.hash);

            // When Insights requests its ranking and comparisons
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, [chart]);
            const snapshotHashes = Object.values(parsePayload(request)?.insightsHashes.topSpenders ?? {});

            // Then only GetInsights can fill those snapshots, even if Search ran the same queries
            expect(snapshotHashes).toHaveLength(2);
            expect(new Set(snapshotHashes).size).toBe(2);
            for (const hash of snapshotHashes) {
                expect(searchHashes).not.toContain(hash);
            }
        });

        it('builds one request covering every chart on the dashboard', () => {
            // Given the spend dashboard, grouped by month
            const filters: InsightsFilters = {...FILTERS, groupBy: CONST.SEARCH.GROUP_BY.MONTH};

            // When its request is built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts);

            // Then it names the snapshot each chart's data belongs in
            const payload = parsePayload(request);
            const queryJSON = payload?.inputQuery ? buildSearchQueryJSON(payload.inputQuery) : undefined;
            expect(payload).toEqual({
                hash: queryJSON?.hash,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                searchKey: CONST.INSIGHTS.SEARCH_KEY.SPEND,
                inputQuery: payload?.inputQuery,
                groupBy: filters.groupBy,
                tagLevel: 1,
                filters: queryJSON?.filters,
                insightsHashes: buildExpectedHashes(filters),
                numberOfPeriods: 1,
                includeExplanationContext: true,
                includeQuickSpendInsights: true,
                includeQuickSpendHistory: false,
            });
        });

        it('requests Quick Spend history for Average without changing the dashboard or snapshot hashes', () => {
            // Given a Spend dashboard showing the previous period
            const previous = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, {...FILTERS, compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}, SPEND_SPEC.supportingCharts);

            // When the user switches to Average
            const average = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, {...FILTERS, compare: CONST.SEARCH.COMPARE.AVERAGE}, SPEND_SPEC.supportingCharts);

            // Then only Average asks for the history, and both modes use the same cache keys.
            expect(parsePayload(previous)?.includeQuickSpendHistory).toBe(false);
            expect(parsePayload(average)?.includeQuickSpendHistory).toBe(true);
            expect(average?.hash).toBe(previous?.hash);
            expect(average?.snapshotHashes).toEqual(previous?.snapshotHashes);
        });

        it('sends the exclusions and stores the dashboard and the affected chart under their own hashes', () => {
            // Given the spend dashboard with and without a spender excluded from Top spenders
            const exclusions = {[CONST.INSIGHTS.GRAPH.TOP_SPENDERS]: ['12345']};
            const plain = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);

            // When the request with exclusions is built
            const excluded = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts, {}, exclusions);

            // Then the backend gets the exclusions, and since it leaves the excluded items out of the graph and the AI cards, the dashboard and Top spenders move to new entries while the other charts keep theirs
            expect(parsePayload(excluded)).toMatchObject({exclusions});
            expect(parsePayload(plain)).not.toHaveProperty('exclusions');
            expect(excluded?.hash).not.toBe(plain?.hash);
            const chartHash = (query: typeof plain, graphKey: string) =>
                [query?.headlineChart, ...(query?.supportingCharts ?? [])].find((chart) => chart?.chart.graphKey === graphKey)?.queryJSON?.hash;
            expect(chartHash(excluded, CONST.INSIGHTS.GRAPH.TOP_SPENDERS)).not.toBe(chartHash(plain, CONST.INSIGHTS.GRAPH.TOP_SPENDERS));
            expect(chartHash(excluded, CONST.INSIGHTS.GRAPH.TOP_MERCHANTS)).toBe(chartHash(plain, CONST.INSIGHTS.GRAPH.TOP_MERCHANTS));
        });

        it('requests Compliance by submission or approval dates without sharing Spend snapshots', () => {
            // Given Spend and Compliance using the same year-to-date picker selections
            const spend = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, []);

            // When Compliance requests its current, previous, and average periods
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, FILTERS, []);
            const compared = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, {...FILTERS, compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}, []);

            // Then both action stages use the same bounded period and all snapshots belong to the Compliance graph
            expect(parsePayload(request)).toMatchObject({
                searchKey: CONST.INSIGHTS.SEARCH_KEY.COMPLIANCE,
                filters: {
                    operator: 'and',
                    left: {
                        operator: 'and',
                        left: {operator: 'eq', left: 'groupCurrency', right: 'USD'},
                        right: {operator: 'eq', left: 'has', right: ['submitted-violation', 'approved-violation']},
                    },
                    right: {
                        operator: 'or',
                        left: {operator: 'eq', left: 'anySubmission', right: 'year-to-date'},
                        right: {operator: 'eq', left: 'anyApproval', right: 'year-to-date'},
                    },
                },
                insightsHashes: {
                    violationsOverTime: {
                        snapshotHash: request?.headlineChart.queryJSON?.hash,
                        previousPeriodSnapshotHash: request?.headlineChart.previousPeriodQueryJSON?.hash,
                    },
                },
                numberOfPeriods: 1,
            });
            expect(request?.headlineChart.chart.graphKey).toBe(COMPLIANCE_SPEC.headlineChart.graphKey);
            expect(Object.keys(parsePayload(request)?.insightsHashes ?? {})).toEqual(['violationsOverTime']);
            expect(new Set(request?.snapshotHashes).size).toBe(2);
            // The violation filter keeps Compliance snapshots apart from Spend's
            for (const hash of request?.snapshotHashes ?? []) {
                expect(spend?.snapshotHashes).not.toContain(hash);
            }
            expect(compared?.hash).toBe(request?.hash);
            expect(compared?.snapshotHashes).toEqual(request?.snapshotHashes);
            expect(parsePayload(request)?.inputQuery).toBe(buildInsightsQueryString({...FILTERS, tagLevel: undefined}));
        });

        it('requests Efficiency as expense reports without sharing Spend snapshots', () => {
            // Given Spend and Efficiency using the same picker selections
            const spend = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);

            // When Efficiency builds its request
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts);

            // Then the backend is asked for expense reports, while Spend keeps asking for expenses
            expect(parsePayload(request)).toMatchObject({searchKey: CONST.INSIGHTS.SEARCH_KEY.EFFICIENCY, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
            expect(parsePayload(spend)?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);

            // And every chart query is typed the same way, so a snapshot GetInsights stores as expense-report counts as loaded for it
            const chartQueries = [request?.headlineChart, ...(request?.supportingCharts ?? [])];
            for (const chartQuery of chartQueries) {
                expect(chartQuery?.queryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);
                expect(chartQuery?.previousPeriodQueryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);
            }

            // And its chart queries keep their group-by and view, which the expense-report filter list would otherwise drop
            expect(request?.supportingCharts.map(({queryJSON}) => queryJSON?.groupBy)).toEqual(EFFICIENCY_SPEC.supportingCharts.map(({groupBy}) => groupBy));
            expect(request?.supportingCharts.map(({queryJSON}) => queryJSON?.view)).toEqual(EFFICIENCY_SPEC.supportingCharts.map(({view}) => view));

            // And none of its snapshots overwrite Spend's
            expect(request?.hash).not.toBe(spend?.hash);
            for (const hash of request?.snapshotHashes ?? []) {
                expect(spend?.snapshotHashes).not.toContain(hash);
            }
        });

        it('asks for each Efficiency chart with the stage it measures', () => {
            // Given the Efficiency member charts
            const getQuery = (graphKey: string) => {
                const chart = EFFICIENCY_SPEC.supportingCharts.find((supportingChart) => supportingChart.graphKey === graphKey);
                return chart ? buildSearchQueryJSON(applyInsightsFilters(chart, FILTERS)) : undefined;
            };

            // When their queries are built
            const longestToSubmit = getQuery(CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT);
            const slowestToApprove = getQuery(CONST.INSIGHTS.GRAPH.SLOWEST_TO_APPROVE);
            const mostTimeToPay = getQuery(CONST.INSIGHTS.GRAPH.MOST_TIME_TO_PAY);

            // Then each one narrows to its own stage and ranks by average time, so Spend can show the same once it supports these filters
            const longestToSubmitQuery = longestToSubmit ? buildSearchQueryString(longestToSubmit) : '';
            expect(longestToSubmitQuery).toContain('workflowStage:created-submitted');
            expect(longestToSubmitQuery).toContain('sortBy:groupaverageduration sortOrder:desc');
            expect(longestToSubmit?.groupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
            expect(slowestToApprove ? buildSearchQueryString(slowestToApprove) : '').toContain('workflowStage:submitted-approved');
            expect(slowestToApprove?.groupBy).toBe(CONST.SEARCH.GROUP_BY.APPROVER);
            expect(mostTimeToPay?.groupBy).toBe(CONST.SEARCH.GROUP_BY.PAID_BY);
            expect(mostTimeToPay ? buildSearchQueryString(mostTimeToPay) : '').toContain('workflowStage:approved-paid');

            // And no two snapshots share a hash, which GetInsights rejects as a duplicate
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts);
            expect(new Set(request?.snapshotHashes).size).toBe(request?.snapshotHashes.length);
        });

        it('counts an Efficiency snapshot as loaded as soon as GetInsights writes it', () => {
            // Given the query the dashboard reads Longest to submit with, and the snapshot GetInsights writes for it, which names the sort it applied but no loading state
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts);
            const queryJSON = request?.supportingCharts.find(({chart}) => chart.graphKey === CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT)?.queryJSON;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the fields the loaded check reads
            const snapshot = {
                data: {},
                search: {hash: queryJSON?.hash, type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, sortBy: 'groupaverageduration', sortOrder: CONST.SEARCH.SORT_ORDER.DESC},
            } as unknown as SearchResults;

            // When the chart checks whether the snapshot answers its query
            // Then it does, since the chart's hash and sort match what the backend writes, so the chart doesn't fall back to loading until successData lands
            expect(isSearchDataLoaded(snapshot, queryJSON)).toBe(true);
        });

        it('builds the order not picked as the query that order is cached under', () => {
            // Given Longest to submit in both sort orders
            const findLongestToSubmit = (query: InsightsQuery | undefined) => query?.supportingCharts.find(({chart}) => chart.graphKey === CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT);
            const slowestFirst = findLongestToSubmit(buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts));
            const fastestFirst = findLongestToSubmit(
                buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts, {}, {}, {}, undefined, {
                    [CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT]: CONST.SEARCH.SORT_ORDER.ASC,
                }),
            );
            if (!slowestFirst || !fastestFirst) {
                throw new Error('Longest to submit is missing from the Efficiency dashboard');
            }

            // When each one's other order query is built
            const slowestFirstOther = buildOtherSortOrderQueryJSON(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, slowestFirst.chart, FILTERS);
            const fastestFirstOther = buildOtherSortOrderQueryJSON(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, fastestFirst.chart, FILTERS);

            // Then it matches the other one's query
            expect(slowestFirstOther?.hash).toBe(fastestFirst.queryJSON?.hash);
            expect(fastestFirstOther?.hash).toBe(slowestFirst.queryJSON?.hash);
            expect(slowestFirst.queryJSON?.hash).not.toBe(fastestFirst.queryJSON?.hash);
        });

        it('builds no query for the order not picked on a chart without a sort order control', () => {
            // Given a Spend chart, which has no sort order control
            const chart = SPEND_SPEC.headlineChart;

            // When its other order query is built
            // Then none is built
            expect(buildOtherSortOrderQueryJSON(CONST.INSIGHTS.DASHBOARD.SPEND, chart, FILTERS)).toBeUndefined();
        });

        it('keeps each Compliance action range bounded and workspace filters outside the OR', () => {
            // Given a custom Compliance period scoped to one workspace
            const filters: InsightsFilters = {...FILTERS, policyIDs: ['A1'], date: {from: '2026-01-01', to: '2026-03-31'}};

            // When its request is built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, filters, []);

            // Then either stage must satisfy both bounds, with no expense-date constraint and all comparison snapshots
            expect(parsePayload(request)).toMatchObject({
                filters: {
                    operator: 'and',
                    left: {
                        operator: 'and',
                        left: {
                            operator: 'and',
                            left: {operator: 'eq', left: 'groupCurrency', right: 'USD'},
                            right: {operator: 'eq', left: 'policyID', right: 'A1'},
                        },
                        right: {operator: 'eq', left: 'has', right: ['submitted-violation', 'approved-violation']},
                    },
                    right: {
                        operator: 'or',
                        left: {
                            operator: 'and',
                            left: {operator: 'gte', left: 'anySubmission', right: '2026-01-01'},
                            right: {operator: 'lte', left: 'anySubmission', right: '2026-03-31'},
                        },
                        right: {
                            operator: 'and',
                            left: {operator: 'gte', left: 'anyApproval', right: '2026-01-01'},
                            right: {operator: 'lte', left: 'anyApproval', right: '2026-03-31'},
                        },
                    },
                },
                insightsHashes: {
                    violationsOverTime: {
                        snapshotHash: request?.headlineChart.queryJSON?.hash,
                        previousPeriodSnapshotHash: request?.headlineChart.previousPeriodQueryJSON?.hash,
                    },
                },
                numberOfPeriods: 1,
            });
            expect(request?.snapshotHashes).toEqual([request?.headlineChart.queryJSON?.hash, request?.headlineChart.previousPeriodQueryJSON?.hash]);
        });

        it('uses a single selected day for both Compliance action stages', () => {
            // Given Compliance narrowed to one day
            const filters: InsightsFilters = {...FILTERS, date: {on: '2026-03-04'}};

            // When its request is built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, filters, []);

            // Then both stages match that day and the headline uses daily buckets
            expect(parsePayload(request)).toMatchObject({
                groupBy: CONST.SEARCH.GROUP_BY.DAY,
                filters: {
                    right: {
                        operator: 'or',
                        left: {operator: 'eq', left: 'anySubmission', right: '2026-03-04'},
                        right: {operator: 'eq', left: 'anyApproval', right: '2026-03-04'},
                    },
                },
            });
        });

        it('requests the same data whether or not the dashboard is compared, saving the Compare mode along', () => {
            // Given the spend dashboard shown on its own
            const standalone = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);

            // When it is compared against the previous period
            const filters: InsightsFilters = {...FILTERS, compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD};
            const compared = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts);

            // Then every response carries all comparisons, so switching one never fetches again or stores the response apart
            expect(compared?.hash).toBe(standalone?.hash);
            expect(compared?.snapshotHashes).toEqual(standalone?.snapshotHashes);

            // And the backend saves the Compare mode with the rest of the filters, so it's restored after signing in again
            expect(parsePayload(compared)?.inputQuery).toBe(buildInsightsQueryString(filters));
            expect(parsePayload(compared)?.inputQuery).toContain(`compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`);
        });

        it('requests tag rankings and comparisons with the selected workspace and currency', () => {
            // Given a dashboard narrowed to one workspace in euros
            const filters: InsightsFilters = {...FILTERS, policyIDs: ['A1'], groupCurrency: 'EUR'};

            // When its charts and comparison queries are built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts);
            const tags = request?.supportingCharts.find(({chart}) => chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS);
            const averageQueryJSON = tags && buildSearchQueryJSON(applyInsightsFilters(tags.chart, filters, CONST.SEARCH.COMPARE.AVERAGE));

            // Then tags use the selected level and top-five ranking with separate snapshots for every period
            expect(tags?.queryJSON).toMatchObject({
                groupBy: CONST.SEARCH.GROUP_BY.TAG,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                limit: CONST.SEARCH.TOP_SEARCH_LIMIT,
                tagLevel: 1,
            });
            for (const query of [tags?.queryJSON, tags?.previousPeriodQueryJSON, averageQueryJSON]) {
                expect(query?.inputQuery).toContain('policyID:A1');
                expect(query?.inputQuery).toContain('groupCurrency:EUR');
            }
            expect(parsePayload(request)?.insightsHashes.topTags).toEqual({
                snapshotHash: tags?.queryJSON?.hash,
                previousPeriodSnapshotHash: tags?.previousPeriodQueryJSON?.hash,
                averageSnapshotHash: averageQueryJSON?.hash,
            });
        });

        it('requests only the supporting charts shown on the dashboard', () => {
            // Given the spend dashboard with only its first supporting chart shown, as when no workspace in scope is eligible for the rest
            const [shownChart, ...hiddenCharts] = SPEND_SPEC.supportingCharts;

            // When its request is built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, [shownChart]);

            // Then the hidden charts are left out, so the backend doesn't compute graphs nobody sees
            const hiddenChartHashes = hiddenCharts.map((chart) => buildSearchQueryJSON(applyInsightsFilters(chart, FILTERS))?.hash);
            expect(Object.keys(parsePayload(request)?.insightsHashes ?? {})).toEqual([SPEND_SPEC.headlineChart.graphKey, shownChart.graphKey]);
            for (const hash of hiddenChartHashes) {
                expect(request?.snapshotHashes).not.toContain(hash);
            }
            expect(request?.supportingCharts.map(({chart}) => chart)).toEqual([shownChart]);
        });

        it('isolates tag levels without invalidating unrelated chart snapshots', () => {
            // Given the same dashboard filters at level one
            const first = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);

            // When only the selected tag position changes
            const second = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, {...FILTERS, tagLevel: 2}, SPEND_SPEC.supportingCharts);
            const firstTags = first?.supportingCharts.find(({chart}) => chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS);
            const secondTags = second?.supportingCharts.find(({chart}) => chart.graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS);

            // Then dashboard and every tag comparison get their own cache scope, while other charts remain reusable
            expect(second?.hash).not.toBe(first?.hash);
            expect(secondTags?.queryJSON?.hash).not.toBe(firstTags?.queryJSON?.hash);
            expect(secondTags?.previousPeriodQueryJSON?.hash).not.toBe(firstTags?.previousPeriodQueryJSON?.hash);
            expect(secondTags?.averageQueryJSON?.hash).not.toBe(firstTags?.averageQueryJSON?.hash);
            expect(second?.headlineChart.queryJSON?.hash).toBe(first?.headlineChart.queryJSON?.hash);
        });

        it('hashes every set of filters on its own', () => {
            // Given the spend dashboard grouped by month
            const monthly = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);

            // When the same dashboard is grouped by week instead
            const weekly = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, {...FILTERS, groupBy: CONST.SEARCH.GROUP_BY.WEEK}, SPEND_SPEC.supportingCharts);

            // Then each request carries the hash of the query it asks for, so the two responses are stored apart
            expect(monthly?.hash).toBe(parsePayload(monthly)?.hash);
            expect(weekly?.hash).not.toBe(monthly?.hash);
        });

        it('asks for nothing the page filters did not set', () => {
            // Given the spend dashboard filtered to the year to date, in USD, for one workspace
            const filters: InsightsFilters = {...FILTERS, policyIDs: ['A1'], groupBy: CONST.SEARCH.GROUP_BY.MONTH, groupCurrency: 'USD'};

            // When its request is built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts);

            // Then the query carries those filters and nothing else, such as the sorting of a table no chart renders
            expect(parsePayload(request)?.inputQuery).toBe('groupBy:month tagLevel:1 groupCurrency:USD policyID:A1 date:year-to-date');
        });

        it('reports on a date range as well as a preset', () => {
            // Given a dashboard filtered to a range rather than a preset
            const filters: InsightsFilters = {
                ...FILTERS,
                date: {from: '2026-01-01', to: '2026-03-31'},
            };

            // When its request is built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts);

            // Then the query is bounded by the range, both ends included, and the charts ask for snapshots of it
            expect(parsePayload(request)?.inputQuery).toBe('groupBy:month tagLevel:1 groupCurrency:USD date>=2026-01-01 date<=2026-03-31');
            expect(parsePayload(request)).toEqual(expect.objectContaining({insightsHashes: buildExpectedHashes(filters)}));
        });

        it('reports on a single day', () => {
            // Given a dashboard filtered to one day rather than a preset
            const filters: InsightsFilters = {...FILTERS, date: {on: '2026-03-04'}};

            // When its request is built
            const request = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts);

            // Then the query names that day the same way it names a preset, and its one point is grouped by day, the only grouping a single date offers
            expect(parsePayload(request)?.inputQuery).toBe('groupBy:month tagLevel:1 groupCurrency:USD date:2026-03-04');
            expect(parsePayload(request)?.groupBy).toBe(CONST.SEARCH.GROUP_BY.DAY);
            expect(parsePayload(request)).toEqual(expect.objectContaining({insightsHashes: buildExpectedHashes(filters)}));
        });

        it('saves the selected grouping while querying the one fitted to the date range', () => {
            // Given a quarterly dashboard narrowed to a month, which only offers Day and Week
            const filters: InsightsFilters = {
                ...FILTERS,
                date: {from: '2026-03-01', to: '2026-03-31'},
                groupBy: CONST.SEARCH.GROUP_BY.QUARTER,
                defaultGroupBy: INSIGHTS_RUNNING_TOTAL_GROUP_BY,
            };

            // When its request is built
            const payload = parsePayload(buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts));

            // Then the backend saves quarter, so a longer range brings it back, while the charts show a Running total grouped by day
            expect(payload?.inputQuery).toBe('groupBy:quarter tagLevel:1 groupCurrency:USD date>=2026-03-01 date<=2026-03-31');
            expect(payload?.groupBy).toBe(CONST.SEARCH.GROUP_BY.DAY);
        });

        it('leaves the workspaces out of the query until some are selected', () => {
            // Given a dashboard requested with no workspace selected
            const allWorkspaces = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);

            // When two workspaces are selected
            const filters: InsightsFilters = {...FILTERS, policyIDs: ['A1', 'B2']};
            const twoWorkspaces = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts);

            // Then only the second query names them, and its charts point at different snapshots
            expect(parsePayload(allWorkspaces)?.inputQuery).not.toContain('policyID');
            expect(parsePayload(twoWorkspaces)?.inputQuery).toContain('policyID:A1,B2');
            expect(parsePayload(twoWorkspaces)).toEqual(expect.objectContaining({insightsHashes: buildExpectedHashes(filters)}));
        });

        it('sends the Handled by stage and stores each stage under its own dashboard entry and snapshots', () => {
            // Given the Efficiency dashboard requested without a Handled by stage, and with each stage
            const withoutStage = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts);

            // When the approve and submit stages are requested
            const approve = buildInsightsJsonQuery(
                CONST.INSIGHTS.DASHBOARD.EFFICIENCY,
                FILTERS,
                EFFICIENCY_SPEC.supportingCharts,
                {},
                {},
                {
                    [CONST.INSIGHTS.GRAPH.HANDLED_BY]: CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE,
                },
            );
            const submit = buildInsightsJsonQuery(
                CONST.INSIGHTS.DASHBOARD.EFFICIENCY,
                FILTERS,
                EFFICIENCY_SPEC.supportingCharts,
                {},
                {},
                {
                    [CONST.INSIGHTS.GRAPH.HANDLED_BY]: CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT,
                },
            );

            // Then the backend is told which stage to split, since the graph key alone doesn't say
            expect(JSON.parse(approve?.jsonQuery ?? '{}')).toMatchObject({handledByStages: {[CONST.INSIGHTS.GRAPH.HANDLED_BY]: CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE}});
            expect(JSON.parse(withoutStage?.jsonQuery ?? '{}')).not.toHaveProperty('handledByStages');

            // And each stage gets its own dashboard entry, so switching back reads what was stored
            expect(new Set([withoutStage?.hash, approve?.hash, submit?.hash]).size).toBe(3);

            // And the Handled by snapshots differ by stage, because each stage narrows to its own workflow stage and action date
            const getHandledByQuery = (request: InsightsQuery | undefined) => request?.supportingCharts.find(({chart}) => chart.graphKey === CONST.INSIGHTS.GRAPH.HANDLED_BY)?.queryJSON;
            const approveQuery = getHandledByQuery(approve);
            const submitQuery = getHandledByQuery(submit);
            expect(approveQuery?.groupBy).toBe(CONST.SEARCH.GROUP_BY.HANDLED_BY);
            expect(approveQuery ? buildSearchQueryString(approveQuery) : '').toContain('workflowStage:submitted-approved');
            expect(submitQuery ? buildSearchQueryString(submitQuery) : '').toContain('workflowStage:created-submitted');
            expect(approveQuery?.hash).not.toBe(submitQuery?.hash);
        });

        it('sends the picked sort orders and keeps the dashboard entry', () => {
            // Given the Efficiency dashboard with and without Longest to submit listed fastest first
            const sortOrders = {[CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT]: CONST.SEARCH.SORT_ORDER.ASC};
            const plain = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts);

            // When the request with the sort order is built
            const sorted = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.EFFICIENCY, FILTERS, EFFICIENCY_SPEC.supportingCharts, {}, {}, {}, undefined, sortOrders);

            // Then the backend gets the sort order, and only the snapshot of the sorted chart moves to a new entry, since the order doesn't change the graphs or their averages
            expect(parsePayload(sorted)).toMatchObject({sortOrders});
            expect(parsePayload(plain)).not.toHaveProperty('sortOrders');
            expect(sorted?.hash).toBe(plain?.hash);
            const getChartQuery = (request: InsightsQuery | undefined, graphKey: string) => request?.supportingCharts.find(({chart}) => chart.graphKey === graphKey)?.queryJSON;
            expect(getChartQuery(sorted, CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT)?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
            expect(getChartQuery(sorted, CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT)?.hash).not.toBe(getChartQuery(plain, CONST.INSIGHTS.GRAPH.LONGEST_TO_SUBMIT)?.hash);
            expect(getChartQuery(sorted, CONST.INSIGHTS.GRAPH.SLOWEST_TO_APPROVE)?.hash).toBe(getChartQuery(plain, CONST.INSIGHTS.GRAPH.SLOWEST_TO_APPROVE)?.hash);
        });

        it("requests only the Home chart, sharing the Spend dashboard's snapshots but not its entry", () => {
            // Given the Spend dashboard's request
            const dashboardRequest = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);
            const [topSpenders] = SPEND_SPEC.supportingCharts;

            // When Home builds its request for Top spenders with the same filters
            const homeRequest = buildHomeInsightsJsonQuery(topSpenders, FILTERS);

            // Then it asks for that chart alone, which Home draws from the same snapshots as the Spend dashboard,
            // and its response lands in its own dashboard entry, so neither replaces the other's AI cards or errors
            expect(Object.keys(parsePayload(homeRequest)?.insightsHashes ?? {})).toEqual([CONST.INSIGHTS.GRAPH.TOP_SPENDERS]);
            expect(parsePayload(homeRequest)?.insightsHashes.topSpenders).toEqual(parsePayload(dashboardRequest)?.insightsHashes.topSpenders);
            expect(homeRequest?.chartQuery).toEqual(dashboardRequest?.supportingCharts.at(0));
            expect(homeRequest?.hash).not.toBe(dashboardRequest?.hash);
            expect(parsePayload(homeRequest)?.hash).toBe(homeRequest?.hash);
            expect(homeRequest?.inputQuery).toBe(dashboardRequest?.inputQuery);
        });

        it('marks only the Home request as Home', () => {
            // Given the Spend dashboard's request
            const dashboardRequest = buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, FILTERS, SPEND_SPEC.supportingCharts);

            // When Home builds its request with the same filters
            const homeRequest = buildHomeInsightsJsonQuery(SPEND_SPEC.headlineChart, FILTERS);

            // Then only Home's request tells the backend it comes from Home
            expect(parsePayload(homeRequest)?.isHome).toBe(true);
            expect(parsePayload(dashboardRequest)?.isHome).toBeUndefined();
        });

        it('keeps a separate Home entry for each chart', () => {
            // Given Home's request for Spend over time
            const [topSpenders] = SPEND_SPEC.supportingCharts;
            const spendOverTimeRequest = buildHomeInsightsJsonQuery(SPEND_SPEC.headlineChart, FILTERS);

            // When the user switches Home to Top spenders with the same filters
            const topSpendersRequest = buildHomeInsightsJsonQuery(topSpenders, FILTERS);

            // Then each response lands in its own entry, so a late failure or the averages of one chart never show on the other
            expect(topSpendersRequest?.hash).not.toBe(spendOverTimeRequest?.hash);
        });

        it('ignores exclusions from other charts in the Home entry key', () => {
            // Given Home's request for Spend over time
            const plain = buildHomeInsightsJsonQuery(SPEND_SPEC.headlineChart, FILTERS);

            // When the user excludes a merchant from Top merchants
            const excluded = buildHomeInsightsJsonQuery(SPEND_SPEC.headlineChart, FILTERS, {[CONST.INSIGHTS.GRAPH.TOP_MERCHANTS]: ['Starbucks']});

            // Then Spend over time keeps the entry it already has cached, so its averages still show offline
            expect(excluded?.hash).toBe(plain?.hash);
        });
    });

    describe('buildInsightsQueryString', () => {
        it('builds the query the dashboard is requested with, so the stored selections and the request cannot drift', () => {
            // Given a dashboard filtered to a workspace and a custom range
            const filters: InsightsFilters = {...FILTERS, policyIDs: ['A1'], date: {from: '2026-01-01', to: '2026-03-31'}};

            // When the dashboard's query string is built on its own
            const queryString = buildInsightsQueryString(filters);

            // Then it is the very query the request carries
            expect(queryString).toBe(parsePayload(buildInsightsJsonQuery(CONST.INSIGHTS.DASHBOARD.SPEND, filters, SPEND_SPEC.supportingCharts))?.inputQuery);
        });
    });

    describe('applyInsightsFilters', () => {
        it('keeps what the chart declares and adds the page filters', () => {
            // Given a supporting chart, which declares its own view, grouping, sorting and limit
            const [supportingChart] = SPEND_SPEC.supportingCharts;

            // When the page filters are applied to it
            const chartQuery = applyInsightsFilters(supportingChart, FILTERS);

            // Then the query keeps everything the chart declared and carries the filters as well
            const chartQueryJSON = buildSearchQueryJSON(chartQuery);
            expect(chartQueryJSON?.view).toBe(supportingChart.view);
            expect(chartQueryJSON?.groupBy).toBe(supportingChart.groupBy);
            expect(chartQueryJSON?.sortBy).toBe(supportingChart.sortBy);
            expect(chartQueryJSON?.limit).toBe(supportingChart.limit);
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY}:${FILTERS.groupCurrency}`);
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}:${CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE}`);
        });

        it('caps every bar and pie chart, and so its inline table, to its ranking limit', () => {
            // Given the charts that list their groups in an inline table below them
            const chartsWithTable = SPEND_SPEC.supportingCharts.filter((chart) => chart.view === CONST.SEARCH.VIEW.BAR || chart.view === CONST.SEARCH.VIEW.PIE);
            expect(chartsWithTable.length).toBeGreaterThan(0);

            // When the page filters are applied to each of them
            const limits = chartsWithTable.map((chart) => buildSearchQueryJSON(applyInsightsFilters(chart, FILTERS))?.limit);

            // Then each ranking and inline table shows five groups
            expect(limits).toEqual(chartsWithTable.map(() => CONST.SEARCH.TOP_SEARCH_LIMIT));
        });

        it('groups a chart that declares no group-by the way the page filters do', () => {
            // Given the headline chart, which declares no group-by of its own
            const {headlineChart} = SPEND_SPEC;
            expect(headlineChart.groupBy).toBeUndefined();

            // When the page filters group by week
            const chartQuery = applyInsightsFilters(headlineChart, {...FILTERS, groupBy: CONST.SEARCH.GROUP_BY.WEEK});

            // Then the chart is grouped by week
            expect(buildSearchQueryJSON(chartQuery)?.groupBy).toBe(CONST.SEARCH.GROUP_BY.WEEK);
        });

        it('groups the headline chart by day while supporting charts keep their own group-by', () => {
            // Given the page filters over a month, grouped by day
            const filters: InsightsFilters = {...FILTERS, date: {from: '2026-03-01', to: '2026-03-31'}, groupBy: CONST.SEARCH.GROUP_BY.DAY};

            // When the filters are applied to the headline chart and to every supporting chart
            const headlineQuery = applyInsightsFilters(SPEND_SPEC.headlineChart, filters);
            const supportingGroupBys = SPEND_SPEC.supportingCharts.map((chart) => buildSearchQueryJSON(applyInsightsFilters(chart, filters))?.groupBy);

            // Then only the headline chart, which declares no group-by, is grouped by day
            expect(buildSearchQueryJSON(headlineQuery)?.groupBy).toBe(CONST.SEARCH.GROUP_BY.DAY);
            expect(supportingGroupBys).toEqual(SPEND_SPEC.supportingCharts.map((chart) => chart.groupBy));
        });

        it('groups the headline chart by day on a single date, whatever grouping is saved', () => {
            // Given the page filters saved as quarterly and narrowed to a single date
            const filters: InsightsFilters = {...FILTERS, date: {on: '2026-03-04'}, groupBy: CONST.SEARCH.GROUP_BY.QUARTER};

            // When the filters are applied to the headline chart
            const headlineQuery = applyInsightsFilters(SPEND_SPEC.headlineChart, filters);

            // Then its one point is grouped by day, so it's labeled with the date rather than the quarter
            expect(buildSearchQueryJSON(headlineQuery)?.groupBy).toBe(CONST.SEARCH.GROUP_BY.DAY);
        });

        it('narrows the member charts by the date of their own stage', () => {
            // Given the Compliance submitter and approver charts, filtered to this week
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_WEEK}};

            // When the page filters are applied to them
            const submitterQuery = applyInsightsFilters(getComplianceChart(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER), filters);
            const approverQuery = applyInsightsFilters(getComplianceChart(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_APPROVER), filters);

            // Then each one keeps the violations of its stage over the submissions or approvals of the week, the way the backend counts them, instead of the expense date
            expect(submitterQuery).toContain('has:submitted-violation anySubmission:this-week');
            expect(approverQuery).toContain('has:approved-violation anyApproval:this-week');
            expect(submitterQuery).not.toContain('date:');
            expect(approverQuery).not.toContain('date:');
        });

        it('narrows a member chart by its stage date over a custom range too', () => {
            // Given the Compliance approver chart, filtered to a range
            const filters: InsightsFilters = {...FILTERS, date: {from: '2026-11-01', to: '2026-11-07'}};

            // When the page filters are applied to it
            const approverQuery = applyInsightsFilters(getComplianceChart(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_APPROVER), filters);

            // Then the range bounds the approval date
            expect(approverQuery).toContain('anyApproval>=2026-11-01 anyApproval<=2026-11-07');
        });
    });

    describe('applyInsightsFilters stopping at today', () => {
        beforeEach(() => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date(2026, 9, 8));
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it('leaves out expenses dated after today when the date range runs past it', () => {
            // Given it's October 8 and the page covers this year, which runs to December 31
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_YEAR}};

            // When the headline chart's query is built to stop at today
            const chartQuery = applyInsightsFilters(SPEND_SPEC.headlineChart, filters, undefined, '2026-10-08');

            // Then it keeps the date range and only takes expenses dated up to and including today
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}:${CONST.SEARCH.DATE_PRESETS.THIS_YEAR}`);
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-10-08`);
        });

        it('preserves the selected tag level when narrowing the query to the plotted dates', () => {
            // Given a level-two tag chart spanning October, counted through October 8
            const chart = SPEND_SPEC.supportingCharts.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS);
            if (!chart) {
                throw new Error('Missing Top tags chart');
            }
            const filters: InsightsFilters = {...FILTERS, tagLevel: 2, date: {from: '2026-10-01', to: '2026-10-31'}};

            // When Search is narrowed to the days the tag chart plots
            const query = applyInsightsFilters(chart, filters, undefined, '2026-10-08');

            // Then the tag level and both date bounds survive together
            expect(buildSearchQueryJSON(query)).toMatchObject({groupBy: CONST.SEARCH.GROUP_BY.TAG, tagLevel: 2});
            expect(query).toContain('date>=2026-10-01');
            expect(query).toContain('date<=2026-10-08');
        });

        it('keeps the start of a custom date range that runs past today', () => {
            // Given it's October 8 and the page covers October 1–31, which is written to the same date range field the stop at today replaces
            const filters: InsightsFilters = {...FILTERS, date: {from: '2026-10-01', to: '2026-10-31'}};

            // When the headline chart's query is built to stop at today
            const chartQuery = applyInsightsFilters(SPEND_SPEC.headlineChart, filters, undefined, '2026-10-08');

            // Then it still leaves out expenses dated before October 1, and only takes expenses dated up to and including today
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=2026-10-01`);
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-10-08`);
        });

        it('keeps the end of a custom date range that starts before the chart tracks data', () => {
            // Given a chart whose snapshot has data from June 1, and the page covers May 1 – June 30, which ended before today
            const chart = SPEND_SPEC.headlineChart;
            expect(chart.dateFilterKey).toBeUndefined();
            const filters: InsightsFilters = {...FILTERS, date: {from: '2026-05-01', to: '2026-06-30'}};

            // When its query is built to stop at today
            const chartQuery = applyInsightsFilters(chart, filters, undefined, '2026-10-08', '2026-06-01');

            // Then it starts at June 1, when tracking began, and still leaves out expenses dated after June 30
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=2026-06-01`);
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-06-30`);
            expect(chartQuery).not.toContain('2026-05-01');
        });

        it('adds nothing when the date range already ends by today', () => {
            // Given the page covers last month, which ended before today
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_MONTH}};

            // When the headline chart's query is built to stop at today
            const chartQuery = applyInsightsFilters(SPEND_SPEC.headlineChart, filters, undefined, '2026-10-08');

            // Then the query is the same as one that doesn't stop at today
            expect(chartQuery).toBe(applyInsightsFilters(SPEND_SPEC.headlineChart, filters));
        });

        it('stops at today when no last day is given, so Home and the dashboard query the same snapshot', () => {
            // Given it's October 8 and the page covers this year, which runs past today
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_YEAR}};

            // When the headline chart's query is built without a last day, as Home and the dashboard request build it
            const chartQuery = applyInsightsFilters(SPEND_SPEC.headlineChart, filters);

            // Then it only takes expenses dated up to and including today, the same as a query told to stop at today
            expect(chartQuery).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-10-08`);
            expect(chartQuery).toBe(applyInsightsFilters(SPEND_SPEC.headlineChart, filters, undefined, '2026-10-08'));
        });

        it('adds nothing to charts that filter on a date other than the expense date', () => {
            // Given the chart of violations kept at submission, which filters on any submission date, over this year
            const chart = getComplianceChart(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER);
            expect(chart.dateFilterKey).toBe(CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION);
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_YEAR}};

            // When its query is built to stop at today
            const chartQuery = applyInsightsFilters(chart, filters, undefined, '2026-10-08');

            // Then the query is the same as one that doesn't stop at today, since expense dates don't bound that chart
            expect(chartQuery).toBe(applyInsightsFilters(chart, filters));
        });
    });

    describe('buildRecentHistoryQueryString', () => {
        const topMerchantsChart = SPEND_SPEC.supportingCharts.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.TOP_MERCHANTS);
        if (!topMerchantsChart) {
            throw new Error('Missing Top merchants chart');
        }

        it("covers the item's spend in each of the panel's periods, from a year before the period through it", () => {
            // Given a This month dashboard in one workspace, summarizing November so far
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_MONTH}, policyIDs: ['policyA']};

            // When the query behind Recent history's View all is built for a merchant
            const query = buildRecentHistoryQueryString(topMerchantsChart, filters, CONST.SEARCH.GROUP_BY.MONTH, '2026-11-24', 'merchant="Uber"');

            // Then it covers November 2025 through November 24, the months the average covers and the summarized one, regardless of the dashboard's Date range
            const queryJSON = buildSearchQueryJSON(query);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=2025-11-01`);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-11-24`);
            expect(query).not.toContain(CONST.SEARCH.DATE_PRESETS.THIS_MONTH);

            // And it keeps the workspace and the item, and lists them as a table grouped by month
            expect(query).toContain('policyA');
            expect(query).toContain('merchant="Uber"');
            expect(queryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.MONTH);
            expect(queryJSON?.view).toBe(CONST.SEARCH.VIEW.TABLE);
        });

        it('starts on the first day of the oldest period, so each listed period is complete', () => {
            // Given a This quarter dashboard, summarizing Q4 2026 so far
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_QUARTER}};

            // When the query behind Recent history's View all is built
            const query = buildRecentHistoryQueryString(topMerchantsChart, filters, CONST.SEARCH.GROUP_BY.QUARTER, '2026-11-24', 'merchant="Amazon"');

            // Then it starts on October 1, 2025 rather than November 1, so Q4 2025 counts all of its months like the average does
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=2025-10-01`);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-11-24`);
        });

        it('reaches back to the oldest year the section lists', () => {
            // Given a This year dashboard, whose Recent history lists 2026 so far and the three years before it
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_YEAR}};

            // When the query behind Recent history's View all is built
            const query = buildRecentHistoryQueryString(topMerchantsChart, filters, CONST.SEARCH.GROUP_BY.YEAR, '2026-11-24', 'merchant="Amazon"');

            // Then it starts on January 1, 2023 rather than at last year, so every listed year can be found on Spend
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=2023-01-01`);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-11-24`);
        });
        it("lists a Compliance chart's flagged expenses by submission date", () => {
            // Given a Violations by submitter chart, which counts submitted violations by submission date
            const chart = getComplianceChart(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER);
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_MONTH}};

            // When the query behind Recent history's View all is built for that chart
            const query = buildRecentHistoryQueryString(chart, filters, CONST.SEARCH.GROUP_BY.MONTH, '2026-11-24', 'from:123');

            // Then it lists the expenses with submitted violations, dated by submission rather than by expense date
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS}:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}`);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION}>=2025-11-01`);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION}<=2026-11-24`);
            expect(query).not.toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=`);
        });
    });

    describe('buildFutureExpensesQueryString', () => {
        it('lists the expenses dated after the as-of day through the end of the date range', () => {
            // Given a dashboard over October in two workspaces, counted through October 8
            const filters: InsightsFilters = {...FILTERS, date: {from: '2026-10-01', to: '2026-10-31'}, policyIDs: ['policyA', 'policyB'], defaultGroupBy: INSIGHTS_RUNNING_TOTAL_GROUP_BY};

            // When the Spend page query for the left-out expenses is built
            const query = buildFutureExpensesQueryString(filters, '2026-10-08');

            // Then it lists expenses dated after October 8 up to and including October 31, in the same workspaces
            const queryJSON = buildSearchQueryJSON(query);
            expect(queryJSON?.type).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=2026-10-09`);
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<=2026-10-31`);
            expect(query).toContain('policyA');
            expect(query).toContain('policyB');

            // And the page's own date range isn't added on top
            expect(query).not.toContain('2026-10-01');

            // And the expenses are listed as a table grouped by day, the bucket Spend over time plots its Running total at when the saved Month doesn't fit October
            expect(queryJSON?.groupBy).toBe(CONST.SEARCH.GROUP_BY.DAY);
            expect(queryJSON?.view).toBe(CONST.SEARCH.VIEW.TABLE);
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.ASC);
        });

        it('has no upper bound when the date range has no end', () => {
            // Given a dashboard on a preset with no fixed range
            const filters: InsightsFilters = {...FILTERS, date: {preset: CONST.SEARCH.DATE_PRESETS.NEVER}};

            // When the Spend page query for the left-out expenses is built
            const query = buildFutureExpensesQueryString(filters, '2026-10-08');

            // Then it lists every expense dated after the as-of day
            expect(query).toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}>=2026-10-09`);
            expect(query).not.toContain(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE}<`);
        });
    });

    describe('buildTopExpensesQueryJSON', () => {
        it('lists the 10 largest expenses within the clicked point', () => {
            // Given the Spend table query a point on a ranking chart opens
            const query = 'type:expense sortBy:date sortOrder:desc date>=2026-01-01 date<=2026-03-31 groupCurrency:USD merchant="Anthropic"';

            // When the Details panel builds its Top expenses query from it
            const queryJSON = buildTopExpensesQueryJSON(query);

            // Then it keeps the point's filters but sorts by amount, highest first, and adds a limit of 10, so the panel lists the largest expenses
            expect(queryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
            expect(queryJSON?.sortOrder).toBe(CONST.SEARCH.SORT_ORDER.DESC);
            expect(queryJSON?.limit).toBe(10);
            expect(queryJSON?.flatFilters).toEqual(buildSearchQueryJSON(query)?.flatFilters);
        });
    });
});

describe('scopeInsightsDrillDownQuery', () => {
    it('replaces the workspace selection and preserves the spender and date filters', () => {
        // Given a Top spender with expenses in two selected workspaces
        const query = buildSearchQueryJSON('type:expense from:123 date:this-month policyID:A1,B2');

        // When Auth returns the one eligible workspace for a drill-down
        const scoped = scopeInsightsDrillDownQuery(query, ['A1']);

        // Then Search only sees the eligible workspace and keeps the original spender and date filters
        expect(getFilterFromQuery(scoped, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID).value).toEqual(['A1']);
        expect(getFilterFromQuery(scoped, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM).value).toEqual(['123']);
        expect(scoped?.inputQuery).toContain('date:this-month');
    });

    it('does not offer a Top spenders drill-down without an eligible workspace', () => {
        // Given a query with no workspace selected
        const query = buildSearchQueryJSON('type:expense group-by:from date:this-month');

        // When Auth has not returned eligible workspaces or returns an empty list
        const scope = (ids: string[] | undefined) => scopeInsightsDrillDownQuery(query, ids);

        // Then neither case falls back to an unfiltered Search
        expect(scope(undefined)).toBeUndefined();
        expect(scope([])).toBeUndefined();
    });
});
