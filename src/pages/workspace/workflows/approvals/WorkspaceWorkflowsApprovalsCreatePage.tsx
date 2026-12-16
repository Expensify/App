import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FixedFooter from '@components/FixedFooter';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePressLoading from '@hooks/usePressLoading';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {canMemberWrite, goBackFromInvalidPolicy, isControlPolicy, isPendingDeletePolicy, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import {shouldFilterExpensifyTeam} from '@libs/PolicyUtils/expensifyTeam';
import {getWorkflowMemberEmails, hasAlwaysApprovalStep, hasApprovalWorkflowChanged, includesEveryWorkspaceMember, isApprovalWorkflowLockedByIntegration} from '@libs/WorkflowUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import {createApprovalWorkflow as createApprovalWorkflowAction, createApprovalWorkflowRules, validateApprovalWorkflow} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView} from 'react-native';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import ApprovalWorkflowEditor from './ApprovalWorkflowEditor';
import useApprovalWorkflowEditorMode from './useApprovalWorkflowEditorMode';
import useInitializeApprovalCreationDraft from './useInitializeApprovalCreationDraft';
import useRedirectNonControlWorkspaceToApprovalsUpgrade from './useRedirectNonControlWorkspaceToApprovalsUpgrade';

type WorkspaceWorkflowsApprovalsCreatePageProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_NEW>;

function WorkspaceWorkflowsApprovalsCreatePage({policy, isLoadingReportData = true, route}: WorkspaceWorkflowsApprovalsCreatePageProps) {
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(route.params.policyID);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();
    const [approvalWorkflow] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW);
    const [rulesCollection] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const {availableMembers, usedApproverEmails} = useApprovalWorkflows(policy);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const addExpenseApprovalsTaskReportID = introSelected?.addExpenseApprovals;
    const [addExpenseApprovalsTaskReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${addExpenseApprovalsTaskReportID}`);
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const formRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const canWriteApprovals = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS);
    const {isLoading, startWithLoading} = usePressLoading();
    const isControlWorkspace = isControlPolicy(policy);
    const {mode, setMode, getApproversToSave, confirmConditionsRemoval} = useApprovalWorkflowEditorMode(policy);
    // Entry points such as a member's profile open the page with members already picked, so only changes after that count
    const [initialApprovalWorkflow] = useState(approvalWorkflow);
    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => !!approvalWorkflow && hasApprovalWorkflowChanged(approvalWorkflow, initialApprovalWorkflow),
        shouldPromptWhenUnfocused: true,
    });

    const shouldShowNotFoundView =
        (isEmptyObject(policy) && !isLoadingReportData) ||
        !canWriteApprovals ||
        isPendingDeletePolicy(policy) ||
        isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules) ||
        shouldHideDynamicExternalWorkflowPeople(policy);

    useRedirectNonControlWorkspaceToApprovalsUpgrade(policy, shouldShowNotFoundView);
    useInitializeApprovalCreationDraft({policy, approvalWorkflow, availableMembers, usedApproverEmails, shouldShowNotFoundView});

    // Simple drops the conditions on save, so it never needs a step that approves every report
    const hasAlwaysStep = mode === CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE || hasAlwaysApprovalStep(approvalWorkflow?.approvers ?? []);

    const createApprovalWorkflow = async () => {
        if (!approvalWorkflow || !isControlWorkspace) {
            return;
        }

        // A workflow with everyone in it leaves every other workflow empty, so it becomes the default one
        const isDefault = includesEveryWorkspaceMember(getWorkflowMemberEmails(approvalWorkflow.members), policy?.employeeList, shouldFilterExpensifyTeam(policy?.owner, currentUserLogin));
        // The reason shows above the button, so the press only stops here
        if (!hasAlwaysStep) {
            return;
        }

        const workflowToCreate = {...approvalWorkflow, isDefault, approvers: getApproversToSave(approvalWorkflow.approvers)};
        if (!validateApprovalWorkflow(workflowToCreate)) {
            return;
        }

        // Asked only once the workflow is valid, so the admin never agrees to a save that then fails
        const canSave = await confirmConditionsRemoval(approvalWorkflow.approvers);
        if (!canSave) {
            return;
        }

        suppressDiscardPrompt();
        startWithLoading(() => {
            if (shouldUseApprovalWorkflowRules) {
                createApprovalWorkflowRules({approvalWorkflow: workflowToCreate, policy, addExpenseApprovalsTaskReport, rules: rulesCollection});
            } else {
                createApprovalWorkflowAction({approvalWorkflow: workflowToCreate, policy, addExpenseApprovalsTaskReport});
            }
            Navigation.dismissModal();
        });
    };

    // Every report needs someone to approve it, so a workflow whose steps all have a condition can't be saved

    return (
        <AccessOrNotFoundWrapper
            policyID={route.params.policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="WorkspaceWorkflowsApprovalsCreatePage"
            >
                <FullPageNotFoundView
                    shouldShow={shouldShowNotFoundView}
                    subtitleKey={isEmptyObject(policy) ? undefined : 'workspace.common.notAuthorized'}
                    onBackButtonPress={goBackFromInvalidPolicy}
                    onLinkPress={goBackFromInvalidPolicy}
                    addBottomSafeAreaPadding
                >
                    <HeaderWithBackButtonAndTitle
                        title={translate('workflowsApprovalPanel.newWorkflow')}
                        onBackButtonPress={() => Navigation.dismissModal()}
                    />
                    {!!approvalWorkflow && isControlWorkspace && (
                        <>
                            <ApprovalWorkflowEditor
                                approvalWorkflow={approvalWorkflow}
                                policy={policy}
                                policyID={route.params.policyID}
                                mode={mode}
                                onModeChange={setMode}
                                ref={formRef}
                            />
                            <FixedFooter addBottomSafeAreaPadding>
                                <FormAlertWithSubmitButton
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVALS_CREATE_SUBMIT}
                                    isAlertVisible={!isEmptyObject(approvalWorkflow?.errors) || !hasAlwaysStep}
                                    message={hasAlwaysStep ? undefined : translate('workflowsApprovalPanel.alwaysStepRequired')}
                                    onSubmit={createApprovalWorkflow}
                                    onFixTheErrorsLinkPressed={() => {
                                        formRef.current?.scrollTo({y: 0, animated: true});
                                    }}
                                    buttonText={translate('workflowsApprovalPanel.saveWorkflow')}
                                    enabledWhenOffline
                                    shouldShowLoadingImmediatelyOnPress={false}
                                    isLoading={isLoading}
                                />
                            </FixedFooter>
                        </>
                    )}
                    {(!approvalWorkflow || !isControlWorkspace) && (
                        <View style={[styles.flex1, styles.fullScreenLoading]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    )}
                </FullPageNotFoundView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceWorkflowsApprovalsCreatePage);
