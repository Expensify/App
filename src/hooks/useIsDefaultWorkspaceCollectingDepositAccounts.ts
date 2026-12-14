/**
 * Personal bank account setup follows the default workspace, not collection requests from other workspaces.
 */
import {isArchivedOrPendingDeletePolicy} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyxState from './useOnyxState';

function useIsDefaultWorkspaceCollectingDepositAccounts(): boolean {
    return useOnyxState((state) => {
        const defaultPolicyID = state[ONYXKEYS.NVP_ACTIVE_POLICY_ID];
        const policy = defaultPolicyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${defaultPolicyID}`] : undefined;
        return !!policy?.isCollectDepositAccountsEnabled && !isArchivedOrPendingDeletePolicy(policy);
    });
}

export default useIsDefaultWorkspaceCollectingDepositAccounts;
