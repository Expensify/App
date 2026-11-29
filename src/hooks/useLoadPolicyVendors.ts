/**
 * Fetches a policy's vendor list on demand for a caller that needs it in full, such as an importer that skips the vendors an admin turned off.
 *
 * The guard is the RAM-only loading state written by `openPolicyVendorsPage`, as with the category loader: a read that failed leaves
 * `hasOnceLoaded` false, so the next mount, reconnect or retry sends it again. A read that succeeded counts as loaded even when it returned no list.
 */
import {clearPolicyVendorsLoadingState, openPolicyVendorsPage} from '@libs/actions/Policy/Vendor';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useRef} from 'react';

import useCanReadPolicyFeature from './useCanReadPolicyFeature';
import useHasSeenReadInFlight from './useHasSeenReadInFlight';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

function useLoadPolicyVendors(policyID: string | undefined) {
    const [loadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE}${getNonEmptyStringOnyxID(policyID)}`);
    const canReadVendors = useCanReadPolicyFeature(policyID, CONST.POLICY.POLICY_FEATURE.VENDORS);
    const isLoading = !!loadingState?.isLoading;
    const hasOnceLoaded = !!loadingState?.hasOnceLoaded;

    // The policyID this instance has already sent a read for, so a failed read isn't sent again on every render
    const requestedPolicyIDRef = useRef<string>(undefined);

    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!policyID || !canReadVendors || hasOnceLoaded) {
                return;
            }
            // A read cut off by the disconnect never gets a response, so `isLoading` would stay true. Clear it so the effect below sends it again.
            requestedPolicyIDRef.current = undefined;
            clearPolicyVendorsLoadingState(policyID);
        },
    });

    useEffect(() => {
        if (isOffline || !policyID || !canReadVendors || isLoading || hasOnceLoaded || requestedPolicyIDRef.current === policyID) {
            return;
        }
        requestedPolicyIDRef.current = policyID;
        openPolicyVendorsPage(policyID);
    }, [policyID, canReadVendors, isOffline, isLoading, hasOnceLoaded]);

    // Only a read this caller saw in flight counts as failed, since a new mount sends its own read in place of one that failed earlier
    const hasSeenReadInFlight = useHasSeenReadInFlight(policyID, isLoading);

    // A read whose request threw stays loading for good, so a retry sends it whether or not one looks in flight
    const retryLoadPolicyVendors = () => {
        if (!policyID || !canReadVendors || isOffline || hasOnceLoaded) {
            return;
        }
        requestedPolicyIDRef.current = policyID;
        openPolicyVendorsPage(policyID);
    };

    return {
        hasLoadedPolicyVendors: hasOnceLoaded,

        /** A read settled without loading the vendors, and only the next mount, a reconnect or a retry sends it again */
        hasFailedToLoadPolicyVendors: !!policyID && canReadVendors && !isOffline && hasSeenReadInFlight && loadingState?.isLoading === false && !hasOnceLoaded,

        retryLoadPolicyVendors,
    };
}

export default useLoadPolicyVendors;
