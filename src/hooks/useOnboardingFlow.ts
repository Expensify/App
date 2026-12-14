import {useInitialURLState} from '@components/InitialURLContextProvider';

import AccountUtils from '@libs/AccountUtils';
import getCurrentUrl from '@libs/Navigation/currentUrl';
import isJoinWorkspaceTaskPath from '@libs/Navigation/helpers/isJoinWorkspaceTaskPath';
import dismissOnboardingModalBeforeExit from '@libs/Navigation/helpers/OnboardingNavigationUtils';
import {deferPendingNativeShareUntilOnboardingExit, openPendingNativeShare} from '@libs/Navigation/helpers/pendingNativeShare';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {didUserLogInDuringSession, isLoggingInAsNewUser} from '@libs/SessionUtils';
import {hasSecureLinkKey} from '@libs/Url';

import {setDisableDismissOnEscape} from '@userActions/Modal';
import {completeHybridAppOnboarding} from '@userActions/Welcome';
import {canDecideOnboarding, subscribeToAppData} from '@userActions/Welcome/AppDataSync';
import {buildOnboardingFlowParams, isAccountMergeHandlingOnboardingExitPending, startOnboardingFlow, wasOnboardingCompletedByThisClient} from '@userActions/Welcome/OnboardingFlow';

import CONFIG from '@src/CONFIG';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {isSingleNewDotEntrySelector} from '@selectors/HybridApp';
import {hasCompletedGuidedSetupFlowSelector, isExemptFromOnboarding, tryNewDotOnyxSelector, wasInvitedToNewDotSelector} from '@selectors/Onboarding';
import {emailSelector} from '@selectors/Session';
import {useEffect, useRef, useSyncExternalStore} from 'react';

import {useIsAppLoadPending} from './useInFlightRequests';
import useOnyx from './useOnyx';
import useRootNavigationState from './useRootNavigationState';
import useShouldSuppressPromotionalUI from './useShouldSuppressPromotionalUI';

/**
 * Hook to handle redirection to the onboarding flow based on the user's onboarding status
 *
 * Warning: This hook should be used only once in the app
 */
function useOnboardingFlowRouter() {
    const currentUrl = getCurrentUrl();
    const [isLoadingApp = true] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [hasFreshAppData = false] = useOnyx(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA);
    const isOnboardingNavigatorFocused = useRootNavigationState((state) => state?.routes.at(state.index)?.name === NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR);
    const [hasLoadedApp] = useOnyx(ONYXKEYS.HAS_LOADED_APP);
    const isAppLoadPending = useIsAppLoadPending();
    // Whether the OpenApp sent for this sign-in has been seen in flight. See the pending native share note below.
    const hasAppLoadStartedRef = useRef(false);
    const isValidateLoginFlow = useRootNavigationState(Navigation.isValidateLoginFlow);
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();
    const [onboardingValues] = useOnyx(ONYXKEYS.NVP_ONBOARDING);
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const isLoggingInAsNewSessionUser = isLoggingInAsNewUser(currentUrl, sessionEmail);
    // A user arriving via a Submit-via-PDF secure access link should land directly on the shared report, not onboarding.
    // The signal must survive the whole session and not depend on navigation timing, so we read the captured deep-link URL
    // (set on cold launch and on warm url events for secure links) alongside the web URL and the active route. getCurrentUrl()
    // is empty on native, and getActiveRoute() serializes the secureKey query param on every platform via getPathFromState.
    const {initialURL} = useInitialURLState();
    const getIsVisitingSecureLink = () => hasSecureLinkKey(getCurrentUrl()) || hasSecureLinkKey(Navigation.getActiveRoute()) || hasSecureLinkKey(initialURL);
    const isVisitingSecureLink = getIsVisitingSecureLink();
    const [tryNewDot] = useOnyx(ONYXKEYS.NVP_TRY_NEW_DOT, {
        selector: tryNewDotOnyxSelector,
    });
    const {isHybridAppOnboardingCompleted, hasBeenAddedToNudgeMigration} = tryNewDot ?? {};

    const [onboardingPurposeSelected] = useOnyx(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED);
    const [onboardingCompanySize] = useOnyx(ONYXKEYS.ONBOARDING_COMPANY_SIZE);
    const [onboardingInitialPath] = useOnyx(ONYXKEYS.ONBOARDING_LAST_VISITED_PATH);
    const [hasNonPersonalPolicy] = useOnyx(ONYXKEYS.HAS_NON_PERSONAL_POLICY);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const wasInvitedToNewDot = wasInvitedToNewDotSelector(introSelected);

    const [isSingleNewDotEntry] = useOnyx(ONYXKEYS.HYBRID_APP, {selector: isSingleNewDotEntrySelector});

    const isOnboardingCompleted = hasCompletedGuidedSetupFlowSelector(onboardingValues);

    // A reopened app has isLoadingApp cached as false, so wait until onboarding can be decided
    const isReadyToDecide = useSyncExternalStore(subscribeToAppData, canDecideOnboarding, canDecideOnboarding);

    useEffect(() => {
        if (isAppLoadPending) {
            hasAppLoadStartedRef.current = true;
        }

        // A parked native share opens once onboarding is ruled out. For a sign-in during this session that is only known
        // after its OpenApp has been seen in flight and has finished; the stored loading flags can read "loaded" before that.
        const openPendingNativeShareOnceLoaded = () => {
            const hasAppLoadFinished = didUserLogInDuringSession() ? hasAppLoadStartedRef.current && !isAppLoadPending : true;
            if (!hasLoadedApp || !hasAppLoadFinished) {
                return;
            }
            openPendingNativeShare();
        };

        // This should delay opening the onboarding modal so it does not interfere with the ongoing ReportScreen params changes

        const handle = TransitionTracker.runAfterTransitions({
            callback: () => {
                // Prevent showing onboarding if we are logging in as a new user with short lived token
                if (currentUrl?.includes(ROUTES.TRANSITION_BETWEEN_APPS) && isLoggingInAsNewSessionUser) {
                    return;
                }

                // Skip onboarding when arriving via a Submit-via-PDF secure access link so the user lands directly on the shared report.
                // Re-read the active route here too: on a cold-launch deep link the render-time check can run before navigation
                // is ready, so the render-time isVisitingSecureLink may be stale when this transition callback fires.
                if (getIsVisitingSecureLink()) {
                    openPendingNativeShareOnceLoaded();
                    return;
                }

                if (isLoadingApp !== false) {
                    return;
                }

                // IS_LOADING_APP persists as false from the previous session, so on reload the cached nvp_onboarding can predate a
                // completion made on another device. Wait for this page load's own OpenApp or ReconnectApp before trusting it.
                if (!hasFreshAppData) {
                    return;
                }

                // Keep the onboarding navigator registered throughout sign-in, but do not open it over Validate Login.
                // This navigation-state subscription reruns the effect after Validate Login is dismissed.
                if (isValidateLoginFlow) {
                    return;
                }

                // NavigationRoot only redirects completed users while building the initial state, so close a flow that is still open
                // when completion arrives from another device or tab. A completion sent by this client navigates on its own, and so
                // does a work email merge, whose work account arrives already onboarded.
                if (
                    isOnboardingCompleted &&
                    isOnboardingNavigatorFocused &&
                    !wasOnboardingCompletedByThisClient() &&
                    !isAccountMergeHandlingOnboardingExitPending() &&
                    !isJoinWorkspaceTaskPath(Navigation.getActiveRoute())
                ) {
                    dismissOnboardingModalBeforeExit(() => {
                        setDisableDismissOnEscape(false);
                        openPendingNativeShare({afterOnboarding: true});
                    });
                    return;
                }

                if (CONFIG.IS_HYBRID_APP) {
                    // For single entries, such as using the Travel feature from OldDot, we don't want to show onboarding
                    if (isSingleNewDotEntry) {
                        openPendingNativeShareOnceLoaded();
                        return;
                    }

                    // Make sure hybrid app onboarding is completed and will not start startOnboardingFlow for users that switched from OldDot.
                    if (isHybridAppOnboardingCompleted === false) {
                        completeHybridAppOnboarding();
                        return;
                    }
                }

                if (isExemptFromOnboarding(hasNonPersonalPolicy, wasInvitedToNewDot, hasBeenAddedToNudgeMigration) || shouldSuppressPromotionalUI) {
                    openPendingNativeShareOnceLoaded();
                    return;
                }

                // Test builds skip the onboarding UI entirely; the flag is absent from production env files.
                // Gate only the auto-entry into onboarding here so unrelated behaviour (e.g. hybrid-app transitions above) is unaffected.
                if (CONFIG.SKIP_ONBOARDING) {
                    openPendingNativeShareOnceLoaded();
                    return;
                }

                // Until the server confirms whether this user was invited, onboarding may or may not come, so a pending native share waits too
                if (isOnboardingCompleted === false && !isReadyToDecide) {
                    return;
                }

                // Onboarding is coming: the onboarding exit opens a pending native share.
                if (isOnboardingCompleted === false) {
                    deferPendingNativeShareUntilOnboardingExit();
                }

                // Pause the onboarding redirect while required 2FA is in progress:
                // 1) Overlay visible (pre-verify / cancel-resume) via shouldShowRequire2FAPage
                // 2) Post-verify handoff window when requiresTwoFactorAuth is true, setupInProgress is still
                //    true, and the overlay is intentionally hidden — isForced2FAOnboardingSetup covers this.
                // Auto-resetting to onboarding fights the 2FA wizard, corrupts its dynamic base route, and can
                // bypass getRequired2FAOnboardingResumePath. Once Got it clears twoFactorAuthSetupInProgress,
                // DynamicSuccessPage explicitly starts onboarding.
                if (AccountUtils.shouldShowRequire2FAPage(account, !!isOnboardingCompleted) || AccountUtils.isForced2FAOnboardingSetup(account, !!isOnboardingCompleted)) {
                    return;
                }

                // Explicitly start the onboarding flow when onboarding is not completed.
                // We use startOnboardingFlow (which calls resetRoot) instead of Navigation.navigate because
                // navigate goes through the router where OnboardingGuard would block the navigation.
                // isNavigationReady ensures navigation is ready, which is critical during fresh login.
                if (isOnboardingCompleted === false) {
                    Navigation.isNavigationReady().then(() => {
                        startOnboardingFlow(buildOnboardingFlowParams(account, onboardingValues, onboardingCompanySize, onboardingPurposeSelected, onboardingInitialPath));
                    });
                    return;
                }

                openPendingNativeShareOnceLoaded();
            },
        });

        return () => {
            handle.cancel();
        };
    }, [
        isLoadingApp,
        isReadyToDecide,
        hasFreshAppData,
        isOnboardingNavigatorFocused,
        hasLoadedApp,
        isAppLoadPending,
        isValidateLoginFlow,
        isHybridAppOnboardingCompleted,
        isSingleNewDotEntry,
        currentUrl,
        isLoggingInAsNewSessionUser,
        onboardingValues,
        account,
        onboardingCompanySize,
        onboardingPurposeSelected,
        onboardingInitialPath,
        hasBeenAddedToNudgeMigration,
        hasNonPersonalPolicy,
        wasInvitedToNewDot,
        isOnboardingCompleted,
        shouldSuppressPromotionalUI,
        getIsVisitingSecureLink,
    ]);

    return {
        // Treat the flow as completed for secure-link visitors so the onboarding modal is not mounted over the report.
        isOnboardingCompleted: isVisitingSecureLink ? true : hasCompletedGuidedSetupFlowSelector(onboardingValues),
        isVisitingSecureLink,
        isHybridAppOnboardingCompleted,
        isOnboardingLoading: !!onboardingValues?.isLoading,
    };
}

export default useOnboardingFlowRouter;
