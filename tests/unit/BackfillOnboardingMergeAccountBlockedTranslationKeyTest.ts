import BackfillOnboardingMergeAccountBlockedTranslationKey from '@libs/migrations/BackfillOnboardingMergeAccountBlockedTranslationKey';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('BackfillOnboardingMergeAccountBlockedTranslationKey', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it.each([
        'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle',
        'onboarding.mergeBlockScreen.domainControlledSubtitle',
        'onboarding.mergeBlockScreen.workAccountClosedSubtitle',
        'onboarding.workEmail2FAError',
        'onboarding.singleSignOnError',
    ] as const)('preserves the legacy explanation %s for a blocked session', async (legacyExplanation) => {
        // Given a legacy blocker, including a Concierge task after initial onboarding is complete
        const onboarding = {isMergingAccountBlocked: true, hasCompletedGuidedSetupFlow: true};
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, onboarding);
        await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, legacyExplanation);

        // When startup migrates the cache, including on another app mount
        await BackfillOnboardingMergeAccountBlockedTranslationKey();
        await BackfillOnboardingMergeAccountBlockedTranslationKey();

        // Then the blocker has durable guidance without changing its state or inline error
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe(legacyExplanation);
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY)).toBe(legacyExplanation);
        expect(await getOnyxValue(ONYXKEYS.NVP_ONBOARDING)).toEqual(onboarding);
    });

    it.each([undefined, null])('provides generic guidance when the legacy explanation is %s', async (legacyExplanation) => {
        // Given a persisted blocker whose old explanation was never stored or was cleared by Got it
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true});
        if (legacyExplanation === null) {
            await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, null);
        }

        // When the legacy cache is migrated
        await BackfillOnboardingMergeAccountBlockedTranslationKey();

        // Then an explicit generic subtitle lets the blocker and its confirmation render
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe('onboarding.mergeBlockScreen.subtitle');
    });

    it.each(['onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', 'onboarding.mergeBlockScreen.subtitle'] as const)(
        'does not overwrite existing retained guidance %s',
        async (guidance) => {
            // Given newer guidance and an unrelated older inline error
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true});
            await Onyx.set(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, guidance);
            await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'onboarding.purpose.errorBackButton');

            // When migration runs again
            await BackfillOnboardingMergeAccountBlockedTranslationKey();

            // Then the newer guidance takes precedence
            expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe(guidance);
        },
    );

    it.each([null, {}, {isMergingAccountBlocked: false}, {isMergingAccountBlocked: false, hasCompletedGuidedSetupFlow: true}])(
        'does not create guidance for an unblocked onboarding state: %s',
        async (onboarding) => {
            // Given an unblocked cache with an existing transient error
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, onboarding);
            await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'onboarding.purpose.errorBackButton');

            // When migrations run at startup
            await BackfillOnboardingMergeAccountBlockedTranslationKey();

            // Then an inline error is not promoted into a blocked explanation
            expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBeUndefined();
        },
    );
});
