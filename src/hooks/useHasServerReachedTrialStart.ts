/** Whether the server's own times show that the current user's free trial has started, which holds even when the device clock is behind. */
import {hasPaidPolicyUpdateSinceTrialStart, wasFirstPolicyCreatedSinceTrialStart} from '@libs/SubscriptionUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxStateView} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

const hasServerReachedTrialStartSelector = (state: OnyxStateView) => {
    const firstDayFreeTrial = state[ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL];
    if (!firstDayFreeTrial) {
        return false;
    }

    // Reading the workspaces makes this run again on every edit of any of them, so they are read only when the first workspace's date isn't enough
    return (
        wasFirstPolicyCreatedSinceTrialStart(firstDayFreeTrial, state[ONYXKEYS.NVP_PRIVATE_FIRST_POLICY_CREATED_DATE]) ||
        hasPaidPolicyUpdateSinceTrialStart(firstDayFreeTrial, state[ONYXKEYS.COLLECTION.POLICY], state[ONYXKEYS.SESSION]?.accountID)
    );
};

function useHasServerReachedTrialStart(): boolean {
    // A search snapshot holds only the workspaces in its results, which can leave out the user's own
    return useOnyxState(hasServerReachedTrialStartSelector, {shouldUseLiveData: true});
}

export default useHasServerReachedTrialStart;
