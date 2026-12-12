import {clearPolicyTagsLoadingState, openPolicyTagsPage} from '@libs/actions/Policy/Tag';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {RefObject} from 'react';

import {useEffect, useRef} from 'react';

import useCanReadPolicyFeature from './useCanReadPolicyFeature';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/** Policies whose tags read was sent before its optimistic `isLoading` reached Onyx, mapped to the picker that sent it */
const pendingReadOwners = new Map<string, RefObject<string | undefined>>();

/**
 * Fetches a policy's tags on demand when a tag picker mounts, so a lazy-loaded account does not show only the tag
 * already on the expense. `OpenPolicyTagsPage` is the only tag read available to the client today.
 *
 * The guard is the RAM-only loading state written by `openPolicyTagsPage`, not "we already tried once": a read that
 * failed leaves `hasOnceLoaded` false, so the next mount or reconnect retries it. Gating on the collection existing
 * would not work either, since a partial collection holding just the selected tag is indistinguishable from a
 * complete one.
 *
 * `API.read` does not dedupe in-flight reads, and the optimistic `isLoading` reaches Onyx only after every picker that
 * mounted in the same render has run its effect. Until then, `pendingReadOwners` stops a second picker for the same
 * policy from sending its own read.
 *
 * Only roles that can read the workspace's tags send the read, since Auth rejects it for every other role. Those
 * members get the tags with the report through `OpenReport` instead.
 */
type LoadPolicyTagsOptions = {
    shouldLoadTags?: boolean;
    pickerSessionKey?: number;
};

function useLoadPolicyTags(policyID: string | undefined, {shouldLoadTags = true, pickerSessionKey}: LoadPolicyTagsOptions = {}) {
    const [loadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}${getNonEmptyStringOnyxID(policyID)}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(policyID)}`);
    const canReadTags = useCanReadPolicyFeature(policyID, CONST.POLICY.POLICY_FEATURE.TAGS);
    const isLoading = !!loadingState?.isLoading;
    const hasOnceLoaded = !!loadingState?.hasOnceLoaded;
    const hasTags = policyTags !== undefined;

    // The policyID this instance has already dispatched a read for. A failed read clears `isLoading` without setting
    // `hasOnceLoaded`, which would otherwise re-satisfy the effect's guard and retry in a tight loop. The attempt
    // lasts until the picker closes, switches policies, or reconnects.
    const requestedPolicyIDRef = useRef<string>(undefined);
    const previousSessionKeyRef = useRef(pickerSessionKey);

    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!policyID || !canReadTags || hasOnceLoaded) {
                return;
            }
            // A closed picker should only recover a read that it started.
            if (!shouldLoadTags && requestedPolicyIDRef.current !== policyID) {
                return;
            }
            // A read cut off by the disconnect never gets a response, so its `failureData` never applies and
            // `isLoading` would stay true for the rest of the session. Clear it so the effect below can retry.
            requestedPolicyIDRef.current = undefined;
            pendingReadOwners.delete(policyID);
            clearPolicyTagsLoadingState(policyID);
        },
    });

    useEffect(() => {
        const didPickerSessionChange = previousSessionKeyRef.current !== pickerSessionKey;
        previousSessionKeyRef.current = pickerSessionKey;
        // Release the entry this picker owns for a policy it moved off, before any early return below, so a failed read for
        // that policy does not block later pickers. Only the owner releases it, since another picker may have sent that read.
        const previousPolicyID = requestedPolicyIDRef.current;
        if (previousPolicyID && previousPolicyID !== policyID) {
            if (pendingReadOwners.get(previousPolicyID) === requestedPolicyIDRef) {
                pendingReadOwners.delete(previousPolicyID);
            }
            requestedPolicyIDRef.current = undefined;
        }
        if (!policyID) {
            return;
        }
        // Once the read's loading state is in Onyx, it guards every picker, so the pending entry is no longer needed
        if (isLoading || hasOnceLoaded) {
            pendingReadOwners.delete(policyID);
            return;
        }
        // A new open session can retry a failed read, but the shared guard still owns reads whose loading state hasn't landed yet.
        if (didPickerSessionChange && !pendingReadOwners.has(policyID)) {
            requestedPolicyIDRef.current = undefined;
        }
        if (!shouldLoadTags || !canReadTags || isOffline || requestedPolicyIDRef.current === policyID || pendingReadOwners.has(policyID)) {
            return;
        }
        requestedPolicyIDRef.current = policyID;
        pendingReadOwners.set(policyID, requestedPolicyIDRef);
        openPolicyTagsPage(policyID);
    }, [policyID, pickerSessionKey, shouldLoadTags, canReadTags, isOffline, isLoading, hasOnceLoaded]);

    // A picker that unmounts before its read's loading state lands releases the entry, so it cannot block later pickers
    useEffect(() => {
        const ownerRef = requestedPolicyIDRef;
        return () => {
            const requestedPolicyID = ownerRef.current;
            if (!requestedPolicyID || pendingReadOwners.get(requestedPolicyID) !== ownerRef) {
                return;
            }
            pendingReadOwners.delete(requestedPolicyID);
        };
    }, []);

    // True only while the read is unsettled and there is nothing to render yet, so the picker shows a skeleton instead
    // of an empty list. The `policyID` and `canReadTags` checks mirror the effect's guard: when no read is ever
    // dispatched, the absent loading state would otherwise keep the skeleton up forever.
    const isLoadingPolicyTags = !!policyID && shouldLoadTags && canReadTags && !isOffline && !hasOnceLoaded && !hasTags && (isLoading || loadingState === undefined);

    // Only a completed read guarantees the collection holds every tag list, so callers that rely on the full list count check this
    return {isLoadingPolicyTags, hasLoadedPolicyTags: hasOnceLoaded};
}

export default useLoadPolicyTags;
