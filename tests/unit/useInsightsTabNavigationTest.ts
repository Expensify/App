import {act, renderHook} from '@testing-library/react-native';

import getInsightsTabRoute from '@components/Navigation/NavigationTabBar/getInsightsTabRoute';
import useInsightsTabNavigation from '@components/Navigation/NavigationTabBar/useInsightsTabNavigation';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';
import {startNavigateToInsightsTabSpan} from '@libs/telemetry/startTabNavigationSpans';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/clearSelectedText/clearSelectedText', () => jest.fn());
jest.mock('@libs/interceptAnonymousUser', () => ({
    __esModule: true,
    default: jest.fn((callback: () => void) => callback()),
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
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('opens the given dashboard without restoring the last one', async () => {
        // Given the flat bar's Insights row, which always opens Spend
        const {result} = renderHook(() => useInsightsTabNavigation(false, CONST.INSIGHTS.DASHBOARD.SPEND));

        // When the row is pressed while another tab is on screen
        await act(async () => {
            await result.current();
        });

        // Then Spend opens even though the tab last showed another dashboard
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));
        expect(getInsightsTabRoute).not.toHaveBeenCalled();
    });

    it('restores the last dashboard when none is given', async () => {
        // Given the icon bar's Insights button, which keeps restoring the last dashboard
        const {result} = renderHook(() => useInsightsTabNavigation(false));

        // When the button is pressed
        await act(async () => {
            await result.current();
        });

        // Then the route comes from the last dashboard, as before
        expect(getInsightsTabRoute).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith('/restored-route');
    });

    it('does nothing when Insights is already selected', async () => {
        // Given the Insights tab is on screen, so a press would only reopen what is shown
        const {result} = renderHook(() => useInsightsTabNavigation(true, CONST.INSIGHTS.DASHBOARD.SPEND));

        // When the row is pressed again
        await act(async () => {
            await result.current();
        });

        // Then nothing opens and no span starts
        expect(interceptAnonymousUser).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(startNavigateToInsightsTabSpan).not.toHaveBeenCalled();
        expect(startInsightsDashboardContentLoadSpan).not.toHaveBeenCalled();
    });

    it('starts the tab span when the press comes from another tab', async () => {
        // Given the Insights tab is not on screen
        const {result} = renderHook(() => useInsightsTabNavigation(false, CONST.INSIGHTS.DASHBOARD.SPEND, false));

        // When the row is pressed
        await act(async () => {
            await result.current();
        });

        // Then the move is timed as a tab switch
        expect(startNavigateToInsightsTabSpan).toHaveBeenCalledTimes(1);
        expect(startInsightsDashboardContentLoadSpan).not.toHaveBeenCalled();
    });

    it('hands the stored session to the anonymous user check', async () => {
        // Given the user is signed in as account 7, a value the Insights tab does not need until the press
        await Onyx.merge(ONYXKEYS.SESSION, {
            accountID: 7,
            email: 'insights@test.com',
        });
        await waitForBatchedUpdates();
        const {result} = renderHook(() => useInsightsTabNavigation(false, CONST.INSIGHTS.DASHBOARD.SPEND));

        // When the Insights row is pressed
        await act(async () => {
            await result.current();
        });

        // Then the anonymous check gets that session, so a signed in user is not sent to the sign in page
        expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({accountID: 7, email: 'insights@test.com'}));
    });

    it('starts the content load span when the press switches dashboards inside the open tab', async () => {
        // Given the Insights tab is on screen showing another dashboard than Spend
        const {result} = renderHook(() => useInsightsTabNavigation(false, CONST.INSIGHTS.DASHBOARD.SPEND, true));

        // When the row is pressed
        await act(async () => {
            await result.current();
        });

        // Then the move is timed as a dashboard load, like the Spend subnav row, and not as a tab switch
        expect(startInsightsDashboardContentLoadSpan).toHaveBeenCalledTimes(1);
        expect(startNavigateToInsightsTabSpan).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));
    });
});
