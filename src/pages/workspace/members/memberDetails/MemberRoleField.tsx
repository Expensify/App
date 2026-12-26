/** The member's role on the member profile, picked from a dropdown anchored to the field */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import DropdownField from '@components/DropdownField';
import RenderHTML from '@components/RenderHTML';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import {getAssignableWorkspaceMemberRoleItems} from '@components/WorkspaceMemberRoleList';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useSaveMemberRole from '@hooks/useSaveMemberRole';
import useThemeStyles from '@hooks/useThemeStyles';

import blurInputAndDismissKeyboard from '@libs/blurInputAndDismissKeyboard';
import Navigation from '@libs/Navigation/Navigation';
import {getAllowedRolesForMember, isPolicyReimburser} from '@libs/PolicyMemberRoleUtils';
import {canMemberAssignRole, canReimburserChangeRole, isSubmitPolicy, tryNavigateToSubmitWorkspaceUpgrade} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

type MemberRoleFieldProps = {
    /** Workspace the member belongs to */
    policy: OnyxEntry<Policy>;

    /** Login of the member whose role is shown */
    memberLogin: string;

    /** Account ID of the member whose role is shown */
    accountID: number;
};

function MemberRoleField({policy, memberLogin, accountID}: MemberRoleFieldProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {environmentURL} = useEnvironment();
    const {accountID: currentUserAccountID, login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const saveMemberRole = useSaveMemberRole(policy, memberLogin, accountID);
    const pendingRole = useRef<ValueOf<typeof CONST.POLICY.ROLE> | undefined>(undefined);

    const policyID = policy?.id;
    const member = policy?.employeeList?.[memberLogin];
    const role = member?.role;

    const isReimburserRoleLocked = isPolicyReimburser(policy, memberLogin) && !canReimburserChangeRole(policy, currentUserLogin, role);
    const canEditRole = policy?.owner !== memberLogin && accountID !== currentUserAccountID && canMemberAssignRole(policy, currentUserLogin, role) && !isReimburserRoleLocked;
    const allowedRoles = getAllowedRolesForMember(policy, memberLogin);
    const roleItems = getAssignableWorkspaceMemberRoleItems(translate, role, policy, currentUserLogin, allowedRoles);

    // On Android the dropdown's exit animation calls the save it started with, so the save goes through a ref that holds the latest policy checks
    const saveRoleIfAllowedRef = useRef<(pickedRole: ValueOf<typeof CONST.POLICY.ROLE> | undefined) => void>(() => {});
    useEffect(() => {
        saveRoleIfAllowedRef.current = (pickedRole) => {
            if (!canEditRole) {
                return;
            }
            saveMemberRole(pickedRole);
        };
    }, [canEditRole, saveMemberRole]);

    // Saving RuleBot's role opens a modal, and iOS freezes if one opens before the list has fully closed
    const savePendingRole = () => {
        const pickedRole = pendingRole.current;
        pendingRole.current = undefined;
        saveRoleIfAllowedRef.current(pickedRole);
    };
    const workspaceWorkflowsPageURL = policyID ? `${environmentURL}/${ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID, CONST.TAB.WORKFLOWS.PAYMENTS)}` : '';

    // A Submit workspace has no roles to pick until it upgrades, and a field without room for its dropdown opens the role page
    const openRolePage = () => {
        if (!policyID) {
            return;
        }
        if (tryNavigateToSubmitWorkspaceUpgrade(policy, true, CONST.UPGRADE_FEATURE_INTRO_MAPPING.roles.alias, ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, accountID))) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_MEMBER_DETAILS_ROLE.getRoute(policyID, accountID));
    };

    return (
        <>
            <DropdownField
                name={translate('common.role')}
                value={translate('workspace.common.roleName', role)}
                onPress={openRolePage}
                shouldOpenInDropdown={!isSubmitPolicy(policy)}
                onOpen={blurInputAndDismissKeyboard}
                isInteractive={canEditRole}
                renderDropdown={(dropdownProps) => (
                    <AnchoredSelectionListPopover
                        {...dropdownProps}
                        onModalHide={savePendingRole}
                        shouldFitContentHeight
                        shouldShowHeader
                        optionCount={roleItems.length}
                        isSearchable={false}
                        title={translate('common.role')}
                        backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_ROLE_DROPDOWN_BACK_BUTTON}
                    >
                        <SelectionList
                            data={roleItems}
                            ListItem={SingleSelectListItem}
                            onSelectRow={(item) => {
                                pendingRole.current = item.value;
                                dropdownProps.onClose();
                            }}
                            shouldSingleExecuteRowSelect
                            initiallyFocusedItemKey={roleItems.find((item) => item.isSelected)?.keyForList}
                            addBottomSafeAreaPadding={false}
                        />
                    </AnchoredSelectionListPopover>
                )}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_ROLE}
                testID="member-role-menu-item"
            />
            {isReimburserRoleLocked && (
                <View style={styles.mt2}>
                    <RenderHTML html={`<comment><muted-text-label>${translate('common.roleCannotBeChanged', workspaceWorkflowsPageURL)}</muted-text-label></comment>`} />
                </View>
            )}
        </>
    );
}

export default MemberRoleField;
