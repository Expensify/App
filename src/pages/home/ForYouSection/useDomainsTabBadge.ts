import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import {getDomainsWithErrors} from '@libs/DomainUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {reviewableMergeRequestIDsByDomainSelector} from '@selectors/Domain';

import useReviewDomainAdminRequests from './useReviewDomainAdminRequests';

type DomainsTabBadge = {
    /** Badge text: number of domain rows needing attention (pending admin request or error), deduped. Undefined when none. */
    badgeText: string | undefined;

    /** Whether any marked row has an error, used to color the badge red instead of green. */
    hasDomainErrors: boolean;
};

/** Drives the Domains tab badge: counts the domain rows needing attention (a pending admin request or an error, deduped). */
function useDomainsTabBadge(): DomainsTabBadge {
    const {domainAccountIDs: pendingDomainAdminRequestAccountIDs} = useReviewDomainAdminRequests();
    const {isBetaEnabled} = usePermissions();
    const canUseMergeDomainAccounts = isBetaEnabled(CONST.BETAS.MERGE_DOMAIN_ACCOUNTS);
    const [allDomainErrors] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN_ERRORS);
    const [allDomains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [reviewableMergeRequestIDsByDomain] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW, {selector: reviewableMergeRequestIDsByDomainSelector});
    const errorDomainAccountIDs = getDomainsWithErrors(allDomainErrors, allDomains, canUseMergeDomainAccounts ? reviewableMergeRequestIDsByDomain : undefined).map(([key]) =>
        Number(key.replace(ONYXKEYS.COLLECTION.DOMAIN_ERRORS, '')),
    );

    const markedDomainAccountIDs = new Set([...pendingDomainAdminRequestAccountIDs, ...errorDomainAccountIDs]);
    const count = markedDomainAccountIDs.size;

    return {
        badgeText: count > 0 ? count.toString() : undefined,
        hasDomainErrors: errorDomainAccountIDs.length > 0,
    };
}

export default useDomainsTabBadge;
