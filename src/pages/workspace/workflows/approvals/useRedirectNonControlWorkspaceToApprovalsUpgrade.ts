import Navigation from '@libs/Navigation/Navigation';
import {isControlPolicy} from '@libs/PolicyUtils';
import {getApprovalsUpgradeRoute} from '@libs/WorkflowUtils';

import ROUTES from '@src/ROUTES';
import type Policy from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

/**
 * Creating approval workflows needs the Control plan. The "Add approval workflow" button already sends other plans to the
 * upgrade page, so this does the same for direct links to the create page.
 */
function useRedirectNonControlWorkspaceToApprovalsUpgrade(policy: OnyxEntry<Policy>, shouldShowNotFoundView: boolean) {
    const isControlWorkspace = isControlPolicy(policy);

    useEffect(() => {
        if (!policy || isEmptyObject(policy) || shouldShowNotFoundView || isControlWorkspace) {
            return;
        }

        Navigation.navigate(getApprovalsUpgradeRoute(policy, ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(policy.id)), {forceReplace: true});
    }, [policy, shouldShowNotFoundView, isControlWorkspace]);
}

export default useRedirectNonControlWorkspaceToApprovalsUpgrade;
