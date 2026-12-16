import type {SelectionListApprover} from '@components/ApproverSelectionList';
import ApproverSelectionList from '@components/ApproverSelectionList';
import Button from '@components/Button';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePersonalDetailsByEmail from '@hooks/usePersonalDetailsByEmail';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    clearApprovalWorkflowApprover,
    clearApprovalWorkflowApprovers,
    selectMemberApprovalWorkflowDestination,
    setApprovalWorkflow,
    removeApprovalWorkflowApprover,
    setApprovalWorkflowApprover,
    setApprovalWorkflowIsInitialFlow,
} from '@libs/actions/Workflow';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getDefaultApprover, getMemberAccountIDsForWorkspace, isExpensifyTeam, shouldFilterExpensifyTeam, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import {filterRulesForPolicy, getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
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

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';

import {useNavigationState} from '@react-navigation/native';
import {hasLoadedPolicyMembersSelector} from '@selectors/Policy';
import React, {useState} from 'react';

import ChooseMemberApprovalWorkflow from './ChooseMemberApprovalWorkflow';

type WorkspaceWorkflowsApprovalsApproverPageProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER | typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER_CHANGE>;

function WorkspaceWorkflowsApprovalsApproverPage({policy, isLoadingReportData = true, route}: WorkspaceWorkflowsApprovalsApproverPageProps) {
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
    const [allRules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const rulesCollection = isMemberFirstApprover ? filterRulesForPolicy(allRules, policy?.id) : undefined;
    const [hasLoadedMembers = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${getNonEmptyStringOnyxID(route.params.policyID)}`, {
        selector: hasLoadedPolicyMembersSelector,
    });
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

    // Keep workflow derivation after the hooks so the compiler can cache the approver list below.
    const getMemberApprovalWorkflows = () => {
        if (!isMemberFirstApprover) {
            return [];
        }
        const params = {
            policy,
            personalDetails: personalDetails ?? {},
            localeCompare,
            currentUserLogin,
            rules: getApprovalWorkflowRulesForPolicy(rulesCollection, policy?.id),
            hasLoadedMembers,
        };
        return (shouldUseApprovalWorkflowRules ? convertApprovalWorkflowRulesToWorkflows(params) : convertPolicyEmployeesToApprovalWorkflows(params)).approvalWorkflows;
    };
    const approvalWorkflows = getMemberApprovalWorkflows();

    const isChangeApproverRoute = route.name === SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER_CHANGE;
    const isInitialCreationFlow = approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.CREATE && approvalWorkflow?.isInitialFlow;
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

    const shouldShowNotFoundView = isApprovalWorkflowLockedByIntegration(policy) || shouldHideDynamicExternalWorkflowPeople(policy);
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
        let backToRoute;
        if (approvalWorkflow?.memberWorkflow) {
            backToRoute =
                rhpRoutes.length > 1
                    ? undefined
                    : ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(route.params.policyID, firstApprover, undefined, approvalWorkflow.memberWorkflow.member.email);
        } else if (isInitialCreationFlow) {
            backToRoute = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EXPENSES_FROM.path, ROUTES.WORKSPACE_WORKFLOWS.getRoute(route.params.policyID));
            clearApprovalWorkflowApprovers();
        } else if (approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.EDIT) {
            backToRoute = rhpRoutes.length > 1 ? undefined : ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(route.params.policyID, firstApprover, approvalWorkflow?.memberEmail);
        } else if (isChangeApproverRoute) {
            // An approver of a new workflow is changed from their own page, which is still open under this one
            backToRoute = ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(route.params.policyID, approverIndex);
        } else {
            backToRoute = ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(route.params.policyID);
        }
        // Don't compare params: the edit screen may carry "Add agent" seed params, so a strict param
        // match would miss it and REPLACE would mount a fresh edit screen that wipes the unsaved draft.
        Navigation.goBack(backToRoute, {compareParams: false});
    };

    const toggleApprover = (approvers: SelectionListApprover[]) => {
        const approver = approvers.at(0);
        if (isMemberFirstApprover) {
            setSelectedEmail(addSMSDomainIfPhoneNumber(approver?.login ?? ''));
            return;
        }
        const isRemovingApprover = approvers.length === 0;

        if (isRemovingApprover) {
            setRemovingApprover(visibleSelectedApprover);
            // Unselecting an approver after the first on their own page removes their step, the same as Remove approver there, so no empty step is left
            // between the approvers before and after them. The first approver's step stays, since every workflow needs one.
            if (isChangeApproverRoute && approverIndex > 0) {
                removeApprovalWorkflowApprover({approverIndex, currentApprovalWorkflow: approvalWorkflow});
            } else {
                clearApprovalWorkflowApprover({approverIndex, currentApprovalWorkflow: approvalWorkflow});
            }
            // The page the approver was changed from has nothing left to edit once they're removed, so the admin goes back to the workflow
            if (isChangeApproverRoute) {
                const workflowRoute =
                    approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.EDIT
                        ? ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(
                              route.params.policyID,
                              firstApprover,
                              approvalWorkflow?.memberEmail,
                              approvalWorkflow?.memberWorkflow?.member.email,
                          )
                        : ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(route.params.policyID);
                // Don't compare params — see goBack above.
                Navigation.goBack(workflowRoute, {compareParams: false});
                return;
            }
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

        setApprovalWorkflowApprover({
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

        // If this is the change approver route, go back to the Approval Limit page
        if (isChangeApproverRoute) {
            Navigation.goBack(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(route.params.policyID, approverIndex));
            return;
        }

        // The first approver gets every report, so there's nothing more to ask about them
        if (approverIndex === 0 && approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.CREATE) {
            setApprovalWorkflowIsInitialFlow(false);
            Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(route.params.policyID));
            return;
        }
        if (approverIndex === 0) {
            goBack();
            return;
        }

        // Otherwise, navigate forward to ask whether the approver only gets the reports over an amount
        Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(route.params.policyID, approverIndex, true));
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

    const isAddingAdditionalApprover = approverIndex > 0 && !isChangeApproverRoute;
    let title = translate('workflowsApproverPage.title');
    if (approverIndex === 0) {
        title = translate('workflowsApproverPage.setFirstApprover');
    } else if (isAddingAdditionalApprover) {
        title = translate('workflowsApproverPage.addApprover');
    }

    const subtitle = (
        <>
            <Text style={[styles.textHeadlineH1, styles.mh5, styles.mv3]}>{title}</Text>
            {!isAddingAdditionalApprover && <Text style={[styles.mh5, styles.mb3, styles.textSupporting]}>{translate('workflowsApproverPage.description')}</Text>}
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
                    headerTitle={isAddingAdditionalApprover ? translate('workflowsCreateApprovalsPage.additionalApprover') : translate('workflowsPage.approver')}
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

export default withPolicyAndFullscreenLoading(WorkspaceWorkflowsApprovalsApproverPage);
