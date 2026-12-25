/**
 * Shows a modal that blocks disabling categories or tags some members can't do without, and lists those members by
 * email. useMembersNeedCategoryModal and useMembersNeedTagModal give it their own title and description.
 */
import MembersNeedOptionPrompt from '@components/MembersNeedOptionPrompt';

import {getMemberAccountIDsForWorkspace} from '@libs/PolicyUtils';

import React from 'react';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';
import {usePersonalDetailsByLogins} from './usePersonalDetailByLogin';
import usePolicy from './usePolicy';

function useMembersNeedOptionModal(policyID: string | undefined) {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const policy = usePolicy(policyID);
    const employeeLogins = Object.keys(policy?.employeeList ?? {});
    const employeePersonalDetails = usePersonalDetailsByLogins(employeeLogins);

    // Members being removed are left out, since they'll lose access to every category and tag anyway.
    const policyMemberAccountIDsByLogin = getMemberAccountIDsForWorkspace(policy?.employeeList, employeePersonalDetails, true, false);
    const policyMemberAccountIDs = Object.values(policyMemberAccountIDsByLogin);

    const showMembersNeedOptionModal = (accountIDs: number[], title: string, description: string) => {
        // Many members can be blocked at once, so their logins are indexed by accountID instead of being searched for each one.
        // When two logins share an accountID, the first one in the employee list is kept.
        const loginByAccountID = new Map<number, string>();
        for (const login of employeeLogins) {
            const loginAccountID = employeePersonalDetails[login]?.accountID;
            if (loginAccountID !== undefined && !loginByAccountID.has(loginAccountID)) {
                loginByAccountID.set(loginAccountID, login);
            }
        }
        const memberLogins = accountIDs.map((accountID) => loginByAccountID.get(accountID)).filter((login): login is string => !!login);

        showConfirmModal({
            settleOnSessionChange: true,
            title,
            // This hook already reads the workspace's members and their personal details, so it hands the prompt their
            // logins rather than having the modal read them again.
            prompt: (
                <MembersNeedOptionPrompt
                    description={description}
                    memberLogins={memberLogins}
                    memberCount={accountIDs.length}
                />
            ),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    return {policyMemberAccountIDs, policyMemberAccountIDsByLogin, showMembersNeedOptionModal};
}

export default useMembersNeedOptionModal;
