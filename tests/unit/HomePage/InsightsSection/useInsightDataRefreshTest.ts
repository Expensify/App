/**
 * Contracts asserted:
 *   - the Insights chart fetches once when Home is the active tab
 *   - closing an RHP over Home does not refetch it
 *   - expense changes do not refetch it, including after closing an RHP
 *   - returning to Home, changing charts or the Spend dashboard filters, and reconnecting still refetch it
 *   - joining a workspace or a date range moving at midnight fetches it again
 */
import {act, renderHook} from '@testing-library/react-native';

import useIsTabFocused from '@hooks/useIsTabFocused';
import useNetwork from '@hooks/useNetwork';
import useRootNavigationState from '@hooks/useRootNavigationState';

import {getInsights} from '@libs/actions/Insights';
import {getPreInsertedOriginalTabRoute} from '@libs/Navigation/AppNavigator/createRootStackNavigator/GetStateForActionHandlers';

import useInsightData from '@pages/home/InsightsSection/useInsightData';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

import {useIsFocused} from '@react-navigation/native';

const {headlineChart, supportingCharts} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];

const filters: InsightsFilters = {...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], groupCurrency: CONST.CURRENCY.USD};

// Module mocks

let mockRootState: NavigationState | undefined;
const mockStateListeners = new Set<() => void>();
jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        isReady: () => true,
        getRootState: () => mockRootState,
        addListener: (_event: string, listener: () => void) => {
            mockStateListeners.add(listener);
            return () => mockStateListeners.delete(listener);
        },
    },
}));

jest.mock('@libs/Navigation/AppNavigator/createRootStackNavigator/GetStateForActionHandlers', () => ({
    getPreInsertedOriginalTabRoute: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
    useIsFocused: jest.fn(() => true),
    createNavigationContainerRef: () => ({}),
}));

// Mandatory: the real hook reads the root navigation state, which is never ready under Jest, so it
// would report "not focused" and the search would silently never fire.
jest.mock('@hooks/useIsTabFocused', () => ({
    __esModule: true,
    default: jest.fn(() => true),
}));

// The real hook needs a ready navigation ref. Jest treats every layout as narrow, where tab visibility ignores the root state.
jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

jest.mock('@libs/actions/Insights', () => ({
    getInsights: jest.fn(),
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: jest.fn(() => ({isOffline: false})),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: 1, login: 'user@test.com'})),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: jest.fn(() => ({translate: (key: string) => key, localeCompare: () => 0, formatPhoneNumber: (value: string) => value, dateFnsLocale: undefined})),
}));

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: jest.fn(() => ({convertToDisplayString: (value: number) => String(value)})),
}));

const onyxData: Record<string, unknown> = {};

let mockSpendDataSignature = {expenses: 0, cardExpenses: 0};
jest.mock('@hooks/useSpendDataSignature', () => jest.fn(() => mockSpendDataSignature));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn((key: string, options?: {selector?: (value: unknown) => unknown}) => [options?.selector ? options.selector(onyxData[key]) : onyxData[key]]),
}));

const mockedGetInsights = jest.mocked(getInsights);
const mockedUseIsFocused = jest.mocked(useIsFocused);
const mockedUseIsTabFocused = jest.mocked(useIsTabFocused);
const mockedUseNetwork = jest.mocked(useNetwork);
const mockedUseRootNavigationState = jest.mocked(useRootNavigationState);
const mockedGetPreInsertedOriginalTabRoute = jest.mocked(getPreInsertedOriginalTabRoute);

function buildHomeNavigationState(isSearchSelected = false, hasRHP = false): NavigationState {
    return {
        key: 'root',
        type: 'stack',
        stale: false,
        index: hasRHP ? 1 : 0,
        routeNames: [NAVIGATORS.TAB_NAVIGATOR, NAVIGATORS.RIGHT_MODAL_NAVIGATOR],
        routes: [
            {
                key: 'tabs',
                name: NAVIGATORS.TAB_NAVIGATOR,
                state: {
                    key: 'tab-state',
                    type: 'tab',
                    stale: false,
                    index: isSearchSelected ? 1 : 0,
                    routeNames: [SCREENS.HOME, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR],
                    routes: [
                        {key: 'home', name: SCREENS.HOME},
                        {key: 'search', name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR},
                    ],
                },
            },
            ...(hasRHP ? [{key: 'rhp', name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR}] : []),
        ],
    };
}

function publishNavigationState(state: NavigationState) {
    act(() => {
        mockRootState = state;
        for (const listener of mockStateListeners) {
            listener();
        }
    });
}

function enableRealTabFocus() {
    mockedUseIsTabFocused.mockImplementation(jest.requireActual<{default: typeof useIsTabFocused}>('@hooks/useIsTabFocused').default);
    mockedUseRootNavigationState.mockImplementation(jest.requireActual<{default: typeof useRootNavigationState}>('@hooks/useRootNavigationState').default);
    mockRootState = buildHomeNavigationState();
}

beforeEach(() => {
    for (const key of Object.keys(onyxData)) {
        delete onyxData[key];
    }
    mockSpendDataSignature = {expenses: 0, cardExpenses: 0};
    mockedGetInsights.mockClear();
    mockedUseIsFocused.mockReturnValue(true);
    mockedUseIsTabFocused.mockReset().mockReturnValue(true);
    mockedUseRootNavigationState.mockReset().mockReturnValue(false);
    mockedGetPreInsertedOriginalTabRoute.mockReturnValue(undefined);
    mockStateListeners.clear();
    mockedUseNetwork.mockReturnValue({isOffline: false});
});

describe('useInsightData refresh gating', () => {
    it('fetches once when Home is the active tab', () => {
        // Given the Home tab is active and visible

        // When the chart hook mounts
        renderHook(() => useInsightData(headlineChart, filters));

        // Then it requests the dashboard once
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
    });

    it('does not refetch when an RHP opens and closes over Home', () => {
        // Given the chart has already fetched
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);

        // When an RHP is pushed over Home and popped again
        mockedUseIsFocused.mockReturnValue(false);
        rerender(undefined);
        mockedUseIsFocused.mockReturnValue(true);
        rerender(undefined);

        // Then nothing is refetched, since nothing changed
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
    });

    it.each([false, true])('does not refetch after cancelling a speculative tab switch (expense update: %s)', (hasExpenseUpdate) => {
        // Given a loaded chart using the real focus hook and navigation-state subscription
        enableRealTabFocus();
        const originalTabRoute = mockRootState?.routes.at(0);
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));
        mockedUseIsFocused.mockReturnValue(false);
        rerender(undefined);
        publishNavigationState(buildHomeNavigationState(false, true));
        mockedGetPreInsertedOriginalTabRoute.mockReturnValue(originalTabRoute);
        publishNavigationState(buildHomeNavigationState(true, true));

        // When an optional expense update arrives, then cancellation restores Home before closing the RHP
        if (hasExpenseUpdate) {
            mockSpendDataSignature = {expenses: 1, cardExpenses: 0};
            rerender(undefined);
        }
        mockedGetPreInsertedOriginalTabRoute.mockReturnValue(undefined);
        publishNavigationState(buildHomeNavigationState(false, true));
        mockedUseIsFocused.mockReturnValue(true);
        publishNavigationState(buildHomeNavigationState());
        rerender(undefined);

        // Then neither the pre-insertion nor cancellation is treated as a tab arrival
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
    });

    it('refreshes on returning Home after a speculative destination is committed', () => {
        // Given Search is pre-inserted under an RHP while Home remains logically focused
        enableRealTabFocus();
        const originalTabRoute = mockRootState?.routes.at(0);
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));
        mockedUseIsFocused.mockReturnValue(false);
        rerender(undefined);
        publishNavigationState(buildHomeNavigationState(false, true));
        mockedGetPreInsertedOriginalTabRoute.mockReturnValue(originalTabRoute);
        publishNavigationState(buildHomeNavigationState(true, true));

        // When submission commits Search and the user later switches back to Home
        mockedGetPreInsertedOriginalTabRoute.mockReturnValue(undefined);
        publishNavigationState(buildHomeNavigationState(true));
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
        mockedUseIsFocused.mockReturnValue(true);
        publishNavigationState(buildHomeNavigationState());

        // Then the genuine tab return still fetches fresh chart data
        expect(mockedGetInsights).toHaveBeenCalledTimes(2);
    });

    it('does not refetch when expenses are added, edited, or deleted', () => {
        // Given the chart has already fetched
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));

        // When successive expense updates move the spend signature without changing the query
        for (const expenses of [1, 2, 3]) {
            mockSpendDataSignature = {expenses, cardExpenses: 0};
            rerender(undefined);
        }

        // Then the chart keeps its snapshot instead of live-updating
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
    });

    it('does not queue an expense-driven refresh behind an RHP', () => {
        // Given an RHP covers Home after the chart has loaded
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));
        mockedUseIsFocused.mockReturnValue(false);
        rerender(undefined);

        // When expenses change behind the RHP and it is then closed
        for (const expenses of [1, 2, 3]) {
            mockSpendDataSignature = {expenses, cardExpenses: 0};
            rerender(undefined);
        }
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
        mockedUseIsFocused.mockReturnValue(true);
        rerender(undefined);

        // Then closing the RHP does not replay an expense-driven request
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
    });

    it('fetches again when returning to the Home tab', () => {
        // Given the chart loaded before navigating to another tab
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));
        mockedUseIsTabFocused.mockReturnValue(false);
        mockedUseIsFocused.mockReturnValue(false);
        rerender(undefined);
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);

        // When Home becomes the active, visible tab again
        mockedUseIsTabFocused.mockReturnValue(true);
        mockedUseIsFocused.mockReturnValue(true);
        rerender(undefined);

        // Then the chart gets fresh data even though its query is unchanged
        expect(mockedGetInsights).toHaveBeenCalledTimes(2);
    });

    it('fetches the newly selected chart', () => {
        // Given the chart has already loaded
        const {rerender} = renderHook((chart: typeof headlineChart) => useInsightData(chart, filters), {initialProps: headlineChart});

        // When the user picks another chart in the title dropdown
        rerender(supportingCharts.at(0) ?? headlineChart);

        // Then Home requests that chart, since each request asks only for the chart on screen
        expect(mockedGetInsights).toHaveBeenCalledTimes(2);
    });

    it('fetches again when the Spend dashboard filters change', () => {
        // Given the chart has already loaded
        const {rerender} = renderHook((dashboardFilters: InsightsFilters) => useInsightData(headlineChart, dashboardFilters), {initialProps: filters});

        // When the Date filter changes on the Insights page
        rerender({...filters, date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_MONTH}});

        // Then Home requests the new date range under its own dashboard entry
        expect(mockedGetInsights).toHaveBeenCalledTimes(2);
        expect(mockedGetInsights).toHaveBeenLastCalledWith(
            CONST.INSIGHTS.DASHBOARD.SPEND,
            expect.any(Number),
            expect.any(String),
            expect.any(Array),
            CONST.SEARCH.DATA_TYPES.EXPENSE,
            expect.any(String),
            expect.any(String),
            {isHome: true},
        );
    });

    it('fetches again when the date range moves at midnight', () => {
        // Given the chart for This month loaded just before midnight on the month's last day
        jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate']});
        jest.setSystemTime(new Date(2026, 0, 31, 23, 59));
        const thisMonthFilters: InsightsFilters = {...filters, date: {preset: CONST.SEARCH.DATE_PRESETS.THIS_MONTH}};
        const {rerender} = renderHook((dashboardFilters: InsightsFilters) => useInsightData(headlineChart, dashboardFilters), {initialProps: thisMonthFilters});

        // When Home renders again after midnight with the same filters
        jest.setSystemTime(new Date(2026, 1, 1, 0, 1));
        rerender({...thisMonthFilters});

        // Then Home requests the new month's snapshots, even though its dashboard hash stays the same
        expect(mockedGetInsights).toHaveBeenCalledTimes(2);
        jest.useRealTimers();
    });

    it('does not refetch for equivalent filters', () => {
        // Given the chart has already loaded
        const {rerender} = renderHook((dashboardFilters: InsightsFilters) => useInsightData(headlineChart, dashboardFilters), {initialProps: filters});

        // When a render rebuilds the filters without changing them
        rerender({...filters});

        // Then object identity alone does not trigger another request
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
    });

    it('fetches again after reconnecting', () => {
        // Given the chart loaded before the connection was lost
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));
        mockedUseNetwork.mockReturnValue({isOffline: true});
        rerender(undefined);
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);

        // When the connection is restored
        mockedUseNetwork.mockReturnValue({isOffline: false});
        rerender(undefined);

        // Then the chart refreshes without needing an expense update
        expect(mockedGetInsights).toHaveBeenCalledTimes(2);
    });

    it('fetches again when the user joins a workspace', () => {
        // Given the chart has already fetched
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));

        // When a workspace arrives, which brings its members' spend into the chart without changing any local expense
        onyxData[ONYXKEYS.COLLECTION.POLICY] = {[`${ONYXKEYS.COLLECTION.POLICY}W1`]: {id: 'W1'}};
        rerender(undefined);

        // Then the chart fetches again so the new spend shows up
        expect(mockedGetInsights).toHaveBeenCalledTimes(2);
    });

    it('does not refetch when a workspace it already knows changes', () => {
        // Given the chart has fetched with one workspace
        onyxData[ONYXKEYS.COLLECTION.POLICY] = {[`${ONYXKEYS.COLLECTION.POLICY}W1`]: {id: 'W1'}};
        const {rerender} = renderHook(() => useInsightData(headlineChart, filters));

        // When that workspace is edited, so the set of workspaces stays the same
        onyxData[ONYXKEYS.COLLECTION.POLICY] = {[`${ONYXKEYS.COLLECTION.POLICY}W1`]: {id: 'W1', name: 'Renamed'}};
        rerender(undefined);

        // Then nothing is refetched, since the chart only cares which workspaces the user is in
        expect(mockedGetInsights).toHaveBeenCalledTimes(1);
    });
});
