import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FixedFooter from '@components/FixedFooter';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useConfirmStopSyncingApprovers from '@hooks/useConfirmStopSyncingApprovers';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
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
import {getWorkflowMemberEmails, includesEveryWorkspaceMember, isApprovalWorkflowLockedByIntegration} from '@libs/WorkflowUtils';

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

import React, {useRef} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import ApprovalWorkflowEditor from './ApprovalWorkflowEditor';
import useInitializeApprovalCreationDraft from './useInitializeApprovalCreationDraft';
import useRedirectNonControlWorkspaceToApprovalsUpgrade from './useRedirectNonControlWorkspaceToApprovalsUpgrade';

type WorkspaceWorkflowsApprovalsCreatePageProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_NEW>;

function WorkspaceWorkflowsApprovalsCreatePage({policy, isLoadingReportData = true, route}: WorkspaceWorkflowsApprovalsCreatePageProps) {
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(route.params.policyID);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules(policy);
    const confirmStopSyncingApprovers = useConfirmStopSyncingApprovers();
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

    const shouldShowNotFoundView =
        (isEmptyObject(policy) && !isLoadingReportData) ||
        !canWriteApprovals ||
        isPendingDeletePolicy(policy) ||
        isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules) ||
        shouldHideDynamicExternalWorkflowPeople(policy);

    useRedirectNonControlWorkspaceToApprovalsUpgrade(policy, shouldShowNotFoundView);
    useInitializeApprovalCreationDraft({policy, approvalWorkflow, availableMembers, usedApproverEmails, shouldShowNotFoundView});

    const createApprovalWorkflow = async () => {
        if (!approvalWorkflow || !isControlWorkspace) {
            return;
        }

        if (!validateApprovalWorkflow(approvalWorkflow)) {
            return;
        }

        if (!shouldUseApprovalWorkflowRules && !(await confirmStopSyncingApprovers({approvalWorkflow, policy}))) {
            return;
        }

        // A workflow with everyone in it leaves every other workflow empty, so it becomes the default one
        const workflowToCreate = {
            ...approvalWorkflow,
            isDefault: includesEveryWorkspaceMember(getWorkflowMemberEmails(approvalWorkflow.members), policy?.employeeList, shouldFilterExpensifyTeam(policy?.owner, currentUserLogin)),
        };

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
                        title={translate('workflowsCreateApprovalsPage.title')}
                        onBackButtonPress={() => Navigation.dismissModal()}
                    />
                    {!!approvalWorkflow && isControlWorkspace && (
                        <>
                            <ApprovalWorkflowEditor
                                approvalWorkflow={approvalWorkflow}
                                policy={policy}
                                policyID={route.params.policyID}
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
                                    buttonText={translate('workflowsCreateApprovalsPage.submitButton')}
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
