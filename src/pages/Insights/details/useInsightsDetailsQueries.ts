/** Builds the requests a Details panel makes, keeping Compliance's expense searches to the workspaces its charts count. */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import type {InsightsChartSpec} from '@pages/Insights/dashboardSpecs';
import {getEligiblePolicyIDs, getPoliciesInScope} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsDashboardID} from '@src/types/onyx';

import type {BuildInsightsDetailsQueriesParams, InsightsDetailsQueries} from './buildInsightsDetailsQueries';
import type {InsightsDetailsItem} from './insightsDetailsItem';

import buildInsightsDetailsQueries from './buildInsightsDetailsQueries';

type UseInsightsDetailsQueriesParams = Omit<BuildInsightsDetailsQueriesParams, 'chartSpec' | 'item' | 'compliancePolicyIDs'> & {
    dashboardID: InsightsDashboardID | undefined;
    chartSpec: InsightsChartSpec | undefined;
    item: InsightsDetailsItem | undefined;
};

type UseInsightsDetailsQueriesResult = Partial<InsightsDetailsQueries> & {
    /** Whether no workspace in the Compliance filters is one its charts count */
    isComplianceScopeEmpty: boolean;
};

function useInsightsDetailsQueries({dashboardID, chartSpec, item, ...params}: UseInsightsDetailsQueriesParams): UseInsightsDetailsQueriesResult {
    const isCompliance = dashboardID === CONST.INSIGHTS.DASHBOARD.COMPLIANCE;
    const {login} = useCurrentUserPersonalDetails();

    // Search also returns members' own expenses, so it needs the workspaces the chart counts listed
    const [compliancePolicyIDsKey] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) =>
            dashboardID && isCompliance && policies ? getEligiblePolicyIDs(dashboardID, getPoliciesInScope(policies, params.filters.policyIDs), login).join(',') : undefined,
    });
    const compliancePolicyIDs = compliancePolicyIDsKey === undefined ? undefined : compliancePolicyIDsKey.split(',').filter(Boolean);

    // Nothing is requested instead of searching with no workspace filter, which would list flagged expenses from every workspace
    const isComplianceScopeEmpty = compliancePolicyIDs?.length === 0;
    if (!chartSpec || !item || isComplianceScopeEmpty) {
        return {isComplianceScopeEmpty};
    }
    return {...buildInsightsDetailsQueries({...params, chartSpec, item, compliancePolicyIDs}), isComplianceScopeEmpty};
}

export default useInsightsDetailsQueries;
