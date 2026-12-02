/** Returns what Biggest changes groups by, the groupings the user can pick, and a function to pick one, from the saved choice and the workspaces in scope. */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useInitialOnyxValue from '@hooks/useInitialOnyxValue';
import useOnyx from '@hooks/useOnyx';

import {setInsightsBiggestChangesGroupBy} from '@libs/actions/Insights';

import INSIGHTS_DASHBOARD_SPECS, {getPoliciesInScope, getVisibleCharts} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsBiggestChangesGroupBy} from '@src/types/onyx';

import {useState} from 'react';

type BiggestChangesGroupBy = {
    groupBy: InsightsBiggestChangesGroupBy;

    /** The user's pick, sent even when it isn't offered, so the backend falls back on its own instead of saving the fallback */
    requestedGroupBy: InsightsBiggestChangesGroupBy;

    options: InsightsBiggestChangesGroupBy[];

    /** Also writes the grouping to the NVP, which panels opened later start with */
    setGroupBy: (groupBy: InsightsBiggestChangesGroupBy) => void;
};

function useBiggestChangesGroupBy(policyIDs: string[]): BiggestChangesGroupBy {
    // Read once loaded, so a pick made in another session doesn't switch the open panel
    const savedGroupBy = useInitialOnyxValue(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY);
    const [pickedGroupBy, setPickedGroupBy] = useState<InsightsBiggestChangesGroupBy>();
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

    const requestedGroupBy = pickedGroupBy ?? savedGroupBy ?? CONST.SEARCH.GROUP_BY.CATEGORY;
    const groupBy = options.includes(requestedGroupBy) ? requestedGroupBy : CONST.SEARCH.GROUP_BY.CATEGORY;
    const setGroupBy = (newGroupBy: InsightsBiggestChangesGroupBy) => {
        setPickedGroupBy(newGroupBy);
        setInsightsBiggestChangesGroupBy(newGroupBy);
    };
    return {groupBy, requestedGroupBy, options, setGroupBy};
}

export default useBiggestChangesGroupBy;
