/** Save member-scoped chain edits; changing the first approver requires a confirmed destination. */
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FixedFooter from '@components/FixedFooter';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useConfirmHiddenApprovalWorkflowRoutes from '@hooks/useConfirmHiddenApprovalWorkflowRoutes';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePressLoading from '@hooks/usePressLoading';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {canMemberWrite, goBackFromInvalidPolicy, isControlPolicy, isPendingDeletePolicy, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import {hasMemberApprovalWorkflowChanges, hasUnsafeLegacyMemberWorkflowChanges, isApprovalWorkflowLockedByIntegration} from '@libs/WorkflowUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import {saveMemberApprovalWorkflow, validateApprovalWorkflow} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports -- the ref targets the native ScrollView in ApprovalWorkflowEditor
import type {ScrollView} from 'react-native';

import React, {useRef} from 'react';

import ApprovalWorkflowEditor from './ApprovalWorkflowEditor';
import useApprovalWorkflowEditorMode from './useApprovalWorkflowEditorMode';
import useApprovalWorkflowName from './useApprovalWorkflowName';

type MemberApprovalWorkflowPageProps = WithPolicyAndFullscreenLoadingProps & PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT>;

function MemberApprovalWorkflowPage({policy, route}: MemberApprovalWorkflowPageProps) {
    const {translate} = useLocalize();
    const confirmHiddenRoutes = useConfirmHiddenApprovalWorkflowRoutes();
    const [approvalWorkflow] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW);
    const {rulesCollection, shouldUseApprovalWorkflowRules} = useApprovalWorkflows(policy);
    const {login = ''} = useCurrentUserPersonalDetails();
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(route.params.policyID);
    const {isLoading, startWithLoading} = usePressLoading();
    const formRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const {mode, setMode, getApproversToSave, confirmConditionsRemoval} = useApprovalWorkflowEditorMode(policy);
    const {suggestedName, nameToSave} = useApprovalWorkflowName({approvalWorkflow, approversToSave: getApproversToSave(approvalWorkflow?.approvers ?? []), policy});
    const context = approvalWorkflow?.memberWorkflow;
    const hasChanges = !!approvalWorkflow && hasMemberApprovalWorkflowChanges({...approvalWorkflow, name: nameToSave});
    const requiresUpgrade = !!context && (context.isConfirmed || hasChanges) && !isControlPolicy(policy) && (!context.destination || !context.destination.isDefault);
    const hasUnsafeLegacyDestination = !shouldUseApprovalWorkflowRules && !!approvalWorkflow && hasUnsafeLegacyMemberWorkflowChanges(approvalWorkflow, policy);
    const isPermissionDenied =
        !!policy &&
        (!canMemberWrite(policy, login, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS) ||
            isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules) ||
            shouldHideDynamicExternalWorkflowPeople(policy));
    const shouldShowNotFoundView =
        !policy ||
        !context ||
        context.policyID !== route.params.policyID ||
        context.member.email !== route.params.memberToMove ||
        !policy.employeeList?.[context.member.email] ||
        isPendingDeletePolicy(policy) ||
        isPermissionDenied;

    const saveWorkflow = async () => {
        if (shouldShowNotFoundView || hasUnsafeLegacyDestination || (!hasChanges && !requiresUpgrade) || !approvalWorkflow || !context) {
            return;
        }
        const workflowToSave = {...approvalWorkflow, name: nameToSave, approvers: getApproversToSave(approvalWorkflow.approvers)};
        if (!validateApprovalWorkflow(workflowToSave)) {
            return;
        }
        if (requiresUpgrade) {
            Navigation.navigate(
                ROUTES.WORKSPACE_UPGRADE.getRoute(
                    route.params.policyID,
                    CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias,
                    ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(route.params.policyID, route.params.firstApproverEmail, undefined, context.member.email),
                ),
            );
            return;
        }
        const workflowBeforeEdit = context.destination ?? (!context.isConfirmed ? {members: [context.member], approvers: approvalWorkflow.originalApprovers, isDefault: false} : undefined);
        if (!(await confirmHiddenRoutes({workflow: workflowBeforeEdit, policy, rules: rulesCollection, shouldUseApprovalWorkflowRules}))) {
            return;
        }
        if (!(await confirmConditionsRemoval(approvalWorkflow.approvers))) {
            return;
        }
        startWithLoading(() =>
            Navigation.goBack(undefined, {
                afterTransition: () =>
                    saveMemberApprovalWorkflow({approvalWorkflow: workflowToSave, policy, rules: rulesCollection, shouldUseApprovalWorkflowRules, currentUserLogin: login}),
            }),
        );
    };

    const goBack = () => {
        if (!shouldShowNotFoundView && context?.chooserApprover) {
            Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(route.params.policyID, 0, context.chooserApprover.email));
            return;
        }
        Navigation.goBack();
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={route.params.policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="MemberApprovalWorkflowPage"
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <FullPageNotFoundView
                    shouldShow={shouldShowNotFoundView}
                    subtitleKey={isPermissionDenied ? 'workspace.common.notAuthorized' : undefined}
                    onBackButtonPress={goBackFromInvalidPolicy}
                    onLinkPress={goBackFromInvalidPolicy}
                >
                    <Header>
                        <Header.BackButton onPress={goBack} />
                        <Header.Title title={translate(context?.isConfirmed && !context.destination ? 'workflowsApprovalPanel.newWorkflow' : 'workflowsApprovalPanel.editWorkflow')} />
                    </Header>
                    {!!approvalWorkflow && (
                        <>
                            <ApprovalWorkflowEditor
                                approvalWorkflow={approvalWorkflow}
                                policy={policy}
                                policyID={route.params.policyID}
                                mode={mode}
                                onModeChange={setMode}
                                suggestedName={suggestedName}
                                ref={formRef}
                            />
                            <FixedFooter addBottomSafeAreaPadding>
                                <FormAlertWithSubmitButton
                                    isAlertVisible={!isEmptyObject(approvalWorkflow.errors)}
                                    onSubmit={saveWorkflow}
                                    onFixTheErrorsLinkPressed={() => formRef.current?.scrollTo({y: 0, animated: true})}
                                    buttonText={translate('workflowsApprovalPanel.saveWorkflow')}
                                    enabledWhenOffline
                                    isDisabled={hasUnsafeLegacyDestination || (!hasChanges && !requiresUpgrade)}
                                    isLoading={isLoading}
                                    shouldShowLoadingImmediatelyOnPress={false}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_WORKFLOW_SAVE}
                                />
                            </FixedFooter>
                        </>
                    )}
                </FullPageNotFoundView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default MemberApprovalWorkflowPage;
