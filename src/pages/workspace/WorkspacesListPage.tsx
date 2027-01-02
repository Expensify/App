import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {ButtonWithDropdownMenuRef, DropdownOption, WorkspacesBulkActionType} from '@components/ButtonWithDropdownMenu/types';
import SetDefaultWorkspaceFlow from '@components/SetDefaultWorkspaceFlow';
import BulkActionConfirmationPrompt from '@components/Tables/WorkspaceListTable/BulkActionConfirmationPrompt';
import BulkArchiveWorkspacesFlow from '@components/Tables/WorkspaceListTable/BulkArchiveWorkspacesFlow';
import BulkLeaveWorkspacesFlow from '@components/Tables/WorkspaceListTable/BulkLeaveWorkspacesFlow';
import LeaveWorkspaceFlow from '@components/Tables/WorkspaceListTable/LeaveWorkspaceFlow';
import TransferOwnershipFlow from '@components/Tables/WorkspaceListTable/TransferOwnershipFlow';
import WorkspaceListLayout, {WorkspaceListHeaderContent} from '@components/WorkspaceListLayout';

import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDocumentTitle from '@hooks/useDocumentTitle';
import {useIsAppLoadPending} from '@hooks/useInFlightRequests';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchBackPress from '@hooks/useSearchBackPress';
import useThemeStyles from '@hooks/useThemeStyles';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {close} from '@libs/actions/Modal';
import {clearCopyPolicySettings} from '@libs/actions/Policy/CopyPolicySettings';
import {queueBulkExportPolicyMembers} from '@libs/actions/Policy/Member';
import {callIfAuthenticated} from '@libs/actions/Session';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceNavigatorParamList} from '@libs/Navigation/types';
import shouldRenderTransferOwnerButton from '@libs/shouldRenderTransferOwnerButton';
import {getWorkspacesBulkActions} from '@libs/WorkspacesSettingsUtils';
import type {WorkspacesBulkAction} from '@libs/WorkspacesSettingsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {canDowngradeSelector} from '@src/selectors/Account';
import {createOwnedPaidPoliciesCountsSelector} from '@src/selectors/Policy';

import {useRoute} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import ArchiveWorkspaceFlow from './archiveWorkspace/ArchiveWorkspaceFlow';
import UnarchiveWorkspaceFlow from './archiveWorkspace/UnarchiveWorkspaceFlow';
import CopyPolicySettingsProgressModal from './copyPolicySettings/CopyPolicySettingsProgressModal';
import DeleteWorkspaceFlow from './deleteWorkspace/DeleteWorkspaceFlow';
import useWorkspaceRows from './useWorkspaceRows';
import WorkspaceListDeferredTable from './WorkspaceListDeferredTable';

type ActiveWorkspaceFlow = {
    type: WorkspacesBulkActionType;
    policyID: string;
};

function WorkspacesListPage() {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowCircleClockwise', 'Box', 'Copy', 'Exit', 'Export', 'Plus', 'Star', 'Transfer', 'Trashcan', 'WorkspaceCopy']);
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const {translate} = useLocalize();
    useDocumentTitle(translate('common.workspaces'));
    const {isOffline} = useNetwork();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const isAppLoadPending = useIsAppLoadPending();
    const shouldShowLoadingIndicator = isAppLoadPending && !isOffline;
    const route = useRoute<PlatformStackRouteProp<WorkspaceNavigatorParamList, typeof SCREENS.WORKSPACES_LIST>>();
    const {isRestrictedPolicyCreation, isRestrictedToPreferredPolicy, preferredPolicyID} = usePreferredPolicy();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {showConfirmModal} = useConfirmModal();
    const [canRenderTransferOwnerButton] = useOnyx(ONYXKEYS.FUND_LIST, {selector: shouldRenderTransferOwnerButton});
    const [isLoadingBill] = useOnyx(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE);
    const [canDowngrade] = useOnyx(ONYXKEYS.ACCOUNT, {selector: canDowngradeSelector});
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownedPaidPoliciesCounts] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createOwnedPaidPoliciesCountsSelector(currentUserPersonalDetails.accountID)});
    const shouldCalculateBillNewDot = !!canDowngrade && ownedPaidPoliciesCounts?.total === 1;
    const wouldBlockDeletion = (amountOwed ?? 0) > 0 && ownedPaidPoliciesCounts?.active === 1;
    const bulkActionsDropdownRef = useRef<ButtonWithDropdownMenuRef>(null);
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const {isBetaEnabled} = usePermissions();
    const canUseArchivePolicies = isBetaEnabled(CONST.BETAS.ARCHIVE_POLICIES);

    const [policyIDToDelete, setPolicyIDToDelete] = useState<string>();
    const [policyIDToArchive, setPolicyIDToArchive] = useState<string>();
    const [activeFlow, setActiveFlow] = useState<ActiveWorkspaceFlow>();
    const [policyIDsToLeave, setPolicyIDsToLeave] = useState<string[]>();
    const [policyIDsToArchive, setPolicyIDsToArchive] = useState<string[]>();
    const [selectedPolicyIDs, setSelectedPolicyIDs] = useState<string[]>([]);
    const clearSelection = () => setSelectedPolicyIDs([]);
    const [duplicateWorkspacePolicyID] = useOnyx(ONYXKEYS.DUPLICATE_WORKSPACE, {selector: (duplicateWorkspace) => duplicateWorkspace?.policyID});
    const {workspaceRows, selectedRows} = useWorkspaceRows(selectedPolicyIDs, duplicateWorkspacePolicyID);

    useCleanupSelectedOptions(clearSelection);

    useEffect(() => {
        if (isLoadingBill) {
            return;
        }
        bulkActionsDropdownRef.current?.setIsMenuVisible(false);
    }, [isLoadingBill]);

    const showBulkActionResult = (appliedPolicyIDs: string[], title: string, message: string) => {
        const skippedRows = selectedRows.filter((row) => !appliedPolicyIDs.includes(row.policyID));
        if (skippedRows.length === 0) {
            return Promise.resolve();
        }
        return showConfirmModal({
            title,
            prompt: (
                <BulkActionConfirmationPrompt
                    message={message}
                    consequences={skippedRows.map((row) => row.title)}
                />
            ),
            confirmText: translate('common.buttonConfirm'),
            buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
            shouldShowCancelButton: false,
            shouldEnablePromptScroll: true,
        });
    };

    const getBulkActionOption = ({type, policyIDs}: WorkspacesBulkAction): DropdownOption<WorkspacesBulkActionType> => {
        const [firstPolicyID = ''] = policyIDs;
        const isSingleSelection = selectedRows.length === 1;
        const isLoadingBillForFirstPolicy = !!isLoadingBill && policyIDToDelete === firstPolicyID;

        switch (type) {
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.SET_AS_DEFAULT:
                return {
                    value: type,
                    text: translate('workspace.common.setAsDefaultShort'),
                    icon: icons.Star,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_SET_AS_DEFAULT,
                    shouldSkipFocusRestore: true,
                    onSelected: () => {
                        if (!activePolicyID) {
                            return;
                        }
                        setActiveFlow({type, policyID: firstPolicyID});
                    },
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.EXPORT_MEMBERS:
                return {
                    value: type,
                    text: translate('workspace.common.exportMembers'),
                    icon: icons.Export,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_EXPORT_MEMBERS,
                    shouldSkipFocusRestore: true,
                    onSelected: () => {
                        clearSelection();
                        if (policyIDs.length === selectedRows.length) {
                            queueBulkExportPolicyMembers(policyIDs);
                            return;
                        }
                        // The export opens its own download modal, so it starts only after this one closes.
                        close(() =>
                            showBulkActionResult(
                                policyIDs,
                                translate('workspace.common.exportedMembersWorkspacesTitle', policyIDs.length, selectedRows.length),
                                translate('workspace.common.exportMembersFailed'),
                            ).then(() => {
                                queueBulkExportPolicyMembers(policyIDs);
                            }),
                        );
                    },
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.TRANSFER_OWNER:
                return {
                    value: type,
                    text: translate('workspace.people.transferOwner'),
                    icon: icons.Transfer,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_TRANSFER_OWNER,
                    shouldSkipFocusRestore: true,
                    onSelected: () => setActiveFlow({type, policyID: firstPolicyID}),
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.COPY_SETTINGS:
                return {
                    value: type,
                    text: translate('workspace.copyPolicySettings.title'),
                    icon: icons.Copy,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_COPY_SETTINGS,
                    onSelected: () => {
                        clearCopyPolicySettings();
                        Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS.getRoute(firstPolicyID));
                    },
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.DUPLICATE:
                return {
                    value: type,
                    text: translate('common.duplicate'),
                    icon: icons.WorkspaceCopy,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_DUPLICATE,
                    onSelected: () => Navigation.navigate(ROUTES.WORKSPACE_DUPLICATE.getRoute(firstPolicyID)),
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.ARCHIVE:
                return {
                    value: type,
                    text: translate('common.archive'),
                    icon: icons.Box,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_ARCHIVE,
                    shouldSkipFocusRestore: true,
                    onSelected: () => {
                        // The single workspace confirmation is handled by ArchiveWorkspaceFlow, mounted below.
                        if (isSingleSelection) {
                            setPolicyIDToArchive(firstPolicyID);
                            return;
                        }
                        setPolicyIDsToArchive(policyIDs);
                    },
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.DELETE:
                return {
                    value: type,
                    text: translate('common.delete'),
                    icon: icons.Trashcan,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_DELETE,
                    shouldSkipFocusRestore: true,
                    onSelected: () => {
                        if (isLoadingBillForFirstPolicy) {
                            return;
                        }

                        // All the pre-deletion checks and the confirmation modal are handled by DeleteWorkspaceFlow, mounted below.
                        setPolicyIDToDelete(firstPolicyID);
                    },
                    disabled: isLoadingBillForFirstPolicy,
                    shouldShowLoadingSpinnerIcon: isLoadingBillForFirstPolicy,
                    shouldCloseModalOnSelect: !shouldCalculateBillNewDot || wouldBlockDeletion,
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.UNARCHIVE:
                return {
                    value: type,
                    text: translate('workspace.common.unarchive'),
                    icon: icons.ArrowCircleClockwise,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_UNARCHIVE,
                    shouldSkipFocusRestore: true,
                    onSelected: callIfAuthenticated(() => setActiveFlow({type, policyID: firstPolicyID}), session),
                };
            case CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.LEAVE:
            default:
                return {
                    value: type,
                    text: translate('common.leave'),
                    icon: icons.Exit,
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_LEAVE,
                    shouldSkipFocusRestore: true,
                    onSelected: callIfAuthenticated(() => {
                        if (isSingleSelection) {
                            setActiveFlow({type, policyID: firstPolicyID});
                            return;
                        }
                        setPolicyIDsToLeave(policyIDs);
                    }, session),
                };
        }
    };

    const bulkActionOptions = getWorkspacesBulkActions(selectedRows, {
        currentUserAccountID: currentUserPersonalDetails.accountID,
        preferredPolicyID,
        isRestrictedToPreferredPolicy,
        canArchivePolicies: canUseArchivePolicies,
        canRenderTransferOwnerButton: !!canRenderTransferOwnerButton,
    }).map(getBulkActionOption);

    const dismissActiveFlow = () => setActiveFlow(undefined);

    const newWorkspaceButton = !isRestrictedPolicyCreation && !!workspaceRows.length && (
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

    // The wide layout offers the bulk actions in the floating bar over the table instead.
    const headerComponent =
        shouldUseNarrowLayout && isMobileSelectionModeEnabled ? (
            <View style={styles.pb3}>
                <ButtonWithDropdownMenu<WorkspacesBulkActionType>
                    ref={bulkActionsDropdownRef}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    shouldAlwaysShowDropdownMenu
                    customText={translate('workspace.common.selected', {count: selectedRows.length})}
                    size={CONST.BUTTON_SIZE.MEDIUM}
                    onPress={() => null}
                    options={bulkActionOptions}
                    isSplitButton={false}
                    isDisabled={!selectedRows.length}
                    style={[styles.w100, pageGutter]}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.LIST.BULK_ACTIONS_DROPDOWN}
                />
            </View>
        ) : (
            <WorkspaceListHeaderContent
                activeTabKey="workspaces"
                headerButton={newWorkspaceButton}
            />
        );

    const isNarrowSelectionMode = shouldUseNarrowLayout && isMobileSelectionModeEnabled;

    const exitSelectionMode = () => {
        clearSelection();
        turnOffMobileSelectionMode();
    };

    useSearchBackPress({
        onClearSelection: clearSelection,
        onNavigationCallBack: () => Navigation.goBack(route.params?.backTo),
    });

    return (
        <WorkspaceListLayout
            activeTabKey="workspaces"
            headerButton={newWorkspaceButton}
            headerComponent={headerComponent}
            scrollHeaderWithTable={!isNarrowSelectionMode}
            isSelectionModeEnabled={isMobileSelectionModeEnabled}
            onExitSelectionMode={exitSelectionMode}
        >
            <>
                {shouldShowLoadingIndicator ? (
                    <>
                        {!isNarrowSelectionMode && headerComponent}
                        <View style={[styles.flex1, styles.fullScreenLoading]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    </>
                ) : (
                    <WorkspaceListDeferredTable
                        workspaces={workspaceRows}
                        headerComponent={isNarrowSelectionMode ? undefined : headerComponent}
                        selectedKeys={selectedPolicyIDs}
                        onRowSelectionChange={setSelectedPolicyIDs}
                        bulkActionOptions={bulkActionOptions}
                        duplicateWorkspacePolicyID={duplicateWorkspacePolicyID}
                    />
                )}
                {!!policyIDToDelete && (
                    <DeleteWorkspaceFlow
                        key={policyIDToDelete}
                        policyID={policyIDToDelete}
                        onDismiss={() => setPolicyIDToDelete(undefined)}
                        onDeleteComplete={clearSelection}
                    />
                )}
                {!!policyIDToArchive && (
                    <ArchiveWorkspaceFlow
                        key={policyIDToArchive}
                        policyID={policyIDToArchive}
                        onDismiss={() => setPolicyIDToArchive(undefined)}
                        onConfirm={clearSelection}
                    />
                )}
                {!!policyIDsToArchive && (
                    <BulkArchiveWorkspacesFlow
                        selectedRows={selectedRows}
                        policyIDs={policyIDsToArchive}
                        onConfirm={clearSelection}
                        onDismiss={() => setPolicyIDsToArchive(undefined)}
                    />
                )}
                {activeFlow?.type === CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.SET_AS_DEFAULT && (
                    <SetDefaultWorkspaceFlow
                        policyID={activeFlow.policyID}
                        onChanged={clearSelection}
                        onDismiss={dismissActiveFlow}
                    />
                )}
                {activeFlow?.type === CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.LEAVE && (
                    <LeaveWorkspaceFlow
                        policyID={activeFlow.policyID}
                        onDismiss={dismissActiveFlow}
                        onLeave={clearSelection}
                    />
                )}
                {!!policyIDsToLeave && (
                    <BulkLeaveWorkspacesFlow
                        selectedRows={selectedRows}
                        policyIDs={policyIDsToLeave}
                        onConfirm={clearSelection}
                        onDismiss={() => setPolicyIDsToLeave(undefined)}
                    />
                )}
                {activeFlow?.type === CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.UNARCHIVE && (
                    <UnarchiveWorkspaceFlow
                        policyID={activeFlow.policyID}
                        onDismiss={dismissActiveFlow}
                        onUnarchiveComplete={clearSelection}
                    />
                )}
                {activeFlow?.type === CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES.TRANSFER_OWNER && (
                    <TransferOwnershipFlow
                        policyID={activeFlow.policyID}
                        onDismiss={() => {
                            dismissActiveFlow();
                            clearSelection();
                        }}
                    />
                )}
                <CopyPolicySettingsProgressModal />
            </>
        </WorkspaceListLayout>
    );
}

export default WorkspacesListPage;
