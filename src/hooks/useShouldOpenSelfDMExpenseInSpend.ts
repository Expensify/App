/**
 * Single source of truth for whether an expense the user creates for themselves opens in Spend > Expenses instead of their self-DM.
 * Every create path uses it, so the pre-mount, dismiss and final landing decisions can't disagree.
 */
import {getActivePoliciesWithExpenseChat} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useNetwork from './useNetwork';
import useOnyxState from './useOnyxState';

function useShouldOpenSelfDMExpenseInSpend(): boolean {
    const {isOffline} = useNetwork();
    const shouldAvoidSelfDM = useOnyxState((state) => {
        const introSelected = state[ONYXKEYS.NVP_INTRO_SELECTED];
        if (introSelected?.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND) {
            return true;
        }

        // Submit users with no invite and no workspace must not see the self-DM's "Submit to my employer", which creates a new workspace.
        if (introSelected?.choice !== CONST.ONBOARDING_CHOICES.SUBMIT || introSelected.inviteType) {
            return false;
        }
        return getActivePoliciesWithExpenseChat(state[ONYXKEYS.COLLECTION.POLICY], state[ONYXKEYS.SESSION]?.email).length === 0;
    });

    // Spend reads search results from the server, so offline it would open empty.
    return shouldAvoidSelfDM && !isOffline;
}

export default useShouldOpenSelfDMExpenseInSpend;
