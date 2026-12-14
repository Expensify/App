import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import type {TableHandle} from '@components/Table';
import type {WorkspaceRowData, WorkspaceTableColumnKey} from '@components/Tables/WorkspaceListTable';
import WorkspaceListTable from '@components/Tables/WorkspaceListTable';
import WorkspaceListLayout, {WorkspaceListHeaderContent} from '@components/WorkspaceListLayout';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useDocumentTitle from '@hooks/useDocumentTitle';
import {useIsAppLoadPending} from '@hooks/useInFlightRequests';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDuplicateWorkspace, dismissWorkspaceError} from '@libs/actions/Policy/Policy';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import openInternalRouteInNewTab from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {WorkspaceNavigatorParamList} from '@libs/Navigation/types';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {isPaidGroupPolicyByType} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {createDisplayDetailsByAccountIDsSelector} from '@src/selectors/PersonalDetails';
import {createCopySettingsEligibleTargetsSelector, createWorkspaceListPoliciesSelector} from '@src/selectors/Policy';

import {useFocusEffect, useRoute} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import ArchiveWorkspaceFlow from './archiveWorkspace/ArchiveWorkspaceFlow';
import CopyPolicySettingsProgressModal from './copyPolicySettings/CopyPolicySettingsProgressModal';
import DeleteWorkspaceFlow from './deleteWorkspace/DeleteWorkspaceFlow';

function WorkspacesListPage() {
    const tableRef = useRef<TableHandle<WorkspaceRowData, WorkspaceTableColumnKey, string>>(null);
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    useDocumentTitle(translate('common.workspaces'));
    const {isOffline} = useNetwork();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const isAppLoadPending = useIsAppLoadPending();
    const shouldShowLoadingIndicator = isAppLoadPending && !isOffline;
    const route = useRoute<PlatformStackRouteProp<WorkspaceNavigatorParamList, typeof SCREENS.WORKSPACES_LIST>>();
    const {isRestrictedPolicyCreation} = usePreferredPolicy();
    const {isBetaEnabled} = usePermissions();
    const canUseArchivePolicies = isBetaEnabled(CONST.BETAS.ARCHIVE_POLICIES);
    const [duplicateWorkspace] = useOnyx(ONYXKEYS.DUPLICATE_WORKSPACE);

    // Light, flat projection of the policy collection. Deep, frequently mutated policy fields (isLoading*
    // flags, employeeList, connections, etc.) are excluded, so background writes to them no longer commit
    // this page. Per-row error indicators subscribe to those fields themselves in WorkspaceRowBrickRoadIndicator.
    const [workspaceListPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createWorkspaceListPoliciesSelector(session?.email, canUseArchivePolicies)});

    // IDs of every workspace eligible as a copy-settings target. Derived once per policy write (not per row) so each row can cheaply decide whether to offer "Copy settings".
    const [copySettingsEligibleTargets] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createCopySettingsEligibleTargetsSelector(session?.email)});

    // A workspace can copy its settings when there is at least one other eligible target.
    const isWorkspaceEligibleToCopy = (policyID: string) =>
        !!copySettingsEligibleTargets && (copySettingsEligibleTargets.length > 1 || (copySettingsEligibleTargets.length === 1 && copySettingsEligibleTargets.at(0) !== policyID));

    const [policyIDToDelete, setPolicyIDToDelete] = useState<string>();
    const [policyIDToArchive, setPolicyIDToArchive] = useState<string>();

    // Narrow subscription keeping the owner name/avatar columns reactive without re-rendering the page
    // when anything else in the personal details list changes.
    const ownerAccountIDs = [
        ...new Set(
            (workspaceListPolicies ?? [])
                .map((policy) => (policy.isJoinRequestPending && policy.nonMemberDetails ? policy.nonMemberDetails.ownerAccountID : policy.ownerAccountID))
                .filter((id): id is number => id !== undefined),
        ),
    ];
    const [ownerDisplayDetails] = useAllPersonalDetails(createDisplayDetailsByAccountIDsSelector(ownerAccountIDs));

    const navigateToWorkspace = (policyID: string, event?: ModifiedMouseEvent) => {
        const workspaceRoute = shouldUseNarrowLayout ? ROUTES.WORKSPACE_INITIAL.getRoute(policyID) : ROUTES.WORKSPACE_OVERVIEW.getRoute(policyID);
        if (openInternalRouteInNewTab(workspaceRoute, event)) {
            return;
        }
        Navigation.navigate(workspaceRoute);
    };

    /**
     * Add free policies (workspaces) to the list of menu items and returns the list of menu items
     */
    const workspaceRows: WorkspaceRowData[] = [];

    for (const policy of workspaceListPolicies ?? []) {
        if (policy.isJoinRequestPending && policy.nonMemberDetails) {
            const {policyID, ownerAccountID, ownerEmail, ownerDefaultAvatar} = policy.nonMemberDetails;
            let ownerDetails = ownerAccountID ? ownerDisplayDetails?.[ownerAccountID] : undefined;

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
                isDefault: activePolicyID === policyID,
                shouldAnimateInHighlight: duplicateWorkspace?.policyID === policyID,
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
            const ownerDetails = policy.ownerAccountID ? ownerDisplayDetails?.[policy.ownerAccountID] : undefined;
            const policyID = policy.id;
            const isEligibleToCopy = isWorkspaceEligibleToCopy(policyID) && isPaidGroupPolicyByType(policy.type);

            const workspaceRow: WorkspaceRowData = {
                keyForList: policyID,
                policyID,
                disabled: policy.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                errors: policy.errors,
                type: policy.type,
                title: policy.name,
                role: policy.role,
                ownerAccountID: policy.ownerAccountID,
                isJoinRequestPending: false,
                isArchived: policy.isArchived,
                isEligibleToCopy,
                shouldAnimateInHighlight: duplicateWorkspace?.policyID === policyID,
                isDefault: activePolicyID === policyID,
                isDeleted: policy.isPendingDelete,
                ownerLogin: ownerDetails ? ownerDetails.login : undefined,
                ownerAvatar: ownerDetails ? ownerDetails.avatar : undefined,
                ownerName: ownerDetails ? temporaryGetDisplayNameOrDefault({passedPersonalDetails: ownerDetails, translate, formatPhoneNumber}) : undefined,
                iconType: policy.avatarURL ? CONST.ICON_TYPE_AVATAR : CONST.ICON_TYPE_ICON,
                icon: policy.avatarURL,
                pendingAction: policy.pendingAction,
                action: (event) => navigateToWorkspace(policyID, event),
                dismissError: () => dismissWorkspaceError(policyID, policy.pendingAction),
            };

            workspaceRows.push(workspaceRow);
        }
    }

    // The scroll effects below only apply while the list screen is focused. useFocusEffect runs them on focus and when
    // their inputs change while focused, without the re-render on every focus change that a focus read would cause.
    const duplicateWorkspacePolicyID = duplicateWorkspace?.policyID;
    const workspaceRowsCount = workspaceRows.length;
    useFocusEffect(() => {
        // Reading the row count makes React Compiler re-create this effect when rows land, so a duplicate that reaches
        // the list after its ID is set still gets scrolled to
        if (!duplicateWorkspacePolicyID || !workspaceRowsCount) {
            return;
        }

        const filteredWorkspaces = tableRef.current?.getProcessedData() ?? [];

        if (!filteredWorkspaces.length) {
            return;
        }

        const duplicateWorkspaceIndex = filteredWorkspaces.findIndex((workspace) => workspace.policyID === duplicateWorkspacePolicyID);

        if (duplicateWorkspaceIndex < 0) {
            return;
        }

        tableRef.current?.scrollToIndex({index: duplicateWorkspaceIndex, animated: false, viewPosition: 0.5});
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => clearDuplicateWorkspace(),
        });

        return () => handle.cancel();
    });

    // Scroll to the top when the list gets its first workspace, so it's visible. On web, returning from the create
    // flow restores the scroll position the empty list had (it was scrolled down to reach the "New workspace" button),
    // which would otherwise hide the new row — so reset after the navigation transition, once that restore has run.
    // The list can become empty while another screen is focused, so that is tracked outside the focus effect.
    const wasWorkspaceListEmptyRef = useRef(workspaceRowsCount === 0);
    useEffect(() => {
        if (workspaceRowsCount !== 0) {
            return;
        }
        wasWorkspaceListEmptyRef.current = true;
    }, [workspaceRowsCount]);
    useFocusEffect(() => {
        if (workspaceRowsCount === 0 || !wasWorkspaceListEmptyRef.current) {
            return;
        }
        wasWorkspaceListEmptyRef.current = false;
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => tableRef.current?.scrollToOffset({offset: 0, animated: false}),
        });
        return () => handle.cancel();
    });

    const headerButton = !isRestrictedPolicyCreation && !!workspaceRows.length && (
        <Button
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            accessibilityLabel={translate('common.new')}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.LIST.NEW_WORKSPACE_BUTTON}
            onPress={() => interceptAnonymousUser(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CONFIRMATION.path, ROUTES.WORKSPACES_LIST.route)), session)}
        >
            <Button.Icon src={icons.Plus} />
            <Button.Text>{translate('common.new')}</Button.Text>
        </Button>
    );
    const headerComponent = (
        <WorkspaceListHeaderContent
            activeTabKey="workspaces"
            headerButton={headerButton}
        />
    );

    const onBackButtonPress = () => {
        Navigation.goBack(route.params?.backTo);
        return true;
    };

    useAndroidBackButtonHandler(onBackButtonPress);

    return (
        <WorkspaceListLayout
            activeTabKey="workspaces"
            headerButton={headerButton}
            headerComponent={headerComponent}
            scrollHeaderWithTable
        >
            <>
                {shouldShowLoadingIndicator ? (
                    <>
                        {headerComponent}
                        <View style={[styles.flex1, styles.fullScreenLoading]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    </>
                ) : (
                    <WorkspaceListTable
                        ref={tableRef}
                        workspaces={workspaceRows}
                        headerComponent={headerComponent}
                        onDeleteWorkspace={setPolicyIDToDelete}
                        onArchiveWorkspace={setPolicyIDToArchive}
                        pendingDeletePolicyID={policyIDToDelete}
                    />
                )}
                {!!policyIDToDelete && (
                    <DeleteWorkspaceFlow
                        key={policyIDToDelete}
                        policyID={policyIDToDelete}
                        onDismiss={() => setPolicyIDToDelete(undefined)}
                    />
                )}
                {!!policyIDToArchive && (
                    <ArchiveWorkspaceFlow
                        key={policyIDToArchive}
                        policyID={policyIDToArchive}
                        onDismiss={() => setPolicyIDToArchive(undefined)}
                    />
                )}
                <CopyPolicySettingsProgressModal />
            </>
        </WorkspaceListLayout>
    );
}

export default WorkspacesListPage;
