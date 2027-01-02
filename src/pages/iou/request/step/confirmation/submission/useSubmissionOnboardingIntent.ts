import useOnyx from '@hooks/useOnyx';
import useShouldOpenSelfDMExpenseInSpend from '@hooks/useShouldOpenSelfDMExpenseInSpend';

import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';

import ONYXKEYS from '@src/ONYXKEYS';

/** The onboarding choice flags that decide where a submitted expense lands. */
function useSubmissionOnboardingIntent() {
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const shouldOpenSelfDMExpenseInSpend = useShouldOpenSelfDMExpenseInSpend();

    return {
        introSelected,
        isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
        shouldOpenSelfDMExpenseInSpend,
    };
}

export default useSubmissionOnboardingIntent;
