import type {PopoverMenuItem} from '@components/PopoverMenu';
import ThreeDotsMenu from '@components/ThreeDotsMenu';
import type {ThreeDotsMenuHandle} from '@components/ThreeDotsMenu/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearCopyPolicySettings} from '@libs/actions/Policy/CopyPolicySettings';
import {callIfAuthenticated} from '@libs/actions/Session';
import Navigation from '@libs/Navigation/Navigation';
import {canRoleCreateExpenses, canUnarchivePolicy} from '@libs/PolicyUtils';
import shouldRenderTransferOwnerButton from '@libs/shouldRenderTransferOwnerButton';

import UnarchiveWorkspaceFlow from '@pages/workspace/archiveWorkspace/UnarchiveWorkspaceFlow';

import {setNameValuePair} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {canDowngradeSelector} from '@src/selectors/Account';
import {createOwnedPaidPoliciesCountsSelector} from '@src/selectors/Policy';

import type {RefObject} from 'react';
import type {ValueOf} from 'type-fest';

import {NavigationContext} from '@react-navigation/core';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {use, useEffect, useState} from 'react';

import type {WorkspaceRowData} from '.';

import LeaveWorkspaceFlow from './LeaveWorkspaceFlow';
import TransferOwnershipFlow from './TransferOwnershipFlow';

type ActiveAction = ValueOf<typeof CONST.POLICY.THREE_DOT_MENU_ACTION>;

type WorkspaceRowThreeDotsMenuProps = {
    /** The workspace row the menu is rendered for */
    item: WorkspaceRowData;

    /** Called when the user picks Delete, so the page can mount the delete flow */
    onDeleteWorkspace: (policyID: string) => void;

    /** Called when the user picks Archive, so the page can mount the archive flow */
    onArchiveWorkspace: (policyID: string) => void;

    /** ID of the workspace with a deletion in progress, if any */
    pendingDeletePolicyID?: string;

    /** Ref to the menu, shared with the row so it can re-measure the open menu when the row moves */
    threeDotsMenuRef: RefObject<ThreeDotsMenuHandle | null>;
};

/**
 * Three-dots menu of a workspaces list row. It builds its menu items locally from cheap, mostly
 * primitive-valued subscriptions, and mounts the leave/transfer flows on demand so their heavier
 * subscriptions (the full policy entry) exist only while the corresponding action is in progress.
 */
function WorkspaceRowThreeDotsMenu({item, onDeleteWorkspace, onArchiveWorkspace, pendingDeletePolicyID, threeDotsMenuRef}: WorkspaceRowThreeDotsMenuProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowCircleClockwise', 'Box', 'Building', 'Exit', 'Plus', 'Copy', 'Star', 'Trashcan', 'Transfer']);
    const canArchivePolicies = isBetaEnabled(CONST.BETAS.ARCHIVE_POLICIES);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const {isRestrictedToPreferredPolicy, preferredPolicyID} = usePreferredPolicy();
    const [canRenderTransferOwnerButton] = useOnyx(ONYXKEYS.FUND_LIST, {selector: shouldRenderTransferOwnerButton});

    // Primitive-valued subscriptions configuring the Delete menu item (popover behavior and the loading spinner)
    // before a deletion starts. The deletion itself is handled by DeleteWorkspaceFlow, mounted by the page.
    const [canDowngrade] = useOnyx(ONYXKEYS.ACCOUNT, {selector: canDowngradeSelector});
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [isLoadingBill] = useOnyx(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE);
    const [ownedPaidPoliciesCounts] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createOwnedPaidPoliciesCountsSelector(currentUserPersonalDetails.accountID)});
    // Archiving doesn't change the subscription or bill the user, so the final bill is only calculated when deleting.
    const shouldCalculateBillNewDot = !canArchivePolicies && !!canDowngrade && ownedPaidPoliciesCounts?.total === 1;
    const wouldBlockDeletion = (amountOwed ?? 0) > 0 && ownedPaidPoliciesCounts?.active === 1;

    const [activeAction, setActiveAction] = useState<ActiveAction>();

    // Read from the context rather than useNavigation, so the row also renders outside a navigator
    const navigation = use(NavigationContext);

    // Close the menu when its screen loses focus. A listener, unlike useIsFocused, doesn't re-render the row on every focus change.
    useEffect(() => {
        if (!navigation) {
            return undefined;
        }
        return navigation.addListener('blur', () => threeDotsMenuRef.current?.hidePopoverMenu());
    }, [navigation, threeDotsMenuRef]);

    useEffect(() => {
        if (isLoadingBill) {
            return;
        }

        if (!threeDotsMenuRef.current?.isPopupMenuVisible) {
            return;
        }
        threeDotsMenuRef?.current?.hidePopoverMenu();
    }, [isLoadingBill, threeDotsMenuRef]);

    const isDefault = activePolicyID === item.policyID;
    const isOwner = item.ownerAccountID === currentUserPersonalDetails.accountID;
    const isAdmin = item.role === CONST.POLICY.ROLE.ADMIN;

    const menuItems: PopoverMenuItem[] = [
        {
            icon: icons.Building,
            text: translate('workspace.common.goToWorkspace'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_GO_TO_WORKSPACE,
            onSelected: item.action,
        },
    ];

    if (!item.isArchived) {
        if (!isOwner && (item.policyID !== preferredPolicyID || !isRestrictedToPreferredPolicy)) {
            menuItems.push({
                icon: icons.Exit,
                text: translate('common.leave'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_LEAVE,
                onSelected: callIfAuthenticated(() => setActiveAction(CONST.POLICY.THREE_DOT_MENU_ACTION.LEAVE), session),
                shouldCallAfterModalHide: true,
            });
        }

        if (isAdmin) {
            menuItems.push({
                icon: icons.Plus,
                text: translate('workspace.common.duplicateWorkspace'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_DUPLICATE,
                onSelected: () => (item.policyID ? Navigation.navigate(ROUTES.WORKSPACE_DUPLICATE.getRoute(item.policyID)) : undefined),
            });
            if (item.isEligibleToCopy) {
                menuItems.push({
                    icon: icons.Copy,
                    text: translate('workspace.copyPolicySettings.title'),
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_COPY_SETTINGS,
                    onSelected: () => {
                        if (!item.policyID) {
                            return;
                        }
                        clearCopyPolicySettings();
                        Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS.getRoute(item.policyID));
                    },
                });
            }
        }

        // Making the workspace the default would break expense creation routing for members without create-expenses permission.
        if (!isDefault && !item?.isJoinRequestPending && !isRestrictedToPreferredPolicy && canRoleCreateExpenses(item.role)) {
            menuItems.push({
                icon: icons.Star,
                text: translate('workspace.common.setAsDefault'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_SET_AS_DEFAULT,
                onSelected: () => {
                    if (!item.policyID || !activePolicyID) {
                        return;
                    }
                    setNameValuePair(ONYXKEYS.NVP_ACTIVE_POLICY_ID, item.policyID, activePolicyID);
                },
            });
        }

        if (isOwner) {
            menuItems.push({
                icon: canArchivePolicies ? icons.Box : icons.Trashcan,
                text: translate(canArchivePolicies ? 'workspace.common.archive' : 'workspace.common.delete'),
                sentryLabel: canArchivePolicies ? CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_ARCHIVE : CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_DELETE,
                shouldShowLoadingSpinnerIcon: !canArchivePolicies && !!isLoadingBill && pendingDeletePolicyID === item.policyID,
                onSelected: () => {
                    // The confirmation modal is handled by ArchiveWorkspaceFlow, mounted by the page.
                    if (canArchivePolicies) {
                        onArchiveWorkspace(item.policyID);
                        return;
                    }

                    if (isLoadingBill) {
                        return;
                    }

                    // All the pre-deletion checks and the confirmation modal are handled by DeleteWorkspaceFlow, mounted by the page.
                    onDeleteWorkspace(item.policyID);
                },
                shouldKeepModalOpen: shouldCalculateBillNewDot && !wouldBlockDeletion,
                shouldCallAfterModalHide: !shouldCalculateBillNewDot || wouldBlockDeletion,
            });
        }
    }

    if (canUnarchivePolicy(item.isArchived, item.ownerAccountID, currentUserPersonalDetails.accountID, canArchivePolicies)) {
        menuItems.push({
            icon: icons.ArrowCircleClockwise,
            text: translate('workspace.common.unarchive'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_UNARCHIVE,
            onSelected: callIfAuthenticated(() => setActiveAction(CONST.POLICY.THREE_DOT_MENU_ACTION.UNARCHIVE), session),
            shouldCallAfterModalHide: true,
        });
    }

    // Transferring ownership applies to both active and archived workspaces, so it lives outside the split above.
    if (isAdmin && !isOwner && canRenderTransferOwnerButton) {
        menuItems.push({
            icon: icons.Transfer,
            text: translate('workspace.people.transferOwner'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU_TRANSFER_OWNER,
            onSelected: () => setActiveAction(CONST.POLICY.THREE_DOT_MENU_ACTION.TRANSFER_OWNERSHIP),
            shouldCallAfterModalHide: true,
        });
    }

    return (
        <>
            <ThreeDotsMenu
                isNested
                shouldOverlay
                shouldSelfPosition
                disabled={item.disabled}
                threeDotsMenuRef={threeDotsMenuRef}
                onModalShow={() => {
                    // The menu opens asynchronously, after the keyboard closes and the anchor is measured, so it can finish
                    // opening after its screen lost focus. The blur listener has already run by then, so close it here.
                    if (!navigation || navigation.isFocused()) {
                        return;
                    }
                    threeDotsMenuRef.current?.hidePopoverMenu();
                }}
                menuItems={menuItems}
                iconStyles={styles.h7}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.LIST.THREE_DOT_MENU}
                anchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP}}
            />
            {activeAction === CONST.POLICY.THREE_DOT_MENU_ACTION.LEAVE && (
                <LeaveWorkspaceFlow
                    policyID={item.policyID}
                    onDismiss={() => setActiveAction(undefined)}
                />
            )}
            {activeAction === CONST.POLICY.THREE_DOT_MENU_ACTION.UNARCHIVE && (
                <UnarchiveWorkspaceFlow
                    policyID={item.policyID}
                    onDismiss={() => setActiveAction(undefined)}
                />
            )}
            {activeAction === CONST.POLICY.THREE_DOT_MENU_ACTION.TRANSFER_OWNERSHIP && (
                <TransferOwnershipFlow
                    policyID={item.policyID}
                    onDismiss={() => setActiveAction(undefined)}
                />
            )}
        </>
    );
}

export default WorkspaceRowThreeDotsMenu;
