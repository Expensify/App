import {clearPolicyConnectionsLoadingState, openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import isLoadingOnyxValue from '@src/types/utils/isLoadingOnyxValue';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

import useHasSeenReadInFlight from './useHasSeenReadInFlight';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

type PrefetchState = {
    isFetchNeeded: boolean;
    isLoadingFetchedFlag: boolean;
    hasBeenFetched: boolean | undefined;

    /** The saved flag is still loading, or a fetch is on its way or about to be sent. Offline a fetch on its way doesn't count, since one the disconnect cut off never settles. */
    isLoading: boolean;

    /** A fetch succeeded in this session */
    hasLoaded: boolean;

    /** A fetch this caller saw in flight settled, and none in this session succeeded */
    hasFailed: boolean;

    /** Sends the fetch again, for a caller that offers a retry. Nothing is sent when the caller passed `enabled` false. */
    refetch: () => void;
};

/**
 * Fetches `policy.connections` lazily for a non-active workspace. Only the currently active
 * policy has its connections field populated at app start; anything else needs to trigger
 * `openPolicyAccountingPage` on-demand.
 *
 * Callers pass `enabled` to opt in — the hook stays inert unless the caller has a reason to
 * need the connection data. The shared safety guards (Onyx flag still hydrating, offline,
 * policy missing, no accounting connection to fetch, already fetched) live here so callers
 * can't drift out of sync.
 */
function usePolicyConnectionsPrefetch(policy: OnyxEntry<OnyxTypes.Policy>, enabled: boolean): PrefetchState {
    const policyID = policy?.id;
    const [hasBeenFetched, hasBeenFetchedResult] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${getNonEmptyStringOnyxID(policyID)}`);

    // The fetched flag is saved across sessions, so a fetch in flight or one that failed in this session is read from this RAM-only state
    const [loadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${getNonEmptyStringOnyxID(policyID)}`);
    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!policyID || !loadingState?.isLoading) {
                return;
            }
            // A fetch cut off by the disconnect never gets a response, so it would read as in flight for the rest of the session
            clearPolicyConnectionsLoadingState(policyID);
        },
    });

    // A new mount sends its own fetch in place of one that failed earlier in the session, so only a fetch this caller saw in flight can fail for it
    const hasSeenFetchInFlight = useHasSeenReadInFlight(policyID, !!loadingState?.isLoading);
    const isLoadingFetchedFlag = !!policyID && isLoadingOnyxValue(hasBeenFetchedResult);
    const isFetchNeeded = enabled && !isLoadingFetchedFlag && !isOffline && !!policy && (!!policy.areConnectionsEnabled || !isEmptyObject(policy.connections)) && !hasBeenFetched;

    useEffect(() => {
        if (!isFetchNeeded || !policyID) {
            return;
        }
        openPolicyAccountingPage(policyID);
    }, [policyID, isFetchNeeded]);

    const refetch = () => {
        if (!enabled || !policyID || isOffline) {
            return;
        }
        openPolicyAccountingPage(policyID);
    };

    return {
        isFetchNeeded,
        isLoadingFetchedFlag,
        hasBeenFetched,
        // The effect above sends the fetch a render after it's needed, before its optimistic loading state lands
        isLoading: isLoadingFetchedFlag || (!isOffline && (!!loadingState?.isLoading || (isFetchNeeded && !hasSeenFetchInFlight))),
        hasLoaded: !!loadingState?.hasOnceLoaded,
        hasFailed: !isOffline && hasSeenFetchInFlight && loadingState?.isLoading === false && !loadingState.hasOnceLoaded,
        refetch,
    };
}

export default usePolicyConnectionsPrefetch;
