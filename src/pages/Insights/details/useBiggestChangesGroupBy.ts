/** Returns what Biggest changes groups by, the options the user can pick, and a function to pick one, from the saved choice and the workspaces in scope. */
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

import type {InsightsBiggestChangesGroupByOption} from './getInsightsBiggestChangesGroupByOptions';

import getInsightsBiggestChangesGroupByOptions from './getInsightsBiggestChangesGroupByOptions';

type BiggestChangesGroupBy = {
    option: InsightsBiggestChangesGroupByOption;

    /** The user's pick, sent even when it isn't offered, so the backend falls back on its own instead of saving the fallback */
    requestedGroupBy: InsightsBiggestChangesGroupBy;

    options: InsightsBiggestChangesGroupByOption[];

    /** Also writes the grouping to the dashboard's NVP, which panels opened later start with */
    setGroupBy: (groupBy: InsightsBiggestChangesGroupBy) => void;
};

function useBiggestChangesGroupBy(dashboardID: InsightsDashboardID, policyIDs: string[]): BiggestChangesGroupBy {
    const savedGroupByKey = dashboardID === CONST.INSIGHTS.DASHBOARD.COMPLIANCE ? ONYXKEYS.NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY : ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY;
    // Read once loaded, so a pick made in another session doesn't switch the open panel
    const savedGroupBy = useInitialOnyxValue(savedGroupByKey);
    const [pickedGroupBy, setPickedGroupBy] = useState<InsightsBiggestChangesGroupBy>();
    const {login} = useCurrentUserPersonalDetails();
    const groupByOptions = getInsightsBiggestChangesGroupByOptions(dashboardID);

    // A grouping is offered only to people who can see its chart in one of the workspaces in scope
    const optionGraphKeys = new Set(groupByOptions.map((option) => option.graphKey));
    const [visibleGraphKeys = getEmptyArray<InsightsGraphKey>()] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => {
            const {supportingCharts, isPolicyEligible} = INSIGHTS_DASHBOARD_SPECS[dashboardID];
            const optionCharts = supportingCharts.filter(({graphKey}) => optionGraphKeys.has(graphKey));
            return getVisibleCharts(optionCharts, getPoliciesInScope(policies, policyIDs), login, isPolicyEligible).map(({graphKey}) => graphKey);
        },
    });
    const options = groupByOptions.filter((option) => visibleGraphKeys.includes(option.graphKey));
    const defaultOption = options.at(0) ?? groupByOptions[0];

    const pickedOrSavedGroupBy = pickedGroupBy ?? savedGroupBy ?? defaultOption.groupBy;
    const option = options.find((visibleOption) => visibleOption.groupBy === pickedOrSavedGroupBy) ?? defaultOption;
    const setGroupBy = (newGroupBy: InsightsBiggestChangesGroupBy) => {
        setPickedGroupBy(newGroupBy);
        setInsightsBiggestChangesGroupBy(savedGroupByKey, newGroupBy);
    };
    return {option, requestedGroupBy: pickedOrSavedGroupBy, options, setGroupBy};
}

export default useBiggestChangesGroupBy;
