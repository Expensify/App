import ImportSpreadsheet from '@components/ImportSpreadsheet';

import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import usePolicy from '@hooks/usePolicy';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {goBackFromInvalidPolicy, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import {isApprovalWorkflowImportLockedByIntegration} from '@libs/WorkflowUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';

type ImportWorkflowsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_IMPORT>;

// Reuses the Members spreadsheet importer (it already maps the `submitsTo` / `approvesTo` columns) so approval
// workflows can be bulk-imported directly from the Workflows page. `backTo` returns the upload screen to Workflows,
// and `goTo` sends the mapping step to the Workflows-context imported screen (instead of the Members one).
function ImportWorkflowsPage({route}: ImportWorkflowsPageProps) {
    const policyID = route.params.policyID;
    const policy = usePolicy(policyID);
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(policyID);

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            shouldBeBlocked={isApprovalWorkflowImportLockedByIntegration(policy, hasApprovalWorkflowRules) || shouldHideDynamicExternalWorkflowPeople(policy)}
            fullPageNotFoundViewProps={{subtitleKey: isEmptyObject(policy) ? undefined : 'workspace.common.notAuthorized', onLinkPress: goBackFromInvalidPolicy}}
        >
            <ImportSpreadsheet
                backTo={ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID)}
                goTo={ROUTES.WORKSPACE_WORKFLOWS_IMPORTED.getRoute(policyID)}
            />
        </AccessOrNotFoundWrapper>
    );
}

export default ImportWorkflowsPage;
