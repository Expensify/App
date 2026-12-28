import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import {ChartCaptureContext, useReportChartCaptureLoading} from '@components/Charts/context/ChartCaptureContext';
import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import SearchChartView from '@components/Search/SearchChartView';
import type {GroupedItem} from '@components/Search/types';
import Text from '@components/Text';
import WidgetHeaderMenu from '@components/WidgetHeaderMenu';

import localFileDownload from '@libs/localFileDownload';
import Navigation from '@libs/Navigation/Navigation';
import {INSIGHTS_CHART_STATE} from '@libs/resolveInsightsChartData';
import {buildSearchQueryJSON, getFilterFromQuery} from '@libs/SearchQueryUtils';

import InsightsChartWidget from '@pages/Insights/charts/InsightsChartWidget';
import type {InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {CopyInsightsChart} from '@pages/Insights/exportInsightsDashboard/types';
import {getExclusionsSearchKey} from '@pages/Insights/insightsExclusions';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {INSIGHTS_RUNNING_TOTAL_GROUP_BY} from '@pages/Insights/insightsFilters';
import type {InsightsHandledByStage} from '@pages/Insights/insightsHandledByStage';
import useInsightsChartData from '@pages/Insights/useInsightsChartData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID} from '@src/types/onyx';

import type {View} from 'react-native';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockCloseFilterPopover = jest.fn();

jest.mock('@components/WidgetHeaderMenu', () => jest.fn(() => null));
jest.mock('@components/Search/FilterDropdowns/FilterPopupButton', () => ({
    __esModule: true,
    default: ({PopoverComponent}: {PopoverComponent: (props: PopoverComponentProps) => React.ReactNode}) => PopoverComponent({isExpanded: true, closeOverlay: mockCloseFilterPopover}),
}));
jest.mock('@components/Search/SearchChartView', () => jest.fn(() => null));
jest.mock('@components/WidgetContainer', () => {
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    type MockWidgetProps = React.PropsWithChildren<{ref?: React.Ref<React.ComponentRef<typeof View>>; titleContent?: React.ReactNode; titleRightContent?: React.ReactNode}>;
    return ({ref, titleContent, titleRightContent, children}: MockWidgetProps) => (
        <MockView ref={ref}>
            <MockView testID="widgetHeader">
                {titleContent}
                {titleRightContent}
            </MockView>
            <MockView testID="widgetContent">{children}</MockView>
        </MockView>
    );
});
jest.mock('@libs/localFileDownload', () => jest.fn());
jest.mock('@libs/Navigation/Navigation');
jest.mock('@pages/Insights/useInsightsChartData', () => ({__esModule: true, default: jest.fn()}));

const CHART = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].headlineChart;
const QUERY = buildSearchQueryJSON('type:expense group-by:month date>=2026-01-01 date<=2026-03-31 group-currency:USD');
const FILTERS: InsightsFilters = {date: {from: '2026-01-01', to: '2026-03-31'}, policyIDs: [], groupBy: CONST.SEARCH.GROUP_BY.MONTH, groupCurrency: CONST.CURRENCY.USD};
const FEBRUARY: GroupedItem = {
    groupedBy: CONST.SEARCH.GROUP_BY.MONTH,
    year: 2026,
    month: 2,
    keyForList: 'group_february',
    count: 2,
    total: 12345,
    currency: CONST.CURRENCY.USD,
    transactions: [],
    formattedMonth: 'February 2026',
    shortFormattedMonth: 'Feb',
    sortKey: 202602,
};
const DATA: GroupedItem[] = [FEBRUARY];
const chartCaptureLoading = jest.fn();

function renderWidget({
    dashboardID = CONST.INSIGHTS.DASHBOARD.SPEND,
    chart = CHART,
    supportsDrillIn,
    queryJSON = QUERY,
    asOfDate,
    isWorkspaceControlShown = true,
    isAwaitingData,
    eligiblePolicyIDs,
    onCopyChartImage,
    handledByStage,
    violationStage,
    onViolationStageChange,
    filters = FILTERS,
    controls,
    children,
}: React.PropsWithChildren<{
    dashboardID?: InsightsDashboardID;
    chart?: typeof CHART;
    supportsDrillIn?: boolean;
    queryJSON?: typeof QUERY;
    asOfDate?: string;
    isWorkspaceControlShown?: boolean;
    isAwaitingData?: boolean;
    eligiblePolicyIDs?: string[];
    onCopyChartImage?: CopyInsightsChart;
    handledByStage?: InsightsHandledByStage;
    violationStage?: InsightsViolationStage;
    onViolationStageChange?: (stage: InsightsViolationStage) => void;
    filters?: InsightsFilters;
    controls?: React.ReactNode;
}> = {}) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <ChartCaptureContext.Provider value={{isCapturing: false, reportLoading: chartCaptureLoading}}>
                <InsightsChartWidget
                    dashboardID={dashboardID}
                    chart={chart}
                    queryJSON={queryJSON}
                    snapshot={undefined}
                    previousPeriodQueryJSON={undefined}
                    previousPeriodSnapshot={undefined}
                    average={undefined}
                    isAverageLoaded={undefined}
                    isAwaitingData={isAwaitingData}
                    eligiblePolicyIDs={eligiblePolicyIDs}
                    filters={filters}
                    insightsScope={{searchKey: INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].searchKey, policyIDs: [], date: filters.date, groupCurrency: filters.groupCurrency}}
                    supportsDrillIn={supportsDrillIn}
                    onRetry={jest.fn()}
                    asOfDate={asOfDate}
                    isWorkspaceControlShown={isWorkspaceControlShown}
                    onCopyChartImage={onCopyChartImage}
                    handledByStage={handledByStage}
                    violationStage={violationStage}
                    onViolationStageChange={onViolationStageChange}
                >
                    {!!controls && <InsightsChartWidget.Controls>{controls}</InsightsChartWidget.Controls>}
                    {children}
                </InsightsChartWidget>
            </ChartCaptureContext.Provider>
        </ComposeProviders>,
        {createNodeMock: () => ({}), wrapper: NavigationContainer},
    );
}

describe('Insights chart image action', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(() => {
        jest.mocked(SearchChartView).mockReset();
        return Onyx.clear();
    });

    it('waits for the plot to reveal and runs the copy on the menu click', async () => {
        // Given ready data and a chart renderer whose first paint has not finished
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        function TestChartView() {
            const [isPlotLoading, setIsPlotLoading] = React.useState(true);
            useReportChartCaptureLoading(isPlotLoading);
            return (
                <Text
                    onPress={() => setIsPlotLoading(false)}
                    sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_COPY_IMAGE}
                >
                    Finish rendering chart
                </Text>
            );
        }
        jest.mocked(SearchChartView).mockImplementation(TestChartView);
        jest.mocked(useInsightsChartData).mockReturnValue({state: INSIGHTS_CHART_STATE.READY, data: DATA, comparison: undefined, isEveryItemExcluded: false});
        const onCopyChartImage = jest.fn(() => Promise.resolve());
        const getCopyAction = () => jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems.find((item) => item.sentryLabel === CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_COPY_IMAGE);

        // When the widget renders before and after its plot is ready
        renderWidget({onCopyChartImage});
        await waitForBatchedUpdatesWithAct();
        expect(getCopyAction()).toBeUndefined();
        fireEvent.press(screen.getByText('Finish rendering chart'));

        // Then the action starts the clipboard write without waiting for the menu animation
        const action = getCopyAction();
        expect(action?.text).toBe(translateLocal('insightsPage.copyChartImage'));
        expect(action?.shouldCallAfterModalHide).toBe(false);
        action?.onSelected?.();
        expect(onCopyChartImage).toHaveBeenCalledTimes(1);
    });

    it('copies a loaded table from its menu alongside the CSV action', async () => {
        // Given a loaded card that displays a ranking table instead of a chart
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        jest.mocked(useInsightsChartData).mockReturnValue({state: INSIGHTS_CHART_STATE.READY, data: DATA, comparison: undefined, isEveryItemExcluded: false});
        const onCopyChartImage = jest.fn(() => Promise.resolve());

        // When the user selects Copy as image from the table's menu
        renderWidget({chart: {...CHART, view: CONST.SEARCH.VIEW.TABLE}, onCopyChartImage});
        await waitForBatchedUpdatesWithAct();
        const menuItems = jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems;
        const copyAction = menuItems?.find((item) => item.sentryLabel === CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_COPY_IMAGE);
        copyAction?.onSelected?.();

        // Then copying starts on that click and CSV remains available
        expect(copyAction?.shouldCallAfterModalHide).toBe(false);
        expect(onCopyChartImage).toHaveBeenCalledTimes(1);
        expect(menuItems?.map((item) => item.sentryLabel)).toContain(CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_DOWNLOAD_CSV);
    });

    it.each([
        {
            label: 'Approve',
            dashboardID: CONST.INSIGHTS.DASHBOARD.EFFICIENCY,
            chart: INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.EFFICIENCY].supportingCharts.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.HANDLED_BY),
            handledByStage: CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE,
            requiresCanvas: false,
        },
        {
            label: 'Running total',
            filters: {...FILTERS, groupBy: INSIGHTS_RUNNING_TOTAL_GROUP_BY} satisfies InsightsFilters,
            requiresCanvas: true,
        },
    ])('keeps $label as plain text in the copied card', async ({label, requiresCanvas, ...chartProps}) => {
        // Given a loaded card whose selected setting is normally shown in a control
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        jest.mocked(useInsightsChartData).mockReturnValue({state: INSIGHTS_CHART_STATE.READY, data: DATA, comparison: undefined, isEveryItemExcluded: false});
        const finishCopy = Promise.withResolvers<void>();
        const captureReady = jest.fn();
        const onCopyChartImage = jest.fn(async (prepareChart: Parameters<CopyInsightsChart>[0]) => {
            captureReady(await prepareChart());
            await finishCopy.promise;
        });
        renderWidget({...chartProps, onCopyChartImage, controls: <Text>Chart controls</Text>});
        await waitForBatchedUpdatesWithAct();

        // When the user copies the card
        const menuItems = jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems;
        const copyAction = menuItems?.find((item) => item.sentryLabel === CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_COPY_IMAGE);
        await act(async () => copyAction?.onSelected?.());

        // Then the copy keeps the selected label without including the interactive controls
        const [liveHeader, copiedHeader] = screen.getAllByTestId('widgetHeader', {includeHiddenElements: true});
        expect(captureReady).toHaveBeenCalledWith(expect.objectContaining({requiresCanvas}));
        expect(within(liveHeader).queryByText(label)).toBeNull();
        expect(within(copiedHeader).getByText(label, {includeHiddenElements: true})).toBeTruthy();
        expect(within(copiedHeader).queryByText('Chart controls', {includeHiddenElements: true})).toBeNull();
        await act(async () => {
            finishCopy.resolve();
            await onCopyChartImage.mock.results.at(0)?.value;
        });
    });
});

describe('Insights chart CSV action', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useInsightsChartData).mockReturnValue({data: DATA, state: INSIGHTS_CHART_STATE.READY, comparison: undefined});
    });

    afterEach(() => Onyx.clear());

    it("names the chart's menu after the chart, so each card's menu can be told apart", async () => {
        // Given a ready chart
        // When its header renders
        renderWidget();
        await waitForBatchedUpdatesWithAct();

        // Then its three-dots menu says which chart it belongs to instead of a bare "More"
        expect(jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].accessibilityLabel).toBe(translateLocal('insightsPage.moreForChart', translateLocal(CHART.titleKey)));
    });

    it('offers a local CSV below View on Spend and exports only the current period', async () => {
        // Given a ready chart compared against a different set of totals
        jest.mocked(useInsightsChartData).mockReturnValue({
            data: DATA,
            state: INSIGHTS_CHART_STATE.READY,
            comparison: {data: DATA.map((item) => ({...item, total: 99999})), color: '#000000'},
        });

        // When the user selects Download CSV
        renderWidget();
        await waitForBatchedUpdatesWithAct();
        const menuItems = jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems;
        expect(menuItems?.map((item) => item.text)).toEqual(['View on Spend', 'Download CSV']);
        menuItems?.at(1)?.onSelected?.();

        // Then the existing local download helper receives only the grouped current-period values
        expect(localFileDownload).toHaveBeenCalledWith(`Expensify-${CHART.graphKey}.csv`, '\uFEFFDate,Expenses,Total,Currency\r\n2026-02-01,2,123.45,USD', expect.any(Function));
    });

    it.each([INSIGHTS_CHART_STATE.LOADING, INSIGHTS_CHART_STATE.EMPTY, INSIGHTS_CHART_STATE.ERROR, INSIGHTS_CHART_STATE.OFFLINE])(
        'hides Download CSV while the chart is %s',
        async (state) => {
            // Given chart data that is not ready to export
            jest.mocked(useInsightsChartData).mockReturnValue({data: [], state, comparison: undefined});

            // When its header is rendered
            renderWidget();
            await waitForBatchedUpdatesWithAct();
            const menuItems = jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems ?? [];

            // Then no stale or incomplete data can be downloaded, while View on Spend remains available during loading
            expect(menuItems.map((item) => item.text)).toEqual(state === INSIGHTS_CHART_STATE.LOADING ? ['View on Spend'] : []);
            expect(localFileDownload).not.toHaveBeenCalled();
        },
    );

    it('offers only the CSV and keeps points from being pressed on a dashboard without drill-in', async () => {
        // Given a ready chart on a dashboard whose reports have no view on Spend
        // When it renders
        renderWidget({supportsDrillIn: false});
        await waitForBatchedUpdatesWithAct();

        // Then its menu can still download the data, but neither the menu nor a pressed point can open Spend
        expect(jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems.map((item) => item.text)).toEqual(['Download CSV']);
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0]).toMatchObject({shouldDrillDownOnPress: false});
    });
});

describe('Compliance chart Spend link', () => {
    const dashboardID = CONST.INSIGHTS.DASHBOARD.COMPLIANCE;
    const chart = INSIGHTS_DASHBOARD_SPECS[dashboardID].headlineChart;

    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useInsightsChartData).mockReturnValue({data: DATA, state: INSIGHTS_CHART_STATE.READY, comparison: undefined});
    });

    afterEach(() => Onyx.clear());

    it('opens Spend with only the workspaces the chart counts', async () => {
        // Given a Compliance chart counting two of the workspaces whose expenses Search can return
        renderWidget({dashboardID, chart, eligiblePolicyIDs: ['A1', 'B2']});
        await waitForBatchedUpdatesWithAct();

        // When the user selects View on Spend
        const viewOnSpend = jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems.find((item) => item.text === 'View on Spend');
        viewOnSpend?.onSelected?.();

        // Then Spend searches only those workspaces, so it lists the expenses the chart counted
        const route = String(jest.mocked(Navigation.navigate).mock.lastCall?.[0]);
        const query = new URLSearchParams(route.slice(route.indexOf('?') + 1)).get('q') ?? '';
        expect(getFilterFromQuery(buildSearchQueryJSON(query), CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID).value).toEqual(['A1', 'B2']);
    });

    it('hides View on Spend when the chart counts no workspace', async () => {
        // Given a Compliance chart with no workspace in scope it counts
        // When the chart renders its menu
        renderWidget({dashboardID, chart, eligiblePolicyIDs: []});
        await waitForBatchedUpdatesWithAct();

        // Then Spend can't be opened, since an empty workspace filter would search every workspace
        expect(jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems.map((item) => item.text)).not.toContain('View on Spend');
    });
});

describe('Insights chart view and press', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useInsightsChartData).mockReturnValue({data: DATA, state: INSIGHTS_CHART_STATE.READY, comparison: undefined});
    });

    afterEach(() => Onyx.clear());

    it.each([INSIGHTS_CHART_STATE.READY, INSIGHTS_CHART_STATE.EMPTY, INSIGHTS_CHART_STATE.LOADING])('keeps controls in the header and notes below the %s chart', async (state) => {
        // Given header controls and a note that must wait for chart loading to finish
        jest.mocked(useInsightsChartData).mockReturnValue({data: DATA, state, comparison: undefined});

        // When the widget places both kinds of children
        renderWidget({controls: <Text>Tag selector</Text>, children: <Text>Future expenses</Text>});
        await waitForBatchedUpdatesWithAct();

        // Then controls stay visible only in the header, while notes appear only below loaded or empty charts
        const header = within(screen.getByTestId('widgetHeader'));
        const content = within(screen.getByTestId('widgetContent'));
        expect(header.getAllByText('Tag selector')).toHaveLength(1);
        expect(content.queryByText('Tag selector')).toBeNull();
        expect(header.queryByText('Future expenses')).toBeNull();
        expect(content.queryByText('Future expenses') !== null).toBe(state !== INSIGHTS_CHART_STATE.LOADING);
    });

    it('tells the chart data whether new data is on its way, so an empty chart can wait instead', async () => {
        // Given a Top tags chart whose level is about to fall back
        // When the widget renders while new data is on its way
        renderWidget({isAwaitingData: true});
        await waitForBatchedUpdatesWithAct();

        // Then the chart data reads the flag, which turns its empty state into the loading state
        expect(useInsightsChartData).toHaveBeenLastCalledWith(expect.objectContaining({isAwaitingData: true}), FILTERS);
    });

    it.each([
        {graphKey: CONST.INSIGHTS.GRAPH.TOP_TAGS, isWorkspaceControlShown: true, title: 'No tagged expenses', description: 'Try a different date or workspace.'},
        {graphKey: CONST.INSIGHTS.GRAPH.TOP_MERCHANTS, isWorkspaceControlShown: false, title: 'No expenses', description: 'Try a different date.'},
        {
            graphKey: CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_APPROVER,
            isWorkspaceControlShown: true,
            title: 'No approved violations',
            description: 'No one approved expenses that broke a rule.',
        },
    ])('names what $graphKey is missing when it has nothing to plot', async ({graphKey, isWorkspaceControlShown, title, description}) => {
        // Given an empty chart, with or without a workspace control the user can change
        const chart = Object.values(INSIGHTS_DASHBOARD_SPECS)
            .flatMap(({headlineChart, supportingCharts}) => [headlineChart, ...supportingCharts])
            .find((spec) => spec.graphKey === graphKey);
        if (!chart) {
            throw new Error(`Missing ${graphKey} chart`);
        }
        jest.mocked(useInsightsChartData).mockReturnValue({data: [], state: INSIGHTS_CHART_STATE.EMPTY, comparison: undefined});

        // When the widget renders
        renderWidget({chart, isWorkspaceControlShown});
        await waitForBatchedUpdatesWithAct();

        // Then the empty state names what's missing and only suggests controls the user can see, while Compliance states the result instead
        expect(screen.getByText(title)).toBeOnTheScreen();
        expect(screen.getByText(description)).toBeOnTheScreen();
    });

    it.each([
        {hasComparison: false, expectedView: CONST.SEARCH.VIEW.PIE},
        {hasComparison: true, expectedView: CONST.SEARCH.VIEW.BAR},
    ])('renders multiple tags as $expectedView with comparison=$hasComparison', async ({hasComparison, expectedView}) => {
        // Given multiple tag results, optionally paired with historical groups.
        const chart = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].supportingCharts.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS);
        if (!chart) {
            throw new Error('Missing Top tags chart');
        }
        const data: GroupedItem[] = ['Marketing', 'Sales'].map((tag) => ({
            groupedBy: CONST.SEARCH.GROUP_BY.TAG,
            tag,
            keyForList: tag,
            total: 10000,
            count: 1,
            currency: CONST.CURRENCY.USD,
            transactions: [],
        }));
        jest.mocked(useInsightsChartData).mockReturnValue({data, state: INSIGHTS_CHART_STATE.READY, comparison: hasComparison ? {data, color: '#000000'} : undefined});

        // When the Top tags widget renders the selected comparison.
        renderWidget({chart});
        await waitForBatchedUpdatesWithAct();

        // Then ordinary rankings use a donut while comparisons retain paired bars.
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0]).toMatchObject({view: expectedView, shouldShowSinglePointAsBar: true});
    });

    it('opens the Details panel for the pressed period on the Spend dashboard without betas', async () => {
        // Given a Spend chart plotting February for a user without betas
        await Onyx.set(ONYXKEYS.BETAS, []);
        renderWidget();
        await waitForBatchedUpdatesWithAct();

        // When the user presses the February point
        jest.mocked(SearchChartView).mock.lastCall?.[0].onGroupPress?.(FEBRUARY);

        // Then the panel opens for February, named by its first and last day, instead of jumping to the Spend page
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.INSIGHTS_DETAILS.getRoute({dashboardID: CONST.INSIGHTS.DASHBOARD.SPEND, graphKey: CHART.graphKey, itemKey: '2026-02-01', periodEnd: '2026-02-28'}),
        );
    });

    it('keeps the tag level, parent and as-of date when opening Details', async () => {
        // Given a dependent tag chart whose data stops before today
        const chart = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].supportingCharts.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.TOP_TAGS);
        if (!chart) {
            throw new Error('Missing Top tags chart');
        }
        const tag: GroupedItem = {
            groupedBy: CONST.SEARCH.GROUP_BY.TAG,
            tag: 'Marketing',
            tagLevel: 2,
            parentTagPath: 'North America',
            keyForList: 'marketing',
            total: 10000,
            count: 1,
            currency: CONST.CURRENCY.USD,
            transactions: [],
        };
        jest.mocked(useInsightsChartData).mockReturnValue({data: [tag], state: INSIGHTS_CHART_STATE.READY, comparison: undefined});
        renderWidget({chart, queryJSON: buildSearchQueryJSON('type:expense groupBy:tag tagLevel:2'), asOfDate: '2026-10-08'});
        await waitForBatchedUpdatesWithAct();

        // When the user opens that tag's Details panel
        jest.mocked(SearchChartView).mock.lastCall?.[0].onGroupPress?.(tag);

        // Then the URL preserves both the exact tag group and the last day counted by the chart
        expect(Navigation.navigate).toHaveBeenCalledWith('insights/spend/details/topTags?item=Marketing&level=2&parent=North%20America&asOf=2026-10-08');
    });

    it('keeps the default press on dashboards without a Details panel', async () => {
        // Given a chart on the Efficiency dashboard, which has no Details panel

        // When the widget chooses a point-press action for Efficiency
        renderWidget({dashboardID: CONST.INSIGHTS.DASHBOARD.EFFICIENCY});
        await waitForBatchedUpdatesWithAct();

        // Then the chart gets no press override, so a press still opens Search filtered to the point
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0].onGroupPress).toBeUndefined();
    });
});

describe('Insights chart exclusions', () => {
    const TOP_SPENDERS = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND].supportingCharts.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.TOP_SPENDERS);
    const SPENDERS_QUERY = buildSearchQueryJSON('type:expense groupBy:from date>=2026-01-01 date<=2026-03-31 groupCurrency:USD');
    const SPENDER: GroupedItem = {
        groupedBy: CONST.SEARCH.GROUP_BY.FROM,
        accountID: 2,
        keyForList: '2',
        count: 1,
        total: 5000,
        currency: CONST.CURRENCY.USD,
        transactions: [],
    };

    function renderSpenders(onCopyChartImage?: CopyInsightsChart) {
        if (!TOP_SPENDERS) {
            throw new Error('Missing Top spenders chart');
        }
        return renderWidget({chart: TOP_SPENDERS, queryJSON: SPENDERS_QUERY, eligiblePolicyIDs: ['POLICY'], onCopyChartImage});
    }

    function renderTopViolations(violationStage: InsightsViolationStage, onViolationStageChange = jest.fn()) {
        const dashboardID = CONST.INSIGHTS.DASHBOARD.COMPLIANCE;
        const chart = INSIGHTS_DASHBOARD_SPECS[dashboardID].supportingCharts.find(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS);
        if (!chart) {
            throw new Error('Missing Top violations widget');
        }
        return renderWidget({dashboardID, chart, violationStage, onViolationStageChange, supportsDrillIn: false});
    }

    async function saveExclusions(itemKeys: string[]) {
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.TOP_SPENDERS)]: {query: JSON.stringify(itemKeys), timestamp: ''}});
        await waitForBatchedUpdatesWithAct();
    }

    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useInsightsChartData).mockReturnValue({data: [SPENDER], state: INSIGHTS_CHART_STATE.READY, comparison: undefined});
    });

    afterEach(() => Onyx.clear());

    it('offers Exclude first on a ranking chart and opens its panel', async () => {
        // Given a ready Top spenders chart that can be copied as an image
        renderSpenders(jest.fn(() => Promise.resolve()));
        await waitForBatchedUpdatesWithAct();

        // When the user picks the first option of its menu
        const menuItems = jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems;
        menuItems?.at(0)?.onSelected?.();

        // Then Exclude is the first option and opens the panel for this chart
        expect(menuItems?.map((item) => item.text)).toEqual(['Exclude', 'View on Spend', 'Download CSV', 'Copy as image']);
        expect(menuItems?.map((item) => item.key)).toEqual(menuItems?.map((item) => item.sentryLabel));
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS_EXCLUDE.getRoute({dashboardID: CONST.INSIGHTS.DASHBOARD.SPEND, graphKey: CONST.INSIGHTS.GRAPH.TOP_SPENDERS}));
    });

    it('puts Exclude above the stage selector and opens its panel from the Top violations menu', async () => {
        // Given a Compliance widget whose menu includes the violation stage selector
        renderTopViolations(CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED);
        await waitForBatchedUpdatesWithAct();

        // When the user picks the first row in the chart menu
        const menu = within(screen.getByTestId('widgetHeader'));
        const rows = menu.getAllByText(/^(Exclude|Violations by|Download CSV)$/);
        const [firstRow] = rows;
        fireEvent.press(firstRow, {});

        // Then Exclude opens the right panel and the stage selector stays ahead of CSV download
        expect(rows).toEqual(['Exclude', 'Violations by', 'Download CSV'].map((label) => menu.getByText(label)));
        expect(mockCloseFilterPopover).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS_EXCLUDE.getRoute({dashboardID: CONST.INSIGHTS.DASHBOARD.COMPLIANCE, graphKey: CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS}));
    });

    it.each([
        {buttonLabel: 'Apply', initialStage: CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED, expectedStage: CONST.INSIGHTS.VIOLATION_STAGE.APPROVED},
        {buttonLabel: 'Reset', initialStage: CONST.INSIGHTS.VIOLATION_STAGE.APPROVED, expectedStage: CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED},
    ])('uses $buttonLabel to set the Top violations stage and close the picker', async ({buttonLabel, initialStage, expectedStage}) => {
        // Given a Top violations menu that can switch the stage it counts
        const onViolationStageChange = jest.fn();
        renderTopViolations(initialStage, onViolationStageChange);
        await waitForBatchedUpdatesWithAct();

        // When the user applies a different stage or resets the current stage
        fireEvent.press(screen.getByText('Violations by'), {});
        if (buttonLabel === 'Apply') {
            fireEvent.press(screen.getByText('Approvers'), {});
        }
        fireEvent.press(screen.getByText(buttonLabel), {});

        // Then Apply saves the selection, while Reset restores Submitters, and both dismiss the popover
        expect(onViolationStageChange).toHaveBeenCalledWith(expectedStage);
        expect(mockCloseFilterPopover).toHaveBeenCalledTimes(1);
    });

    it('leaves Exclude off charts that show a whole', async () => {
        // Given the Spend over time chart, which plots every expense
        // When it renders ready
        jest.mocked(useInsightsChartData).mockReturnValue({data: DATA, state: INSIGHTS_CHART_STATE.READY, comparison: undefined});
        renderWidget();
        await waitForBatchedUpdatesWithAct();

        // Then its menu has no Exclude, since leaving items out would change its totals
        expect(jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems.map((item) => item.text)).not.toContain('Exclude');
    });

    it('leaves the saved exclusions out of View on Spend', async () => {
        // Given a spender the user excluded from Top spenders
        await saveExclusions(['1']);
        renderSpenders();
        await waitForBatchedUpdatesWithAct();

        // When the user opens the chart on Spend
        jest.mocked(WidgetHeaderMenu)
            .mock.lastCall?.[0].menuItems.find((item) => item.sentryLabel === CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_VIEW_ON_SPEND)
            ?.onSelected?.();

        // Then Spend is narrowed with "is not", so it matches the chart GetInsights left them out of
        expect(jest.mocked(Navigation.navigate).mock.lastCall?.[0]).toContain(encodeURIComponent('-from:1'));
    });

    it('keeps Exclude reachable on an empty chart that has exclusions', async () => {
        // Given saved exclusions on a chart with no data for the current filters
        await saveExclusions(['1']);
        jest.mocked(useInsightsChartData).mockReturnValue({data: [], state: INSIGHTS_CHART_STATE.EMPTY, comparison: undefined});

        // When it renders
        renderSpenders();
        await waitForBatchedUpdatesWithAct();

        // Then only Exclude is offered, with its count showing something is excluded, so a saved exclusion can still be removed
        expect(jest.mocked(WidgetHeaderMenu).mock.lastCall?.[0].menuItems.map((item) => item.text)).toEqual(['Exclude (1)']);
    });

    it('says every item is excluded instead of showing the empty state', async () => {
        // Given a chart with data whose every item the user excluded
        await saveExclusions(['1', '2']);
        jest.mocked(useInsightsChartData).mockReturnValue({data: [], state: INSIGHTS_CHART_STATE.EMPTY, comparison: undefined, isEveryItemExcluded: true});

        // When it renders
        renderSpenders();
        await waitForBatchedUpdatesWithAct();

        // Then it explains why nothing is plotted and offers a way back to the panel
        expect(screen.getByText('All spenders are excluded')).toBeOnTheScreen();
        expect(screen.queryByTestId(`insightsChartEmptyState-${CONST.INSIGHTS.GRAPH.TOP_SPENDERS}`)).toBeNull();
        expect(screen.getByText('Edit exclusions')).toBeOnTheScreen();
    });
});
