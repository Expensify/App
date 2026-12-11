import {handleRHPVariantNavigation, shouldOpenRHPVariant} from '@components/SidePanel/RHPVariantTest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {OnboardingRHPVariant, ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {setDisableDismissOnEscape} from './actions/Modal';
import Log from './Log';
import isReportTopmostSplitNavigator from './Navigation/helpers/isReportTopmostSplitNavigator';
import dismissOnboardingModalBeforeExit from './Navigation/helpers/OnboardingNavigationUtils';
import {openPendingNativeShare} from './Navigation/helpers/pendingNativeShare';
import shouldOpenOnAdminRoom from './Navigation/helpers/shouldOpenOnAdminRoom';
import Navigation from './Navigation/Navigation';
import {findLastAccessedReport} from './ReportUtils';
import {registerSessionCleanupCallback} from './SessionCleanup';

let onboardingRHPVariant: OnyxEntry<OnboardingRHPVariant>;
Onyx.connectWithoutView({
    key: ONYXKEYS.NVP_ONBOARDING_RHP_VARIANT,
    callback: (value) => {
        onboardingRHPVariant = value;
    },
});

/** Parked by openReportFromDeepLink() while onboarding owns the screen. In memory rather than Onyx so a stale destination cannot replay after a reload or for the next account on the device. */
let openDeepLinkAfterOnboarding: (() => boolean) | undefined;

/** The callback returns whether it opened the route. Returning false lets the caller pick the default destination. */
function setDeepLinkToOpenAfterOnboarding(callback: () => boolean) {
    openDeepLinkAfterOnboarding = callback;
}

function consumeDeepLinkToOpenAfterOnboarding(): boolean {
    if (!openDeepLinkAfterOnboarding) {
        return false;
    }

    const openDeepLink = openDeepLinkAfterOnboarding;
    openDeepLinkAfterOnboarding = undefined;
    try {
        return openDeepLink();
    } catch (error) {
        // The onboarding modal is already dismissed, so a failing replay must not take the default destination with it.
        Log.alert('[navigateAfterOnboarding] Parked deep link failed to open', {error});
        return false;
    }
}

registerSessionCleanupCallback(() => {
    openDeepLinkAfterOnboarding = undefined;
});

type NavigateAfterOnboardingOptions = {
    afterTransition?: () => void;
    variantOverride?: OnboardingRHPVariant | null;
};

/**
 * Determines the report ID to navigate to after onboarding for control variant or ineligible users.
 * On large screens, navigates to the admins chat if available. On small screens, finds the last
 * accessed report while avoiding self DM, Concierge chat, and reports from the onboarding policy.
 */
function getReportIDAfterOnboarding(
    isSmallScreenWidth: boolean,
    canUseDefaultRooms: boolean | undefined,
    conciergeReportID: string | undefined,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    isAnonymousUser: boolean,
    onboardingPolicyID?: string,
    onboardingAdminsChatReportID?: string,
    shouldPreventOpenAdminRoom = false,
): string | undefined {
    // When hasCompletedGuidedSetupFlow is true, OnboardingModalNavigator in AuthScreen is removed from the navigation stack.
    // On small screens, this removal redirects navigation to HOME. Dismissing the modal doesn't work properly,
    // so we need to specifically navigate to the last accessed report.
    if (!isSmallScreenWidth) {
        if (onboardingAdminsChatReportID && !shouldPreventOpenAdminRoom) {
            return onboardingAdminsChatReportID;
        }
        return undefined;
    }

    // TODO: Pass guideAccountIDs in Phase B. findLastAccessedReport reaches hasExpensifyGuidesEmails, which falls back to the personal details store until then. See https://github.com/Expensify/App/issues/66413.
    const lastAccessedReport = findLastAccessedReport(
        !canUseDefaultRooms,
        undefined,
        isAnonymousUser,
        shouldOpenOnAdminRoom() && !shouldPreventOpenAdminRoom,
        undefined,
        reportNameValuePairs,
    );
    const lastAccessedReportID = lastAccessedReport?.reportID;

    // When the user goes through the onboarding flow, a workspace can be created if the user selects specific options. The user should be taken to the #admins room for that workspace because it is the most natural place for them to start their experience in the app.
    // The user should never go to the self DM or the Concierge chat if a workspace was created during the onboarding flow.
    if (
        lastAccessedReportID &&
        lastAccessedReport.policyID !== onboardingPolicyID &&
        lastAccessedReport.reportID !== conciergeReportID &&
        lastAccessedReport.chatType !== CONST.REPORT.CHAT_TYPE.SELF_DM
    ) {
        return lastAccessedReportID;
    }

    return undefined;
}

function navigateAfterOnboarding(
    isSmallScreenWidth: boolean,
    canUseDefaultRooms: boolean | undefined,
    conciergeReportID: string | undefined,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    isAnonymousUser: boolean,
    onboardingPolicyID?: string,
    onboardingAdminsChatReportID?: string,
    shouldPreventOpenAdminRoom = false,
    options?: NavigateAfterOnboardingOptions,
) {
    setDisableDismissOnEscape(false);

    // A route the user asked for before signing up outranks every default below, including the Side Panel variant.
    if (consumeDeepLinkToOpenAfterOnboarding()) {
        return;
    }

    const navigationOptions = options?.afterTransition ? {afterTransition: options.afterTransition} : undefined;
    const variantOverride = options?.variantOverride;
    const variant = variantOverride ?? onboardingRHPVariant;

    // Track users and the homePageNoRHP arm of the onboarding experiment land on Home without the side panel, at every company size
    // and screen size, because Home's Getting started section is their onboarding. This runs before shouldOpenRHPVariant, which
    // returns false on native even though native Track users also have the Track variant.
    if (variant === CONST.ONBOARDING_RHP_VARIANT.HOME_PAGE_NO_RHP || variant === CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE) {
        if (!isReportTopmostSplitNavigator()) {
            Navigation.navigate(ROUTES.HOME, navigationOptions);
        }
        return;
    }

    if (shouldOpenRHPVariant(variantOverride)) {
        handleRHPVariantNavigation(onboardingPolicyID, variantOverride, navigationOptions);
        return;
    }

    const reportID = getReportIDAfterOnboarding(
        isSmallScreenWidth,
        canUseDefaultRooms,
        conciergeReportID,
        reportNameValuePairs,
        isAnonymousUser,
        onboardingPolicyID,
        onboardingAdminsChatReportID,
        shouldPreventOpenAdminRoom,
    );
    if (reportID) {
        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(reportID), navigationOptions);
    } else if (!isReportTopmostSplitNavigator()) {
        // Navigate to home to trigger guard evaluation
        Navigation.navigate(ROUTES.HOME, navigationOptions);
    }
}

function exitOnboardingAfterAccountMerge() {
    dismissOnboardingModalBeforeExit(() => {
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            setDisableDismissOnEscape(false);
            // The merged account keeps its own landing screen, so only a route the user asked for before signing up changes it.
            consumeDeepLinkToOpenAfterOnboarding();
            openPendingNativeShare({afterOnboarding: true});
        });
    });
}

function navigateAfterOnboardingWithMicrotaskQueue(
    isSmallScreenWidth: boolean,
    canUseDefaultRooms: boolean | undefined,
    conciergeReportID: string | undefined,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    isAnonymousUser: boolean,
    onboardingPolicyID?: string,
    onboardingAdminsChatReportID?: string,
    shouldPreventOpenAdminRoom = false,
    options?: NavigateAfterOnboardingOptions,
) {
    dismissOnboardingModalBeforeExit(() => {
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            navigateAfterOnboarding(
                isSmallScreenWidth,
                canUseDefaultRooms,
                conciergeReportID,
                reportNameValuePairs,
                isAnonymousUser,
                onboardingPolicyID,
                onboardingAdminsChatReportID,
                shouldPreventOpenAdminRoom,
                options,
            );
            // A native share that arrived while signed out opens on top of the landing screen rather than instead of it
            // (unlike a parked deep link above): the share is a modal, so the landing and its side effects stay underneath.
            openPendingNativeShare({afterOnboarding: true});
        });
    });
}

/**
 * After creating or joining a Submit workspace, navigate to the Concierge DM, where the Submit welcome with suggested responses is posted.
 * #admins stays hidden until a second member joins, so it is not a landing.
 * This covers onboarding, the Submit plan welcome modal and the `intent=submit` deeplink, so new and existing Employer users get the same experience.
 */
function navigateToSubmitWorkspaceAfterOnboarding(policyID?: string, conciergeReportID?: string) {
    setDisableDismissOnEscape(false);

    if (consumeDeepLinkToOpenAfterOnboarding()) {
        return;
    }

    if (!policyID) {
        Navigation.navigate(ROUTES.HOME);
        return;
    }

    Navigation.navigate(conciergeReportID ? ROUTES.REPORT_WITH_ID.getRoute(conciergeReportID) : ROUTES.CONCIERGE);
}

function navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue(policyID?: string, conciergeReportID?: string) {
    dismissOnboardingModalBeforeExit(() => {
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            navigateToSubmitWorkspaceAfterOnboarding(policyID, conciergeReportID);
            openPendingNativeShare({afterOnboarding: true});
        });
    });
}

export {
    exitOnboardingAfterAccountMerge,
    navigateAfterOnboarding,
    navigateAfterOnboardingWithMicrotaskQueue,
    setDeepLinkToOpenAfterOnboarding,
    navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue,
};
