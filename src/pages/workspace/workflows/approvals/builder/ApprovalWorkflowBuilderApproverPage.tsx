/**
 * Picks the approver of one step in the approval workflow builder.
 */
import type {SelectionListApprover} from '@components/ApproverSelectionList';
import ApproverSelectionList from '@components/ApproverSelectionList';
import Button from '@components/Button';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePersonalDetailsByEmail from '@hooks/usePersonalDetailsByEmail';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';
import useThemeStyles from '@hooks/useThemeStyles';

import {selectMemberApprovalWorkflowDestination, setApprovalWorkflow} from '@libs/actions/Workflow';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getDefaultApprover, getMemberAccountIDsForWorkspace, isExpensifyTeam, shouldFilterExpensifyTeam, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import {getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {
    convertApprovalWorkflowRulesToWorkflows,
    convertPolicyEmployeesToApprovalWorkflows,
    getUnsafeLegacyMemberWorkflowFirstApprovers,
    hasApprovalWorkflowForks,
    hasMemberApprovalWorkflowChanges,
    isApprovalWorkflowLockedByIntegration,
} from '@libs/WorkflowUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import MemberRightIcon from '@pages/workspace/MemberRightIcon';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import ChooseMemberApprovalWorkflow from '@pages/workspace/workflows/approvals/ChooseMemberApprovalWorkflow';

import {clearApprovalWorkflowStepApprover, setApprovalBuilderApprover} from '@userActions/ApprovalWorkflowBuilder';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';

import {useNavigationState} from '@react-navigation/native';
import {hasLoadedPolicyMembersSelector} from '@selectors/Policy';
import React, {useState} from 'react';

type ApprovalWorkflowBuilderApproverPageProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER_CHANGE>;

function ApprovalWorkflowBuilderApproverPage({policy, isLoadingReportData = true, route}: ApprovalWorkflowBuilderApproverPageProps) {
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(route.params.policyID);
    const [personalDetails] = useAllPersonalDetails();
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const [approvalWorkflow] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW);
    const personalDetailsByEmail = usePersonalDetailsByEmail();
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const approverIndex = Number(route.params.approverIndex) ?? 0;
    const isMemberFirstApprover = !!approvalWorkflow?.memberWorkflow && approverIndex === 0;
    const chooserApproverEmail = route.name === SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER && 'chooserApproverEmail' in route.params ? route.params.chooserApproverEmail : undefined;
    const storedChooserApprover = approvalWorkflow?.memberWorkflow?.chooserApprover;
    const reopenedChooserApprover = isMemberFirstApprover && storedChooserApprover?.email === chooserApproverEmail ? storedChooserApprover : undefined;
    const [selectedEmail, setSelectedEmail] = useState<string | undefined>(reopenedChooserApprover?.email);
    const [choosingApprover, setChoosingApprover] = useState<Approver | undefined>(reopenedChooserApprover);
    const rhpRoutes = useNavigationState((state) => state.routes);
    const defaultApprover = getDefaultApprover(policy);
    const firstApprover = approvalWorkflow?.originalApprovers?.[0]?.email ?? '';
    // Keep the removed approver visible until navigation finishes.
    // Without this temporary state, clearing the approver immediately causes the empty state to flash
    // while this screen is still mounted during the dismiss animation.
    const [removingApprover, setRemovingApprover] = useState<Approver>();

    const approvalWorkflows = useOnyxState((state) => {
        if (!isMemberFirstApprover) {
            return [];
        }
        const membersLoadingState = state[`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${getNonEmptyStringOnyxID(route.params.policyID)}`];
        const params = {
            policy,
            personalDetails: personalDetails ?? {},
            localeCompare,
            currentUserLogin,
            rules: shouldUseApprovalWorkflowRules ? getApprovalWorkflowRulesForPolicy(state[ONYXKEYS.COLLECTION.RULE], policy?.id) : undefined,
            hasLoadedMembers: hasLoadedPolicyMembersSelector(membersLoadingState),
        };
        return (shouldUseApprovalWorkflowRules ? convertApprovalWorkflowRulesToWorkflows(params) : convertPolicyEmployeesToApprovalWorkflows(params)).approvalWorkflows;
    });
    const currentApprover = approvalWorkflow?.approvers[approverIndex];
    const visibleSelectedApprover = removingApprover ?? currentApprover;
    const visibleSelectedApproverEmail = isMemberFirstApprover ? (selectedEmail ?? visibleSelectedApprover?.email) : visibleSelectedApprover?.email;
    const memberEmailToMove = approvalWorkflow?.memberWorkflow?.member.email;
    const eligibleWorkflows = approvalWorkflows.filter(
        (workflow) => !hasApprovalWorkflowForks(workflow) && (workflow.isDefault || workflow.members.some((member) => member.email !== memberEmailToMove)),
    );
    const matchingWorkflows = eligibleWorkflows.filter((workflow) => workflow.approvers.at(0)?.email === (choosingApprover?.email ?? visibleSelectedApproverEmail));

    // An approver who left the workspace isn't on employeeList, so they get their own selected row the admin can tap
    // to remove them. It only exists while they hold this slot, so once removed or replaced they can't be picked again.
    const nonMemberApprover = visibleSelectedApprover?.isNotWorkspaceMember ? visibleSelectedApprover : undefined;
    const nonMemberApproverAccountID = nonMemberApprover ? personalDetailsByEmail?.[nonMemberApprover.email]?.accountID : undefined;

    const employeeList = policy?.employeeList;
    const approversFromWorkflow = approvalWorkflow?.approvers;
    const isDefault = approvalWorkflow?.isDefault;

    const shouldShowNotFoundView = isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules) || shouldHideDynamicExternalWorkflowPeople(policy);
    const shouldFilterOutExpensifyTeam = shouldFilterExpensifyTeam(policy?.owner, currentUserLogin);
    const unsafeApprovers =
        isMemberFirstApprover && !shouldUseApprovalWorkflowRules
            ? getUnsafeLegacyMemberWorkflowFirstApprovers(policy, approvalWorkflow.memberWorkflow?.member.email ?? '')
            : new Set<string>();
    // Joining an existing destination loads its full chain instead of clearing onward routing.
    // Build a separate lookup so the compiler can cache the approver options without a captured Set being mutated.
    const eligibleFirstApproverEmails = new Set(eligibleWorkflows.map((workflow) => workflow.approvers.at(0)?.email ?? ''));
    const unsafeLegacyFirstApprovers = new Set(Array.from(unsafeApprovers).filter((email) => !eligibleFirstApproverEmails.has(email)));

    let allApprovers: SelectionListApprover[];
    if (!employeeList) {
        allApprovers = [];
    } else {
        const memberEmails = new Set(isMemberFirstApprover ? [approvalWorkflow?.memberWorkflow?.member.email] : approvalWorkflow?.members?.map((member) => member.email));
        const policyMemberEmailsToAccountIDs = getMemberAccountIDsForWorkspace(employeeList, employeePersonalDetails);
        const approvers = Object.values(employeeList)
            .map((employee): SelectionListApprover | null => {
                const email = employee.email;
                if (!email) {
                    return null;
                }
                if (employee.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                    return null;
                }
                if (unsafeLegacyFirstApprovers.has(email)) {
                    return null;
                }
                if (shouldFilterOutExpensifyTeam && isExpensifyTeam(email) && visibleSelectedApproverEmail !== email) {
                    return null;
                }
                if ((isMemberFirstApprover || !isDefault) && policy?.preventSelfApproval && memberEmails.has(email) && visibleSelectedApproverEmail !== email) {
                    return null;
                }

                // Do not allow the same email to be added twice
                const isEmailAlreadyInApprovers = approversFromWorkflow?.some((approver, index) => approver?.email === email && index !== approverIndex);
                if (!isMemberFirstApprover && isEmailAlreadyInApprovers && visibleSelectedApproverEmail !== email) {
                    return null;
                }

                // On employeeList a workflow is identified by its first approver, and everyone who submits to the default
                // approver is in the default workflow, so no other workflow can start with them. Rules store each workflow separately.
                if (!isMemberFirstApprover && !shouldUseApprovalWorkflowRules && !isDefault && approverIndex === 0 && defaultApprover === email) {
                    return null;
                }
                const accountID = Number(policyMemberEmailsToAccountIDs[email] ?? '');
                if (!accountID) {
                    return null;
                }
                const {avatar, displayName = email, login} = personalDetails?.[accountID] ?? {};
                return {
                    text: displayName,
                    alternateText: email,
                    keyForList: email,
                    isSelected: visibleSelectedApproverEmail === email,
                    login: email,
                    value: email,
                    icons: [
                        {
                            source: avatar ?? icons.FallbackAvatar,
                            type: CONST.ICON_TYPE_AVATAR,
                            name: displayName,
                            id: accountID,
                        },
                    ],
                    rightElement: (
                        <MemberRightIcon
                            role={employee.role}
                            owner={policy?.owner}
                            login={login}
                        />
                    ),
                };
            })
            .filter((approver): approver is SelectionListApprover => !!approver);
        if (nonMemberApprover && !approvers.some((approver) => approver.login === nonMemberApprover.email)) {
            approvers.push({
                text: nonMemberApprover.displayName,
                alternateText: nonMemberApprover.email,
                keyForList: nonMemberApprover.email,
                isSelected: visibleSelectedApproverEmail === nonMemberApprover.email,
                login: nonMemberApprover.email,
                value: nonMemberApprover.email,
                icons: [
                    {
                        source: nonMemberApprover.avatar ?? icons.FallbackAvatar,
                        type: CONST.ICON_TYPE_AVATAR,
                        name: nonMemberApprover.displayName,
                        id: nonMemberApproverAccountID,
                    },
                ],
            });
        }
        allApprovers = approvers;
    }

    const shouldShowListEmptyContent = !!approvalWorkflow && !removingApprover;

    const goBack = () => {
        // Don't compare params: the edit screen may carry "Add agent" seed params, so a strict param
        // match would miss it and REPLACE would mount a fresh edit screen that wipes the unsaved draft.
        const workflowRoute =
            approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.EDIT
                ? ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(route.params.policyID, firstApprover, approvalWorkflow?.memberEmail, approvalWorkflow?.memberWorkflow?.member.email)
                : ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(route.params.policyID);
        Navigation.goBack(rhpRoutes.length > 1 ? undefined : workflowRoute, {compareParams: false});
    };

    const toggleApprover = (approvers: SelectionListApprover[]) => {
        const approver = approvers.at(0);
        if (isMemberFirstApprover) {
            setSelectedEmail(addSMSDomainIfPhoneNumber(approver?.login ?? ''));
            return;
        }

        // Unpicking the approver leaves their step in place, empty, the same as removing them from the step in the editor
        if (approvers.length === 0) {
            setRemovingApprover(visibleSelectedApprover);
            clearApprovalWorkflowStepApprover({approverIndex, currentApprovalWorkflow: approvalWorkflow});
            goBack();
            return;
        }

        // Canonicalize phone logins (e164@expensify.sms) so the approver email stored as submitsTo
        // matches the canonical key the invite writes into employeeList. Without this, a phone approver
        // invited offline stops resolving once online and the workflow disappears. No-op for emails.
        const newSelectedEmail = addSMSDomainIfPhoneNumber(approver?.login ?? '');
        const policyMemberEmailsToAccountIDs = getMemberAccountIDsForWorkspace(employeeList, employeePersonalDetails);
        const accountID = Number(newSelectedEmail ? policyMemberEmailsToAccountIDs[newSelectedEmail] : '');
        const {avatar, displayName = newSelectedEmail} = personalDetails?.[accountID] ?? {};

        setApprovalBuilderApprover({
            approver: {
                email: newSelectedEmail,
                avatar,
                displayName,
                // Whether the approver only gets the reports over an amount belongs to their place in the workflow, so it stays when they're changed
                overLimitAmount: currentApprover?.overLimitAmount,
            },
            approverIndex,
            currentApprovalWorkflow: approvalWorkflow,
            policy,
            personalDetailsByEmail,
            shouldUseApprovalWorkflowRules,
        });
        goBack();
    };

    const selectDestination = (approver: Approver, destination?: ApprovalWorkflow, fromChooser = false) => {
        if (!approvalWorkflow) {
            return;
        }
        const context = approvalWorkflow.memberWorkflow;
        const workflowWithChooser = {...approvalWorkflow, memberWorkflow: context ? {...context, chooserApprover: fromChooser ? approver : undefined} : undefined};
        // Compare the chosen persisted destination, not the edited draft, so returning to it preserves pending edits.
        const isSameDestination = destination
            ? !hasMemberApprovalWorkflowChanges({...approvalWorkflow, members: destination.members, approvers: destination.approvers, isDefault: destination.isDefault})
            : !context?.destination;
        if (context?.isConfirmed && approver.email === currentApprover?.email && isSameDestination) {
            setApprovalWorkflow(workflowWithChooser);
        } else {
            selectMemberApprovalWorkflowDestination(workflowWithChooser, approver, destination);
        }
        goBack();
    };

    const goBackToApproverList = () => {
        setChoosingApprover(undefined);
        if (!approvalWorkflow?.memberWorkflow?.chooserApprover) {
            return;
        }
        // Leaving the chooser must also let the retained editor leave, rather than reopen it on every Back.
        setApprovalWorkflow({...approvalWorkflow, memberWorkflow: {...approvalWorkflow.memberWorkflow, chooserApprover: undefined}});
    };

    const selectedMemberApprover = isMemberFirstApprover ? allApprovers.find((approver) => approver.login === visibleSelectedApproverEmail) : undefined;
    const selectedMemberEmployee = visibleSelectedApproverEmail ? employeeList?.[visibleSelectedApproverEmail] : undefined;
    const canConfirmMemberApprover =
        !!visibleSelectedApproverEmail &&
        visibleSelectedApproverEmail !== currentApprover?.email &&
        !!selectedMemberApprover &&
        !!selectedMemberEmployee &&
        selectedMemberEmployee.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        !unsafeLegacyFirstApprovers.has(visibleSelectedApproverEmail);

    const confirmMemberApprover = () => {
        if (!canConfirmMemberApprover) {
            return;
        }
        const approver: Approver = {
            email: visibleSelectedApproverEmail,
            displayName: selectedMemberApprover.text ?? visibleSelectedApproverEmail,
            avatar: personalDetailsByEmail?.[visibleSelectedApproverEmail]?.avatar,
        };
        if (shouldUseApprovalWorkflowRules && matchingWorkflows.length > 1) {
            setChoosingApprover(approver);
            return;
        }
        selectDestination(approver, matchingWorkflows.at(0));
    };

    const title = approverIndex === 0 ? translate('workflowsApproverPage.setFirstApprover') : translate('workflowsApproverPage.addApprover');

    const subtitle = (
        <>
            <Text style={[styles.textHeadlineH1, styles.mh5, styles.mv3]}>{title}</Text>
            {approverIndex === 0 && <Text style={[styles.mh5, styles.mb3, styles.textSupporting]}>{translate('workflowsApproverPage.description')}</Text>}
        </>
    );

    return (
        <AccessOrNotFoundWrapper
            policyID={route.params.policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            {choosingApprover ? (
                <ChooseMemberApprovalWorkflow
                    matches={matchingWorkflows}
                    currency={policy?.outputCurrency}
                    approverName={choosingApprover.displayName}
                    memberName={approvalWorkflow?.memberWorkflow?.member.displayName ?? ''}
                    onSelect={(workflow) => selectDestination(choosingApprover, workflow, true)}
                    onBack={goBackToApproverList}
                />
            ) : (
                <ApproverSelectionList
                    testID="WorkspaceWorkflowsApprovalsApproverPage"
                    headerTitle={translate('workflowsPage.approver')}
                    subtitle={subtitle}
                    isLoadingReportData={isLoadingReportData}
                    policy={policy}
                    shouldShowNotFoundView={shouldShowNotFoundView}
                    shouldShowNotFoundViewLink
                    allApprovers={allApprovers}
                    onBackButtonPress={goBack}
                    shouldShowListEmptyContent={shouldShowListEmptyContent}
                    listEmptyContentSubtitle={translate('workflowsPage.emptyContent.approverSubtitle')}
                    allowMultipleSelection={false}
                    onSelectApprover={toggleApprover}
                    shouldRequirePolicyAdmin={false}
                >
                    {isMemberFirstApprover && (
                        <Button
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            size={CONST.BUTTON_SIZE.LARGE}
                            style={styles.w100}
                            isDisabled={!canConfirmMemberApprover}
                            shouldShowLoadingImmediatelyOnPress={false}
                            onPress={confirmMemberApprover}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_APPROVER_CONFIRM}
                        >
                            <Button.KeyboardShortcut />
                            <Button.Text>{translate('common.confirm')}</Button.Text>
                        </Button>
                    )}
                </ApproverSelectionList>
            )}
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(ApprovalWorkflowBuilderApproverPage);
