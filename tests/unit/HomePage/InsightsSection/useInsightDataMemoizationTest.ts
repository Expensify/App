/**
 * Contracts asserted:
 *   - re-rendering the Home Insights chart with the same inputs builds neither its query nor its rows again, even for a
 *     year of weekly buckets, which used to push the chart's own query out of the search query cache
 *   - changing the filters builds both again
 *   - Home staying open across midnight builds the query again for the new day
 */
import {act, renderHook} from '@testing-library/react-native';

import {getSections} from '@libs/SearchUIUtils';
import type * as SearchUIUtils from '@libs/SearchUIUtils';

import useInsightData from '@pages/home/InsightsSection/useInsightData';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import {buildHomeInsightsJsonQuery} from '@pages/Insights/insightsQueries';
import type * as InsightsQueries from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import createMock from '../../../utils/createMock';

const {headlineChart} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];

const WEEKLY_FILTERS: InsightsFilters = {
    date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS},
    policyIDs: [],
    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
    groupCurrency: CONST.CURRENCY.USD,
};

/** A year of weeks, the most date buckets a chart can show, and more drill-down queries than the search query cache holds */
const WEEK_COUNT = 54;
const RERENDER_COUNT = 5;
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;
const FIRST_WEEK = Date.UTC(2025, 2, 2);
const MS_PAST_MIDNIGHT = 31 * 1000;

function buildWeeklySnapshot(): SearchResults {
    const groups = Object.fromEntries(
        Array.from({length: WEEK_COUNT}, (_, index) => {
            const week = new Date(FIRST_WEEK + index * MS_PER_WEEK).toISOString().slice(0, 10);
            return [`${CONST.SEARCH.GROUP_PREFIX}${week}`, {week, count: 1, currency: CONST.CURRENCY.USD, total: 100 * (index + 1)}];
        }),
    );
    return createMock<SearchResults>({
        data: {personalDetailsList: {}, ...groups},
        search: {
            count: WEEK_COUNT,
            currency: CONST.CURRENCY.USD,
            hasMoreResults: false,
            hasResults: true,
            offset: 0,
            hash: 0,
            total: 0,
            isLoading: false,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        },
    });
}

// Module mocks

jest.mock('@pages/Insights/insightsQueries', () => {
    const actual = jest.requireActual<typeof InsightsQueries>('@pages/Insights/insightsQueries');
    return {
        ...actual,
        buildHomeInsightsJsonQuery: jest.fn(actual.buildHomeInsightsJsonQuery),
    };
});

jest.mock('@libs/SearchUIUtils', () => {
    const actual = jest.requireActual<typeof SearchUIUtils>('@libs/SearchUIUtils');
    return {
        ...actual,
        getSections: jest.fn(actual.getSections),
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

jest.mock('@hooks/useLocalize', () => {
    const localize = {translate: (key: string) => key, localeCompare: () => 0, formatPhoneNumber: (value: string) => value, dateFnsLocale: undefined};
    return {
        __esModule: true,
        default: jest.fn(() => localize),
    };
});

jest.mock('@hooks/useCurrencyList', () => {
    const actions = {convertToDisplayString: (value: number) => String(value)};
    return {
        useCurrencyListActions: jest.fn(() => actions),
    };
});

const mockWeeklySnapshot = buildWeeklySnapshot();
const mockSnapshotKeyPrefix = ONYXKEYS.COLLECTION.SNAPSHOT;
const mockSelectedOnyxData = new Map<string, unknown>();

// Like the real hook, a value keeps its reference while the data behind it doesn't change. Every snapshot key reads a
// year of weeks, stamped with the hash in its key so the chart reads it as the answer to its query.
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn((key: string, options?: {selector?: (value: unknown) => unknown}) => {
        if (!mockSelectedOnyxData.has(key)) {
            const value = key.startsWith(mockSnapshotKeyPrefix)
                ? {...mockWeeklySnapshot, search: {...mockWeeklySnapshot.search, hash: Number(key.slice(mockSnapshotKeyPrefix.length))}}
                : undefined;
            mockSelectedOnyxData.set(key, options?.selector ? options.selector(value) : value);
        }
        return [mockSelectedOnyxData.get(key)];
    }),
}));

const mockedBuildHomeInsightsJsonQuery = jest.mocked(buildHomeInsightsJsonQuery);
const mockedGetSections = jest.mocked(getSections);

type HookProps = {
    filters: InsightsFilters;
};

function renderInsightData() {
    return renderHook(({filters}: HookProps) => useInsightData(headlineChart, filters), {initialProps: {filters: WEEKLY_FILTERS}});
}

describe('useInsightData memoization', () => {
    beforeEach(() => {
        mockSelectedOnyxData.clear();
        mockedBuildHomeInsightsJsonQuery.mockClear();
        mockedGetSections.mockClear();
    });

    it('builds neither the query nor the rows again when Home re-renders with the same inputs', () => {
        // Given the Home chart rendered once with a year of weekly buckets, which builds its query and its rows
        const {result, rerender} = renderInsightData();
        const rowBuildsOnMount = mockedGetSections.mock.calls.length;
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(1);
        expect(rowBuildsOnMount).toBeGreaterThan(0);
        expect(result.current.data).toHaveLength(WEEK_COUNT);

        // When Home re-renders several times with the same chart and filters, as it does whenever any of its sections updates
        for (let i = 0; i < RERENDER_COUNT; i++) {
            rerender({filters: WEEKLY_FILTERS});
        }

        // Then neither is built again. Rebuilding the query used to parse the chart query again once the rows' drill-down
        // queries had pushed it out of the search query cache, and the new chart query made the chart rebuild every row.
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(1);
        expect(mockedGetSections).toHaveBeenCalledTimes(rowBuildsOnMount);
    });

    it('builds the query and the rows again when the filters change', () => {
        // Given the Home chart rendered once with weekly buckets
        const {rerender} = renderInsightData();
        const rowBuildsOnMount = mockedGetSections.mock.calls.length;

        // When the user groups the Spend dashboard by month instead
        rerender({filters: {...WEEKLY_FILTERS, groupBy: CONST.SEARCH.GROUP_BY.MONTH}});

        // Then the chart gets a new query and builds its rows for it
        expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(2);
        expect(mockedGetSections.mock.calls.length).toBeGreaterThan(rowBuildsOnMount);
    });

    it('builds the query again for the new day when Home stays open across midnight', () => {
        // Given the Home chart rendered half a minute before midnight
        jest.useFakeTimers({now: new Date(2026, 2, 10, 23, 59, 30)});
        try {
            renderInsightData();
            expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(1);
            expect(mockedBuildHomeInsightsJsonQuery.mock.calls.at(0)?.at(3)).toBe('2026-03-10');

            // When the clock passes midnight, with nothing else re-rendering Home
            act(() => {
                jest.advanceTimersByTime(MS_PAST_MIDNIGHT);
            });

            // Then the chart gets a query that ends on the new day, rather than keeping the day Home mounted on
            expect(mockedBuildHomeInsightsJsonQuery).toHaveBeenCalledTimes(2);
            expect(mockedBuildHomeInsightsJsonQuery.mock.calls.at(1)?.at(3)).toBe('2026-03-11');
        } finally {
            jest.useRealTimers();
        }
    });
});
