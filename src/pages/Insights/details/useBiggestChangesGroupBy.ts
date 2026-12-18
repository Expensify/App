/** Returns what Biggest changes groups by, the groupByOptions the user can pick, and a function to pick one, from the saved choice and the workspaces in scope. */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useInitialOnyxValue from '@hooks/useInitialOnyxValue';
import useOnyx from '@hooks/useOnyx';

import {setInsightsBiggestChangesGroupBy} from '@libs/actions/Insights';

import INSIGHTS_DASHBOARD_SPECS, {getPoliciesInScope, getVisibleCharts} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsBiggestChangesGroupBy, InsightsDashboardID, InsightsGraphKey} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import {useState} from 'react';

import getInsightsBiggestChangesGroupByOptions from './getInsightsBiggestChangesGroupByOptions';

type BiggestChangesGroupBy = {
    groupBy: InsightsBiggestChangesGroupBy;

    /** The user's pick, sent even when it isn't offered, so the backend falls back on its own instead of saving the fallback */
    requestedGroupBy: InsightsBiggestChangesGroupBy;

    options: InsightsBiggestChangesGroupBy[];

    /** Also writes the grouping to the dashboard's NVP, which panels opened later start with */
    setGroupBy: (groupBy: InsightsBiggestChangesGroupBy) => void;
};

/** Checks whether a grouping lists members */
function isMemberGroupBy(groupBy: InsightsBiggestChangesGroupBy): boolean {
    return groupBy === CONST.SEARCH.GROUP_BY.FROM || groupBy === CONST.SEARCH.GROUP_BY.APPROVER;
}

function useBiggestChangesGroupBy(dashboardID: InsightsDashboardID, policyIDs: string[]): BiggestChangesGroupBy {
    const savedGroupByKey = dashboardID === CONST.INSIGHTS.DASHBOARD.COMPLIANCE ? ONYXKEYS.NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY : ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY;
    // Read once loaded, so a pick made in another session doesn't switch the open panel
    const savedGroupBy = useInitialOnyxValue(savedGroupByKey);
    const [pickedGroupBy, setPickedGroupBy] = useState<InsightsBiggestChangesGroupBy>();
    const {login} = useCurrentUserPersonalDetails();
    const groupByOptions = getInsightsBiggestChangesGroupByOptions(dashboardID);
    const [defaultOption] = groupByOptions;

    // Groupings by member are offered only to people who can see the member's chart in one of the workspaces in scope
    const memberGraphKeys = new Set(groupByOptions.filter((option) => isMemberGroupBy(option.groupBy)).map((option) => option.graphKey));
    const [visibleMemberGraphKeys = getEmptyArray<InsightsGraphKey>()] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => {
            const {supportingCharts, isPolicyEligible} = INSIGHTS_DASHBOARD_SPECS[dashboardID];
            const memberCharts = supportingCharts.filter(({graphKey}) => memberGraphKeys.has(graphKey));
            return getVisibleCharts(memberCharts, getPoliciesInScope(policies, policyIDs), login, isPolicyEligible).map(({graphKey}) => graphKey);
        },
    });
    const options = groupByOptions.filter((option) => !isMemberGroupBy(option.groupBy) || visibleMemberGraphKeys.includes(option.graphKey)).map((option) => option.groupBy);

    const pickedOrSavedGroupBy = pickedGroupBy ?? savedGroupBy ?? defaultOption.groupBy;
    const groupBy = options.includes(pickedOrSavedGroupBy) ? pickedOrSavedGroupBy : defaultOption.groupBy;
    const setGroupBy = (newGroupBy: InsightsBiggestChangesGroupBy) => {
        setPickedGroupBy(newGroupBy);
        setInsightsBiggestChangesGroupBy(savedGroupByKey, newGroupBy);
    };
    return {groupBy, requestedGroupBy: pickedOrSavedGroupBy, options, setGroupBy};
}

export default useBiggestChangesGroupBy;
