import getShouldSkipOnboardingAfterMerge from '@libs/getShouldSkipOnboardingAfterMerge';

import CONST from '@src/CONST';
import type {Onboarding} from '@src/types/onyx';

import createMock from '../utils/createMock';

describe('getShouldSkipOnboardingAfterMerge', () => {
    it.each([
        {name: 'completed onboarding', onboarding: {hasCompletedGuidedSetupFlow: true}},
        {name: 'empty onboarding', onboarding: {}},
        {name: 'removed onboarding', onboarding: undefined},
        {name: 'legacy onboarding without a completion flag', onboarding: {hasCompletedGuidedSetupFlow: undefined, testDriveModalDismissed: true}},
    ])('uses the shared completion selector for $name', ({onboarding}) => {
        // Given the final onboarding value loaded for the destination account.
        // When evaluating eligibility without a separate list of legacy onboarding keys.
        const shouldSkip = getShouldSkipOnboardingAfterMerge(onboarding ? createMock<Onboarding>(onboarding) : undefined, undefined, false);
        // Then the decision matches OnboardingGuard, including legacy NVPs without an explicit flag.
        expect(shouldSkip).toBe(true);
    });

    it.each([
        {name: 'invited destination', introSelected: {inviteType: CONST.ONBOARDING_INVITE_TYPES.WORKSPACE}, hasNonPersonalPolicy: false},
        {name: 'group workspace destination', introSelected: undefined, hasNonPersonalPolicy: true},
    ])('skips for a $name even with explicitly incomplete onboarding', ({introSelected, hasNonPersonalPolicy}) => {
        // Given destination eligibility delivered by OpenApp, not necessarily the merge response.
        // When the destination has not explicitly completed guided setup.
        const shouldSkip = getShouldSkipOnboardingAfterMerge(createMock<Onboarding>({hasCompletedGuidedSetupFlow: false}), introSelected, hasNonPersonalPolicy);
        // Then invitation or group membership is sufficient to skip.
        expect(shouldSkip).toBe(true);
    });

    it('continues onboarding for an incomplete, uninvited destination without a group workspace', () => {
        // Given an explicit incomplete destination and no other eligibility.
        // When evaluating its final state rather than source-account eligibility.
        const shouldSkip = getShouldSkipOnboardingAfterMerge(createMock<Onboarding>({hasCompletedGuidedSetupFlow: false}), {}, false);
        // Then the normal onboarding flow remains available.
        expect(shouldSkip).toBe(false);
    });
});
