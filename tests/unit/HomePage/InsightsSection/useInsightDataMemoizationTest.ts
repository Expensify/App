/**
 * Contracts asserted:
 *   - re-rendering the Home Insights chart with the same inputs doesn't rebuild its query
 *   - changing the filters rebuilds it
 */
import {renderHook} from '@testing-library/react-native';

import useInsightData from '@pages/home/InsightsSection/useInsightData';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import {buildHomeInsightsJsonQuery} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';

const {headlineChart} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];

const filters: InsightsFilters = {...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], groupCurrency: CONST.CURRENCY.USD};

const RERENDER_COUNT = 5;

// Module mocks

jest.mock('@pages/Insights/insightsQueries', () => {
    const actual = jest.requireActual<typeof import('@pages/Insights/insightsQueries')>('@pages/Insights/insightsQueries');
    return {
        ...actual,
        buildHomeInsightsJsonQuery: jest.fn(actual.buildHomeInsightsJsonQuery),
    };
});

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        isReady: () => true,
        getRootState: () => undefined,
        addListener: () => () => {},
    },
}));

jest.mock('@libs/Navigation/AppNavigator/createRootStackNavigator/GetStateForActionHandlers', () => ({
    getPreInsertedOriginalTabRoute: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
    useIsFocused: jest.fn(() => true),
    createNavigationContainerRef: () => ({}),
}));

// The real hook reads the root navigation state, which is never ready under Jest
jest.mock('@hooks/useIsTabFocused', () => ({
    __esModule: true,
    default: jest.fn(() => true),
}));

// The real hook needs a ready navigation ref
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

const mockSelectedOnyxData = new Map<string, unknown>();

// Like the real hook, a selector's result keeps its reference while the data it reads doesn't change
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn((key: string, options?: {selector?: (value: unknown) => unknown}) => {
        if (!mockSelectedOnyxData.has(key)) {
            mockSelectedOnyxData.set(key, options?.selector ? options.selector(undefined) : undefined);
        }
        return [mockSelectedOnyxData.get(key)];
    }),
}));

const mockedBuildHomeInsightsJsonQuery = jest.mocked(buildHomeInsightsJsonQuery);

describe('useInsightData memoization', () => {
    beforeEach(() => {
        mockSelectedOnyxData.clear();
        mockedBuildHomeInsightsJsonQuery.mockClear();
    });

    it('does not rebuild the query when Home re-renders with the same inputs', () => {
        // Given the Home chart rendered once, which builds its query
        const {rerender} = renderHook(({chart, chartFilters}) => useInsightData(chart, chartFilters), {initialProps: {chart: headlineChart, chartFilters: filters}});
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(1);

        // When Home re-renders several times with the same chart and filters, as it does whenever any of its sections updates
        for (let i = 0; i < RERENDER_COUNT; i++) {
            rerender({chart: headlineChart, chartFilters: filters});
        }

        // Then the query isn't built again, because rebuilding it gives the chart a new query and makes it rebuild all of its rows
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(1);
    });

    it('rebuilds the query when the filters change', () => {
        // Given the Home chart rendered once
        const {rerender} = renderHook(({chart, chartFilters}) => useInsightData(chart, chartFilters), {initialProps: {chart: headlineChart, chartFilters: filters}});

        // When the user turns on the comparison with the previous period
        rerender({chart: headlineChart, chartFilters: {...filters, compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}});

        // Then the query is built again, so the chart requests and shows data for the new filters
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(2);
    });
});
