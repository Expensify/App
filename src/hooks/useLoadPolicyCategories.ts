import {getPolicyCategories} from '@libs/actions/Policy/Category';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyCategories} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import type {PolicyDataRead} from './useLoadPolicyData';

import useLoadPolicyData from './useLoadPolicyData';
import useOnyx from './useOnyx';

const hasPolicyCategoriesSelector = (policyCategories: OnyxEntry<PolicyCategories>) => policyCategories !== undefined;

const POLICY_CATEGORIES_READ: PolicyDataRead = {
    loadingStateCollectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE,
    feature: CONST.POLICY.POLICY_FEATURE.CATEGORIES,
    read: getPolicyCategories,
};

/**
 * Fetches a policy's categories on demand when a category picker mounts, so a lazy-loaded account does not show only
 * the category already on the expense. Roles that can't read the workspace's categories get them with the report
 * through `OpenReport` instead.
 */
function useLoadPolicyCategories(policyID: string | undefined) {
    const [hasCategories = false] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(policyID)}`, {selector: hasPolicyCategoriesSelector});
    const {isLoading, hasLoaded, hasFailed, retry} = useLoadPolicyData(policyID, POLICY_CATEGORIES_READ);

    return {
        // A picker shows a skeleton only while there is nothing to render yet, rather than an empty list
        isLoadingPolicyCategories: isLoading && !hasCategories,
        isLoadingCompletePolicyCategories: isLoading,

        // Only a completed read guarantees the collection holds every category, so callers that rely on the full list check this
        hasLoadedPolicyCategories: hasLoaded,
        hasFailedToLoadPolicyCategories: hasFailed,
        retryLoadPolicyCategories: retry,
    };
}

export default useLoadPolicyCategories;
