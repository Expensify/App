import {renderHook} from '@testing-library/react-native';

import getInsightsTabRoute from '@components/Navigation/NavigationTabBar/getInsightsTabRoute';
import useInsightsTabNavigation from '@components/Navigation/NavigationTabBar/useInsightsTabNavigation';

import Navigation from '@libs/Navigation/Navigation';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';
import {startNavigateToInsightsTabSpan} from '@libs/telemetry/startTabNavigationSpans';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [undefined],
}));
jest.mock('@libs/clearSelectedText/clearSelectedText', () => jest.fn());
jest.mock('@libs/interceptAnonymousUser', () => ({
    __esModule: true,
    default: (callback: () => void) => callback(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn()},
}));
jest.mock('@navigation/navigationRef', () => ({
    __esModule: true,
    default: {isReady: () => false, getRootState: jest.fn()},
}));
jest.mock('@pages/Insights/useAccessibleDashboards', () => ({
    __esModule: true,
    default: () => [['spend', 'efficiency']],
}));
jest.mock('@libs/telemetry/insightsDashboardSpans', () => ({startInsightsDashboardContentLoadSpan: jest.fn()}));
jest.mock('@libs/telemetry/startTabNavigationSpans', () => ({startNavigateToInsightsTabSpan: jest.fn()}));
jest.mock('@components/Navigation/NavigationTabBar/getInsightsTabRoute', () => ({__esModule: true, default: jest.fn(() => '/restored-route')}));

describe('useInsightsTabNavigation', () => {
    beforeEach(() => jest.clearAllMocks());

    it('opens the given dashboard without restoring the last one', () => {
        // Given the flat bar's Insights row, which always opens Spend
        const {result} = renderHook(() => useInsightsTabNavigation(false, CONST.INSIGHTS.DASHBOARD.SPEND));

        // When the row is pressed while another tab is on screen
        result.current();

        // Then Spend opens even though the tab last showed another dashboard
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));
        expect(getInsightsTabRoute).not.toHaveBeenCalled();
    });

    it('restores the last dashboard when none is given', () => {
        // Given the icon bar's Insights button, which keeps restoring the last dashboard
        const {result} = renderHook(() => useInsightsTabNavigation(false));

        // When the button is pressed
        result.current();

        // Then the route comes from the last dashboard, as before
        expect(getInsightsTabRoute).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith('/restored-route');
    });

    it('starts the tab span when the press comes from another tab', () => {
        // Given the Insights tab is not on screen
        const {result} = renderHook(() => useInsightsTabNavigation(false, CONST.INSIGHTS.DASHBOARD.SPEND, false));

        // When the row is pressed
        result.current();

        // Then the move is timed as a tab switch
        expect(startNavigateToInsightsTabSpan).toHaveBeenCalledTimes(1);
        expect(startInsightsDashboardContentLoadSpan).not.toHaveBeenCalled();
    });

    it('starts the content load span when the press switches dashboards inside the open tab', () => {
        // Given the Insights tab is on screen showing another dashboard than Spend
        const {result} = renderHook(() => useInsightsTabNavigation(false, CONST.INSIGHTS.DASHBOARD.SPEND, true));

        // When the row is pressed
        result.current();

        // Then the move is timed as a dashboard load, like the Spend subnav row, and not as a tab switch
        expect(startInsightsDashboardContentLoadSpan).toHaveBeenCalledTimes(1);
        expect(startNavigateToInsightsTabSpan).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));
    });
});
