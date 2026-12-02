/** A pending request from a domain-controlled account owner to merge their account into a target account. */
type DomainAccountMergeRequest = {
    /** Backend-assigned ID that keys the Onyx entry. */
    requestID: string;

    requesterAccountID: number;

    sourceAccountID: number;

    targetAccountID: number;

    sourceDomainAccountID: number;

    targetDomainAccountID: number;

    /** ISO timestamp of when the request was created. */
    createdAt: string;
};

/** A map of pending merge requests an authorized domain admin may review, keyed by requestID. */
type DomainAccountMergeRequestsToReview = Record<string, DomainAccountMergeRequest>;

export default DomainAccountMergeRequest;
export type {DomainAccountMergeRequestsToReview};
