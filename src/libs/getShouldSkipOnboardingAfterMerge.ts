/**
 * Match onboarding eligibility against the destination state loaded by OpenApp, not the source submit closure.
 */
import type ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxValue} from 'react-native-onyx';

import {hasCompletedGuidedSetupFlowSelector, wasInvitedToNewDotSelector} from '@selectors/Onboarding';

function getShouldSkipOnboardingAfterMerge(
    onboarding: OnyxValue<typeof ONYXKEYS.NVP_ONBOARDING>,
    introSelected: OnyxValue<typeof ONYXKEYS.NVP_INTRO_SELECTED>,
    hasNonPersonalPolicy: OnyxValue<typeof ONYXKEYS.HAS_NON_PERSONAL_POLICY>,
): boolean {
    return hasCompletedGuidedSetupFlowSelector(onboarding) || !!wasInvitedToNewDotSelector(introSelected) || !!hasNonPersonalPolicy;
}

export default getShouldSkipOnboardingAfterMerge;
