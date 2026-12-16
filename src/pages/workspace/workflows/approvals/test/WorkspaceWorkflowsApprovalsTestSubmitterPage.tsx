/** Picks the sample report's submitter for Test workflow, or Anyone to test the default workflow. */
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import WorkspaceMembersSelectionList from '@components/WorkspaceMembersSelectionList';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftValues} from '@libs/actions/FormActions';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceTestWorkflowForm';

import React from 'react';

type WorkspaceWorkflowsApprovalsTestSubmitterPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_TEST_SUBMITTER>;

function WorkspaceWorkflowsApprovalsTestSubmitterPage({route}: WorkspaceWorkflowsApprovalsTestSubmitterPageProps) {
    const {policyID} = route.params;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [submitter = ''] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM_DRAFT, {selector: (draft) => draft?.[INPUT_IDS.SUBMITTER]});

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="WorkspaceWorkflowsApprovalsTestSubmitterPage"
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('common.submitter')}
                    onBackButtonPress={Navigation.goBack}
                />
                <WorkspaceMembersSelectionList
                    policyID={policyID}
                    selectedApprover={submitter}
                    anyoneOptionText={translate('workflowsPage.testWorkflow.anyone')}
                    setApprover={(email) => {
                        setDraftValues(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM, {[INPUT_IDS.SUBMITTER]: email});
                        Navigation.setNavigationActionToMicrotaskQueue(Navigation.goBack);
                    }}
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceWorkflowsApprovalsTestSubmitterPage;
