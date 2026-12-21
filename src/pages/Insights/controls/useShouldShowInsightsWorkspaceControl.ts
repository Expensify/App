import useOnyx from '@hooks/useOnyx';

import {shouldShowPolicyInWorkspaceList} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import {emailSelector} from '@selectors/Session';

/** Returns whether to show the Insights workspace control, which needs more than one workspace to pick from */
function useShouldShowInsightsWorkspaceControl(isPolicyAvailable?: (policy: Policy) => boolean): boolean {
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [shouldShowWorkspaceControl = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) =>
            Object.values(policies ?? {}).filter((policy) => shouldShowPolicyInWorkspaceList(policy, false, currentUserLogin, true) && (!isPolicyAvailable || isPolicyAvailable(policy)))
                .length > 1,
    });
    return shouldShowWorkspaceControl;
}

export default useShouldShowInsightsWorkspaceControl;
