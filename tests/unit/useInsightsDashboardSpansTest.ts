import {renderHook} from '@testing-library/react-native';

import {cancelAllSpans, getSpan, startSpan} from '@libs/telemetry/activeSpans';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';

import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {INSIGHTS_DASHBOARD_STATE} from '@pages/Insights/resolveDashboardState';
import useInsightsDashboardSpans, {getInsightsLoadKey} from '@pages/Insights/useInsightsDashboardSpans';

import CONST from '@src/CONST';

import type {Span} from '@sentry/core';

import * as Sentry from '@sentry/react-native';

jest.mock('@sentry/react-native', () => ({
    startInactiveSpan: () => {
        const attributes: Record<string, unknown> = {};
        return {
            attributes,
            setAttribute: (key: string, value: unknown) => {
                attributes[key] = value;
            },
            setAttributes: (nextAttributes: Record<string, unknown>) => {
                Object.assign(attributes, nextAttributes);
            },
            setStatus: () => {},
            end: () => {},
        };
    },
    spanToJSON: (span: {attributes: Record<string, unknown>}) => ({data: span.attributes}),
}));

type SpansParams = Parameters<typeof useInsightsDashboardSpans>[0];

const {SPEND, COMPLIANCE} = CONST.INSIGHTS.DASHBOARD;
const {LOADING, EMPTY} = INSIGHTS_DASHBOARD_STATE;
const {
    SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD: CONTENT_LOAD_SPAN,
    SPAN_NAVIGATE_TO_INSIGHTS_TAB: TAB_SPAN,
    ATTRIBUTE_DASHBOARD,
    ATTRIBUTE_CACHE_STATE,
    ATTRIBUTE_START_TYPE,
    ATTRIBUTE_CANCELED,
} = CONST.TELEMETRY;

const FILTERS: InsightsFilters = {...DEFAULT_INSIGHTS_FILTERS[SPEND], groupCurrency: CONST.CURRENCY.USD};
const WEEKLY_FILTERS: InsightsFilters = {...FILTERS, groupBy: CONST.SEARCH.GROUP_BY.WEEK};
const MONTHLY_FILTERS: InsightsFilters = {...FILTERS, groupBy: CONST.SEARCH.GROUP_BY.MONTH};
// One ref for every render, as in the dashboard, so the effect does not rerun only because the ref is new
const FAILURE_RETRY_COUNT_REF: SpansParams['failureRetryCountRef'] = {current: 0};

/** Builds the params of a visible dashboard that is still loading, with the load key of its dashboard and filters. */
function buildParams({dashboardID = SPEND, filters = FILTERS, ...rest}: Partial<Omit<SpansParams, 'loadKey' | 'charts'>> = {}): SpansParams {
    return {
        dashboardID,
        filters,
        loadKey: getInsightsLoadKey(dashboardID, filters, {}, undefined, {}),
        state: LOADING,
        // The tests show content through the empty state, which needs no chart fixtures
        charts: [],
        isDashboardVisible: true,
        isOffline: false,
        isChartBuildPending: false,
        failureRetryCountRef: FAILURE_RETRY_COUNT_REF,
        ...rest,
    };
}

function renderSpans(params: SpansParams) {
    return renderHook((props: SpansParams) => useInsightsDashboardSpans(props), {initialProps: params});
}

function startContentLoadSpan() {
    startInsightsDashboardContentLoadSpan();
    return getSpan(CONTENT_LOAD_SPAN);
}

function startTabSpan() {
    return startSpan(TAB_SPAN, {name: TAB_SPAN, op: TAB_SPAN});
}

function getAttributes(span: Span | undefined) {
    return span ? Sentry.spanToJSON(span).data : undefined;
}

describe('useInsightsDashboardSpans', () => {
    afterEach(() => cancelAllSpans());

    describe('content load span', () => {
        it('ends cold when the dashboard waited for the data of the selection', () => {
            // Given a dashboard that shows its content
            const {rerender} = renderSpans(buildParams({state: EMPTY}));

            // When a filter selection renders a load whose data arrives later
            const span = startContentLoadSpan();
            rerender(buildParams({filters: WEEKLY_FILTERS}));
            rerender(buildParams({filters: WEEKLY_FILTERS, state: EMPTY}));

            // Then the span ends as a cold load of that dashboard, because the user waited for the response
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_DASHBOARD]: SPEND, [ATTRIBUTE_CACHE_STATE]: CONST.TELEMETRY.INSIGHTS_CACHE_STATE.COLD});
            expect(getAttributes(span)).not.toHaveProperty(ATTRIBUTE_CANCELED);
        });

        it('ends warm when the data of the selection is already in Onyx', () => {
            // Given a dashboard that shows its content
            const {rerender} = renderSpans(buildParams({state: EMPTY}));

            // When a filter selection renders a load that has its data at the first render
            const span = startContentLoadSpan();
            rerender(buildParams({filters: WEEKLY_FILTERS, state: EMPTY}));

            // Then the span ends as a warm load, because the user never saw the loading state
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_DASHBOARD]: SPEND, [ATTRIBUTE_CACHE_STATE]: CONST.TELEMETRY.INSIGHTS_CACHE_STATE.WARM});
            expect(getAttributes(span)).not.toHaveProperty(ATTRIBUTE_CANCELED);
        });

        it('waits for the deferred charts and still ends warm when the data was already in Onyx', () => {
            // Given a dashboard that shows its content
            const {rerender} = renderSpans(buildParams({state: EMPTY}));

            // When a tab press opens a dashboard that has its data but has not built its charts yet
            const span = startContentLoadSpan();
            rerender(buildParams({dashboardID: COMPLIANCE, state: EMPTY, isChartBuildPending: true}));

            // Then the span keeps running, because the user still looks at blank plots
            expect(getSpan(CONTENT_LOAD_SPAN)).toBe(span);

            // When the charts are built
            rerender(buildParams({dashboardID: COMPLIANCE, state: EMPTY}));

            // Then the span ends as a warm load, because the wait was for the build and not for the data
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_DASHBOARD]: COMPLIANCE, [ATTRIBUTE_CACHE_STATE]: CONST.TELEMETRY.INSIGHTS_CACHE_STATE.WARM});
            expect(getAttributes(span)).not.toHaveProperty(ATTRIBUTE_CANCELED);
        });

        it.each([
            ['content load', INSIGHTS_DASHBOARD_STATE.ERROR, CONTENT_LOAD_SPAN, startContentLoadSpan],
            ['content load', INSIGHTS_DASHBOARD_STATE.STALE, CONTENT_LOAD_SPAN, startContentLoadSpan],
            ['tab', INSIGHTS_DASHBOARD_STATE.ERROR, TAB_SPAN, startTabSpan],
            ['tab', INSIGHTS_DASHBOARD_STATE.STALE, TAB_SPAN, startTabSpan],
        ])('keeps the %s span of a dashboard opened with a stored %s failure until its retry settles', (_spanDescription, state, spanName, startTestedSpan) => {
            // Given a dashboard with a failure stored by an earlier request, opened by a tap while its charts are not built yet
            const failureRetryCountRef = {current: 0};
            const span = startTestedSpan();
            const {rerender} = renderSpans(buildParams({state, failureRetryCountRef, isChartBuildPending: true}));

            // Then the span keeps running, because the retry is only sent after the build and the stored failure is not its result
            expect(getSpan(spanName)).toBe(span);

            // When the charts are built, the retry is sent and its data arrives
            failureRetryCountRef.current += 1;
            rerender(buildParams({state, failureRetryCountRef}));
            rerender(buildParams({state: EMPTY, failureRetryCountRef}));

            // Then the span ends as a timed load, because the retry succeeded
            expect(getSpan(spanName)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_DASHBOARD]: SPEND});
            expect(getAttributes(span)).not.toHaveProperty(ATTRIBUTE_CANCELED);
        });

        it('cancels the span after the build when no retry replaces the stored failure', () => {
            // Given a dashboard with a stored failure, opened by a tap while its charts are not built yet
            const span = startTabSpan();
            const {rerender} = renderSpans(buildParams({state: INSIGHTS_DASHBOARD_STATE.ERROR, isChartBuildPending: true}));

            // When the charts are built without a retry being sent
            rerender(buildParams({state: INSIGHTS_DASHBOARD_STATE.ERROR}));

            // Then the span is canceled, because nothing is left that could show the content
            expect(getSpan(TAB_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CANCELED]: true});
        });

        it('ends the tab span as a warm start only after the charts are built', () => {
            // Given a tap on the Insights tab
            const span = startTabSpan();

            // When the dashboard opens with its data but without its charts
            const {rerender} = renderSpans(buildParams({state: EMPTY, isChartBuildPending: true}));

            // Then the tab span keeps running until the charts show, and the build does not make the start look cold
            expect(getSpan(TAB_SPAN)).toBe(span);
            rerender(buildParams({state: EMPTY}));
            expect(getSpan(TAB_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_START_TYPE]: CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_FIRST});
        });

        it('does not end on the load that was on screen before the selection', () => {
            // Given a dashboard that is still loading when the user makes a selection
            const {rerender} = renderSpans(buildParams());
            const span = startContentLoadSpan();

            // When the data of the previous load arrives before the selected load renders
            rerender(buildParams({state: EMPTY}));

            // Then the span keeps running, because that content is not what the user selected
            expect(getSpan(CONTENT_LOAD_SPAN)).toBe(span);
        });

        it('keeps the cache state of the selection when the load key changes again', () => {
            // Given a selection whose load had to wait for its data
            const {rerender} = renderSpans(buildParams({state: EMPTY}));
            const span = startContentLoadSpan();
            rerender(buildParams({filters: WEEKLY_FILTERS}));

            // When the dashboard changes the load key without a new selection and the new load has its data
            rerender(buildParams({filters: MONTHLY_FILTERS, state: EMPTY}));

            // Then the span still ends cold, because the user waited since the selection
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CACHE_STATE]: CONST.TELEMETRY.INSIGHTS_CACHE_STATE.COLD});
        });

        it('measures the dashboard a tab press opens, even with an earlier selection still loading', () => {
            // Given a filter selection on Spend that is still loading
            const {rerender} = renderSpans(buildParams({state: EMPTY}));
            startContentLoadSpan();
            rerender(buildParams({filters: WEEKLY_FILTERS}));

            // When the user selects the Compliance dashboard, which starts a span of its own
            const span = startContentLoadSpan();
            rerender(buildParams({dashboardID: COMPLIANCE}));
            rerender(buildParams({dashboardID: COMPLIANCE, state: EMPTY}));

            // Then the new span ends on Compliance, because it was started for that dashboard
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_DASHBOARD]: COMPLIANCE, [ATTRIBUTE_CACHE_STATE]: CONST.TELEMETRY.INSIGHTS_CACHE_STATE.COLD});
            expect(getAttributes(span)).not.toHaveProperty(ATTRIBUTE_CANCELED);
        });

        it('cancels when another dashboard opens without a selection', () => {
            // Given a filter selection on Spend that is still loading
            const {rerender} = renderSpans(buildParams({state: EMPTY}));
            const span = startContentLoadSpan();
            rerender(buildParams({filters: WEEKLY_FILTERS}));

            // When Compliance opens without a selection, such as from a link, and shows its content
            rerender(buildParams({dashboardID: COMPLIANCE}));
            rerender(buildParams({dashboardID: COMPLIANCE, state: EMPTY}));

            // Then the span is canceled without a dashboard, because the Spend selection did not start the Compliance load
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CANCELED]: true});
            expect(getAttributes(span)).not.toHaveProperty(ATTRIBUTE_DASHBOARD);
        });

        it.each([INSIGHTS_DASHBOARD_STATE.ERROR, INSIGHTS_DASHBOARD_STATE.STALE, INSIGHTS_DASHBOARD_STATE.OFFLINE, INSIGHTS_DASHBOARD_STATE.UPSELL])(
            'cancels when the selected load shows the %s state',
            (state) => {
                // Given a selection that is still loading
                const {rerender} = renderSpans(buildParams({state: EMPTY}));
                const span = startContentLoadSpan();
                rerender(buildParams({filters: WEEKLY_FILTERS}));

                // When the load ends in a state that shows no content
                rerender(buildParams({filters: WEEKLY_FILTERS, state}));

                // Then the span is canceled, because there is no content load to measure
                expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
                expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CANCELED]: true});
            },
        );

        it('cancels when the selected load is offline without its data', () => {
            // Given a selection that is still loading
            const {rerender} = renderSpans(buildParams({state: EMPTY}));
            const span = startContentLoadSpan();
            rerender(buildParams({filters: WEEKLY_FILTERS}));

            // When the connection drops before the data arrives
            rerender(buildParams({filters: WEEKLY_FILTERS, isOffline: true}));

            // Then the span is canceled, because the load cannot finish until the user is back online
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CANCELED]: true});
        });

        it.each([
            ['is hidden', ({rerender}: ReturnType<typeof renderSpans>) => rerender(buildParams({filters: WEEKLY_FILTERS, isDashboardVisible: false}))],
            ['unmounts', ({unmount}: ReturnType<typeof renderSpans>) => unmount()],
        ])('cancels when the dashboard %s', (_description, leaveDashboard) => {
            // Given a selection that is still loading
            const hook = renderSpans(buildParams({state: EMPTY}));
            const span = startContentLoadSpan();
            hook.rerender(buildParams({filters: WEEKLY_FILTERS}));

            // When the user leaves the dashboard
            leaveDashboard(hook);

            // Then the span is canceled, because the load can no longer finish in front of the user
            expect(getSpan(CONTENT_LOAD_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CANCELED]: true});
        });
    });

    describe('tab span', () => {
        it('ends cold when the dashboard had to load after the tap', () => {
            // Given a tap on the Insights tab that mounts a dashboard without its data
            const span = startTabSpan();
            const {rerender} = renderSpans(buildParams());
            expect(getSpan(TAB_SPAN)).toBe(span);

            // When the data arrives
            rerender(buildParams({state: EMPTY}));

            // Then the span ends cold, because the start type is settled at the tap and not when the content shows
            expect(getSpan(TAB_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_DASHBOARD]: SPEND, [ATTRIBUTE_START_TYPE]: CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.COLD});
            expect(getAttributes(span)).not.toHaveProperty(ATTRIBUTE_CANCELED);
        });

        it('ends warm_first when a newly mounted dashboard has its data at once', () => {
            // Given a tap on the Insights tab
            const span = startTabSpan();

            // When the dashboard mounts with its data already in Onyx
            renderSpans(buildParams({state: EMPTY}));

            // Then the span ends warm_first, because this dashboard instance had not shown content before
            expect(getSpan(TAB_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_DASHBOARD]: SPEND, [ATTRIBUTE_START_TYPE]: CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_FIRST});
        });

        it('ends warm_subsequent on a re-visit of a dashboard that still has its data', () => {
            // Given a dashboard that showed its content and was then hidden behind another tab
            const {rerender} = renderSpans(buildParams({state: EMPTY}));
            rerender(buildParams({state: EMPTY, isDashboardVisible: false}));

            // When a tap on the Insights tab shows it again
            const span = startTabSpan();
            rerender(buildParams({state: EMPTY}));

            // Then the span ends warm_subsequent, because the mounted dashboard only had to be revealed
            expect(getSpan(TAB_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_START_TYPE]: CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_SUBSEQUENT});
        });

        it('cancels when the dashboard shows a state without content', () => {
            // Given a tap on the Insights tab that mounts a dashboard without its data
            const span = startTabSpan();
            const {rerender} = renderSpans(buildParams());

            // When the request fails
            rerender(buildParams({state: INSIGHTS_DASHBOARD_STATE.ERROR}));

            // Then the span is canceled, because the dashboard never showed what the tap asked for
            expect(getSpan(TAB_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CANCELED]: true});
        });

        it('cancels when the dashboard is hidden before its content shows', () => {
            // Given a tap on the Insights tab that mounts a dashboard without its data
            const span = startTabSpan();
            const {rerender} = renderSpans(buildParams());

            // When the user leaves the tab
            rerender(buildParams({isDashboardVisible: false}));

            // Then the span is canceled, because the load can no longer finish in front of the user
            expect(getSpan(TAB_SPAN)).toBeUndefined();
            expect(getAttributes(span)).toMatchObject({[ATTRIBUTE_CANCELED]: true});
        });

        it('keeps the span of a new tap when the dashboard it replaces unmounts', () => {
            // Given a mounted dashboard that has not seen the span of a new tap on the Insights tab
            const {unmount} = renderSpans(buildParams());
            const span = startTabSpan();

            // When the dashboard unmounts
            unmount();

            // Then the span keeps running, because it measures the dashboard the tap opens next
            expect(getSpan(TAB_SPAN)).toBe(span);
        });
    });
});
