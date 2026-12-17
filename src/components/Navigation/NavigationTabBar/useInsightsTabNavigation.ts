import useOnyx from '@hooks/useOnyx';

import clearSelectedText from '@libs/clearSelectedText/clearSelectedText';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';
import {startNavigateToInsightsTabSpan} from '@libs/telemetry/startTabNavigationSpans';

import navigationRef from '@navigation/navigationRef';

import useAccessibleDashboards from '@pages/Insights/useAccessibleDashboards';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import getInsightsTabRoute from './getInsightsTabRoute';

/**
 * Returns the handler that opens the Insights tab.
 * @param isInsightsSelected - Whether the press would only reopen what is on screen, which does nothing
 * @param dashboardID - The dashboard to open. Without it the handler opens the dashboard the user last had open in the tab.
 * @param isInsightsTabOpen - Whether the Insights tab is already on screen, so opening a dashboard is a switch inside the tab and not a tab switch
 */
function useInsightsTabNavigation(isInsightsSelected: boolean, dashboardID?: InsightsDashboardID, isInsightsTabOpen = false) {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [accessibleDashboards = getEmptyArray<InsightsDashboardID>()] = useAccessibleDashboards();

    return () => {
        if (isInsightsSelected) {
            return;
        }
        clearSelectedText();
        interceptAnonymousUser(() => {
            if (isInsightsTabOpen) {
                startInsightsDashboardContentLoadSpan();
            } else {
                startNavigateToInsightsTabSpan();
            }
            if (dashboardID) {
                Navigation.navigate(ROUTES.INSIGHTS.getRoute(dashboardID));
                return;
            }
            const rootState = navigationRef.isReady() ? navigationRef.getRootState() : undefined;
            Navigation.navigate(getInsightsTabRoute(rootState, accessibleDashboards));
        }, session);
    };
}

export default useInsightsTabNavigation;
