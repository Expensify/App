import type DomainAccountMergeRequest from './DomainAccountMergeRequest';

/** The merge requests the current user is authorized to review on one domain, keyed by requestID. */
type DomainAccountMergeRequestsToReview = Record<string, DomainAccountMergeRequest>;

export default DomainAccountMergeRequestsToReview;
