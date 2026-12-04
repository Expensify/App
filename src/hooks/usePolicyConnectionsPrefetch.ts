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
import usePolicyReadAttempt from './usePolicyReadAttempt';

type PrefetchState = {
    isFetchNeeded: boolean;
    hasBeenFetched: boolean | undefined;

    /** A fetch is on its way or about to be sent. Offline a fetch on its way doesn't count, since one the disconnect cut off never settles. */
    isLoading: boolean;

    /** A fetch succeeded in this session */
    hasLoaded: boolean;

    /** A fetch this caller saw in flight settled, and none in this session succeeded */
    hasFailed: boolean;

    /** Sends the fetch again, for a caller that offers a retry. Nothing is sent when the caller passed `enabled` false, a fetch in this session succeeded or one is on its way. */
    refetch: () => void;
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

    // The fetched flag is saved across sessions, so a fetch in flight or one that failed in this session is read from this RAM-only state
    const [loadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${getNonEmptyStringOnyxID(policyID)}`);
    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!policyID || !loadingState?.isLoading) {
                return;
            }

            // A fetch cut off by the disconnect never gets a response, so it would read as in flight for the rest of the session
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

    const {hasSeenReadInFlight, hasFailed, retry} = usePolicyReadAttempt(policyID, loadingState, enabled && !isOffline, openPolicyAccountingPage);

    return {
        isFetchNeeded,
        hasBeenFetched,

        // The effect above sends the fetch a render after it's needed, before its optimistic loading state lands
        isLoading: !isOffline && (!!loadingState?.isLoading || (isFetchNeeded && !hasSeenReadInFlight)),
        hasLoaded: !!loadingState?.hasOnceLoaded,
        hasFailed,
        refetch: retry,
    };
}

export default usePolicyConnectionsPrefetch;
