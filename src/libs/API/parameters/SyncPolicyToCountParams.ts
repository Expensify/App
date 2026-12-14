type SyncPolicyToCountParams = {
    /** The workspace whose COUNT data is synced. */
    policyID: string;

    idempotencyKey: string;
};

export default SyncPolicyToCountParams;
