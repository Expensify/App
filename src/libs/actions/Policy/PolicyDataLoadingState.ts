/**
 * The RAM-only loading state a policy read writes when its callers need the data in full: categories, tags, vendors and connection data. A failed
 * read writes nothing to the data it reads, and the data existing in Onyx can't prove it's complete, since it may hold only what's already on an
 * expense. So this state is the only way a caller can tell a read on its way from one that failed, or a complete list from a partial one.
 */
import type ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxData} from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

type PolicyDataLoadingStateCollectionKey =
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE;

type PolicyDataLoadingStateOnyxData = Required<Pick<OnyxData<PolicyDataLoadingStateCollectionKey>, 'optimisticData' | 'successData' | 'finallyData'>>;

/**
 * The read's loading state updates. Only a success writes `hasOnceLoaded`, so a read that never landed leaves the policy eligible for a retry. The
 * read settles in `finallyData`, because an admin required answer skips `failureData`.
 */
function buildPolicyDataLoadingStateOnyxData(collectionKey: PolicyDataLoadingStateCollectionKey, policyID: string): PolicyDataLoadingStateOnyxData {
    const key = `${collectionKey}${policyID}` as const;
    return {
        optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {isLoading: true}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {hasOnceLoaded: true}}],
        finallyData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {isLoading: false}}],
    };
}

/** Forgets the read in flight when the connection dropped, so callers see it as unsent rather than in flight or failed, and send it again. A success already in the session is kept. */
function clearPolicyDataLoadingState(collectionKey: PolicyDataLoadingStateCollectionKey, policyID: string) {
    Onyx.merge(`${collectionKey}${policyID}`, {isLoading: null});
}

export {buildPolicyDataLoadingStateOnyxData, clearPolicyDataLoadingState};
export type {PolicyDataLoadingStateCollectionKey};
