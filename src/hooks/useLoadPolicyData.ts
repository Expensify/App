/**
 * Sends a policy read on demand for a caller that needs the data in full, such as a picker that must not show only the category already on the
 * expense, and reports where that read stands.
 *
 * The guard is the RAM-only loading state the read writes, not "we already tried once": a read that failed leaves `hasOnceLoaded` false, so the
 * next mount, reconnect or retry sends it again. Gating on the collection existing would not work either, since a partial collection holding just
 * the values already on an expense is indistinguishable from a complete one.
 *
 * `API.read` does not dedupe in flight reads, and the optimistic `isLoading` reaches Onyx only after every caller that mounted in the same render
 * has run its effect. Until then, `pendingReadOwners` stops a second caller for the same policy from sending its own read.
 *
 * Only roles that can read the feature send the read, since Auth rejects it for every other role.
 */
import type {PolicyDataLoadingStateCollectionKey} from '@libs/actions/Policy/PolicyDataLoadingState';
import {clearPolicyDataLoadingState} from '@libs/actions/Policy/PolicyDataLoadingState';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import type {PolicyFeature} from '@libs/PolicyUtils';

import type {RefObject} from 'react';

import {useEffect, useRef, useState} from 'react';

import useCanReadPolicyFeature from './useCanReadPolicyFeature';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

type PolicyDataRead = {
    /** The RAM-only loading states the read writes, one per policy */
    loadingStateCollectionKey: PolicyDataLoadingStateCollectionKey;

    /** The feature a role must be able to read for the read to be sent */
    feature: PolicyFeature;

    /** Sends the read, writing `isLoading` optimistically and `hasOnceLoaded` on success */
    read: (policyID: string) => void;
};

type PolicyDataReadState = {
    /** The read is unsettled, so the data may be incomplete. Callers that render the data also check whether any of it is cached. */
    isLoading: boolean;

    /** A read succeeded in this session, which is the only proof the data is complete */
    hasLoaded: boolean;

    /** A read this caller saw in flight settled without loading, and only the next mount, a reconnect or a retry sends it again */
    hasFailed: boolean;

    /** Sends the read again unless one in this session succeeded or one is on its way */
    retry: () => void;
};

type PolicyDataReadOptions = {
    /** Whether the caller currently needs to request the data. */
    shouldLoad?: boolean;

    /** Changes when a mounted picker reopens and can retry a failed read. */
    pickerSessionKey?: number;
};

/** Reads sent before their optimistic `isLoading` reached Onyx, by loading state key, mapped to the caller that sent each */
const pendingReadOwners = new Map<string, RefObject<string | undefined>>();

function useLoadPolicyData(
    policyID: string | undefined,
    {loadingStateCollectionKey, feature, read}: PolicyDataRead,
    {shouldLoad = true, pickerSessionKey}: PolicyDataReadOptions = {},
): PolicyDataReadState {
    const loadingStateKey = `${loadingStateCollectionKey}${getNonEmptyStringOnyxID(policyID)}` as const;
    const [loadingState] = useOnyx(loadingStateKey);
    const canRead = useCanReadPolicyFeature(policyID, feature);
    const isLoading = !!loadingState?.isLoading;
    const hasOnceLoaded = !!loadingState?.hasOnceLoaded;

    // Set while rendering, so a read that failed before this caller saw one in flight never counts as its failure
    const [seenPolicyID, setSeenPolicyID] = useState<string>();
    if (policyID && isLoading && seenPolicyID !== policyID) {
        setSeenPolicyID(policyID);
    }
    const hasSeenReadInFlight = !!policyID && (isLoading || seenPolicyID === policyID);

    // The loading state key of the read this instance has already sent. A failed read clears `isLoading` without setting `hasOnceLoaded`, which
    // would otherwise re-satisfy the effect's guard and retry in a tight loop. Scoping the attempt to this instance keeps the retry cadence at
    // "next time a caller mounts" (or the next reconnect below).
    const requestedReadKeyRef = useRef<string>(undefined);
    const previousSessionKeyRef = useRef(pickerSessionKey);

    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!policyID || !canRead || hasOnceLoaded) {
                return;
            }
            if (!shouldLoad && requestedReadKeyRef.current !== loadingStateKey) {
                return;
            }

            // A read cut off by the disconnect never gets a response, so its `failureData` never applies and
            // `isLoading` would stay true for the rest of the session. Clear it so the effect below can retry.
            requestedReadKeyRef.current = undefined;
            pendingReadOwners.delete(loadingStateKey);
            clearPolicyDataLoadingState(loadingStateCollectionKey, policyID);
        },
    });

    const sendRead = (readPolicyID: string) => {
        const readKey = `${loadingStateCollectionKey}${readPolicyID}`;
        requestedReadKeyRef.current = readKey;
        pendingReadOwners.set(readKey, requestedReadKeyRef);
        read(readPolicyID);
    };

    useEffect(() => {
        const didPickerSessionChange = previousSessionKeyRef.current !== pickerSessionKey;
        previousSessionKeyRef.current = pickerSessionKey;
        // Release the entry this caller owns for a policy it moved off, before any early return below, so a failed read for
        // that policy does not block later callers. Only the owner releases it, since another caller may have sent that read.
        const previousReadKey = requestedReadKeyRef.current;
        if (previousReadKey && previousReadKey !== loadingStateKey && pendingReadOwners.get(previousReadKey) === requestedReadKeyRef) {
            pendingReadOwners.delete(previousReadKey);
        }
        if (!policyID) {
            return;
        }

        // Once the read's loading state is in Onyx, it guards every caller, so the pending entry is no longer needed
        if (isLoading || hasOnceLoaded) {
            pendingReadOwners.delete(loadingStateKey);
            return;
        }
        const hasPendingRead = pendingReadOwners.has(loadingStateKey);
        // Reopening can retry a failed read without duplicating a read whose loading state has not landed yet.
        if (didPickerSessionChange && !hasPendingRead) {
            requestedReadKeyRef.current = undefined;
        }
        if (!shouldLoad || !canRead || isOffline || requestedReadKeyRef.current === loadingStateKey || hasPendingRead) {
            return;
        }
        sendRead(policyID);
    }, [policyID, pickerSessionKey, shouldLoad, loadingStateKey, canRead, isOffline, isLoading, hasOnceLoaded, sendRead]);

    // A caller that unmounts before its read's loading state lands releases the entry, so it cannot block later callers
    useEffect(() => {
        const ownerRef = requestedReadKeyRef;
        return () => {
            const requestedReadKey = ownerRef.current;
            if (!requestedReadKey || pendingReadOwners.get(requestedReadKey) !== ownerRef) {
                return;
            }
            pendingReadOwners.delete(requestedReadKey);
        };
    }, []);

    const canSendRead = shouldLoad && canRead && !isOffline;
    const retry = () => {
        if (!policyID || !canSendRead || isLoading || hasOnceLoaded || pendingReadOwners.has(loadingStateKey)) {
            return;
        }
        sendRead(policyID);
    };

    return {
        // The `policyID` and `canRead` checks mirror the effect's guard: when no read is ever dispatched, the absent loading state would otherwise
        // keep callers waiting forever
        isLoading: !!policyID && canSendRead && !hasOnceLoaded && loadingState?.isLoading !== false,
        hasLoaded: hasOnceLoaded,
        hasFailed: canSendRead && hasSeenReadInFlight && loadingState?.isLoading === false && !hasOnceLoaded,
        retry,
    };
}

export default useLoadPolicyData;
export type {PolicyDataRead};
