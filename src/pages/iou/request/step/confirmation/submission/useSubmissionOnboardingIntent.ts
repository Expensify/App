import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';

import {isLookingAroundSearchRoutingActive} from '@libs/IOUUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {getGroupPoliciesWhereReportCanBeCreated} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import hasPendingJoinRequestSelector from '@selectors/JoinablePolicies';

/** The onboarding choice flags that decide where a submitted expense lands. */
function useSubmissionOnboardingIntent() {
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const {isOffline} = useNetwork();
    const hasPendingRequestWithoutWorkspace = useOnyxState((state) => {
        if (!hasPendingJoinRequestSelector(state[ONYXKEYS.JOINABLE_POLICIES])) {
            return false;
        }
        return getGroupPoliciesWhereReportCanBeCreated(state[ONYXKEYS.COLLECTION.POLICY], state[ONYXKEYS.SESSION]?.email).length === 0;
    });
    const shouldLandOnExpenses =
        introSelected?.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND || (introSelected?.choice === CONST.ONBOARDING_CHOICES.SUBMIT && hasPendingRequestWithoutWorkspace);

    return {
        introSelected,
        isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
        isLookingAroundUser: isLookingAroundSearchRoutingActive(shouldLandOnExpenses, isOffline),
    };
}

export default useSubmissionOnboardingIntent;
