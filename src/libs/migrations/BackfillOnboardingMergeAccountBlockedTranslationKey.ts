/** Preserve explanations for cached merge blockers created before blocked guidance had its own Onyx key. */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

export default async function BackfillOnboardingMergeAccountBlockedTranslationKey(): Promise<void> {
    const onboarding = await readOnceOnyxValue(ONYXKEYS.NVP_ONBOARDING);
    if (!onboarding?.isMergingAccountBlocked) {
        return;
    }

    const blockedGuidance = await readOnceOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY);
    if (blockedGuidance !== undefined) {
        return;
    }

    const legacyExplanation = await readOnceOnyxValue(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY);
    // Startup migrations finish before navigation mounts, so they write directly rather than through UI actions.
    // eslint-disable-next-line rulesdir/prefer-actions-set-data
    await Onyx.set(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, legacyExplanation ?? 'onboarding.mergeBlockScreen.subtitle');
    Log.info('[Migrate Onyx] Ran BackfillOnboardingMergeAccountBlockedTranslationKey migration');
}
