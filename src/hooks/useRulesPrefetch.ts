import {getPolicyRules} from '@libs/actions/Policy/Rules';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useState} from 'react';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/** Wait for the workspace's first fetch before treating a missing rule as absent. */
function useRulesPrefetch(policyID: string | undefined, enabled = true): {areRulesLoading: boolean; haveRulesLoaded: boolean; hasRulesFetchFailed: boolean; retryRulesFetch: () => void} {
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
    const [status] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${getNonEmptyStringOnyxID(policyID)}`);
    const {FAILED, LOADED, LOADING} = CONST.RULES.FETCH_STATUS;
    // A mounted screen tries once after a failure; a new workspace or cleared cache still needs its own fetch.
    const isFetchNeeded = isEnabled && !isOffline && (!status || (status === FAILED && requestedPolicyID !== policyID));

    useEffect(() => {
        if (!isFetchNeeded) {
            return;
        }
        getPolicyRules(policyID);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Each mount tracks whether it already tried this workspace.
        setRequestedPolicyID(policyID);
    }, [isFetchNeeded, policyID]);

    const hasRulesFetchFailed = isEnabled && !isOffline && status === FAILED && requestedPolicyID === policyID;

    // The effect doesn't resend a fetch this mount already tried, so after a failure only a retry sends it
    const retryRulesFetch = () => {
        if (!hasRulesFetchFailed) {
            return;
        }
        getPolicyRules(policyID);
    };

    return {areRulesLoading: isEnabled && !isOffline && (isFetchNeeded || status === LOADING), haveRulesLoaded: status === LOADED, hasRulesFetchFailed, retryRulesFetch};
}

export default useRulesPrefetch;
