import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FixedFooter from '@components/FixedFooter';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import Header from '@components/Header';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePressLoading from '@hooks/usePressLoading';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {canMemberWrite, goBackFromInvalidPolicy, isPendingDeletePolicy, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import {shouldFilterExpensifyTeam} from '@libs/PolicyUtils/expensifyTeam';
import {filterRulesForPolicy, getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {
    convertApprovalWorkflowRulesToWorkflows,
    convertPolicyEmployeesToApprovalWorkflows,
    getWorkflowMemberEmails,
    hasAlwaysApprovalStep,
    hasApprovalWorkflowChanged,
    hasApprovalWorkflowForks,
    includesEveryWorkspaceMember,
    isApprovalWorkflowLockedByIntegration,
} from '@libs/WorkflowUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import {
    clearApprovalWorkflow,
    removeApprovalWorkflow,
    removeApprovalWorkflowRules,
    selectApprovalWorkflowForEdit,
    updateApprovalWorkflow,
    updateApprovalWorkflowRules,
    validateApprovalWorkflow,
} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type Rule from '@src/types/onyx/Rule';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView} from 'react-native';
import type {OnyxCollection} from 'react-native-onyx';

import {hasLoadedPolicyMembersSelector} from '@selectors/Policy';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import ApprovalWorkflowEditor from './ApprovalWorkflowEditor';
import MemberApprovalWorkflowPage from './MemberApprovalWorkflowPage';
import useApprovalWorkflowEditorMode from './useApprovalWorkflowEditorMode';

type WorkspaceWorkflowsApprovalsEditPageProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT>;

function WorkspaceWorkflowsApprovalsEditPage(props: WorkspaceWorkflowsApprovalsEditPageProps) {
    return props.route.params.memberToMove ? <MemberApprovalWorkflowPage {...props} /> : <WorkspaceWorkflowsApprovalsEditPageContent {...props} />;
}

function WorkspaceWorkflowsApprovalsEditPageContent({policy, isLoadingReportData = true, route}: WorkspaceWorkflowsApprovalsEditPageProps) {
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(route.params.policyID);
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);
    const {translate, localeCompare} = useLocalize();
    const [personalDetails] = useAllPersonalDetails();
    const [approvalWorkflow] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW);
    const policyRulesSelector = (rules: OnyxCollection<Rule>) => filterRulesForPolicy(rules, route.params.policyID);
    const [rulesCollection] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: policyRulesSelector});
    const [hasLoadedMembers = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${getNonEmptyStringOnyxID(route.params.policyID)}`, {
        selector: hasLoadedPolicyMembersSelector,
    });
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();
    const [initialApprovalWorkflow, setInitialApprovalWorkflow] = useState<ApprovalWorkflow | undefined>();
    const formRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const {showConfirmModal} = useConfirmModal();
    const isDeleting = useRef(false);
    const {isLoading, startWithLoading} = usePressLoading();
    const {mode, setMode, getApproversToSave, confirmConditionsRemoval} = useApprovalWorkflowEditorMode(policy);
    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => !!approvalWorkflow && !!initialApprovalWorkflow && hasApprovalWorkflowChanged(approvalWorkflow, initialApprovalWorkflow),
        shouldPromptWhenUnfocused: true,
    });

    const getApprovalWorkflowData = () => {
        if (!policy || !personalDetails) {
            return {};
        }

        const firstApprover = route.params.firstApproverEmail;
        const conversionParams = {
            policy,
            personalDetails,
            firstApprover,
            localeCompare,
            currentUserLogin,
            rules: getApprovalWorkflowRulesForPolicy(rulesCollection, route.params.policyID),
            hasLoadedMembers,
        };
        const result = shouldUseApprovalWorkflowRules ? convertApprovalWorkflowRulesToWorkflows(conversionParams) : convertPolicyEmployeesToApprovalWorkflows(conversionParams);

        const memberEmail = route.params.memberEmail;
        const currentApprovalWorkflow =
            (memberEmail ? result.approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === memberEmail)) : undefined) ??
            result.approvalWorkflows.find((workflow) => workflow.approvers.at(0)?.email === firstApprover);

        return {
            defaultWorkflowMembers: result.availableMembers,
            usedApproverEmails: result.usedApproverEmails,
            currentApprovalWorkflow,
            defaultApprovalWorkflow: result.approvalWorkflows.find((workflow) => workflow.isDefault),
        };
    };

    const {currentApprovalWorkflow, defaultApprovalWorkflow, defaultWorkflowMembers, usedApproverEmails} = getApprovalWorkflowData();

    // Simple drops the conditions on save, so it never needs a step that approves every report
    const hasAlwaysStep = mode === CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE || hasAlwaysApprovalStep(approvalWorkflow?.approvers ?? []);

    const updateApprovalWorkflowCallback = async () => {
        if (!approvalWorkflow || !initialApprovalWorkflow) {
            return;
        }

        // A workflow with everyone in it leaves every other workflow empty, so it becomes the default one
        const isDefault =
            approvalWorkflow.isDefault ||
            includesEveryWorkspaceMember(getWorkflowMemberEmails(approvalWorkflow.members), policy?.employeeList, shouldFilterExpensifyTeam(policy?.owner, currentUserLogin));
        // The reason shows above the button, so the press only stops here
        if (!hasAlwaysStep) {
            return;
        }

        const workflowToSave = {...approvalWorkflow, isDefault, approvers: getApproversToSave(approvalWorkflow.approvers)};
        if (!validateApprovalWorkflow(workflowToSave)) {
            return;
        }

        // Asked only once the workflow is valid, so the admin never agrees to a save that then fails
        const canSave = await confirmConditionsRemoval(approvalWorkflow.approvers);
        if (!canSave) {
            return;
        }

        suppressDiscardPrompt();
        startWithLoading(() => {
            // Pop just this screen rather than the whole RHP stack, so entry points that pushed the editor on top of
            // another screen (e.g. a member's profile) return there instead of being torn down with it.
            // The write is deferred until the close animation ends to avoid re-rendering the animating-out panel.
            if (shouldUseApprovalWorkflowRules) {
                Navigation.goBack(undefined, {
                    afterTransition: () => {
                        updateApprovalWorkflowRules({approvalWorkflow: workflowToSave, initialApprovalWorkflow, policy, rules: rulesCollection, defaultApprovalWorkflow, currentUserLogin});
                    },
                });
                return;
            }

            // We need to remove members and approvers that are no longer in the updated workflow
            const memberEmails = new Set(approvalWorkflow.members.map((member) => member.email));
            const membersToRemove = initialApprovalWorkflow.members.filter((initialMember) => !memberEmails.has(initialMember.email));
            const approversToRemove = initialApprovalWorkflow.approvers.filter((initialApprover) => !workflowToSave.approvers.some((approver) => approver.email === initialApprover.email));
            Navigation.goBack(undefined, {
                afterTransition: () => {
                    updateApprovalWorkflow(workflowToSave, membersToRemove, approversToRemove, policy);
                },
            });
        });
    };

    const removeApprovalWorkflowCallback = () => {
        if (!initialApprovalWorkflow) {
            return;
        }

        // Mark as deleting to prevent the useEffect from clearing the workflow and causing a blink
        isDeleting.current = true;
        suppressDiscardPrompt();
        Navigation.goBack(undefined, {
            afterTransition: () => {
                // Remove the approval workflow using the initial data as it could be already edited
                const didRemoveRules = shouldUseApprovalWorkflowRules && removeApprovalWorkflowRules(initialApprovalWorkflow, policy, rulesCollection, defaultApprovalWorkflow);
                if (didRemoveRules) {
                    return;
                }

                removeApprovalWorkflow(initialApprovalWorkflow, policy);
            },
        });
    };

    const confirmRemoveApprovalWorkflow = () => {
        showConfirmModal({
            title: translate('workflowsEditApprovalsPage.deleteTitle'),
            prompt: translate('workflowsEditApprovalsPage.deletePrompt'),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
            removeApprovalWorkflowCallback();
        });
    };

    // Every report needs someone to approve it, so a workflow whose steps all have a condition can't be saved

    const canWriteApprovals = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS);

    const shouldShowNotFoundView =
        (isEmptyObject(policy) && !isLoadingReportData) ||
        !canWriteApprovals ||
        isPendingDeletePolicy(policy) ||
        !currentApprovalWorkflow ||
        // Saving a workflow with forks here would drop them unseen, so only its fork page saves it, by removing them
        hasApprovalWorkflowForks(currentApprovalWorkflow) ||
        isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules) ||
        shouldHideDynamicExternalWorkflowPeople(policy);

    // Set the initial approval workflow when the page is loaded
    useEffect(() => {
        if (initialApprovalWorkflow) {
            return;
        }

        if (!currentApprovalWorkflow) {
            // Don't clear if we're in the middle of deleting - this prevents the UI from blinking
            if (isDeleting.current) {
                return;
            }
            return clearApprovalWorkflow();
        }

        // Resume after a sub-page round-trip: keep onyx state to avoid wiping the user's pending edits.
        const isResumingEdit =
            !approvalWorkflow?.memberWorkflow &&
            approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.EDIT &&
            approvalWorkflow?.originalApprovers?.at(0)?.email === route.params.firstApproverEmail;
        if (isResumingEdit) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time snapshot guarded by isResumingEdit + early return; runs at most once per mount
            setInitialApprovalWorkflow(currentApprovalWorkflow);
            return;
        }

        selectApprovalWorkflowForEdit({
            workflow: currentApprovalWorkflow,
            defaultWorkflowMembers,
            usedApproverEmails,
            memberEmail: route.params.memberEmail,
        });
        // Snapshot for diffing on save; runs alongside selectApprovalWorkflowForEdit above.
        setInitialApprovalWorkflow(currentApprovalWorkflow);
    }, [
        currentApprovalWorkflow,
        defaultWorkflowMembers,
        initialApprovalWorkflow,
        usedApproverEmails,
        policy,
        route.params.policyID,
        route.params.firstApproverEmail,
        route.params.memberEmail,
        approvalWorkflow?.action,
        approvalWorkflow?.originalApprovers,
        approvalWorkflow?.memberWorkflow,
    ]);

    return (
        <AccessOrNotFoundWrapper
            policyID={route.params.policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="WorkspaceWorkflowsApprovalsEditPage"
            >
                <FullPageNotFoundView
                    shouldShow={shouldShowNotFoundView}
                    subtitleKey={isEmptyObject(policy) ? undefined : 'workspace.common.notAuthorized'}
                    onBackButtonPress={goBackFromInvalidPolicy}
                    onLinkPress={goBackFromInvalidPolicy}
                    addBottomSafeAreaPadding
                >
                    <HeaderWithBackButtonAndTitle title={translate('workflowsApprovalPanel.editWorkflow')}>
                        {/* The default workflow is for everyone who isn't in another workflow, so it can't be deleted */}
                        {!!approvalWorkflow && !!initialApprovalWorkflow && !approvalWorkflow.isDefault && (
                            <Header.IconButton
                                tooltipText={translate('common.delete')}
                                onPress={confirmRemoveApprovalWorkflow}
                                iconSrc={icons.Trashcan}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_DELETE}
                            />
                        )}
                    </HeaderWithBackButtonAndTitle>
                    {!!approvalWorkflow && !!initialApprovalWorkflow && (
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
                                    isAlertVisible={!isEmptyObject(approvalWorkflow?.errors) || !hasAlwaysStep}
                                    message={hasAlwaysStep ? undefined : translate('workflowsApprovalPanel.alwaysStepRequired')}
                                    onSubmit={updateApprovalWorkflowCallback}
                                    onFixTheErrorsLinkPressed={() => {
                                        formRef.current?.scrollTo({y: 0, animated: true});
                                    }}
                                    buttonText={translate('workflowsApprovalPanel.saveWorkflow')}
                                    enabledWhenOffline
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVALS_EDIT_SAVE}
                                    shouldShowLoadingImmediatelyOnPress={false}
                                    isLoading={isLoading}
                                />
                            </FixedFooter>
                        </>
                    )}
                    {!initialApprovalWorkflow && (
                        <View style={[styles.flex1, styles.fullScreenLoading]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    )}
                </FullPageNotFoundView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceWorkflowsApprovalsEditPage);
