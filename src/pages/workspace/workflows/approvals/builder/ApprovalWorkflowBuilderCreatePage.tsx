/**
 * The approval workflow builder's page for a new workflow: the whole workflow is set up and saved from this one panel.
 */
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
import {
    getWorkflowMemberEmails,
    hasApprovalWorkflowChanged,
    includesEveryWorkspaceMember,
    INITIAL_APPROVAL_WORKFLOW,
    isApprovalWorkflowLockedByIntegration,
    isNewApprovalWorkflowDraft,
} from '@libs/WorkflowUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import useRedirectNonControlWorkspaceToApprovalsUpgrade from '@pages/workspace/workflows/approvals/useRedirectNonControlWorkspaceToApprovalsUpgrade';

import {clearApprovalWorkflowAfterClose, validateApprovalBuilderWorkflow} from '@userActions/ApprovalWorkflowBuilder';
import {createApprovalWorkflow as createApprovalWorkflowAction, createApprovalWorkflowRules} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports -- the ref is typed as the native ScrollView it points at
import type {ScrollView} from 'react-native';

import React, {useRef} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import ApprovalWorkflowBuilderEditor from './ApprovalWorkflowBuilderEditor';
import useApprovalWorkflowEditorMode from './useApprovalWorkflowEditorMode';
import useInitializeApprovalBuilderDraft from './useInitializeApprovalBuilderDraft';

type ApprovalWorkflowBuilderCreatePageProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_NEW>;

function ApprovalWorkflowBuilderCreatePage({policy, isLoadingReportData = true, route}: ApprovalWorkflowBuilderCreatePageProps) {
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(route.params.policyID);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();
    const [approvalWorkflow] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW);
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
    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        // A draft from anywhere else isn't shown here, so it has nothing to lose on this page
        getHasUnsavedChanges: () => isNewApprovalWorkflowDraft(approvalWorkflow, route.params.policyID) && hasApprovalWorkflowChanged(approvalWorkflow, INITIAL_APPROVAL_WORKFLOW),
        shouldPromptWhenUnfocused: true,
        onConfirm: clearApprovalWorkflowAfterClose,
    });

    const shouldShowNotFoundView =
        (isEmptyObject(policy) && !isLoadingReportData) ||
        !canWriteApprovals ||
        isPendingDeletePolicy(policy) ||
        isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules) ||
        shouldHideDynamicExternalWorkflowPeople(policy);

    useRedirectNonControlWorkspaceToApprovalsUpgrade(policy, shouldShowNotFoundView);
    useInitializeApprovalBuilderDraft({policy, approvalWorkflow, availableMembers, usedApproverEmails, shouldShowNotFoundView});

    const createApprovalWorkflow = async () => {
        if (!approvalWorkflow || !isControlWorkspace) {
            return;
        }

        // A workflow with everyone in it leaves every other workflow empty, so it becomes the default one
        const isDefault = includesEveryWorkspaceMember(getWorkflowMemberEmails(approvalWorkflow.members), policy?.employeeList, shouldFilterExpensifyTeam(policy?.owner, currentUserLogin));
        const workflowToCreate = {...approvalWorkflow, isDefault, approvers: getApproversToSave(approvalWorkflow.approvers)};
        if (!validateApprovalBuilderWorkflow(workflowToCreate)) {
            return;
        }

        // Asked only once the workflow is valid, so the admin never agrees to a save that then fails
        const canSave = await confirmConditionsRemoval(approvalWorkflow.approvers);
        if (!canSave) {
            return;
        }

        suppressDiscardPrompt();
        startWithLoading(async () => {
            if (shouldUseApprovalWorkflowRules) {
                const rulesCollection = await Onyx.get(ONYXKEYS.COLLECTION.RULE);
                createApprovalWorkflowRules({approvalWorkflow: workflowToCreate, policy, addExpenseApprovalsTaskReport, rules: rulesCollection});
            } else {
                createApprovalWorkflowAction({approvalWorkflow: workflowToCreate, policy, addExpenseApprovalsTaskReport});
            }
            Navigation.dismissModal();
        });
    };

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
                            <ApprovalWorkflowBuilderEditor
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
                                    isAlertVisible={!isEmptyObject(approvalWorkflow?.errors)}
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

export default withPolicyAndFullscreenLoading(ApprovalWorkflowBuilderCreatePage);
