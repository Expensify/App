/** Home-page summary of the pending account merge requests the current user is authorized to approve. */
type DomainAccountMergeRequestSummary = {
    /** Count of pending merge requests the current user can approve, keyed by the target domain's accountID. */
    pendingApprovalCountByDomainAccountID: Record<string, number>;
};

export default DomainAccountMergeRequestSummary;
