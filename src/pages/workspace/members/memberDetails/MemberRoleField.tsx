/** The member's role on the member profile, picked from a dropdown anchored to the field */
import DropdownField from '@components/DropdownField';
import RenderHTML from '@components/RenderHTML';
import type {ValuePickerItem} from '@components/ValuePicker/types';
import ValuePickerPopover from '@components/ValuePicker/ValuePickerPopover';
import {getAssignableWorkspaceMemberRoleItems} from '@components/WorkspaceMemberRoleList';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useSaveMemberRole from '@hooks/useSaveMemberRole';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {getAllowedRolesForMember, isPolicyReimburser} from '@libs/PolicyMemberRoleUtils';
import {canMemberAssignRole, canReimburserChangeRole, isSubmitPolicy, tryNavigateToSubmitWorkspaceUpgrade} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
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
    const policyID = policy?.id;
    const member = policy?.employeeList?.[memberLogin];
    const role = member?.role;

    const isReimburserRoleLocked = isPolicyReimburser(policy, memberLogin) && !canReimburserChangeRole(policy, currentUserLogin, role);
    const canEditRole = policy?.owner !== memberLogin && accountID !== currentUserAccountID && canMemberAssignRole(policy, currentUserLogin, role) && !isReimburserRoleLocked;
    const allowedRoles = getAllowedRolesForMember(policy, memberLogin);
    const assignableRoleItems = getAssignableWorkspaceMemberRoleItems(translate, role, policy, currentUserLogin, allowedRoles);
    const roleItems: ValuePickerItem[] = assignableRoleItems.map((item) => ({
        label: item.text,
        value: item.value,
        description: item.alternateText,
    }));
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

    const saveRole = (pickedValue: string | undefined) => {
        saveMemberRole(assignableRoleItems.find((item) => item.value === pickedValue)?.value);
    };

    return (
        <>
            <DropdownField
                name={translate('common.role')}
                value={translate('workspace.common.roleName', role)}
                onPress={openRolePage}
                shouldOpenInDropdown={!isSubmitPolicy(policy)}
                isInteractive={canEditRole}
                renderDropdown={(dropdownProps) => (
                    <ValuePickerPopover
                        {...dropdownProps}
                        shouldFitContentHeight
                        shouldShowHeader
                        title={translate('common.role')}
                        backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_ROLE_DROPDOWN_BACK_BUTTON}
                        items={roleItems}
                        selectedItem={roleItems.find((item) => item.value === role)}
                        onItemSelected={(item) => saveRole(item.value)}
                    />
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
