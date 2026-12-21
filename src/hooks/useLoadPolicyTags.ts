import {openPolicyTagsPage} from '@libs/actions/Policy/Tag';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyTagLists} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import type {PolicyDataRead} from './useLoadPolicyData';

import useLoadPolicyData from './useLoadPolicyData';
import useOnyx from './useOnyx';

const hasPolicyTagsSelector = (policyTags: OnyxEntry<PolicyTagLists>) => policyTags !== undefined;

const POLICY_TAGS_READ: PolicyDataRead = {
    loadingStateCollectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE,
    feature: CONST.POLICY.POLICY_FEATURE.TAGS,
    read: openPolicyTagsPage,
};

type LoadPolicyTagsOptions = {
    shouldLoadTags?: boolean;
    pickerSessionKey?: number;
};

/**
 * Fetches a policy's tags on demand when a tag picker mounts, so a lazy-loaded account does not show only the tag
 * already on the expense. `OpenPolicyTagsPage` is the only tag read available to the client today. Roles that can't
 * read the workspace's tags get them with the report through `OpenReport` instead.
 */
function useLoadPolicyTags(policyID: string | undefined, {shouldLoadTags, pickerSessionKey}: LoadPolicyTagsOptions = {}) {
    const [hasTags = false] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(policyID)}`, {selector: hasPolicyTagsSelector});
    const {isLoading, hasLoaded, hasFailed, retry} = useLoadPolicyData(policyID, POLICY_TAGS_READ, {shouldLoad: shouldLoadTags, pickerSessionKey});

    return {
        // A picker shows a skeleton only while there is nothing to render yet, rather than an empty list
        isLoadingPolicyTags: isLoading && !hasTags,

        // Onyx can hold only the tags already on expenses, so a screen that saves a full tag list waits for the read to settle
        isLoadingCompletePolicyTags: isLoading,

        // Only a completed read guarantees the collection holds every tag list, so callers that rely on the full list count check this
        hasLoadedPolicyTags: hasLoaded,
        hasFailedToLoadPolicyTags: hasFailed,
        retryLoadPolicyTags: retry,
    };
}

export default useLoadPolicyTags;
