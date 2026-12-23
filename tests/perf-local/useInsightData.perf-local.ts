/**
 * Benchmarks Home re-rendering its Insights chart with unchanged inputs, at the largest size a chart can have: a year
 * of weekly buckets. Each such re-render should cost next to nothing. It used to build the chart's query again, which
 * parsed the chart query again once the rows' drill-down queries had pushed it out of the search query cache, and the
 * new chart query made the chart rebuild every row.
 */
import {renderHook} from '@testing-library/react-native';

import useInsightData from '@pages/home/InsightsSection/useInsightData';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import {measureFunction} from 'reassure';

import createMock from '../utils/createMock';

const {headlineChart} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];

const WEEKLY_FILTERS: InsightsFilters = {
    date: {preset: CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS},
    policyIDs: [],
    groupBy: CONST.SEARCH.GROUP_BY.WEEK,
    groupCurrency: CONST.CURRENCY.USD,
};

const WEEK_COUNT = 54;
const RERENDER_COUNT = 10;
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;
const FIRST_WEEK = Date.UTC(2025, 2, 2);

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

describe('useInsightData', () => {
    test(`${RERENDER_COUNT} re-renders of a chart with ${WEEK_COUNT} weekly buckets and unchanged inputs`, async () => {
        // Given the Home chart already drawn for a year of weekly buckets
        const {rerender} = renderHook(() => useInsightData(headlineChart, WEEKLY_FILTERS));

        // When Home re-renders without any change to the chart, as it does whenever one of its other sections updates
        // Then the chart should keep its query and rows instead of building them again on every render
        await measureFunction(() => {
            for (let i = 0; i < RERENDER_COUNT; i++) {
                rerender(undefined);
            }
        });
    });
});
