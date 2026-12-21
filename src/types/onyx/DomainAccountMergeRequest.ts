/**
 * A pending request from a domain-controlled account owner to merge their account into a target account.
 *
 * The denial pending action and errors live on `DOMAIN_PENDING_ACTIONS`/`DOMAIN_ERRORS` keyed by `requestID`, not here, because the
 * OpenDomainPage response replaces this collection and would otherwise clear a denial that is still in flight or has just failed.
 */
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

export default DomainAccountMergeRequest;
