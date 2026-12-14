import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxValue} from 'react-native-onyx';

/**
 * Selector to get the value of hasCompletedGuidedSetupFlow from the Onyx store
 *
 * `true` means the user has completed the NewDot onboarding flow
 * `false` means the user has not completed the NewDot onboarding flow
 *
 * An unloaded NVP answers `true`, so `false` is the only value a caller can trust, because "not loaded yet"
 * and "onboarded" are indistinguishable.
 */
function hasCompletedGuidedSetupFlowSelector(onboarding: OnyxValue<typeof ONYXKEYS.NVP_ONBOARDING>): boolean {
    // Onboarding is an empty object for old accounts and accounts migrated from OldDot
    if (isEmptyObject(onboarding)) {
        return true;
    }

    if (!isEmptyObject(onboarding) && onboarding?.hasCompletedGuidedSetupFlow === undefined) {
        return true;
    }

    return onboarding?.hasCompletedGuidedSetupFlow;
}

/**
 * Selector to get the value of completedHybridAppOnboarding from the Onyx store
 *
 * `undefined` means the value is not loaded yet
 * `true` means the user has completed the hybrid app onboarding flow
 * `false` means the user has not completed the hybrid app onboarding flow
 */
function tryNewDotOnyxSelector(tryNewDotData: OnyxValue<typeof ONYXKEYS.NVP_TRY_NEW_DOT>): {isHybridAppOnboardingCompleted: boolean | undefined; hasBeenAddedToNudgeMigration: boolean} {
    let isHybridAppOnboardingCompleted = tryNewDotData?.classicRedirect?.completedHybridAppOnboarding;
    const hasBeenAddedToNudgeMigration = !!tryNewDotData?.nudgeMigration?.timestamp;

    // Backend might return strings instead of booleans
    if (typeof isHybridAppOnboardingCompleted === 'string') {
        isHybridAppOnboardingCompleted = isHybridAppOnboardingCompleted === 'true';
    }

    return {isHybridAppOnboardingCompleted, hasBeenAddedToNudgeMigration};
}

/**
 * Selector to get the value of selfTourViewed from the Onyx store
 *
 * `true` means the user has completed the NewDot onboarding flow
 * `false` means the user has not completed the NewDot onboarding flow
 */
function hasSeenTourSelector(onboarding: OnyxValue<typeof ONYXKEYS.NVP_ONBOARDING>): boolean {
    if (isEmptyObject(onboarding)) {
        return false;
    }

    return !!onboarding?.selfTourViewed;
}

/**
 * Selector to get the value of nvp_introSelected NVP from the Onyx Store
 *
 * `undefined` means the value is not loaded yet
 * `true` means they were invited to NewDot
 * `false` means they are an organic sign-in
 */
function wasInvitedToNewDotSelector(introSelected: OnyxValue<typeof ONYXKEYS.NVP_INTRO_SELECTED>): boolean | undefined {
    return introSelected?.inviteType !== undefined;
}

/**
 * Combined selector that derives both the self-tour status and the guided-setup
 * completion flag from a single NVP_ONBOARDING read, avoiding two subscriptions
 * to the same key from callers that need both.
 */
function guidedSetupAndTourStatusSelector(onboarding: OnyxValue<typeof ONYXKEYS.NVP_ONBOARDING>): {isSelfTourViewed: boolean; hasCompletedGuidedSetupFlow: boolean} {
    return {
        isSelfTourViewed: hasSeenTourSelector(onboarding),
        hasCompletedGuidedSetupFlow: hasCompletedGuidedSetupFlowSelector(onboarding),
    };
}

/**
 * Same as guidedSetupAndTourStatusSelector, plus the stored hasCompletedGuidedSetupFlow as-is (`undefined` when the NVP
 * has no flag). Pass the stored flag to openReport, so its own fallback still applies when the flag is missing instead of
 * the `true` that hasCompletedGuidedSetupFlowSelector answers for a missing flag, which would skip the guided setup.
 */
function guidedSetupAndTourStatusWithStoredFlagSelector(onboarding: OnyxValue<typeof ONYXKEYS.NVP_ONBOARDING>): {
    isSelfTourViewed: boolean;
    hasCompletedGuidedSetupFlow: boolean;
    storedHasCompletedGuidedSetupFlow: boolean | undefined;
} {
    return {
        ...guidedSetupAndTourStatusSelector(onboarding),
        storedHasCompletedGuidedSetupFlow: onboarding?.hasCompletedGuidedSetupFlow,
    };
}

/**
 * Selector to check if the user selected a track-intent onboarding choice
 */
function isTrackIntentUserSelector(introSelected: OnyxValue<typeof ONYXKEYS.NVP_INTRO_SELECTED>): boolean {
    return isTrackOnboardingChoice(introSelected?.choice);
}

/**
 * Selector to check if the user selected the "Something else" (LOOKING_AROUND) onboarding choice
 */
function isLookingAroundUserSelector(introSelected: OnyxValue<typeof ONYXKEYS.NVP_INTRO_SELECTED>): boolean {
    return introSelected?.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND;
}

/**
 * Accounts that never get onboarding: a member of a group workspace, invited to NewDot, or migrated from OldDot.
 * The onboarding guard and router skip these accounts, and AuthScreens uses it to pick ReconnectApp, so all three have to agree.
 * Sessions that skip onboarding for any account are checked separately, in isOnboardingSkippedForSession.
 */
function isExemptFromOnboarding(hasNonPersonalPolicy: boolean | undefined, wasInvitedToNewDot: boolean | undefined, hasBeenAddedToNudgeMigration: boolean | undefined): boolean {
    return !!hasNonPersonalPolicy || !!wasInvitedToNewDot || !!hasBeenAddedToNudgeMigration;
}

export {
    hasCompletedGuidedSetupFlowSelector,
    isExemptFromOnboarding,
    tryNewDotOnyxSelector,
    hasSeenTourSelector,
    wasInvitedToNewDotSelector,
    guidedSetupAndTourStatusSelector,
    guidedSetupAndTourStatusWithStoredFlagSelector,
    isTrackIntentUserSelector,
    isLookingAroundUserSelector,
};
