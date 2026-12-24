import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption, WorkspaceMemberBulkActionType} from '@components/ButtonWithDropdownMenu/types';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MessagesRow from '@components/MessagesRow';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {TableHandle} from '@components/Table';
import BulkActionConfirmationPrompt from '@components/Tables/WorkspaceListTable/BulkActionConfirmationPrompt';
import LeaveWorkspaceFlow from '@components/Tables/WorkspaceListTable/LeaveWorkspaceFlow';
import type {WorkspaceMemberRowData, WorkspaceMembersTableColumnKey} from '@components/Tables/WorkspaceMembersTable';
import WorkspaceMembersTable from '@components/Tables/WorkspaceMembersTable';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useAlertModals from '@hooks/useAlertModals';
import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEndSelectionWhenBulkEditCleared from '@hooks/useEndSelectionWhenBulkEditCleared';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMergeSyncResultsPage from '@hooks/useMergeSyncResultsPage';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails, usePersonalDetail} from '@hooks/usePersonalDetails';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import usePrevious from '@hooks/usePrevious';
import usePrivateIsArchivedMap from '@hooks/usePrivateIsArchivedMap';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRuleBotGuardModal from '@hooks/useRuleBotGuardModal';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';
import useWorkspaceMembers from '@hooks/useWorkspaceMembers';

import {isConnectionInProgress, syncConnection} from '@libs/actions/connections';
import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {clearPolicyMemberCategoryVisibilityError} from '@libs/actions/Policy/Category';
import {updateMemberRoleInline} from '@libs/actions/Policy/InlineEdit';
import {
    clearAddMemberError,
    clearDeleteMemberError,
    clearInviteDraft,
    clearUpdateMemberRoleError,
    clearWorkspaceOwnerChangeFlow,
    downloadMembersCSV,
    openWorkspaceMembersPage,
    removeMembers,
    setMembersSelectedForRoleChange,
    setWorkspaceMembersSelectedForBulkEdit,
} from '@libs/actions/Policy/Member';
import {setPolicyTravelMemberAccess} from '@libs/actions/Policy/Travel';
import {saveApprovalWorkflowsOnApproversRemoval} from '@libs/actions/Workflow';
import {isRuleBotEnforcingRules} from '@libs/AgentRulesUtils';
import {getLatestErrorMessageField} from '@libs/ErrorUtils';
import {getConnectedHRProvider} from '@libs/merge/HRUtils';
import {showMergeManualSyncLimitModalIfReached} from '@libs/merge/MergeUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {getAssignableOfficeLocations, getMemberOfficeLocation, hasOfficeLocations} from '@libs/OfficeLocationUtils';
import {isPersonalDetailsReady} from '@libs/OptionsListUtils';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {isPolicyReimburser} from '@libs/PolicyMemberRoleUtils';
import {
    areApprovalsEnabled,
    arePaymentsEnabled,
    canEditWorkspaceSettings as canEditWorkspaceSettingsUtil,
    canMemberAssignRole,
    canMemberManageMemberWithRole,
    canMemberRead,
    canMemberWrite,
    canRolePay,
    getConnectionExporters,
    getMemberAccountIDsForWorkspace,
    getPolicyApproverLogins,
    getReimburserEmail,
    canChangeMemberTravelAccess,
    canMemberUseTravel,
    getSelectableRoles,
    goBackFromInvalidPolicy,
    hasBlockingExpensifyCardExpenses,
    isControlPolicy,
    isGroupPolicy,
    isPaidGroupPolicy,
    isPolicyAdmin,
    isPolicyOwner,
    canLeaveWorkspace,
    isSubmitPolicy,
    isWorkspaceProvisionedForTravel,
    PAYER_ROLES,
    shouldHideDynamicExternalWorkflowPeople,
    willRemovalDeactivateExpensifyCard,
} from '@libs/PolicyUtils';
import type {MemberEmailsToAccountIDs} from '@libs/PolicyUtils';
import {getApproverAccountIDsOfOutstandingPolicyReports, getDisplayNameForParticipant} from '@libs/ReportUtils';
import getShouldPopoverUseScrollView from '@libs/shouldPopoverUseScrollView';
import {generateAccountID} from '@libs/UserUtils';
import {getFirstApproverByMemberEmail, hasMultiLevelApprovalWorkflow} from '@libs/WorkflowUtils';

import {close} from '@userActions/Modal';
import {dismissAddedWithPrimaryLoginMessages} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ReactNode} from 'react';
import type {ValueOf} from 'type-fest';

import {useIsFocused} from '@react-navigation/native';
import {createOutstandingReportsForPolicySelector} from '@selectors/Report';
import {Str} from 'expensify-common';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';

import type {WithPolicyAndFullscreenLoadingProps} from './withPolicyAndFullscreenLoading';

import WorkspaceNewRolesBanner from './members/WorkspaceNewRolesBanner';
import withPolicyAndFullscreenLoading from './withPolicyAndFullscreenLoading';
import WorkspacePageWithSections from './WorkspacePageWithSections';

type WorkspaceMembersPageProps = WithPolicyAndFullscreenLoadingProps & PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBERS>;

/**
 * Inverts an object, equivalent of _.invert
 */
function invertObject(object: Record<string, string>): Record<string, string> {
    const invertedEntries = Object.entries(object).map(([key, value]) => [value, key] as const);
    return Object.fromEntries(invertedEntries);
}

/**
 * Resolves an account's ID from the personal-details join, falling back to a generated one when personal details
 * for that email haven't loaded yet, so a member (or their approver) is still shown rather than blanked.
 */
function resolveMemberAccountID(email: string, policyMemberEmailsToAccountIDs: MemberEmailsToAccountIDs): number {
    return policyMemberEmailsToAccountIDs[email] ? Number(policyMemberEmailsToAccountIDs[email]) : generateAccountID(email);
}

function WorkspaceMembersPage({route, policy}: WorkspaceMembersPageProps) {
    const [arePersonalDetailsReady] = useAllPersonalDetails(isPersonalDetailsReady);
    const [ownerDetails] = usePersonalDetail(policy?.ownerAccountID);
    useWorkspaceDocumentTitle(policy?.name, 'common.members');
    const tableRef = useRef<TableHandle<WorkspaceMemberRowData, WorkspaceMembersTableColumnKey, string>>(null);
    const icons = useMemoizedLazyExpensifyIcons(['Building', 'Download', 'Exit', 'Eye', 'FallbackAvatar', 'Location', 'Plus', 'RemoveMembers', 'Sync', 'Table', 'UserPencil']);
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const {showConfirmModal} = useConfirmModal();
    const showRuleBotGuardModal = useRuleBotGuardModal();
    const getWorkspaceMembers = () => {
        if (!canMemberRead(policy, currentUserPersonalDetails.login ?? '', CONST.POLICY.POLICY_FEATURE.MEMBERS)) {
            return;
        }
        const clientMemberEmails = Object.keys(getMemberAccountIDsForWorkspace(policy?.employeeList, employeePersonalDetails));
        openWorkspaceMembersPage(route.params.policyID, clientMemberEmails);
    };
    const {isOffline} = useNetwork({onReconnect: getWorkspaceMembers});
    const {translate, formatPhoneNumber, localeCompare} = useLocalize();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
    const [isLeaveFlowActive, setIsLeaveFlowActive] = useState(false);
    const {isBetaEnabled} = usePermissions();
    const preferredPolicy = usePreferredPolicy();
    const [membersSelectedForBulkEditCount = 0] = useOnyx(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT, {selector: (selection) => selection?.accountIDs.length});
    useEndSelectionWhenBulkEditCleared(membersSelectedForBulkEditCount, () => setSelectedEmployees([]));

    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    const {showDownloadErrorModal} = useAlertModals();
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const isFocused = useIsFocused();
    const policyID = route.params.policyID;
    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`);
    const outstandingReportsForPolicySelector = createOutstandingReportsForPolicySelector(policyID);
    const [outstandingReportsForPolicy] = useOnyx(ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID, {selector: outstandingReportsForPolicySelector});
    const privateIsArchivedMap = usePrivateIsArchivedMap();
    const [invitedEmailsToAccountIDsDraft] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`);
    const [memberBankAccounts] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${policyID}`);
    const {approvalWorkflows, enforcedApprovalWorkflows, approverPendingActionByMemberEmail, shouldUseApprovalWorkflowRules, rulesCollection} = useApprovalWorkflows(policy);

    const shouldShowMemberBankAccounts = isPolicyAdmin(policy) && arePaymentsEnabled(policy);
    const getWorkspaceMembersEvent = useEffectEvent(() => getWorkspaceMembers());

    // The bank accounts are only returned while the workspace shows them, so load the members again when that changes.
    useEffect(() => {
        getWorkspaceMembersEvent();
    }, [shouldShowMemberBankAccounts]);

    const filteredMembers = useWorkspaceMembers(policy);

    const policyMemberEmailsToAccountIDs = getMemberAccountIDsForWorkspace(policy?.employeeList, employeePersonalDetails, true);
    const prevPolicyMemberEmailsToAccountIDs = usePrevious(policyMemberEmailsToAccountIDs);
    const invitedEmails = Object.keys(invitedEmailsToAccountIDsDraft ?? {});

    useEffect(() => {
        if (!isFocused) {
            return;
        }

        if (isEmptyObject(invitedEmailsToAccountIDsDraft) || policyMemberEmailsToAccountIDs === prevPolicyMemberEmailsToAccountIDs) {
            return;
        }

        const tableMembers = tableRef.current?.getProcessedData() ?? [];
        if (!tableMembers.length) {
            return;
        }

        const invitedMemberIndex = tableMembers.findIndex((member) => invitedEmails.includes(member.login));

        if (invitedMemberIndex !== -1) {
            tableRef.current?.scrollToIndex({
                index: invitedMemberIndex,
                animated: false,
                viewPosition: 0.5,
            });
            tableRef.current?.highlightItems(invitedEmails);
            clearInviteDraft(policyID);
        }
    }, [invitedEmailsToAccountIDsDraft, isFocused, policyMemberEmailsToAccountIDs, prevPolicyMemberEmailsToAccountIDs, invitedEmails, policyID]);

    useMergeSyncResultsPage(policyID);

    useSearchBackPress({
        onClearSelection: () => setSelectedEmployees([]),
        onNavigationCallBack: () => Navigation.goBack(),
    });

    // The role change happens on its own screen, which reports the change back by emptying the shared selection.
    // Backing out of that screen drops the selection instead, so only a drop to zero clears the rows here.
    const [membersSelectedForRoleChange] = useOnyx(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE);
    const isRoleChangeSaved = membersSelectedForRoleChange?.policyID === policyID && membersSelectedForRoleChange.logins.length === 0;
    const [wasRoleChangeSaved, setWasRoleChangeSaved] = useState(isRoleChangeSaved);
    if (wasRoleChangeSaved !== isRoleChangeSaved) {
        setWasRoleChangeSaved(isRoleChangeSaved);

        if (isRoleChangeSaved) {
            setSelectedEmployees([]);
        }
    }

    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    const isOfflineAndNoMemberDataAvailable = isEmptyObject(policy?.employeeList) && isOffline;
    const currentUserLogin = currentUserPersonalDetails.login;
    const canEditWorkspaceSettings = canEditWorkspaceSettingsUtil(policy, currentUserLogin);
    const canWriteMembers = canMemberWrite(policy, currentUserLogin ?? '', CONST.POLICY.POLICY_FEATURE.MEMBERS);
    const canLeave = canLeaveWorkspace(policy, currentUserPersonalDetails.accountID, preferredPolicy);

    // Group policies (Collect/Control + Submit) allow member management.
    const canManageMembers = isGroupPolicy(policy);
    const isLoading = !isOfflineAndNoMemberDataAvailable && (!arePersonalDetailsReady || isEmptyObject(policy?.employeeList));

    const isProvisionedForTravel = isWorkspaceProvisionedForTravel(policy?.travelSettings);
    const canSelectMultiple = canWriteMembers && (shouldUseNarrowLayout ? isMobileSelectionModeEnabled : true);

    const blockedEmployees = selectedEmployees.filter((email) => hasBlockingExpensifyCardExpenses(policy, email));
    const removableEmployees = selectedEmployees.filter((email) => !hasBlockingExpensifyCardExpenses(policy, email));
    // Mixed requests skip blocked members so the server can remove the others. If everyone is blocked, the server returns its own error.
    const employeesToRemove = removableEmployees.length > 0 ? removableEmployees : selectedEmployees;
    const employeesToSkip = removableEmployees.length > 0 ? blockedEmployees : [];
    // Members without loaded personal details still have a login in the workspace.
    const getMemberDisplayName = (email: string) =>
        getDisplayNameForParticipant({accountID: policyMemberEmailsToAccountIDs[email], formatPhoneNumber, shouldFallbackToHidden: false}) || formatPhoneNumber(email);
    const getBlockedMemberError = (email: string) => translate('workspace.people.error.removeBlockedByExpensifyCardExpenses', {email: formatPhoneNumber(email)});

    // Says who takes over from a selected approver or exporter. It's shown under the Expensify Card warning when there is one.
    let ownerReplacementNotice: string | undefined;
    const hiddenText = translate('common.hidden');
    // Every member can be selected at once, so both lookups are built once instead of scanning the employee list
    // and the outstanding reports for each selected member.
    const policyApproverLogins = getPolicyApproverLogins(policy, rulesCollection);
    const outstandingReportApproverAccountIDs = getApproverAccountIDsOfOutstandingPolicyReports(outstandingReportsForPolicy, privateIsArchivedMap);
    const approverEmail = removableEmployees.find(
        (selectedEmployee) => policyApproverLogins.has(selectedEmployee) || outstandingReportApproverAccountIDs.has(policyMemberEmailsToAccountIDs[selectedEmployee]),
    );
    if (approverEmail) {
        const approverAccountID = policyMemberEmailsToAccountIDs[approverEmail];
        ownerReplacementNotice = translate(
            'workspace.people.removeMembersWarningPrompt',
            getDisplayNameForParticipant({
                accountID: approverAccountID,
                formatPhoneNumber,
                hiddenTranslation: hiddenText,
            }),
            getDisplayNameForParticipant({
                accountID: policy?.ownerAccountID,
                formatPhoneNumber,
                hiddenTranslation: hiddenText,
            }),
        );
    } else {
        const exporters = getConnectionExporters(policy);
        const userExporter = removableEmployees.find((selectedEmployee) => exporters.includes(selectedEmployee));
        if (userExporter) {
            const exporterAccountID = policyMemberEmailsToAccountIDs[userExporter];
            ownerReplacementNotice = translate('workspace.people.removeMemberPromptExporter', {
                memberName: getDisplayNameForParticipant({
                    accountID: exporterAccountID,
                    formatPhoneNumber,
                    hiddenTranslation: hiddenText,
                }),
                workspaceOwner: getDisplayNameForParticipant({
                    accountID: policy?.ownerAccountID,
                    formatPhoneNumber,
                    hiddenTranslation: hiddenText,
                }),
            });
        }
    }
    const confirmModalPrompt =
        ownerReplacementNotice ??
        translate('workspace.people.removeMembersPrompt', {
            count: employeesToRemove.length,
            memberName: getMemberDisplayName(employeesToRemove.at(0) ?? ''),
        });

    /**
     * Open the modal to invite a user
     */
    const inviteUser = () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        clearInviteDraft(route.params.policyID);
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_INVITE.path));
    };

    /**
     * Remove selected users from the workspace
     * Please see https://github.com/Expensify/App/blob/main/README.md#Security for more details
     */
    const removeUsers = () => {
        // Fall back to the employeeList email and policy owner, so submitters are still reassigned when personal
        // details aren't loaded. Skipping it would leave them submitting to someone no longer on the workspace.
        const ownerEmail = ownerDetails?.login ?? policy?.owner;
        if (ownerEmail && removableEmployees.length > 0) {
            saveApprovalWorkflowsOnApproversRemoval({
                policy,
                approvalWorkflows,
                removedMemberEmails: removableEmployees,
                ownerEmail,
                ownerDetails,
                rules: rulesCollection,
                shouldUseApprovalWorkflowRules,
                currentUserLogin,
            });
        }

        setSelectedEmployees([]);
        const blockedMemberErrors = Object.fromEntries(employeesToSkip.map((email) => [email, getBlockedMemberError(email)]));
        removeMembers(policy, employeesToRemove, policyMemberEmailsToAccountIDs, blockedMemberErrors);
    };

    /**
     * Show the modal to confirm removal of the selected members
     */
    const askForConfirmationToRemove = () => {
        const isRuleBotSelected = selectedEmployees.some((email) => isRuleBotEnforcingRules(policyMemberEmailsToAccountIDs[email], policy));
        if (isRuleBotSelected) {
            showRuleBotGuardModal('remove', policyID);
            return;
        }

        const employeesLosingExpensifyCard = removableEmployees.filter((email) => willRemovalDeactivateExpensifyCard(policy, email));
        let title = translate('workspace.people.removeMembersTitle', {count: employeesToRemove.length});
        let prompt: ReactNode = confirmModalPrompt;
        // Losing a card can't be undone, so its warning comes first, followed by the approver or exporter notice
        if (employeesLosingExpensifyCard.length > 0 && employeesToRemove.length === 1) {
            const memberName = getMemberDisplayName(employeesLosingExpensifyCard.at(0) ?? '');
            title = translate('workspace.people.removeMemberWithNameTitle', {memberName});
            prompt = (
                <BulkActionConfirmationPrompt message={translate('workspace.people.removeMemberPromptExpensifyCardDeactivation', {memberName})}>
                    {!!ownerReplacementNotice && <Text style={styles.mt3}>{ownerReplacementNotice}</Text>}
                </BulkActionConfirmationPrompt>
            );
        } else if (employeesLosingExpensifyCard.length > 0) {
            // The "others" sentence says they have no card or keep it through another workspace. That isn't true of blocked members, so only members being removed count toward hasOthers.
            const hasOthers = employeesLosingExpensifyCard.length < removableEmployees.length;
            title = translate('workspace.people.removeMembersWithCountTitle', {count: employeesToRemove.length});
            prompt = (
                <BulkActionConfirmationPrompt
                    message={translate(
                        hasOthers ? 'workspace.people.removeMembersPromptExpensifyCardDeactivationWithOthers' : 'workspace.people.removeMembersPromptExpensifyCardDeactivation',
                    )}
                    consequences={employeesLosingExpensifyCard.map((email) => {
                        const name = getMemberDisplayName(email);
                        const login = formatPhoneNumber(email);
                        return name === login ? login : `${name} (${login})`;
                    })}
                >
                    {!!ownerReplacementNotice && <Text style={styles.mt3}>{ownerReplacementNotice}</Text>}
                </BulkActionConfirmationPrompt>
            );
        }

        if (employeesToSkip.length > 0) {
            prompt = (
                <View>
                    {typeof prompt === 'string' ? <Text>{prompt}</Text> : prompt}
                    {employeesToSkip.map((email) => (
                        <Text
                            key={email}
                            style={styles.mt3}
                        >
                            {getBlockedMemberError(email)}
                        </Text>
                    ))}
                </View>
            );
        }

        showConfirmModal({
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            title,
            prompt,
            shouldEnablePromptScroll: true,
            confirmText: translate('common.remove'),
            cancelText: translate('common.cancel'),
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }

            removeUsers();
        });
    };

    /** Opens the member details page */
    const openMemberDetails = (accountID: number, login?: string) => {
        const isNonownerSelf = accountID === currentUserPersonalDetails.accountID && !isPolicyOwner(policy, accountID);
        if ((!canWriteMembers && !isNonownerSelf) || !canManageMembers) {
            // Pass the login so ProfilePage can render a fallback identity for members whose personal details
            // aren't loaded (their accountID is generated and can't be resolved from a spinner otherwise).
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(accountID, login)));
            return;
        }
        clearWorkspaceOwnerChangeFlow(policyID);
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            Navigation.navigate(ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(route.params.policyID, accountID));
        });
    };

    const dismissError = (login: string, accountID: number, pendingAction?: PendingAction, hasCategoryVisibilityError = false, hasMemberError = true) => {
        if (hasCategoryVisibilityError) {
            clearPolicyMemberCategoryVisibilityError(route.params.policyID, login);
        }

        // Only a category visibility change failed, so the member is left as is: clearing an add error would remove them
        if (!hasMemberError) {
            return;
        }

        if (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            clearDeleteMemberError(route.params.policyID, login);
            return;
        }

        if (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE) {
            clearUpdateMemberRoleError(route.params.policyID, login);
            return;
        }

        clearAddMemberError(route.params.policyID, login, accountID);
    };

    const changeMemberRole = (login: string, accountID: number, currentRole: string | undefined, newRole: ValueOf<typeof CONST.POLICY.ROLE>) => {
        if (newRole === currentRole || !canMemberAssignRole(policy, currentUserLogin ?? '', newRole)) {
            return;
        }

        // A reimburser must stay a valid payer, so reject any role that cannot pay.
        if (getReimburserEmail(policy) === login && !canRolePay(newRole)) {
            return;
        }

        if (newRole !== CONST.POLICY.ROLE.ADMIN && isRuleBotEnforcingRules(accountID, policy)) {
            showRuleBotGuardModal('changeRole', policyID);
            return;
        }

        updateMemberRoleInline(policy, login, accountID, currentRole, newRole);
    };

    const invitedPrimaryToSecondaryLogins = invertObject(policy?.primaryLoginsInvited ?? {});
    const isControlPolicyWithWideLayout = !shouldUseNarrowLayout && isControlPolicy(policy);
    const isWideTableLayout = !shouldUseNarrowLayout && !isMediumScreenWidth;
    const hasAnyCustomField1 = filteredMembers.some(({policyEmployee}) => !!policyEmployee.employeeUserID);
    const hasAnyCustomField2 = filteredMembers.some(({policyEmployee}) => !!policyEmployee.employeePayrollID);
    const shouldShowCustomField1Column = isControlPolicyWithWideLayout && hasAnyCustomField1;
    const shouldShowCustomField2Column = isControlPolicyWithWideLayout && hasAnyCustomField2;
    const shouldShowOfficeLocations = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS) && hasOfficeLocations(policy);
    const shouldShowOfficeLocationColumn = !shouldUseNarrowLayout && shouldShowOfficeLocations;
    const officeLocations = getAssignableOfficeLocations(policy, translate, localeCompare);
    const shouldShowBankAccountColumn = !shouldUseNarrowLayout && !isMediumScreenWidth && shouldShowMemberBankAccounts;
    const isTravelMemberAccessBetaEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS);
    const shouldShowTravelColumn = !shouldUseNarrowLayout && isProvisionedForTravel && isTravelMemberAccessBetaEnabled;

    // Unlike the custom fields, this column applies to every workspace type, so it isn't gated on Control.
    const isApprovalsEnabled = areApprovalsEnabled(policy);
    const firstApproverByMemberEmail = getFirstApproverByMemberEmail(enforcedApprovalWorkflows);
    // A Dynamic External Workflow set to hide people takes the approval configuration off screen everywhere it is
    // surfaced, so the column goes with it rather than showing approvers the workspace is hiding.
    const shouldShowApproverColumn = isWideTableLayout && isApprovalsEnabled && !shouldHideDynamicExternalWorkflowPeople(policy) && !isEmptyObject(firstApproverByMemberEmail);
    const shouldUseOrdinalApproverLabel = hasMultiLevelApprovalWorkflow(enforcedApprovalWorkflows);

    // Submit workspaces have a flat role model where every member, including the owner, is an Editor.
    const isSubmitWorkspace = isSubmitPolicy(policy);

    const isSelectionModeActive = selectedEmployees.length > 0 || isMobileSelectionModeEnabled;
    // Role assignment is a Collect/Control capability. Submit locks every member to Editor.
    const canAssignMemberRole = isGroupPolicy(policy) && !isSubmitWorkspace;

    const selectablePayerRoles = getSelectableRoles(policy, currentUserLogin ?? '', [...PAYER_ROLES]);
    const policyRoles = Object.values(CONST.POLICY.ROLE);
    const data: WorkspaceMemberRowData[] = filteredMembers.map(({policyEmployee, accountID, details, hasKnownAccountID}) => {
        const isPendingDeleteOrError = canEditWorkspaceSettings && (policyEmployee.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || !isEmptyObject(policyEmployee.errors));
        const employeeRole = policyRoles.find((policyRole) => policyRole === policyEmployee.role);
        const login = details.login ?? '';
        const isOwner = policy?.owner === login;
        // Submit still shows the owner as Editor. Collect and Control keep the employee's real role so the Role column matches the member details page.
        const role = isOwner && isSubmitWorkspace ? CONST.POLICY.ROLE.EDITOR : employeeRole;
        const memberEmail = formatPhoneNumber(login);
        const memberName = temporaryGetDisplayNameOrDefault({
            passedPersonalDetails: details,
            translate,
            formatPhoneNumber,
        });
        const isCurrentUser = accountID === session?.accountID;
        const isReimburser = isPolicyReimburser(policy, login);
        const canEditRole =
            canAssignMemberRole &&
            !isSelectionModeActive &&
            !isPendingDeleteOrError &&
            !isOwner &&
            !isCurrentUser &&
            canMemberAssignRole(policy, currentUserLogin ?? '', policyEmployee.role) &&
            (!isReimburser || selectablePayerRoles.some((payerRole) => payerRole !== policyEmployee.role));
        const approver = shouldShowApproverColumn ? firstApproverByMemberEmail[login] : undefined;
        const approverAccountID = approver ? resolveMemberAccountID(approver.email, policyMemberEmailsToAccountIDs) : undefined;
        const approverDisplayName = approver && Str.isSMSLogin(approver.displayName) ? formatPhoneNumber(approver.displayName) : (approver?.displayName ?? '');
        return {
            approverAccountID,
            approverDisplayName,
            approverLogin: approver?.email,
            approverPendingAction: approverPendingActionByMemberEmail[login],
            keyForList: login,
            role,
            isOwner,
            login,
            accountID,
            name: memberName,
            email: memberEmail,
            employeeUserID: policyEmployee.employeeUserID,
            employeePayrollID: policyEmployee.employeePayrollID,
            officeLocationName: shouldShowOfficeLocationColumn ? getMemberOfficeLocation(officeLocations, policyEmployee.officeID)?.name : undefined,
            hasBankAccount: !!memberBankAccounts?.[accountID],
            bankAccountLastFour: memberBankAccounts?.[accountID]?.bankAccountLastFour,
            isInteractive: !details.isOptimisticPersonalDetail,
            isSelectionDisabled:
                !canWriteMembers ||
                accountID === policy?.ownerAccountID ||
                accountID === session?.accountID ||
                !canMemberManageMemberWithRole(policy, currentUserLogin ?? '', policyEmployee.role),
            shouldShowEmployeeUserID: shouldShowCustomField1Column,
            shouldShowEmployeePayrollID: shouldShowCustomField2Column,
            errors: getLatestErrorMessageField({errors: {...policyEmployee.errorFields?.categoryVisibility, ...policyEmployee.errors}}),
            pendingAction: policyEmployee.pendingAction ?? policyEmployee.pendingFields?.categoryVisibility ?? policyEmployee.pendingFields?.canUseTravel,
            disabled: isPendingDeleteOrError,
            canEditRole,
            onChangeRole: (newRole) => changeMemberRole(login, accountID, policyEmployee.role, newRole),
            canUseTravel: shouldShowTravelColumn ? canMemberUseTravel(policy, login) : undefined,
            // A member without a loaded accountID would be sent to the server under an accountID it doesn't know
            canEditTravelAccess:
                canChangeMemberTravelAccess(policy, policyEmployee, isTravelMemberAccessBetaEnabled) && !isSelectionModeActive && !isPendingDeleteOrError && hasKnownAccountID,
            onChangeTravelAccess: (canUseTravel) => setPolicyTravelMemberAccess(policy, [{email: login, accountID}], canUseTravel),
            // Note which secondary login was used to invite this primary login
            invitedSecondaryLogin: details?.login ? (invitedPrimaryToSecondaryLogins[details.login] ?? '') : '',
            action: () => openMemberDetails(accountID, login),
            dismissError: () =>
                dismissError(login, accountID, policyEmployee.pendingAction, !isEmptyObject(policyEmployee.errorFields?.categoryVisibility), !isEmptyObject(policyEmployee.errors)),
        };
    });

    let headerMessage;
    if (isOfflineAndNoMemberDataAvailable) {
        headerMessage = translate('workspace.common.mustBeOnlineToViewMembers');
    } else {
        headerMessage = !isLoading && isEmptyObject(policy?.employeeList) ? translate('workspace.common.memberNotFound') : '';
    }

    const memberCount = data.filter((member) => member.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;
    const connectedHRProvider = getConnectedHRProvider(policy);
    const shouldShowHRSyncLink = canEditWorkspaceSettings && !!connectedHRProvider;
    const isMergeHRSyncInProgress =
        connectedHRProvider?.connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR &&
        policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]?.lastSync?.syncStatus === CONST.MERGE.SYNC_STATUS.SYNCING;
    const isHRSyncInProgress =
        shouldShowHRSyncLink &&
        (isMergeHRSyncInProgress || (connectionSyncProgress?.connectionName === connectedHRProvider?.connectionName && isConnectionInProgress(connectionSyncProgress, policy)));
    const isPendingAddOrDelete =
        isOffline && data?.some((member) => member.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || member.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

    const getHeaderContent = () => (
        <>
            <WorkspaceNewRolesBanner policy={policy} />
            <View style={shouldUseNarrowLayout ? [styles.workspaceSectionMobile, styles.pr5] : styles.workspaceSection}>
                <View style={[styles.pl5, styles.mb5, styles.mt3, styles.flexRow, styles.alignItemsCenter]}>
                    <Text style={[styles.textSupporting, styles.flexShrink1, isPendingAddOrDelete && styles.offlineFeedbackPending]}>
                        {translate('workspace.people.workspaceMembersCount', memberCount)}
                        {shouldShowHRSyncLink && '. '}
                        {shouldShowHRSyncLink && (
                            <TextLink
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.CONFIGURE_HR_SYNC_LINK}
                                onPress={() => Navigation.navigate(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.PEOPLE))}
                            >
                                {translate('workspace.people.configureHRSync', connectedHRProvider?.displayName ?? '')}
                            </TextLink>
                        )}
                    </Text>
                    {shouldShowHRSyncLink && isHRSyncInProgress && (
                        <ActivityIndicator
                            size="small"
                            style={styles.ml2}
                        />
                    )}
                </View>
                {!isEmptyObject(invitedPrimaryToSecondaryLogins) && (
                    <MessagesRow
                        type="success"
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        messages={{0: translate('workspace.people.addedWithPrimary')}}
                        containerStyles={[styles.pb5, styles.ph5]}
                        onDismiss={() => dismissAddedWithPrimaryLoginMessages(policyID)}
                    />
                )}
            </View>
        </>
    );

    const editSelectedEmployees = (bulkEditRoute: Route) => {
        setWorkspaceMembersSelectedForBulkEdit(
            policyID,
            selectedEmployees.map((login) => policyMemberEmailsToAccountIDs[login]).filter((accountID) => accountID !== undefined),
        );
        Navigation.navigate(bulkEditRoute);
    };

    const getBulkActionsButtonOptions = () => {
        const selectedEmployeesRoles = selectedEmployees.map((email) => {
            return policy?.employeeList?.[email]?.role;
        });
        const canManageSelectedEmployees = selectedEmployeesRoles.every((role) => canMemberManageMemberWithRole(policy, currentUserLogin ?? '', role));
        const options: Array<DropdownOption<WorkspaceMemberBulkActionType>> = [];

        // The Authorized Payer (reimburser) must stay a valid payer, so a selection holding them may only be moved to a role that can pay.
        const reimburserEmail = getReimburserEmail(policy);
        const hasAtLeastOnePayer = !!reimburserEmail && selectedEmployees.includes(reimburserEmail);
        const selectableRoles = getSelectableRoles(policy, currentUserLogin ?? '', hasAtLeastOnePayer ? [...PAYER_ROLES] : undefined);

        if (isPaidGroupPolicy(policy) && canManageSelectedEmployees && selectableRoles.length > 0) {
            options.push({
                text: translate('workspace.people.changeRole'),
                value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.CHANGE_ROLE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.BULK_ACTIONS_CHANGE_ROLE,
                icon: icons.UserPencil,
                shouldSkipFocusRestore: true,
                onSelected: () => {
                    setMembersSelectedForRoleChange(policyID, selectedEmployees);
                    Navigation.navigate(ROUTES.WORKSPACE_MEMBERS_ROLE.getRoute(policyID));
                },
            });
        }

        if (isPaidGroupPolicy(policy) && shouldShowOfficeLocations) {
            options.push({
                text: translate('workspace.people.changeOfficeLocation'),
                value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.CHANGE_OFFICE_LOCATION,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.BULK_ACTIONS_CHANGE_OFFICE_LOCATION,
                icon: icons.Location,
                onSelected: () => editSelectedEmployees(ROUTES.WORKSPACE_MEMBERS_CHANGE_OFFICE_LOCATION.getRoute(policyID)),
            });
        }

        if (
            isPaidGroupPolicy(policy) &&
            policy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE &&
            isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS)
        ) {
            options.push({
                text: translate('workspace.people.changeWorkArrangement'),
                value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.CHANGE_WORK_ARRANGEMENT,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.BULK_ACTIONS_CHANGE_WORK_ARRANGEMENT,
                icon: icons.Building,
                onSelected: () => editSelectedEmployees(ROUTES.WORKSPACE_MEMBERS_CHANGE_WORK_ARRANGEMENT.getRoute(policyID)),
            });
        }

        if (isPolicyAdmin(policy) && isControlPolicy(policy) && !!policy?.areCategoriesEnabled) {
            options.push({
                text: translate('workspace.people.editCategoryVisibility'),
                value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.EDIT_CATEGORY_VISIBILITY,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.BULK_ACTIONS_EDIT_CATEGORY_VISIBILITY,
                icon: icons.Eye,
                onSelected: () => editSelectedEmployees(ROUTES.WORKSPACE_MEMBERS_BULK_CATEGORY_VISIBILITY.getRoute(policyID)),
            });
        }

        if (canManageSelectedEmployees) {
            options.push({
                text: translate('workspace.people.removeMembersTitle', {count: selectedEmployees.length}),
                value: CONST.POLICY.MEMBERS_BULK_ACTION_TYPES.REMOVE,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.BULK_ACTIONS_REMOVE,
                icon: icons.RemoveMembers,
                shouldSkipFocusRestore: true,
                onSelected: askForConfirmationToRemove,
            });
        }

        return options;
    };

    const showRequiresInternetModal = () => {
        showConfirmModal({
            title: translate('common.youAppearToBeOffline'),
            prompt: translate('common.thisFeatureRequiresInternet'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
            shouldHandleNavigationBack: true,
        });
    };

    let secondaryActions: Array<DropdownOption<ValueOf<typeof CONST.POLICY.SECONDARY_ACTIONS>>>;
    if (!canWriteMembers) {
        secondaryActions = [];
    } else {
        const menuItems: Array<DropdownOption<ValueOf<typeof CONST.POLICY.SECONDARY_ACTIONS>>> = [
            {
                icon: icons.Table,
                text: translate('spreadsheet.importSpreadsheet'),
                onSelected: () => {
                    if (isAccountLocked) {
                        showLockedAccountModal();
                        return;
                    }
                    if (isOffline) {
                        close(showRequiresInternetModal);
                        return;
                    }
                    Navigation.navigate(ROUTES.WORKSPACE_MEMBERS_IMPORT.getRoute(policyID));
                },
                value: CONST.POLICY.SECONDARY_ACTIONS.IMPORT_SPREADSHEET,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.MORE_MENU_IMPORT_SPREADSHEET,
            },
            {
                icon: icons.Download,
                text: translate('spreadsheet.downloadCSV'),
                onSelected: () => {
                    if (isOffline) {
                        close(showRequiresInternetModal);
                        return;
                    }
                    close(() => {
                        downloadMembersCSV(policyID, shouldUseApprovalWorkflowRules, showDownloadErrorModal, translate);
                    });
                },
                value: CONST.POLICY.SECONDARY_ACTIONS.DOWNLOAD_CSV,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.MORE_MENU_DOWNLOAD_CSV,
            },
        ];
        const hrProvider = getConnectedHRProvider(policy);
        if (hrProvider) {
            menuItems.push({
                icon: icons.Sync,
                text: translate('workspace.people.syncWithHR', hrProvider.displayName),
                onSelected: () => {
                    if (isOffline) {
                        close(showRequiresInternetModal);
                        return;
                    }
                    if (showMergeManualSyncLimitModalIfReached(policy, hrProvider.connectionName, translate, showConfirmModal)) {
                        return;
                    }
                    close(() => syncConnection(policy, hrProvider.connectionName));
                },
                value: CONST.POLICY.SECONDARY_ACTIONS.SYNC_WITH_HR,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.MORE_MENU_SYNC_WITH_HR,
                disabled: isHRSyncInProgress,
            });
        }
        secondaryActions = menuItems;
    }

    if (canLeave) {
        secondaryActions.push({
            icon: icons.Exit,
            text: translate('common.leaveWorkspace'),
            value: CONST.POLICY.SECONDARY_ACTIONS.LEAVE_WORKSPACE,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.LEAVE_WORKSPACE,
            shouldSkipFocusRestore: true,
            onSelected: () => setIsLeaveFlowActive(true),
        });
    }

    const getHeaderButtons = () => {
        if (!canWriteMembers && !canLeave) {
            return null;
        }
        const bulkActionOptions = getBulkActionsButtonOptions();

        // The wide layout offers these actions in the floating bar over the table instead, so its header keeps the
        // page's own buttons no matter what is selected.
        return shouldUseNarrowLayout && canSelectMultiple ? (
            <ButtonWithDropdownMenu<WorkspaceMemberBulkActionType>
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                shouldAlwaysShowDropdownMenu
                customText={translate('workspace.common.selected', {count: selectedEmployees.length})}
                size={CONST.BUTTON_SIZE.MEDIUM}
                onPress={() => null}
                options={bulkActionOptions}
                shouldPopoverUseScrollView={getShouldPopoverUseScrollView(bulkActionOptions)}
                isSplitButton={false}
                style={[shouldDisplayButtonsInSeparateLine && styles.flexGrow1, shouldDisplayButtonsInSeparateLine && styles.mb3]}
                isDisabled={!selectedEmployees.length}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.BULK_ACTIONS_DROPDOWN}
                testID="WorkspaceMembersPage-header-dropdown-menu-button"
            />
        ) : (
            <View style={[styles.flexRow, styles.gap2]}>
                {canWriteMembers && (
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={inviteUser}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.INVITE_BUTTON}
                        innerStyles={[shouldDisplayButtonsInSeparateLine && styles.alignItemsCenter]}
                        style={[shouldDisplayButtonsInSeparateLine && styles.flexGrow1, shouldDisplayButtonsInSeparateLine && styles.mb3]}
                    >
                        <Button.Icon src={icons.Plus} />
                        <Button.Text>{translate('workspace.invite.member')}</Button.Text>
                    </Button>
                )}
                <ButtonWithDropdownMenu
                    onPress={() => {}}
                    shouldAlwaysShowDropdownMenu
                    customText={translate('common.more')}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.MORE_DROPDOWN}
                    options={secondaryActions}
                    isSplitButton={false}
                    wrapperStyle={styles.flexGrow0}
                />
            </View>
        );
    };

    const selectionModeHeader = isMobileSelectionModeEnabled && shouldUseNarrowLayout;
    let tableHeaderComponent: React.ReactElement | undefined;
    if (data.length > 0) {
        tableHeaderComponent = shouldUseNarrowLayout ? (
            getHeaderContent()
        ) : (
            <>
                {!!headerMessage && (
                    <View style={[styles.ph5, styles.pb5]}>
                        <Text style={[styles.textLabel, styles.colorMuted, styles.minHeight5]}>{headerMessage}</Text>
                    </View>
                )}
                {getHeaderContent()}
            </>
        );
    }

    return (
        <WorkspacePageWithSections
            headerText={selectionModeHeader ? translate('common.selectMultiple') : translate('workspace.common.members')}
            route={route}
            headerContent={!shouldDisplayButtonsInSeparateLine && getHeaderButtons()}
            testID="WorkspaceMembersPage"
            shouldShowLoading={false}
            shouldUseHeadlineHeader={!selectionModeHeader}
            shouldShowOfflineIndicatorInWideScreen
            shouldShowNonAdmin
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            onBackButtonPress={() => {
                if (isMobileSelectionModeEnabled) {
                    setSelectedEmployees([]);
                    turnOffMobileSelectionMode();
                    return;
                }
                Navigation.goBack();
            }}
        >
            {() => (
                <>
                    {isLeaveFlowActive && (
                        <LeaveWorkspaceFlow
                            policyID={policyID}
                            onDismiss={() => setIsLeaveFlowActive(false)}
                            onLeave={goBackFromInvalidPolicy}
                        />
                    )}
                    {shouldDisplayButtonsInSeparateLine && <View style={pageGutter}>{getHeaderButtons()}</View>}
                    {!shouldUseNarrowLayout && data.length === 0 && (
                        <>
                            {!!headerMessage && (
                                <View style={[styles.ph5, styles.pb5]}>
                                    <Text style={[styles.textLabel, styles.colorMuted, styles.minHeight5]}>{headerMessage}</Text>
                                </View>
                            )}
                            {getHeaderContent()}
                        </>
                    )}

                    <WorkspaceMembersTable
                        ref={tableRef}
                        members={data}
                        policy={policy}
                        rulesCollection={rulesCollection}
                        canSelectMembers={canWriteMembers}
                        selectedKeys={selectedEmployees}
                        shouldShowCustomField1Column={shouldShowCustomField1Column}
                        shouldShowCustomField2Column={shouldShowCustomField2Column}
                        shouldShowApproverColumn={shouldShowApproverColumn}
                        shouldUseOrdinalApproverLabel={shouldUseOrdinalApproverLabel}
                        shouldShowOfficeLocationColumn={shouldShowOfficeLocationColumn}
                        shouldShowBankAccountColumn={shouldShowBankAccountColumn}
                        shouldShowTravelColumn={shouldShowTravelColumn}
                        onRowSelectionChange={setSelectedEmployees}
                        headerComponent={tableHeaderComponent}
                        bulkActionOptions={canWriteMembers ? getBulkActionsButtonOptions() : undefined}
                    />
                </>
            )}
        </WorkspacePageWithSections>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceMembersPage);
