/**
 * Saves a workspace member's new role after the checks every place that edits a single member's role runs first.
 */
import {updateWorkspaceMembersRole} from '@libs/actions/Policy/Member';
import {isRuleBotEnforcingRules} from '@libs/AgentRulesUtils';
import {isPolicyReimburser} from '@libs/PolicyMemberRoleUtils';
import {canMemberAssignRole, canRolePay} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useRuleBotGuardModal from './useRuleBotGuardModal';

/** Returns a function that saves the role and reports whether it did */
function useSaveMemberRole(policy: OnyxEntry<Policy>, memberLogin: string, accountID: number) {
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const showRuleBotGuardModal = useRuleBotGuardModal();

    return (newRole: ValueOf<typeof CONST.POLICY.ROLE> | undefined): boolean => {
        const policyID = policy?.id;
        if (!policyID || !newRole || newRole === policy?.employeeList?.[memberLogin]?.role) {
            return false;
        }
        if (!canMemberAssignRole(policy, currentUserLogin, newRole)) {
            return false;
        }
        // The roles on offer already leave out the ones a reimburser can't hold, but a pick has to be rejected too, since the Authorized Payer must stay a valid payer
        if (isPolicyReimburser(policy, memberLogin) && !canRolePay(newRole)) {
            return false;
        }
        if (newRole !== CONST.POLICY.ROLE.ADMIN && isRuleBotEnforcingRules(accountID, policy)) {
            showRuleBotGuardModal('changeRole', policyID);
            return false;
        }
        updateWorkspaceMembersRole(policy, [memberLogin], [accountID], newRole);
        return true;
    };
}

export default useSaveMemberRole;
