/**
 * One source of the current user's reviewable account-merge approvals, shared by the Home row and the domain navigation
 * indicators so neither fetches another request list and both count the same requests.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {accountMergeRequestPendingActionsByDomainSelector, getPendingAccountMergeApprovals} from '@src/selectors/Domain';

import useOnyxState from './useOnyxState';
import usePermissions from './usePermissions';

type PendingAccountMergeApprovals = {
    /** Number of merge requests the current user can approve across every domain they administer */
    count: number;

    /** accountIDs of the domains with at least one approvable request, for navigation indicators and badges */
    domainAccountIDs: number[];
};

function usePendingAccountMergeApprovals(): PendingAccountMergeApprovals {
    const {isBetaEnabled} = usePermissions();
    const canUseMergeDomainAccounts = isBetaEnabled(CONST.BETAS.MERGE_DOMAIN_ACCOUNTS);

    return useOnyxState((state) => {
        if (!canUseMergeDomainAccounts) {
            return {count: 0, domainAccountIDs: []};
        }

        return getPendingAccountMergeApprovals(
            state[ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW],
            accountMergeRequestPendingActionsByDomainSelector(state[ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS]),
        );
    });
}

export default usePendingAccountMergeApprovals;
