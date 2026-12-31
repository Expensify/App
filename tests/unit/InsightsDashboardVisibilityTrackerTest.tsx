import {render} from '@testing-library/react-native';

import InsightsDashboardVisibilityTracker from '@pages/Insights/InsightsDashboardVisibilityTracker';
import DEFAULT_INSIGHTS_FILTERS from '@pages/Insights/insightsFilters';
import {INSIGHTS_DASHBOARD_STATE} from '@pages/Insights/resolveDashboardState';

import CONST from '@src/CONST';

import React from 'react';

let mockIsFocused = true;
let mockIsTabVisible = true;

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => mockIsFocused,
}));
jest.mock('@hooks/useIsTabVisible', () => () => mockIsTabVisible);
jest.mock('@pages/Insights/useInsightsDashboardSpans', () => () => {});

type Step = {
    isFocused?: boolean;
    isTabVisible?: boolean;
    requestKey?: string;
    shouldRefreshHeadline?: boolean;
    isChartBuildPending?: boolean;
    shouldLoadQuickSpendHistory?: boolean;
};

const FILTERS = {...DEFAULT_INSIGHTS_FILTERS[CONST.INSIGHTS.DASHBOARD.SPEND], groupCurrency: CONST.CURRENCY.USD};
const FAILURE_RETRY_COUNT_REF = {current: 0};

describe('InsightsDashboardVisibilityTracker', () => {
    beforeEach(() => {
        mockIsFocused = true;
        mockIsTabVisible = true;
    });

    it.each<[string, Step[], number[], number?]>([
        ['sends one request when the visible dashboard is focused', [{}], [1]],
        ['sends no request while the Insights tab is hidden', [{isFocused: false, isTabVisible: false}], [0]],
        ['does not request again on a render with the same conditions', [{}, {}], [1, 1]],
        ['does not request again when a side panel takes focus and leaves the dashboard visible', [{}, {isFocused: false}], [1, 1]],
        ['requests again when the side panel closes and the dashboard regains focus', [{}, {isFocused: false}, {isFocused: true}], [1, 1, 2]],
        ['requests again when the request key changes', [{}, {requestKey: 'other-query'}], [1, 2]],
        ['holds the request until the deferred charts are built', [{isChartBuildPending: true}, {}], [0, 1]],
        ['requests a newly opened dashboard once, after its charts are built', [{}, {requestKey: 'other-query', isChartBuildPending: true}, {requestKey: 'other-query'}], [1, 1, 2]],
        ['requests again when the headline needs a refresh for the same request key', [{}, {shouldRefreshHeadline: true}], [1, 2]],
        ['refreshes once when Average needs history', [{}, {shouldLoadQuickSpendHistory: true}, {shouldLoadQuickSpendHistory: true}, {}], [1, 2, 2, 2], 1],
        [
            'waits for the deferred charts before refreshing Average history',
            [{}, {isChartBuildPending: true, shouldLoadQuickSpendHistory: true}, {shouldLoadQuickSpendHistory: true}],
            [1, 1, 2],
            1,
        ],
    ])('%s', (_description, steps, expectedCallCounts, expectedHistoryRefreshes = 0) => {
        // Given a tracker for the Spend dashboard whose request is a mock, so each request it sends is counted
        const requestDashboard = jest.fn();
        const renderTracker = ({requestKey = 'query', shouldRefreshHeadline = false, isChartBuildPending = false, shouldLoadQuickSpendHistory = false}: Step) => (
            <InsightsDashboardVisibilityTracker
                dashboardID={CONST.INSIGHTS.DASHBOARD.SPEND}
                requestKey={requestKey}
                isOffline={false}
                isChartBuildPending={isChartBuildPending}
                shouldRefreshHeadline={shouldRefreshHeadline}
                shouldLoadQuickSpendHistory={shouldLoadQuickSpendHistory}
                requestDashboard={requestDashboard}
                loadKey="load"
                state={INSIGHTS_DASHBOARD_STATE.LOADING}
                charts={[]}
                filters={FILTERS}
                failureRetryCountRef={FAILURE_RETRY_COUNT_REF}
            />
        );

        const callCounts: number[] = [];
        let rerender: ((element: React.ReactElement) => void) | undefined;
        for (const step of steps) {
            // When the screen focus, tab visibility or request conditions change to this step's values
            mockIsFocused = step.isFocused ?? mockIsFocused;
            mockIsTabVisible = step.isTabVisible ?? mockIsTabVisible;
            if (rerender) {
                rerender(renderTracker(step));
            } else {
                rerender = render(renderTracker(step)).rerender;
            }
            callCounts.push(requestDashboard.mock.calls.length);
        }

        // Then the dashboard is requested only when its conditions call for a new request, as before the tracker existed
        expect(callCounts).toEqual(expectedCallCounts);
        expect(requestDashboard.mock.calls.filter(([isQuickSpendHistoryRefresh]) => isQuickSpendHistoryRefresh)).toHaveLength(expectedHistoryRefreshes);
    });
});
