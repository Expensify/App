import type * as OnyxCommon from './OnyxCommon';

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

    /** Pending action set while a denial is in flight, so the row renders greyed out and offline-retryable. */
    pendingAction?: OnyxCommon.PendingAction;

    /** Denial errors shown on the row when the request fails to submit. */
    errors?: OnyxCommon.Errors;
};

export default DomainAccountMergeRequest;
