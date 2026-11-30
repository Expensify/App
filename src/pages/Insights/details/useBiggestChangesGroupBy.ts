/** Returns what Biggest changes groups by and the groupings the user can pick, from the saved choice and the workspaces in scope. */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import INSIGHTS_DASHBOARD_SPECS, {getPoliciesInScope, getVisibleCharts} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsBiggestChangesGroupBy} from '@src/types/onyx';

type BiggestChangesGroupBy = {
    groupBy: InsightsBiggestChangesGroupBy;
    options: InsightsBiggestChangesGroupBy[];
};

function useBiggestChangesGroupBy(policyIDs: string[]): BiggestChangesGroupBy {
    const [savedGroupBy] = useOnyx(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY);
    const {login} = useCurrentUserPersonalDetails();
    // Spenders is offered only to people who can see Top spenders in one of the workspaces in scope
    const [canSeeSpenders = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => {
            const {supportingCharts, isPolicyEligible} = INSIGHTS_DASHBOARD_SPECS[CONST.INSIGHTS.DASHBOARD.SPEND];
            const topSpenders = supportingCharts.filter(({graphKey}) => graphKey === CONST.INSIGHTS.GRAPH.TOP_SPENDERS);
            return getVisibleCharts(topSpenders, getPoliciesInScope(policies, policyIDs), login, isPolicyEligible).length > 0;
        },
    });
    const options: InsightsBiggestChangesGroupBy[] = canSeeSpenders
        ? [CONST.SEARCH.GROUP_BY.CATEGORY, CONST.SEARCH.GROUP_BY.MERCHANT, CONST.SEARCH.GROUP_BY.FROM]
        : [CONST.SEARCH.GROUP_BY.CATEGORY, CONST.SEARCH.GROUP_BY.MERCHANT];

    const groupBy = savedGroupBy && options.includes(savedGroupBy) ? savedGroupBy : CONST.SEARCH.GROUP_BY.CATEGORY;
    return {groupBy, options};
}

export default useBiggestChangesGroupBy;
