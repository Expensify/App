import {advancedSearchPoliciesSelector, useAdvancedSearchFiltersWorkspaces} from '@hooks/useAdvancedSearchFilters';
import useOnyx from '@hooks/useOnyx';

import filterPolicies from '@libs/filterPolicies';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

/** Returns whether to show the Insights workspace control, which needs more than one workspace to pick from */
function useShouldShowInsightsWorkspaceControl(isPolicyAvailable?: (policy: Policy) => boolean): boolean {
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: advancedSearchPoliciesSelector});
    const {workspaces} = useAdvancedSearchFiltersWorkspaces(filterPolicies(policies, isPolicyAvailable));
    return workspaces.some((section) => section.data.length > 1);
}

export default useShouldShowInsightsWorkspaceControl;
