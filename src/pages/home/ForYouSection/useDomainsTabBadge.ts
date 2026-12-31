import useOnyxState from '@hooks/useOnyxState';
import usePendingAccountMergeApprovals from '@hooks/usePendingAccountMergeApprovals';
import usePermissions from '@hooks/usePermissions';

import {getDomainsWithErrors} from '@libs/DomainUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {reviewableMergeRequestIDsByDomainSelector} from '@selectors/Domain';

import useReviewDomainAdminRequests from './useReviewDomainAdminRequests';

type DomainsTabBadge = {
    /** Badge text: number of domain rows needing attention (pending admin request, merge approval, or error), deduped. Undefined when none. */
    badgeText: string | undefined;

    /** Whether any marked row has an error, used to color the badge red instead of green. */
    hasDomainErrors: boolean;
};

/** Drives the Domains tab badge: counts the domain rows needing attention (a pending admin request, a merge approval, or an error, deduped). */
function useDomainsTabBadge(): DomainsTabBadge {
    const {domainAccountIDs: pendingDomainAdminRequestAccountIDs} = useReviewDomainAdminRequests();
    const {domainAccountIDs: pendingAccountMergeDomainAccountIDs} = usePendingAccountMergeApprovals();
    const {isBetaEnabled} = usePermissions();
    const canUseMergeDomainAccounts = isBetaEnabled(CONST.BETAS.MERGE_DOMAIN_ACCOUNTS);

    // One selector over all three collections so the badge only re-renders when the set of errored domains changes.
    const errorDomainAccountIDs = useOnyxState((state) => {
        const reviewableMergeRequestIDsByDomain = canUseMergeDomainAccounts
            ? reviewableMergeRequestIDsByDomainSelector(state[ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW])
            : undefined;
        return getDomainsWithErrors(state[ONYXKEYS.COLLECTION.DOMAIN_ERRORS], state[ONYXKEYS.COLLECTION.DOMAIN], reviewableMergeRequestIDsByDomain).map(([key]) =>
            Number(key.replace(ONYXKEYS.COLLECTION.DOMAIN_ERRORS, '')),
        );
    });

    const markedDomainAccountIDs = new Set([...pendingDomainAdminRequestAccountIDs, ...pendingAccountMergeDomainAccountIDs, ...errorDomainAccountIDs]);
    const count = markedDomainAccountIDs.size;

    return {
        badgeText: count > 0 ? count.toString() : undefined,
        hasDomainErrors: errorDomainAccountIDs.length > 0,
    };
}

export default useDomainsTabBadge;
