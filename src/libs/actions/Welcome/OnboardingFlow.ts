import type {OnboardingCompanySize, OnboardingMessage, OnboardingPurpose, OnboardingTask, OnboardingTaskLinks} from '@libs/buildOnboardingMessages';
import {buildOnboardingMessages} from '@libs/buildOnboardingMessages';
import getAdaptedStateFromPath from '@libs/Navigation/helpers/getAdaptedStateFromPath';
import {config as linkingConfig} from '@libs/Navigation/linkingConfig/config';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';

import {openApp} from '@userActions/App';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Account, IntroSelected, Locale, Onboarding} from '@src/types/onyx';

import type {NavigationState, PartialState} from '@react-navigation/native';
import type {OnyxEntry} from 'react-native-onyx';

import {getStateFromPath} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

type GetOnboardingInitialPathParamsType = {
    isUserFromPublicDomain: boolean;
    hasAccessiblePolicies: boolean;
    onboardingValuesParam?: Onboarding;
    currentOnboardingPurposeSelected: OnyxEntry<OnboardingPurpose>;
    currentOnboardingCompanySize: OnyxEntry<OnboardingCompanySize>;
    onboardingInitialPath: OnyxEntry<string> | null;
    onboardingValues: OnyxEntry<Onboarding>;
    isAccountValidated?: boolean;
    /** When set, startOnboardingFlow navigates here directly instead of re-deriving via getOnboardingInitialPath. */
    resumePath?: string;
};

/** In memory so it resets on reload. Once this client sends CompleteGuidedSetup itself, its caller decides where to go next, so the router must not also dismiss onboarding. */
let hasCompletedOnboardingOnThisClient = false;

/** In memory for the same reason. A work email merge closes or continues onboarding itself once the work account loads, so the router must not close it first. */
let isAccountMergeHandlingOnboardingExit = false;

let onboardingData: OnyxEntry<Onboarding>;

Onyx.connectWithoutView({
    key: ONYXKEYS.NVP_ONBOARDING,
    callback: (value) => {
        if (!value) {
            return;
        }
        onboardingData = value;

        // A failed CompleteGuidedSetup rolls this back to false, so a later completion from another device must close onboarding again
        if (value.hasCompletedGuidedSetupFlow === false) {
            hasCompletedOnboardingOnThisClient = false;
        }
    },
});

registerSessionCleanupCallback(() => {
    hasCompletedOnboardingOnThisClient = false;
    isAccountMergeHandlingOnboardingExit = false;
});

function markOnboardingCompletedByThisClient() {
    hasCompletedOnboardingOnThisClient = true;
}

function wasOnboardingCompletedByThisClient() {
    return hasCompletedOnboardingOnThisClient;
}

function setAccountMergeHandlingOnboardingExit(isHandlingExit: boolean) {
    isAccountMergeHandlingOnboardingExit = isHandlingExit;
}

function isAccountMergeHandlingOnboardingExitPending() {
    return isAccountMergeHandlingOnboardingExit;
}

/**
 * Start a new onboarding flow or continue from the last visited onboarding page.
 */
function startOnboardingFlow(startOnboardingFlowParams: GetOnboardingInitialPathParamsType) {
    const rootState = navigationRef.getRootState();

    if (rootState.routes.some((route) => route.name === NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR)) {
        return;
    }

    const onboardingPath = startOnboardingFlowParams.resumePath ?? getOnboardingInitialPath(startOnboardingFlowParams);
    const adaptedState = getAdaptedStateFromPath(onboardingPath, undefined, false);
    const rootStateRouteNamesSet = new Set(rootState.routes.map((route) => route.name));

    // PartialState does not allow routes that still hold a full (non-stale) child state, but resetRoot rehydrates a stale root with them, so the kept root routes need this assertion.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    navigationRef.resetRoot({
        ...rootState,
        ...adaptedState,
        stale: true,
        routes: [...rootState.routes, ...(adaptedState?.routes.filter((route) => !rootStateRouteNamesSet.has(route.name)) ?? [])],
    } as PartialState<NavigationState>);
}

function getOnboardingInitialPath(getOnboardingInitialPathParams: GetOnboardingInitialPathParamsType): string {
    const {
        isUserFromPublicDomain,
        hasAccessiblePolicies,
        onboardingValuesParam,
        currentOnboardingPurposeSelected,
        currentOnboardingCompanySize,
        onboardingInitialPath,
        onboardingValues,
        isAccountValidated,
    } = getOnboardingInitialPathParams;
    const initialPath = onboardingInitialPath ?? '';
    const state = getStateFromPath(initialPath, linkingConfig);
    const currentOnboardingValues = onboardingValuesParam ?? onboardingValues;
    const isVsb = currentOnboardingValues?.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB;
    const isSmb = currentOnboardingValues?.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB;
    const isVsbOrSmb = isVsb || isSmb;
    const isIndividual = currentOnboardingValues?.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.INDIVIDUAL;
    const isCurrentOnboardingPurposeManageTeam = currentOnboardingPurposeSelected === CONST.ONBOARDING_CHOICES.MANAGE_TEAM;

    if (isVsbOrSmb) {
        Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.MANAGE_TEAM);
    }

    if (isIndividual) {
        Onyx.set(ONYXKEYS.ONBOARDING_CUSTOM_CHOICES, [
            CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
            CONST.ONBOARDING_CHOICES.EMPLOYER,
            CONST.ONBOARDING_CHOICES.TRACK_BUSINESS,
            CONST.ONBOARDING_CHOICES.TRACK_PERSONAL,
        ]);
    }
    // Preserve onboarding progress after a direct add while the public domain flag is stale.
    const shouldResumeOnboardingAfterDirectAdd = currentOnboardingValues?.shouldValidate === false && state?.routes?.at(-1)?.name === NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR;

    // A reopened app no longer restores the saved onboarding screen. The work email form waits for a new submit in Join a workspace,
    // so a user who still has a code to enter goes back to the code step directly. shouldValidate can be stale once the account
    // is validated or merged, and then there is no code left to enter, so the checks below decide.
    const isWorkEmailCodePending = !!currentOnboardingValues?.shouldValidate && !isAccountValidated && !currentOnboardingValues?.isMergeAccountStepCompleted;
    if (isWorkEmailCodePending && initialPath.includes(ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.route)) {
        return initialPath;
    }

    // A validated account has no reason to be on the onboarding "add work email" screen.
    if (isUserFromPublicDomain && !onboardingValuesParam?.isMergeAccountStepCompleted && !isAccountValidated && !shouldResumeOnboardingAfterDirectAdd) {
        return `/${ROUTES.ONBOARDING_WORK_EMAIL.route}`;
    }

    // PRIVATE_DOMAIN ("People you may know are already here") only makes sense for users on a private domain. Only redirect
    // validated accounts; unvalidated users mid-AddWorkEmail can legitimately land here while isFromPublicDomain is stale.
    if (isUserFromPublicDomain && isAccountValidated && initialPath.includes(ROUTES.ONBOARDING_PRIVATE_DOMAIN.route)) {
        if (isVsbOrSmb) {
            return `/${ROUTES.ONBOARDING_EMPLOYEES.route}`;
        }
        return `/${ROUTES.ONBOARDING_PURPOSE.route}`;
    }

    if (!isUserFromPublicDomain && hasAccessiblePolicies) {
        if (initialPath) {
            return initialPath;
        }
        return `/${ROUTES.ONBOARDING_PERSONAL_DETAILS.route}`;
    }

    if (isVsbOrSmb) {
        // A reopened app no longer restores the saved onboarding screen, so resume the later team steps here once a company size is picked
        const isLaterTeamStep = initialPath.includes(ROUTES.ONBOARDING_INTERESTED_FEATURES.route) || initialPath.includes(ROUTES.ONBOARDING_ACCOUNTING.route);
        if (isLaterTeamStep && !!currentOnboardingCompanySize) {
            return initialPath;
        }
        return `/${ROUTES.ONBOARDING_EMPLOYEES.route}`;
    }

    if (state?.routes?.at(-1)?.name !== NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR) {
        return `/${ROUTES.ONBOARDING_ROOT.route}`;
    }

    if (initialPath.includes(ROUTES.ONBOARDING_EMPLOYEES.route) && currentOnboardingPurposeSelected !== null && !isCurrentOnboardingPurposeManageTeam) {
        return `/${ROUTES.ONBOARDING_PURPOSE.route}`;
    }

    if (
        (initialPath.includes(ROUTES.ONBOARDING_ACCOUNTING.route) || initialPath.includes(ROUTES.ONBOARDING_INTERESTED_FEATURES.route)) &&
        ((currentOnboardingPurposeSelected !== null && !isCurrentOnboardingPurposeManageTeam) || (currentOnboardingCompanySize === null && currentOnboardingPurposeSelected !== null))
    ) {
        return `/${ROUTES.ONBOARDING_PURPOSE.route}`;
    }

    return initialPath;
}

function buildOnboardingFlowParams(
    account: OnyxEntry<Account>,
    onboardingValues: OnyxEntry<Onboarding>,
    onboardingCompanySize: OnyxEntry<OnboardingCompanySize>,
    onboardingPurposeSelected: OnyxEntry<OnboardingPurpose>,
    onboardingInitialPath: OnyxEntry<string> | null,
): GetOnboardingInitialPathParamsType {
    return {
        onboardingValuesParam: onboardingValues ?? undefined,
        isUserFromPublicDomain: !!account?.isFromPublicDomain,
        hasAccessiblePolicies: !!account?.hasAccessibleDomainPolicies,
        currentOnboardingCompanySize: onboardingCompanySize,
        currentOnboardingPurposeSelected: onboardingPurposeSelected,
        onboardingInitialPath,
        onboardingValues,
        isAccountValidated: !!account?.validated,
    };
}

/**
 * Returns the saved onboarding company size only when it is one of the known sizes, current or legacy.
 * `companySize` is stored as a plain string, so an unknown value is dropped instead of being sent as a company size.
 */
function getIntroSelectedCompanySize(introSelected: OnyxEntry<IntroSelected>): OnboardingCompanySize | undefined {
    const companySize = introSelected?.companySize;
    return Object.values(CONST.ONBOARDING_COMPANY_SIZE).find((size) => size === companySize);
}

/**
 * Resolves the onboarding path to resume after required-2FA setup during incomplete guided setup.
 */
function getRequired2FAOnboardingResumePath(onboardingFlowParams: GetOnboardingInitialPathParamsType): string {
    const savedPath = onboardingFlowParams.onboardingInitialPath ?? '';

    if (savedPath.includes(ROUTES.ONBOARDING_WORK_EMAIL.route)) {
        return savedPath;
    }

    if (!savedPath || savedPath === `/${ROUTES.ONBOARDING_ROOT.route}`) {
        if (onboardingFlowParams.isUserFromPublicDomain) {
            return `/${ROUTES.ONBOARDING_WORK_EMAIL.route}`;
        }
        if (!onboardingFlowParams.isUserFromPublicDomain && onboardingFlowParams.hasAccessiblePolicies) {
            return `/${ROUTES.ONBOARDING_PERSONAL_DETAILS.route}`;
        }
    }

    return getOnboardingInitialPath(onboardingFlowParams);
}

/**
 * After required-2FA setup during incomplete guided setup, reload app data then resume onboarding.
 * Re-asserts incomplete onboarding after openApp (server may return empty nvp_onboarding) so AuthScreens
 * mounts ONBOARDING_MODAL_NAVIGATOR, then starts the flow at the resolved resume path.
 */
async function resumeOnboardingAfterRequired2FASetup(onboardingFlowParams: GetOnboardingInitialPathParamsType) {
    await openApp();

    await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});

    await Navigation.waitForProtectedRoutes();

    const resumePath = getRequired2FAOnboardingResumePath(onboardingFlowParams);

    startOnboardingFlow({
        ...onboardingFlowParams,
        onboardingInitialPath: resumePath,
        resumePath,
    });
}

const getOnboardingMessages = (locale?: Locale) => buildOnboardingMessages(onboardingData, locale);

export type {OnboardingMessage, OnboardingTask, OnboardingTaskLinks, OnboardingPurpose, OnboardingCompanySize, GetOnboardingInitialPathParamsType};
export {
    buildOnboardingFlowParams,
    getIntroSelectedCompanySize,
    getOnboardingInitialPath,
    getRequired2FAOnboardingResumePath,
    resumeOnboardingAfterRequired2FASetup,
    startOnboardingFlow,
    getOnboardingMessages,
    markOnboardingCompletedByThisClient,
    wasOnboardingCompletedByThisClient,
    setAccountMergeHandlingOnboardingExit,
    isAccountMergeHandlingOnboardingExitPending,
};
