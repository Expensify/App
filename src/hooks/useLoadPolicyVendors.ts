/**
 * Fetches a policy's vendor list on demand for a caller that needs it in full, such as an importer that skips the vendors an admin turned off.
 * A read that succeeded counts as loaded even when it returned no list.
 */
import {openPolicyVendorsPage} from '@libs/actions/Policy/Vendor';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {PolicyDataRead} from './useLoadPolicyData';

import useLoadPolicyData from './useLoadPolicyData';

const POLICY_VENDORS_READ: PolicyDataRead = {
    loadingStateCollectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE,
    feature: CONST.POLICY.POLICY_FEATURE.VENDORS,
    read: openPolicyVendorsPage,
};

function useLoadPolicyVendors(policyID: string | undefined) {
    const {hasLoaded, hasFailed, retry} = useLoadPolicyData(policyID, POLICY_VENDORS_READ);
    return {hasLoadedPolicyVendors: hasLoaded, hasFailedToLoadPolicyVendors: hasFailed, retryLoadPolicyVendors: retry};
}

export default useLoadPolicyVendors;
