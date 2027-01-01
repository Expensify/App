import {clearPolicyDataLoadingState} from '@libs/actions/Policy/PolicyDataLoadingState';
import {openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

type PrefetchState = {
    isFetchNeeded: boolean;
    hasBeenFetched: boolean | undefined;
};

/**
 * Fetches `policy.connections` lazily for a non-active workspace. Only the currently active
 * policy has its connections field populated at app start; anything else needs to trigger
 * `openPolicyAccountingPage` on-demand.
 *
 * Callers pass `enabled` to opt in — the hook stays inert unless the caller has a reason to
 * need the connection data. The shared safety guards (offline, policy missing, no accounting connection to fetch, already fetched) live here so callers
 * can't drift out of sync.
 */
function usePolicyConnectionsPrefetch(policy: OnyxEntry<OnyxTypes.Policy>, enabled: boolean): PrefetchState {
    const policyID = policy?.id;
    const [hasBeenFetched] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${getNonEmptyStringOnyxID(policyID)}`);

    // The fetched flag is saved across sessions, so a fetch in flight is read from this RAM-only state
    const [loadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${getNonEmptyStringOnyxID(policyID)}`);
    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!policyID || !loadingState?.isLoading) {
                return;
            }

            // A fetch cut off by the disconnect never settles, so it would hold any screen waiting for the connection data
            clearPolicyDataLoadingState(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE, policyID);
        },
    });

    const isFetchNeeded = enabled && !isOffline && !!policy && (!!policy.areConnectionsEnabled || !isEmptyObject(policy.connections)) && !hasBeenFetched;

    useEffect(() => {
        if (!isFetchNeeded || !policyID) {
            return;
        }
        openPolicyAccountingPage(policyID);
    }, [policyID, isFetchNeeded]);

    return {isFetchNeeded, hasBeenFetched};
}

export default usePolicyConnectionsPrefetch;
