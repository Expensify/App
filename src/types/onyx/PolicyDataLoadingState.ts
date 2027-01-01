/**
 * Session-scoped loading state for a policy's on-demand categories, tags, vendors, connection data or members read, keyed by policyID.
 *
 * RAM-only, so a backend SET on that data can't wipe it. `hasOnceLoaded` is written only by `successData`, so a read that never landed
 * leaves it false and the next mount retries. A partial collection looks complete, so only a successful read proves it is.
 */
type PolicyDataLoadingState = {
    /** Whether a read for this policy has succeeded at least once in this session */
    hasOnceLoaded?: boolean;

    /** Whether a read for this policy is currently in flight */
    isLoading?: boolean;
};

export default PolicyDataLoadingState;
