import {getInsightsTabDashboardID} from '@components/Navigation/NavigationTabBar/getInsightsTabRoute';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

const mockGetTabNavigatorRoute = jest.fn();

jest.mock('@libs/Navigation/helpers/tabNavigatorUtils', () => ({
    getTabNavigatorRoute: (...args: unknown[]) => mockGetTabNavigatorRoute(...args) as unknown,
}));

const rootState: NavigationState = {
    stale: false,
    type: 'stack',
    key: 'root',
    index: 0,
    routeNames: [],
    routes: [],
};

function mockInsightsTabParams(params: Record<string, unknown> | undefined) {
    mockGetTabNavigatorRoute.mockReturnValue({
        state: {routes: [{key: 'insights', name: SCREENS.INSIGHTS, params}]},
    });
}

describe('getInsightsTabDashboardID', () => {
    beforeEach(() => jest.clearAllMocks());

    it('reads the dashboard the Insights tab last showed', () => {
        // Given the Insights tab last showed Efficiency, so the flat bar can mark that sub-item as the current one
        mockInsightsTabParams({dashboardID: CONST.INSIGHTS.DASHBOARD.EFFICIENCY});

        // When the dashboard is read from the navigation state
        const dashboardID = getInsightsTabDashboardID(rootState);

        // Then it is the one the tab holds
        expect(dashboardID).toBe(CONST.INSIGHTS.DASHBOARD.EFFICIENCY);
    });

    it('ignores a dashboard ID the app does not know', () => {
        // Given a stale or hand-edited URL left an unknown ID in the tab's params
        mockInsightsTabParams({dashboardID: 'not-a-dashboard'});

        // When the dashboard is read
        const dashboardID = getInsightsTabDashboardID(rootState);

        // Then no sub-item is marked, instead of one that does not exist
        expect(dashboardID).toBeUndefined();
    });

    it('returns undefined when the tab has not shown a dashboard', () => {
        // Given a tab that never rendered Insights, such as a new browser tab
        mockGetTabNavigatorRoute.mockReturnValue(undefined);

        // When the dashboard is read
        const dashboardID = getInsightsTabDashboardID(rootState);

        // Then there is nothing to mark
        expect(dashboardID).toBeUndefined();
    });
});
