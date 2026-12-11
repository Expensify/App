import useRootNavigationState from '@hooks/useRootNavigationState';

import {getInsightsTabDashboardID} from './getInsightsTabRoute';

/** Returns the dashboard the Insights tab shows, or undefined when it has not shown one. */
function useActiveInsightsDashboard() {
    return useRootNavigationState(getInsightsTabDashboardID);
}

export default useActiveInsightsDashboard;
