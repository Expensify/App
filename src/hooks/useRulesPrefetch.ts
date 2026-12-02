import {getPolicyRules} from '@libs/actions/Policy/Rules';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import isLoadingOnyxValue from '@src/types/utils/isLoadingOnyxValue';

import {useEffect, useState} from 'react';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/** Wait for the workspace's first fetch before treating a missing rule as absent. */
function useRulesPrefetch(
    policyID: string | undefined,
    enabled = true,
): {areRulesLoading: boolean; haveRulesLoaded: boolean; hasRulesFetchFailed: boolean; retryRulesFetch: () => void} {
    const [requestedPolicyID, setRequestedPolicyID] = useState<string>();
    const isEnabled = enabled && !!policyID;
    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!isEnabled) {
                return;
            }
            setRequestedPolicyID(policyID);
            getPolicyRules(policyID);
        },
    });
    const [status, statusResult] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${getNonEmptyStringOnyxID(policyID)}`);
    const {FAILED, LOADED, LOADING} = CONST.RULES.FETCH_STATUS;
    const isStatusLoading = isLoadingOnyxValue(statusResult);
    // A mounted screen tries once after a failure; a new workspace or cleared cache still needs its own fetch.
    const isFetchNeeded = isEnabled && !isOffline && !isStatusLoading && (!status || (status === FAILED && requestedPolicyID !== policyID));

    useEffect(() => {
        if (!isFetchNeeded) {
            return;
        }
        getPolicyRules(policyID);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Each mount tracks whether it already tried this workspace.
        setRequestedPolicyID(policyID);
    }, [isFetchNeeded, policyID]);

    const areRulesLoading = isEnabled && !isOffline && (isStatusLoading || isFetchNeeded || status === LOADING);

    // Retry directly rather than clearing shared status; the action deduplicates reads and allows stalled reads to retry after its timeout.
    const retryRulesFetch = () => {
        if (!isEnabled || isOffline || status === LOADED) {
            return;
        }
        setRequestedPolicyID(policyID);
        getPolicyRules(policyID);
    };

    return {
        areRulesLoading,
        haveRulesLoaded: status === LOADED,
        hasRulesFetchFailed: isEnabled && !isOffline && !areRulesLoading && status === FAILED,
        retryRulesFetch,
    };
}

export default useRulesPrefetch;
