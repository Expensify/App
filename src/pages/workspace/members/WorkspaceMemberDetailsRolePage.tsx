import ScreenWrapper from '@components/ScreenWrapper';
import WorkspaceMemberRoleList from '@components/WorkspaceMemberRoleList';
import type {ListItemType} from '@components/WorkspaceMemberRoleList';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useGoBackIfFocused from '@hooks/useGoBackIfFocused';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePressLoading from '@hooks/usePressLoading';
import useRedirectSubmitWorkspaceFeatureUpgrade from '@hooks/useRedirectSubmitWorkspaceFeatureUpgrade';
import useRuleBotGuardModal from '@hooks/useRuleBotGuardModal';
import useSingleExecution from '@hooks/useSingleExecution';

import {updateWorkspaceMembersRole} from '@libs/actions/Policy/Member';
import {isRuleBotEnforcingRules} from '@libs/AgentRulesUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getAllowedRolesForMember, isPolicyReimburser} from '@libs/PolicyMemberRoleUtils';
import {canMemberAssignRole, canRolePay} from '@libs/PolicyUtils';
import {getMemberLoginByAccountID} from '@libs/WorkArrangementUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {loginSelector} from '@src/selectors/PersonalDetails';

import type {ValueOf} from 'type-fest';

import React, {useState} from 'react';

type WorkspaceMemberDetailsRolePageProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBER_DETAILS_ROLE>;

function WorkspaceMemberDetailsRolePage({policy, route}: WorkspaceMemberDetailsRolePageProps) {
    const accountID = Number(route.params.accountID);
    const policyID = route.params.policyID;
    const showRuleBotGuardModal = useRuleBotGuardModal();
    const {singleExecution} = useSingleExecution();
    const {translate} = useLocalize();
    const goBackIfFocused = useGoBackIfFocused();
    // Shared by the Save button and Ctrl+Enter, which the list handles without the button
    const {isLoading: isSaving, startWithLoading} = usePressLoading();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const [memberLoginFromDetails] = usePersonalDetail(accountID, loginSelector);
    const memberLogin = memberLoginFromDetails ?? getMemberLoginByAccountID(policy, accountID);
    const member = policy?.employeeList?.[memberLogin];
    const [selectedRole, setSelectedRole] = useState<ValueOf<typeof CONST.POLICY.ROLE>>();
    const canManageSelectedMemberRole = canMemberAssignRole(policy, currentUserLogin, member?.role);
    // The Authorized Payer (reimburser) must stay a valid payer, so restrict them to the roles that can pay (for example Admin or Payments Admin).
    const isReimburser = isPolicyReimburser(policy, memberLogin);
    const allowedRoles = getAllowedRolesForMember(policy, memberLogin);
    useRedirectSubmitWorkspaceFeatureUpgrade({
        policy,
        backTo: ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, accountID),
        upgradeFeatureAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.roles.alias,
    });

    const saveRole = () => {
        // The list still handles Ctrl+Enter while the button shows the spinner
        if (isSaving) {
            return;
        }
        if (!selectedRole || selectedRole === member?.role) {
            return;
        }
        if (!canMemberAssignRole(policy, currentUserLogin, selectedRole)) {
            return;
        }
        // Guard the direct-navigation path: a reimburser must stay a valid payer, so reject any role that cannot pay.
        if (isReimburser && !canRolePay(selectedRole)) {
            return;
        }
        if (selectedRole !== CONST.POLICY.ROLE.ADMIN && isRuleBotEnforcingRules(accountID, policy)) {
            showRuleBotGuardModal('changeRole', policyID);
            return;
        }
        return startWithLoading(() => {
            updateWorkspaceMembersRole(policy, [memberLogin], [accountID], selectedRole);
            goBackIfFocused(ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, accountID));
        });
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!canManageSelectedMemberRole}
        >
            <ScreenWrapper
                testID="WorkspaceMemberDetailsRolePage"
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <WorkspaceMemberRoleList
                    role={selectedRole ?? member?.role}
                    policy={policy}
                    onSelectRole={(item: ListItemType) => setSelectedRole(item.value)}
                    allowedRoles={allowedRoles}
                    navigateBackTo={ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, accountID)}
                    confirmButtonOptions={{
                        showButton: true,
                        text: translate('common.save'),
                        onConfirm: singleExecution(saveRole),
                        isLoading: isSaving,
                        isDisabled: !selectedRole || selectedRole === member?.role,
                    }}
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceMemberDetailsRolePage);
