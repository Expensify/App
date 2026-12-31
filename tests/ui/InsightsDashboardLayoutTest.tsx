/** Keeps Insights navigation accessible while dashboard controls scroll away in either phone orientation. */
import {act, render, screen, within} from '@testing-library/react-native';

import ScrollView from '@components/ScrollView';
import MockText from '@components/Text';

import * as useIsTabVisibleModule from '@hooks/useIsTabVisible';
import * as useMultipleSnapshotsModule from '@hooks/useMultipleSnapshots';
import * as useNetworkModule from '@hooks/useNetwork';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';

import Accessibility from '@libs/Accessibility';
import * as insightsActions from '@libs/actions/Insights';
import * as insightsDashboardSpans from '@libs/telemetry/insightsDashboardSpans';

import * as useShownAIInsightsModule from '@pages/Insights/ai/useShownAIInsights';
import type {InsightsChartWidgetProps} from '@pages/Insights/charts/InsightsChartWidget';
import * as chartWidgetModule from '@pages/Insights/charts/InsightsChartWidget';
import type {InsightsPageControlsProps} from '@pages/Insights/controls/InsightsPageControls';
import InsightsDashboard from '@pages/Insights/InsightsDashboard';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import buildInsightsJsonQuery from '@pages/Insights/insightsQueries';
import * as dashboardState from '@pages/Insights/resolveDashboardState';
import * as useInsightsFiltersModule from '@pages/Insights/useInsightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AIInsight, InsightsDashboard as InsightsDashboardRecord, SearchResults} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';
import type {ScrollViewProps, View as NativeView, ViewProps} from 'react-native';
import type {OnyxKey} from 'react-native-onyx';
import type {AnimatedProps} from 'react-native-reanimated';
import type * as Reanimated from 'react-native-reanimated';
import type {ValueOf} from 'type-fest';

import {PortalProvider} from '@gorhom/portal';
import React, {useLayoutEffect, useState} from 'react';
import {View as MockView} from 'react-native';

import createMock from '../utils/createMock';

// The mocked useOnyx hook returns these values through each read's selector, like the real hook does.
// The dashboard reads its policy eligibility from a selector, so a value returned as it is would leave that read empty.
let mockOnyxValues: (key: OnyxKey) => unknown = () => undefined;
const mockLayoutTransitions: Array<AnimatedProps<ViewProps>['layout']> = [];

jest.mock('react-native-reanimated', () => {
    const reanimated = jest.requireActual<typeof Reanimated>('react-native-reanimated/mock');
    return {
        ...reanimated,
        default: {
            ...reanimated.default,
            View: (props: ViewProps & Pick<AnimatedProps<ViewProps>, 'layout'>) => {
                if ('layout' in props) {
                    mockLayoutTransitions.push(props.layout);
                }
                return <MockView {...props} />;
            },
        },
    };
});

jest.mock('@components/ScreenWrapper', () => jest.requireActual<{View: typeof NativeView}>('react-native').View);
jest.mock('@components/ScrollView', () => jest.requireActual<{ScrollView: React.ComponentType<ScrollViewProps>}>('react-native').ScrollView);
let mockShouldUseFlatNavigationBar = false;
let mockShouldUseChipControls = false;
let mockTopBarLabel: string | undefined;
let mockPageControlsProps: InsightsPageControlsProps | undefined;
const mockExportDisabledStates: Array<boolean | undefined> = [];
const mockRenderChart = jest.fn<void, [props: InsightsChartWidgetProps, isPending: boolean]>();
const mockMountChart = jest.fn<void, [graphKey: string]>();
jest.mock('@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar', () => ({__esModule: true, default: () => mockShouldUseFlatNavigationBar}));
jest.mock('@components/Navigation/TopBar', () => ({breadcrumbLabel}: {breadcrumbLabel: string}) => {
    mockTopBarLabel = breadcrumbLabel;
    return <MockText>Insights header</MockText>;
});
jest.mock('@components/Navigation/TabBarBottomContent/TabRootScrollViewMarker', () => jest.requireActual<{View: typeof NativeView}>('react-native').View);
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps', () => () => ({}));
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScrollProps', () => (contentContainerStyle: unknown) => ({contentContainerStyle}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({}));
jest.mock('@hooks/useIsTabVisible', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, numberFormat: String}));
jest.mock('@hooks/useMultipleSnapshots', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: OnyxKey, options?: {selector?: (value: unknown) => unknown}) => {
        const value = mockOnyxValues(key);
        return [options?.selector ? options.selector(value) : value];
    },
}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/useScrollEventEmitter', () => () => jest.fn());
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
}));
jest.mock('@pages/Insights/charts/InsightsChartWidget', () => {
    const {Children, isValidElement, useEffect} = jest.requireActual<typeof React>('react');
    function MockPendingPlot() {
        return null;
    }
    function MockChartWidget(props: InsightsChartWidgetProps) {
        const {graphKey} = props.chart;
        mockRenderChart(
            props,
            Children.toArray(props.children).some((child) => isValidElement(child) && child.type === MockPendingPlot),
        );
        useEffect(() => {
            mockMountChart(graphKey);
        }, [graphKey]);
        return <MockText>Chart</MockText>;
    }
    return {__esModule: true, default: Object.assign(MockChartWidget, {Controls: () => null, PendingPlot: MockPendingPlot})};
});
jest.mock('@pages/Insights/controls/InsightsPageControls', () => (props: InsightsPageControlsProps) => {
    mockPageControlsProps = props;
    mockExportDisabledStates.push(props.isExportDisabled);
    return <MockText>Page controls</MockText>;
});
jest.mock('@pages/Insights/controls/InsightsFlatNavControls', () => () => <MockText>Flat nav controls</MockText>);
jest.mock('@pages/Insights/controls/InsightsMobileControls', () => () => <MockText>Mobile controls</MockText>);
jest.mock('@pages/Insights/useShouldUseInsightsChipControls', () => ({__esModule: true, default: () => mockShouldUseChipControls}));
jest.mock('@pages/Insights/InsightsTabSelector', () => () => <MockText>Dashboard tabs</MockText>);
jest.mock('@pages/Insights/ai/InsightsAICardRow', () => () => <MockText>AI row</MockText>);
jest.mock('@pages/Insights/states/InsightsEmptyState', () => () => <MockText>No chart data</MockText>);
jest.mock('@pages/Insights/states/InsightsUpsellState', () => () => <MockText>Upgrade</MockText>);
jest.mock('@pages/Insights/useInsightsFilters', () => ({__esModule: true, default: () => ({filters: {policyIDs: [], date: {preset: 'this-month'}}})}));
jest.mock('@pages/Insights/useInsightsExport', () => () => ({captureContext: {isCapturing: false}}));

const DASHBOARDS = [CONST.INSIGHTS.DASHBOARD.SPEND, CONST.INSIGHTS.DASHBOARD.EFFICIENCY, CONST.INSIGHTS.DASHBOARD.COMPLIANCE];

function getDashboard(dashboardID: ValueOf<typeof CONST.INSIGHTS.DASHBOARD> = CONST.INSIGHTS.DASHBOARD.SPEND) {
    return (
        <PortalProvider>
            <InsightsDashboard
                dashboardID={dashboardID}
                accessibleDashboards={DASHBOARDS}
            />
        </PortalProvider>
    );
}

function mockLayout(isInLandscapeMode: boolean, shouldUseNarrowLayout = true) {
    jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(createMock<ReturnType<typeof useResponsiveLayoutModule.default>>({shouldUseNarrowLayout, isInLandscapeMode}));
}

function expectHeaderPlacement(shouldScroll: boolean) {
    const scrollView = screen.UNSAFE_getByType(ScrollView);
    expect(screen.getAllByText('Insights header')).toHaveLength(1);
    expect(within(scrollView).queryByText('Insights header')).toBeNull();
    for (const label of ['Dashboard tabs', 'Page controls']) {
        expect(screen.getAllByText(label)).toHaveLength(1);
        if (shouldScroll) {
            expect(within(scrollView).getByText(label)).toBeOnTheScreen();
        } else {
            expect(within(scrollView).queryByText(label)).toBeNull();
        }
    }
}

describe('Insights dashboard header layout', () => {
    afterEach(() => jest.restoreAllMocks());

    it.each([dashboardState.INSIGHTS_DASHBOARD_STATE.READY, dashboardState.INSIGHTS_DASHBOARD_STATE.EMPTY, dashboardState.INSIGHTS_DASHBOARD_STATE.UPSELL])(
        'scrolls only dashboard controls in the %s state in both phone orientations',
        (state) => {
            // Given a phone in portrait, where tabs and filters must not reduce chart space
            mockLayout(false);
            jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(state);
            const {rerender} = render(getDashboard());
            expectHeaderPlacement(true);

            // When the phone rotates to landscape
            mockLayout(true);
            rerender(getDashboard());

            // Then tabs and filters free vertical space without hiding the main navigation
            expectHeaderPlacement(true);

            // When the phone returns to portrait
            mockLayout(false);
            rerender(getDashboard());

            // Then only the main navigation remains fixed, just as in landscape
            expectHeaderPlacement(true);
        },
    );

    it.each([false, true])('keeps the header and controls fixed on a wide layout with landscape=%s', (isInLandscapeMode) => {
        // Given a wide dashboard, which must not gain the phone-only scroll-away treatment
        mockLayout(isInLandscapeMode, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);

        // When the dashboard renders
        render(getDashboard());

        // Then its header stays outside the chart scroller
        expectHeaderPlacement(false);
    });
});

describe('Insights dashboard scroll position', () => {
    let scrollTo: jest.Mock;
    let scrollView: ReturnType<typeof screen.UNSAFE_getByType>;
    let rerender: ReturnType<typeof render>['rerender'];

    beforeEach(() => {
        // Given a mounted Spend dashboard whose scroller the user may already have scrolled
        mockLayout(false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        ({rerender} = render(getDashboard(CONST.INSIGHTS.DASHBOARD.SPEND)));
        scrollTo = jest.fn();
        scrollView = screen.UNSAFE_getByType(ScrollView);
        // The test renderer exposes no native scroller, so the instance method is replaced to observe the reset
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        scrollView.instance.scrollTo = scrollTo;
    });

    afterEach(() => jest.restoreAllMocks());

    it('resets the scroll position to the top when the dashboard changes', () => {
        // Given the mounted Spend dashboard from the setup
        // When the user switches to Efficiency without the dashboard remounting
        rerender(getDashboard(CONST.INSIGHTS.DASHBOARD.EFFICIENCY));

        // Then the same scroller jumps back to the top without animation
        expect(screen.UNSAFE_getByType(ScrollView)).toBe(scrollView);
        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(scrollTo).toHaveBeenCalledWith({y: 0, animated: false});
    });

    it('keeps the scroll position when the dashboard rerenders with the same ID', () => {
        // Given the mounted Spend dashboard from the setup
        // When it rerenders with the same dashboard ID
        rerender(getDashboard(CONST.INSIGHTS.DASHBOARD.SPEND));

        // Then the scroll position is not reset
        expect(scrollTo).not.toHaveBeenCalled();
    });
});

describe('Insights dashboard row transitions', () => {
    let insights: AIInsight[] | undefined;

    beforeEach(() => {
        insights = undefined;
        mockLayout(false, false);
        jest.spyOn(Accessibility, 'useReducedMotion').mockReturnValue(false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        jest.spyOn(dashboardState, 'shouldShowAIRow').mockReturnValue(true);
        jest.spyOn(useShownAIInsightsModule, 'default').mockImplementation(() => createMock<ReturnType<typeof useShownAIInsightsModule.default>>({insights}));
        mockLayoutTransitions.length = 0;
    });

    afterEach(() => jest.restoreAllMocks());

    it('does not animate row height when switching dashboards with different AI content', () => {
        // Given a dashboard with a loading AI row
        const {rerender} = render(getDashboard());
        expect(screen.getByText('AI row')).toBeOnTheScreen();
        mockLayoutTransitions.length = 0;

        // When another dashboard has no AI cards to show
        insights = [];
        rerender(getDashboard(CONST.INSIGHTS.DASHBOARD.EFFICIENCY));

        // Then neither the tab switch nor the deferred chart render stretches the row
        expect(screen.queryByText('AI row')).toBeNull();
        expect(mockLayoutTransitions.length).toBeGreaterThan(0);
        expect(mockLayoutTransitions.every((transition) => transition === undefined)).toBe(true);
    });

    it('does not animate row height when filters change with the AI content', () => {
        // Given a dashboard with a loading AI row for the current filters
        let filters = DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND];
        jest.spyOn(useInsightsFiltersModule, 'default').mockImplementation(() => createMock<ReturnType<typeof useInsightsFiltersModule.default>>({filters}));
        const {rerender} = render(getDashboard());
        mockLayoutTransitions.length = 0;

        // When a new workspace selection has no AI cards
        filters = {...filters, policyIDs: ['1']};
        insights = [];
        rerender(getDashboard());

        // Then a new load does not animate the surrounding chart layout
        expect(mockLayoutTransitions.length).toBeGreaterThan(0);
        expect(mockLayoutTransitions.every((transition) => transition === undefined)).toBe(true);
    });

    it.each([false, true])('animates AI-row updates within the same load only when reduced motion is disabled (reduced motion: %s)', (isReducedMotionEnabled) => {
        // Given a dashboard waiting for AI content without changing tabs or filters
        jest.spyOn(Accessibility, 'useReducedMotion').mockReturnValue(isReducedMotionEnabled);
        const {rerender} = render(getDashboard());
        mockLayoutTransitions.length = 0;

        // When the AI response arrives with no cards and the row disappears
        insights = [];
        rerender(getDashboard());

        // Then the charts move into place only if the user allows motion
        expect(screen.queryByText('AI row')).toBeNull();
        expect(mockLayoutTransitions.length).toBeGreaterThan(0);
        expect(mockLayoutTransitions.some((transition) => transition !== undefined)).toBe(!isReducedMotionEnabled);
    });

    it('does not animate unchanged AI content when the layout resizes', () => {
        // Given a dashboard whose AI row has not changed
        const {rerender} = render(getDashboard());
        mockLayoutTransitions.length = 0;

        // When the dashboard switches to its narrow layout
        mockLayout(false);
        rerender(getDashboard());

        // Then resizing does not animate the same cards
        expect(mockLayoutTransitions.length).toBeGreaterThan(0);
        expect(mockLayoutTransitions.every((transition) => transition === undefined)).toBe(true);
    });
});

describe('Insights dashboard in the flat navigation layout', () => {
    beforeEach(() => {
        mockShouldUseFlatNavigationBar = true;
        mockLayout(false, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
    });

    afterEach(() => {
        mockShouldUseFlatNavigationBar = false;
        jest.restoreAllMocks();
    });

    it('replaces the dashboard tabs and the right-hand controls with the Reports-style row', () => {
        // Given a wide page with the flat bar, which lists the dashboards itself
        // When the dashboard renders
        render(getDashboard());

        // Then the page carries no tabs and shows the new controls instead of the old ones
        expect(screen.queryByText('Dashboard tabs')).toBeNull();
        expect(screen.queryByText('Page controls')).toBeNull();
        expect(screen.getByText('Flat nav controls')).toBeOnTheScreen();
    });

    it('titles the page with the name of the dashboard', () => {
        // Given the flat bar on Spend
        // When the dashboard renders
        render(getDashboard());

        // Then the title is the dashboard's name, not "Insights"
        expect(mockTopBarLabel).toBe('common.spend');
    });

    it.each([dashboardState.INSIGHTS_DASHBOARD_STATE.LOADING, dashboardState.INSIGHTS_DASHBOARD_STATE.NO_EXPENSES])('hides the controls in the %s state like the old ones', (state) => {
        // Given a dashboard with nothing to filter yet
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(state);

        // When the dashboard renders
        render(getDashboard());

        // Then no controls show, as before
        expect(screen.queryByText('Flat nav controls')).toBeNull();
    });

    it('keeps the tabs and the old controls without the flat bar', () => {
        // Given a wide page where the flat bar is off, so nothing else lists the dashboards
        mockShouldUseFlatNavigationBar = false;

        // When the dashboard renders
        render(getDashboard());

        // Then the page keeps today's tabs, controls and title
        expect(screen.getByText('Dashboard tabs')).toBeOnTheScreen();
        expect(screen.getByText('Page controls')).toBeOnTheScreen();
        expect(screen.queryByText('Flat nav controls')).toBeNull();
        expect(mockTopBarLabel).toBe('common.insights');
    });
});

describe('Insights dashboard with the mobile layout', () => {
    beforeEach(() => {
        mockShouldUseChipControls = true;
        mockLayout(false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
    });

    afterEach(() => {
        mockShouldUseChipControls = false;
        jest.restoreAllMocks();
    });

    it('keeps the title and the tabs, and swaps the dropdown row for the chips row', () => {
        // Given a phone with the flat navigation, where the dashboards stay as tabs for discoverability
        // When the dashboard renders
        render(getDashboard());

        // Then the title and the tabs stay as they were, and the chips row replaces the dropdowns
        expect(screen.getByText('Insights header')).toBeOnTheScreen();
        expect(mockTopBarLabel).toBe('common.insights');
        expect(screen.getByText('Dashboard tabs')).toBeOnTheScreen();
        expect(screen.getByText('Mobile controls')).toBeOnTheScreen();
        expect(screen.queryByText('Page controls')).toBeNull();
    });

    it.each([dashboardState.INSIGHTS_DASHBOARD_STATE.LOADING, dashboardState.INSIGHTS_DASHBOARD_STATE.NO_EXPENSES])('hides only the chips in the %s state', (state) => {
        // Given a dashboard with nothing to filter yet
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(state);

        // When the dashboard renders
        render(getDashboard());

        // Then the chips are hidden like the old controls were, while the tabs can still switch dashboards
        expect(screen.queryByText('Mobile controls')).toBeNull();
        expect(screen.getByText('Dashboard tabs')).toBeOnTheScreen();
    });
});

describe('Insights Spend headline cache', () => {
    afterEach(() => {
        jest.restoreAllMocks();
        mockOnyxValues = () => undefined;
    });

    it('refreshes the headline once when Search replaces its snapshot', () => {
        // Given an open Spend dashboard with a stamped headline snapshot
        const dashboardID = CONST.INSIGHTS.DASHBOARD.SPEND;
        const filters = {...DEFAULT_INSIGHTS_FILTERS[dashboardID], groupCurrency: CONST.CURRENCY.USD};
        const query = buildInsightsJsonQuery(dashboardID, filters, []);
        const snapshotHash = String(query?.headlineChart.queryJSON?.hash);
        let snapshot = createMock<SearchResults>({insightsResponseID: 'spend-response', data: {}});
        mockLayout(false);
        jest.spyOn(useIsTabVisibleModule, 'default').mockReturnValue(true);
        jest.spyOn(useInsightsFiltersModule, 'default').mockReturnValue(createMock<ReturnType<typeof useInsightsFiltersModule.default>>({filters}));
        mockOnyxValues = (key) => (key === ONYXKEYS.COLLECTION.POLICY ? {} : undefined);
        jest.spyOn(useMultipleSnapshotsModule, 'default').mockImplementation(() => ({[snapshotHash]: snapshot}));
        const getInsights = jest.spyOn(insightsActions, 'getInsights').mockReturnValue(undefined);
        const {rerender} = render(getDashboard());
        expect(getInsights).toHaveBeenCalledTimes(1);
        getInsights.mockClear();

        // When Search replaces the rows without an Insights response ID
        snapshot = {...snapshot, insightsResponseID: undefined};
        rerender(getDashboard());
        rerender(getDashboard());

        // Then Insights requests a matching summary without refreshing again on render
        expect(getInsights).toHaveBeenCalledTimes(1);
    });

    it.each([false, true])('switches back offline after level two refreshes (legacy level one: %s)', (isLegacy) => {
        // Given level one was cached before level two loaded a higher Spend total
        const dashboardID = CONST.INSIGHTS.DASHBOARD.SPEND;
        const levelOneFilters = {...DEFAULT_INSIGHTS_FILTERS[dashboardID], tagLevel: 1, groupCurrency: CONST.CURRENCY.USD};
        const levelTwoFilters = {...levelOneFilters, tagLevel: 2};
        const levelOne = buildInsightsJsonQuery(dashboardID, levelOneFilters, []);
        const levelTwo = buildInsightsJsonQuery(dashboardID, levelTwoFilters, []);
        const snapshotHash = levelTwo?.headlineChart.queryJSON?.hash;
        const previousPeriodSnapshotHash = levelTwo?.headlineChart.previousPeriodQueryJSON?.hash;
        const levelTwoResponseID = 'level-two';
        const levelOneSummary = {current: {total: 10000, expenseCount: 2}};
        const levelTwoSummary = {current: {total: 20000, expenseCount: 3}, previous: {total: 30000, expenseCount: 4}};
        const graphs = {
            [`${ONYXKEYS.COLLECTION.INSIGHTS}${dashboardID}_${levelOne?.hash}`]: {
                inputQuery: 'tagLevel:1',
                insightsResponseID: isLegacy ? undefined : 'level-one',
                graphs: {[CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME]: {snapshotHash, headlineSummary: levelOneSummary}},
            },
            [`${ONYXKEYS.COLLECTION.INSIGHTS}${dashboardID}_${levelTwo?.hash}`]: {
                inputQuery: 'tagLevel:2',
                insightsResponseID: levelTwoResponseID,
                graphs: {[CONST.INSIGHTS.GRAPH.SPEND_OVER_TIME]: {snapshotHash, previousPeriodSnapshotHash, headlineSummary: levelTwoSummary}},
            },
        } satisfies Record<string, InsightsDashboardRecord>;
        const monthGroup = `${CONST.SEARCH.GROUP_PREFIX}january` as const;
        const snapshot = createMock<SearchResults>({
            insightsResponseID: levelTwoResponseID,
            search: {hash: snapshotHash, type: CONST.SEARCH.DATA_TYPES.EXPENSE, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED},
            data: {[monthGroup]: {total: 20000, count: 3}},
        });
        const previousPeriodSnapshot = createMock<SearchResults>({insightsResponseID: levelTwoResponseID});
        const snapshots = {[String(snapshotHash)]: snapshot, [String(previousPeriodSnapshotHash)]: previousPeriodSnapshot};
        let filters = levelTwoFilters;
        mockLayout(false);
        jest.spyOn(useNetworkModule, 'default').mockReturnValue(createMock<ReturnType<typeof useNetworkModule.default>>({isOffline: true}));
        jest.spyOn(useInsightsFiltersModule, 'default').mockImplementation(() => createMock<ReturnType<typeof useInsightsFiltersModule.default>>({filters}));
        mockOnyxValues = (key) => (key === ONYXKEYS.COLLECTION.POLICY ? {} : graphs[key]);
        jest.spyOn(useMultipleSnapshotsModule, 'default').mockImplementation((hashes) =>
            Object.fromEntries(hashes.filter((hash) => hash in snapshots).map((hash) => [hash, snapshots[hash]])),
        );
        const renderChart = jest.spyOn(chartWidgetModule, 'default');
        const {rerender} = render(getDashboard());
        const getHeadline = () => renderChart.mock.calls.findLast(([props]) => props.isHeadline)?.[0];
        expect(getHeadline()?.snapshot).toBe(snapshot);
        expect(getHeadline()?.headlineSummary).toEqual(levelTwoSummary);

        // When the user switches back to level one offline
        filters = levelOneFilters;
        rerender(getDashboard());

        // Then the shared chart stays visible without level one's stale summary
        expect(getHeadline()?.snapshot).toBe(snapshot);
        expect(getHeadline()?.headlineSummary).toBeUndefined();

        // When only the previous-period rows no longer match
        filters = levelTwoFilters;
        snapshots[String(previousPeriodSnapshotHash)] = {...previousPeriodSnapshot, insightsResponseID: 'earlier-response'};
        rerender(getDashboard());

        // Then the current total remains without a comparison against those rows
        expect(getHeadline()?.headlineSummary).toEqual({current: levelTwoSummary.current});
    });
});

describe('Insights dashboard chart build', () => {
    const expenseGroup = `${CONST.SEARCH.GROUP_PREFIX}january` as const;
    const cachedSnapshot = createMock<SearchResults>({data: {[expenseGroup]: {total: 20000, count: 3}}});

    function mockChartSnapshot(snapshot: SearchResults) {
        mockOnyxValues = (key) => (key === ONYXKEYS.COLLECTION.POLICY ? {} : undefined);
        jest.spyOn(useMultipleSnapshotsModule, 'default').mockImplementation((hashes) => Object.fromEntries(hashes.map((hash) => [hash, snapshot])));
    }

    beforeEach(() => {
        mockRenderChart.mockClear();
        mockMountChart.mockClear();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        mockOnyxValues = () => undefined;
        mockPageControlsProps = undefined;
    });

    it('renders a newly opened dashboard with pending charts first, and builds them in a later render', () => {
        // Given an open Spend dashboard whose charts are built
        mockLayout(false, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        mockChartSnapshot(cachedSnapshot);
        const {rerender} = render(getDashboard());
        const getPendingStates = (dashboardID: ValueOf<typeof CONST.INSIGHTS.DASHBOARD>) =>
            mockRenderChart.mock.calls.filter(([props]) => props.isHeadline && props.dashboardID === dashboardID).map(([, isPending]) => isPending);
        expect(getPendingStates(CONST.INSIGHTS.DASHBOARD.SPEND)).toEqual([true, false]);

        // When the user switches to Efficiency
        rerender(getDashboard(CONST.INSIGHTS.DASHBOARD.EFFICIENCY));

        // Then its charts wait for a second render, so the tab changes before they are built
        expect(getPendingStates(CONST.INSIGHTS.DASHBOARD.EFFICIENCY)).toEqual([true, false]);
    });

    it('defers the charts again when the user goes back to a dashboard before the other one builds its charts', () => {
        // Given an open Spend dashboard whose charts are built, in a wrapper that goes back to Spend as soon as Efficiency shows.
        // Its layout effect runs before React starts the deferred render, like a second tap that comes before Efficiency's charts are built.
        mockLayout(false, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        mockChartSnapshot(cachedSnapshot);
        function QuickSwitchDashboard({dashboardID}: {dashboardID: ValueOf<typeof CONST.INSIGHTS.DASHBOARD>}) {
            const [hasGoneBack, setHasGoneBack] = useState(false);
            useLayoutEffect(() => {
                if (dashboardID !== CONST.INSIGHTS.DASHBOARD.EFFICIENCY) {
                    return;
                }
                setHasGoneBack(true);
            }, [dashboardID]);
            return getDashboard(hasGoneBack ? CONST.INSIGHTS.DASHBOARD.SPEND : dashboardID);
        }
        const {rerender} = render(<QuickSwitchDashboard dashboardID={CONST.INSIGHTS.DASHBOARD.SPEND} />);
        mockRenderChart.mockClear();

        // When the user switches to Efficiency and straight back to Spend
        rerender(<QuickSwitchDashboard dashboardID={CONST.INSIGHTS.DASHBOARD.EFFICIENCY} />);

        // Then Spend's charts wait for a second render, because its cards were removed and building them all at once would hold up the tab
        const headlineRenders = mockRenderChart.mock.calls.filter(([props]) => props.isHeadline).map(([props, isPending]) => [props.dashboardID, isPending]);
        expect(headlineRenders).toEqual([
            [CONST.INSIGHTS.DASHBOARD.EFFICIENCY, true],
            [CONST.INSIGHTS.DASHBOARD.SPEND, true],
            [CONST.INSIGHTS.DASHBOARD.SPEND, false],
        ]);
    });

    it('shows a chart with no cached expenses right away', () => {
        // Given a cached result with no expenses
        mockLayout(false, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        const emptySnapshot = createMock<SearchResults>({data: {}});
        mockChartSnapshot(emptySnapshot);

        // When the dashboard opens
        render(getDashboard());

        // Then its card has no pending plot on the first render, so the user sees the empty state instead of a blank plot
        expect(mockRenderChart.mock.calls.find(([props]) => props.isHeadline)).toEqual([expect.objectContaining({snapshot: emptySnapshot}), false]);
    });

    it('keeps the same cards when their charts are built', () => {
        // Given cached expenses, so every card first shows without its chart
        mockLayout(false, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        mockChartSnapshot(cachedSnapshot);

        // When the dashboard opens and then builds its charts
        render(getDashboard());
        expect(new Set(mockRenderChart.mock.calls.map(([, isPending]) => isPending))).toEqual(new Set([true, false]));

        // Then each card mounted once, because a new card would close a menu the user opened in it and replay its fade
        const mountedCharts = mockMountChart.mock.calls.map(([graphKey]) => graphKey);
        expect(mountedCharts.length).toBeGreaterThan(0);
        expect(new Set(mountedCharts).size).toBe(mountedCharts.length);
    });

    it('keeps the export disabled until the charts are built', () => {
        // Given a Spend dashboard with everything loaded, so only the deferred build can hold the export back
        mockLayout(false, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        mockExportDisabledStates.length = 0;

        // When the user opens it
        render(getDashboard());

        // Then the export starts disabled and is enabled after the build, because pending charts would export as blank plots
        expect(mockExportDisabledStates.at(0)).toBe(true);
        expect(mockExportDisabledStates.at(-1)).toBe(false);
    });
});

describe('Insights dashboard content load span', () => {
    afterEach(() => {
        jest.restoreAllMocks();
        mockOnyxValues = () => undefined;
        mockPageControlsProps = undefined;
    });

    it('starts a span when a filter picked while the charts load needs a new request', () => {
        // Given a Spend dashboard whose controls show while its charts are still loading, so the selection is checked against the query of the load still running
        const filters = {...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], groupCurrency: CONST.CURRENCY.USD};
        const setFilters = jest.fn();
        mockLayout(false, false);
        jest.spyOn(dashboardState, 'getDashboardState').mockReturnValue(dashboardState.INSIGHTS_DASHBOARD_STATE.READY);
        jest.spyOn(useInsightsFiltersModule, 'default').mockReturnValue(createMock<ReturnType<typeof useInsightsFiltersModule.default>>({filters, setFilters}));
        jest.spyOn(insightsActions, 'getInsights').mockReturnValue(undefined);
        const startSpan = jest.spyOn(insightsDashboardSpans, 'startInsightsDashboardContentLoadSpan').mockReturnValue(undefined);
        mockOnyxValues = (key) => (key === ONYXKEYS.COLLECTION.POLICY ? {} : undefined);
        render(getDashboard());

        // When the user narrows the dashboard to one workspace, which changes the query
        act(() => mockPageControlsProps?.onChange({policyIDs: ['1']}));

        // Then a span starts for the new request, and the filter is saved
        expect(startSpan).toHaveBeenCalledTimes(1);
        expect(setFilters).toHaveBeenCalledWith({policyIDs: ['1']});
    });
});
