type SyncPolicyToFreshBooksParams = {
    /** The workspace whose FreshBooks data is synced. */
    policyID: string;

    /** Makes a retried request start only one sync. */
    idempotencyKey: string;
};

export default SyncPolicyToFreshBooksParams;
