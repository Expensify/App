import usePendingAccountMergeApprovals from '@hooks/usePendingAccountMergeApprovals';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import navigateToDomainRouteWithSidebarSync from '@libs/Navigation/helpers/navigateToDomainRouteWithSidebarSync';
import Navigation from '@libs/Navigation/Navigation';

import ROUTES from '@src/ROUTES';

type ApproveAccountMergeRequests = {
    /** Number of pending account merge requests the current user can approve, used to decide whether to render the approval row */
    count: number;

    /** accountIDs of the domains that have at least one approvable request, used to count distinct marked domain rows */
    domainAccountIDs: number[];

    /** Opens the domain members page for the one domain with pending requests, or the domains list when there are several. */
    approveAccountMergeRequests: () => void;
};

/** Handles the "Approve X account merge request(s)" row on the "For you" section of the home page. */
function useApproveAccountMergeRequests(): ApproveAccountMergeRequests {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {count, domainAccountIDs} = usePendingAccountMergeApprovals();

    const approveAccountMergeRequests = () => {
        const domainAccountID = domainAccountIDs.at(0);
        if (domainAccountIDs.length === 1 && domainAccountID !== undefined) {
            navigateToDomainRouteWithSidebarSync(ROUTES.DOMAIN_MEMBERS.getRoute(domainAccountID), domainAccountID, shouldUseNarrowLayout);
            return;
        }
        Navigation.navigate(ROUTES.DOMAINS_LIST.getRoute());
    };

    return {count, domainAccountIDs, approveAccountMergeRequests};
}

export default useApproveAccountMergeRequests;
