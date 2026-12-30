/**
 * Builds the rows of the Workspaces list and picks the selected ones. A hook rather than inline page code, because
 * React Compiler can't tell that the page's bulk actions leave the rows alone, and would rebuild them on every render.
 */
import type {WorkspaceRowData} from '@components/Tables/WorkspaceListTable';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import usePermissions from '@hooks/usePermissions';
import {selectPersonalDetailsFromState} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {dismissWorkspaceError} from '@libs/actions/Policy/Policy';
import openInternalRouteInNewTab from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import Navigation from '@libs/Navigation/Navigation';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {isPaidGroupPolicyByType} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {createDisplayDetailsByAccountIDsSelector} from '@src/selectors/PersonalDetails';
import {workspaceListDataSelector} from '@src/selectors/Policy';

function useWorkspaceRows(selectedPolicyIDs: string[], duplicateWorkspacePolicyID: string | undefined) {
    const {translate, formatPhoneNumber} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isBetaEnabled} = usePermissions();
    const canUseArchivePolicies = isBetaEnabled(CONST.BETAS.ARCHIVE_POLICIES);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);

    const {
        workspaceListData: {workspaceListPolicies, copySettingsEligibleTargets, reimburserPolicyIDs},
        ownerDisplayDetails,
    } = useOnyxState((state) => {
        const workspaceListData = workspaceListDataSelector(state[ONYXKEYS.COLLECTION.POLICY], state[ONYXKEYS.SESSION]?.email, canUseArchivePolicies);
        const ownerAccountIDs = new Set<number>();
        for (const policy of workspaceListData.workspaceListPolicies) {
            const ownerAccountID = policy.isJoinRequestPending && policy.nonMemberDetails ? policy.nonMemberDetails.ownerAccountID : policy.ownerAccountID;
            if (ownerAccountID !== undefined) {
                ownerAccountIDs.add(ownerAccountID);
            }
        }

        return {
            workspaceListData,
            ownerDisplayDetails: selectPersonalDetailsFromState(state, createDisplayDetailsByAccountIDsSelector(Array.from(ownerAccountIDs))),
        };
    });

    // A workspace can copy its settings when there is at least one other eligible target.
    const isWorkspaceEligibleToCopy = (policyID: string) =>
        copySettingsEligibleTargets.length > 1 || (copySettingsEligibleTargets.length === 1 && copySettingsEligibleTargets.at(0) !== policyID);

    const navigateToWorkspace = (policyID: string, event?: ModifiedMouseEvent) => {
        const workspaceRoute = shouldUseNarrowLayout ? ROUTES.WORKSPACE_INITIAL.getRoute(policyID) : ROUTES.WORKSPACE_OVERVIEW.getRoute(policyID);
        if (openInternalRouteInNewTab(workspaceRoute, event)) {
            return;
        }
        Navigation.navigate(workspaceRoute);
    };

    const workspaceRows: WorkspaceRowData[] = [];

    for (const policy of workspaceListPolicies) {
        if (policy.isJoinRequestPending && policy.nonMemberDetails) {
            const {policyID, ownerAccountID, ownerEmail, ownerDefaultAvatar} = policy.nonMemberDetails;
            let ownerDetails = ownerAccountID ? ownerDisplayDetails[ownerAccountID] : undefined;

            // The owner of a policy the user only requested to join is usually not in the personal details list,
            // so fall back to the owner email and default avatar the join request already provides.
            if (!ownerDetails && ownerAccountID && ownerEmail) {
                ownerDetails = {
                    accountID: ownerAccountID,
                    login: ownerEmail,
                    displayName: ownerEmail,
                    avatar: ownerDefaultAvatar,
                };
            }

            const pendingWorkspaceRow: WorkspaceRowData = {
                keyForList: policyID,
                policyID,
                disabled: true,
                errors: undefined,
                type: policy.nonMemberDetails.type,
                title: policy.nonMemberDetails.name,
                role: CONST.POLICY.ROLE.USER,
                isDeleted: false,
                isArchived: false,
                isJoinRequestPending: true,
                isEligibleToCopy: false,
                isReimburser: false,
                isDefault: activePolicyID === policyID,
                shouldAnimateInHighlight: duplicateWorkspacePolicyID === policyID,
                ownerAccountID,
                ownerLogin: ownerDetails ? ownerDetails.login : undefined,
                ownerAvatar: ownerDetails ? ownerDetails.avatar : undefined,
                ownerName: ownerDetails ? temporaryGetDisplayNameOrDefault({passedPersonalDetails: ownerDetails, translate, formatPhoneNumber}) : undefined,
                iconType: policy.nonMemberDetails.avatar ? CONST.ICON_TYPE_AVATAR : CONST.ICON_TYPE_ICON,
                icon: policy.nonMemberDetails.avatar ? policy.nonMemberDetails.avatar : undefined,
                action: () => null,
                dismissError: () => null,
            };

            workspaceRows.push(pendingWorkspaceRow);
        } else {
            const ownerDetails = policy.ownerAccountID ? ownerDisplayDetails[policy.ownerAccountID] : undefined;
            const policyID = policy.id;
            const isEligibleToCopy = isWorkspaceEligibleToCopy(policyID) && isPaidGroupPolicyByType(policy.type);

            const workspaceRow: WorkspaceRowData = {
                keyForList: policyID,
                policyID,
                disabled: policy.isPendingDelete || policy.isPendingBulkArchive,
                errors: policy.errors,
                type: policy.type,
                title: policy.name,
                role: policy.role,
                ownerAccountID: policy.ownerAccountID,
                isJoinRequestPending: false,
                isArchived: policy.isArchived,
                isEligibleToCopy,
                isReimburser: reimburserPolicyIDs.includes(policyID),
                shouldAnimateInHighlight: duplicateWorkspacePolicyID === policyID,
                isDefault: activePolicyID === policyID,
                isDeleted: policy.isPendingDelete,
                ownerLogin: ownerDetails ? ownerDetails.login : undefined,
                ownerAvatar: ownerDetails ? ownerDetails.avatar : undefined,
                ownerName: ownerDetails ? temporaryGetDisplayNameOrDefault({passedPersonalDetails: ownerDetails, translate, formatPhoneNumber}) : undefined,
                iconType: policy.avatarURL ? CONST.ICON_TYPE_AVATAR : CONST.ICON_TYPE_ICON,
                icon: policy.avatarURL,
                pendingAction: policy.isPendingBulkArchive ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : policy.pendingAction,
                action: (event) => navigateToWorkspace(policyID, event),
                dismissError: () => dismissWorkspaceError(policyID, policy.pendingAction),
            };

            workspaceRows.push(workspaceRow);
        }
    }

    const selectedRows = workspaceRows.filter((row) => selectedPolicyIDs.includes(row.policyID));

    return {workspaceRows, selectedRows};
}

export default useWorkspaceRows;
