import {useInitialURLActions, useInitialURLState} from '@components/InitialURLContextProvider';
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import useActivePolicy from '@hooks/useActivePolicy';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useFetchMissingMoneyRequestParents from '@hooks/useFetchMissingMoneyRequestParents';
import useHasActiveAdminPolicies from '@hooks/useHasActiveAdminPolicies';
import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import useLocalize from '@hooks/useLocalize';
import useOneTransactionThreadReportID from '@hooks/useOneTransactionThreadReportID';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import useReconcileHighContrastIntent from '@hooks/useReconcileHighContrastIntent';
import useReportAttributes from '@hooks/useReportAttributes';
import useRequestsKeptOnSAMLSignOut from '@hooks/useRequestsKeptOnSAMLSignOut';
import useRootNavigationState from '@hooks/useRootNavigationState';

import {init, isClientTheLeader} from '@libs/ActiveClientManager';
import {isQAServerActive} from '@libs/ApiUtils';
import {prepareEmojiSearch} from '@libs/EmojiUtils';
import {isSharedProductHost} from '@libs/ExperienceCookie';
import Log from '@libs/Log';
import getCurrentUrl from '@libs/Navigation/currentUrl';
import {getReportsTabPreloadTarget, getTabNavigatorStateKey} from '@libs/Navigation/helpers/tabNavigatorUtils';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {isOnboardingSkippedForSession} from '@libs/OnboardingUtils';
import Pusher from '@libs/Pusher';
import PusherConnectionManager from '@libs/PusherConnectionManager';
import {getReportIDFromLink} from '@libs/ReportUtils';
import {registerPusherReinitializeHandler} from '@libs/requestPusherReinitialize';
import type {PusherReinitializeHandlerParams} from '@libs/requestPusherReinitialize';
import {Scheduler} from '@libs/Scheduler';
import * as SessionUtils from '@libs/SessionUtils';
import {cancelSpan, endSpan, getSpan, startSpan} from '@libs/telemetry/activeSpans';
import {markReportsTabPreloadDispatched} from '@libs/telemetry/reportsTabPreloadTime';
import {getSearchParamFromUrl} from '@libs/Url';

import * as App from '@userActions/App';
import * as Download from '@userActions/Download';
import {clearStaleExportDownloads} from '@userActions/Export';
import {setUpPoliciesAndNavigate} from '@userActions/Policy/CreateWorkspaceFlow';
import * as Report from '@userActions/Report';
import * as Session from '@userActions/Session';
import * as User from '@userActions/User';
import {requireOpenApp, trustCachedAppData} from '@userActions/Welcome/AppDataSync';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ReportAttributesDerivedValue} from '@src/types/onyx';

import {CommonActions} from '@react-navigation/native';
import {isActingAsDelegateSelector} from '@selectors/Account';
import {isSingleNewDotEntrySelector} from '@selectors/HybridApp';
import {guidedSetupAndTourStatusSelector, isExemptFromOnboarding, tryNewDotOnyxSelector, wasInvitedToNewDotSelector} from '@selectors/Onboarding';
import {accountIDSelector, displayNameSelector} from '@selectors/PersonalDetails';
import {isSupportalSessionSelector} from '@selectors/Session';
import React, {useEffect, useRef} from 'react';

import DeleteSeededMyExpensesSearchHandler from './DeleteSeededMyExpensesSearchHandler';
import ExperienceCookieRepairHandler from './ExperienceCookieRepairHandler';
import SearchTabPreload from './SearchTabPreload';

function initializePusher(
    currentUserAccountID: number | undefined,
    currentUserEmail: string | undefined,
    getTopmostOneTransactionThreadReportID: () => string | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    getReportAttributes: () => ReportAttributesDerivedValue['reports'] | undefined,
) {
    // No fallback: CONFIG.PUSHER.APP_KEY defaults to the production key, so falling back would open a QA socket
    // against production Pusher and every channel auth, signed with QA's secret, would be rejected quietly.
    const appKey = isQAServerActive() ? CONFIG.PUSHER.QA_APP_KEY : CONFIG.PUSHER.APP_KEY;

    // pusher-js rejects only a null/undefined key, so an empty one builds a socket that never connects while Pusher.init
    // resolves solely from its 'connected' handler, leaving every subscribe() and the PUSHER_INIT span pending forever.
    if (!appKey) {
        Log.alert('[Pusher] Skipping init: no Pusher app key is configured for the active server');
        return Promise.resolve();
    }

    return Pusher.init({
        appKey,
        cluster: CONFIG.PUSHER.CLUSTER,
    }).then(() => {
        User.subscribeToUserEvents(currentUserAccountID ?? CONST.DEFAULT_NUMBER_ID, currentUserEmail ?? '', getTopmostOneTransactionThreadReportID, formatPhoneNumber, getReportAttributes);
    });
}

/**
 * Component that does not render anything and owns mount-only initialization logic, network reconnect,
 * and all Onyx subscriptions that are only consumed during initialization.
 *
 * Extracted from AuthScreens to isolate useOnyx subscriptions:
 * - SESSION, CREDENTIALS, STASHED_SESSION, STASHED_CREDENTIALS, NVP_INTRO_SELECTED, NVP_ACTIVE_POLICY_ID,
 *   HAS_NON_PERSONAL_POLICY, NVP_TRY_NEW_DOT, ACCOUNT (copilot selector), HYBRID_APP (single entry selector),
 *   NVP_ONBOARDING (guided-setup and tour status selector), ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT (x2),
 *   IS_LOADING_APP
 */
function AuthScreensInitHandler() {
    const currentUrl = getCurrentUrl();
    const delegatorEmail = getSearchParamFromUrl(currentUrl, 'delegatorEmail');
    const ownerEmail = getSearchParamFromUrl(currentUrl, 'ownerEmail');
    const {translate, formatPhoneNumber, preferredLocale} = useLocalize();
    const {initialURL, isAuthenticatedAtStartup} = useInitialURLState();
    const {setIsAuthenticatedAtStartup} = useInitialURLActions();
    const hasActiveAdminPolicies = useHasActiveAdminPolicies();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();

    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [credentials] = useOnyx(ONYXKEYS.CREDENTIALS);
    const [stashedSession] = useOnyx(ONYXKEYS.STASHED_SESSION);
    const [stashedCredentials] = useOnyx(ONYXKEYS.STASHED_CREDENTIALS);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [initialLastUpdateIDAppliedToClient] = useOnyx(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [hasNonPersonalPolicy] = useOnyx(ONYXKEYS.HAS_NON_PERSONAL_POLICY);
    const [tryNewDot] = useOnyx(ONYXKEYS.NVP_TRY_NEW_DOT, {selector: tryNewDotOnyxSelector});
    const [isActingAsDelegate] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isActingAsDelegateSelector});
    const [isSingleNewDotEntry] = useOnyx(ONYXKEYS.HYBRID_APP, {selector: isSingleNewDotEntrySelector});
    const lastWorkspaceNumber = useLastWorkspaceNumber(ownerEmail ?? undefined);
    const policyOwnerLogin = ownerEmail ?? session?.email;
    const policyOwnerAccountID = usePersonalDetailByLogin(policyOwnerLogin, accountIDSelector);
    const policyOwnerDisplayName = usePersonalDetailByLogin(policyOwnerLogin, displayNameSelector);
    const activePolicy = useActivePolicy();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();

    const reportAttributes = useReportAttributes();
    // We use a ref so the Pusher callback (registered once on mount) always reads the latest value without re-subscribing.
    const reportAttributesRef = useRef(reportAttributes);
    reportAttributesRef.current = reportAttributes;

    useReconcileHighContrastIntent();
    useRequestsKeptOnSAMLSignOut();
    useFetchMissingMoneyRequestParents();

    const topmostReportID = useRootNavigationState(Navigation.getFocusedReportId);
    // Not `Navigation.isNavigationReady()`: that resolves on the container's first render, before this navigator exists.
    const tabNavigatorStateKey = useRootNavigationState(getTabNavigatorStateKey);
    const topmostOneTransactionThreadReportID = useOneTransactionThreadReportID(topmostReportID);
    // We use a ref so the Pusher callback (registered once on mount) always reads the latest value without re-subscribing.
    const topmostOneTransactionThreadReportIDRef = useRef(topmostOneTransactionThreadReportID);

    useEffect(() => {
        topmostOneTransactionThreadReportIDRef.current = topmostOneTransactionThreadReportID;
    }, [topmostOneTransactionThreadReportID]);

    useEffect(() => {
        registerPusherReinitializeHandler(({accountID, email}: PusherReinitializeHandlerParams = {}) => {
            const currentAccountID = accountID ?? session?.accountID;
            const currentEmail = email ?? session?.email ?? '';

            if (currentAccountID === undefined) {
                return Promise.resolve();
            }

            return initializePusher(
                currentAccountID,
                currentEmail,
                () => topmostOneTransactionThreadReportIDRef.current,
                formatPhoneNumber,
                () => reportAttributesRef.current,
            );
        });

        return () => {
            registerPusherReinitializeHandler(null);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- This handler should only be re-registered when the session changes.
    }, [session?.accountID, session?.email]);

    useEffect(() => {
        if (!Navigation.isActiveRoute(ROUTES.SIGN_IN_MODAL)) {
            return;
        }
        // This means sign in in RHP was successful, so we can subscribe to user events
        initializePusher(
            session?.accountID,
            session?.email,
            () => topmostOneTransactionThreadReportIDRef.current,
            formatPhoneNumber,
            () => reportAttributesRef.current,
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps -- This handler should only be re-registered when the session changes.
    }, [session?.accountID, session?.email]);

    useEffect(() => {
        const isLoggingInAsNewUser = !!session?.email && SessionUtils.isLoggingInAsNewUser(currentUrl, session.email);
        // Sign out the current user if we're transitioning with a different user
        const isTransitioning = currentUrl.includes(ROUTES.TRANSITION_BETWEEN_APPS);
        const isSupportalTransition = getSearchParamFromUrl(currentUrl, 'authTokenType') === CONST.AUTH_TOKEN_TYPES.SUPPORT;

        // A non-supportal account switch waits for the user to confirm in LogOutPreviousUserPage instead of signing out here.
        if (isLoggingInAsNewUser && isTransitioning && isSupportalTransition) {
            Log.info('[AuthScreensInitHandler] Signing out for a transition to another user', false, {
                isLinkNamingDelegator: SessionUtils.isLoggingInAsDelegate(currentUrl),
                isDelegateSession: Session.isDelegateSession(session),
                isSupportalTransition,
            });
            // The new user comes from Expensify Classic, so its web session there has to stay
            Session.signOutAndRedirectToSignIn(session, credentials, stashedSession, stashedCredentials, {
                shouldStashSession: isSupportalTransition,
                signOutReason: CONST.SIGN_OUT_REASON.LOGIN_AS_NEW_USER,
                shouldEndClassicBrowserSession: false,
            });
            return () => {
                Session.cleanupSession();
            };
        }

        // Pusher initialization span
        startSpan(CONST.TELEMETRY.SPAN_NAVIGATION.PUSHER_INIT, {
            name: CONST.TELEMETRY.SPAN_NAVIGATION.PUSHER_INIT,
            op: CONST.TELEMETRY.SPAN_NAVIGATION.PUSHER_INIT,
            parentSpan: getSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ROOT),
        });
        PusherConnectionManager.init();

        initializePusher(
            session?.accountID,
            session?.email,
            () => topmostOneTransactionThreadReportIDRef.current,
            formatPhoneNumber,
            () => reportAttributesRef.current,
        ).finally(() => {
            endSpan(CONST.TELEMETRY.SPAN_NAVIGATION.PUSHER_INIT);
        });

        // Sometimes when we transition from old dot to new dot, the client is not the leader
        // so we need to initialize the client again
        if (!isClientTheLeader() && isTransitioning) {
            init();
        }

        // If we are on this screen then we are "logged in", but the user might not have "just logged in". They could be reopening the app
        // or returning from background. If so, we'll assume they have some app data already and we can call reconnectApp() instead of openApp().
        // Delegator connect() is handled by DelegatorConnectGate.
        if (delegatorEmail) {
            // connect() handled by DelegatorConnectGate
        } else if (SessionUtils.didUserLogInDuringSession()) {
            const reportID = getReportIDFromLink(initialURL ?? null);
            if (reportID && !isAuthenticatedAtStartup) {
                Report.openReport({
                    reportID,
                    introSelected,
                    conciergeChat,
                    hasReportActions: false,
                    currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                    isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                    hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                });
                // Don't want to call `openReport` again when logging out and then logging in
                setIsAuthenticatedAtStartup(true);
            }
            // The startup network span runs from app launch to the first OpenApp, so after a sign-in it would measure how long the user took to sign in
            cancelSpan(CONST.TELEMETRY.SPAN_APP_STARTUP_NETWORK_REQUEST);
            App.openApp();
        } else if (
            guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow === false &&
            !isOnboardingSkippedForSession({
                isSupportalSession: isSupportalSessionSelector(session),
                isActingAsDelegate: !!isActingAsDelegate,
                isSingleNewDotEntry: !!isSingleNewDotEntry,
                isHybridAppOnboardingCompleted: tryNewDot?.isHybridAppOnboardingCompleted,
            }) &&
            !isExemptFromOnboarding(hasNonPersonalPolicy, wasInvitedToNewDotSelector(introSelected), tryNewDot?.hasBeenAddedToNudgeMigration)
        ) {
            // Onboarding could still open for this account, and only OpenApp returns hasNonPersonalPolicy
            Log.info('[AuthScreens] Sending OpenApp to refresh onboarding eligibility');
            requireOpenApp();
            App.openAppOnceOnline();
        } else {
            Log.info('[AuthScreens] Sending ReconnectApp');
            trustCachedAppData();
            App.reconnectApp(initialLastUpdateIDAppliedToClient);
        }

        setUpPoliciesAndNavigate({
            session,
            introSelected,
            currency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
            activePolicy,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasActiveAdminPolicies,
            hasOwnedPaidPolicy,
            lastWorkspaceNumber,
            translate,
            conciergeChat,
            delegateAccountID,
            policyOwnerAccountID,
            policyOwnerDisplayName,
        });

        Download.clearDownloads();
        Report.clearExpiredOpenReportResults();
        clearStaleExportDownloads();

        return () => {
            Session.cleanupSession();
        };

        // Rule disabled because this effect is only for component did mount & will component unmount lifecycle event
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (isLoadingApp !== false || !preferredLocale) {
            return;
        }

        const task = Scheduler.scheduleWhenIdle(
            () => {
                prepareEmojiSearch(preferredLocale);
            },
            {shouldUseFallbackTimer: false},
        );
        return () => task.cancel();
    }, [isLoadingApp, preferredLocale]);

    useEffect(() => {
        // A reload runs ReconnectApp, which never raises the flag, so without the key gate this no-ops on every reload.
        if (isLoadingApp !== false || !tabNavigatorStateKey) {
            return;
        }

        // Mounting the whole Reports tab off-idle would compete with the flows that made the thread busy in the first place.
        const task = Scheduler.scheduleWhenIdle(
            () => {
                const target = getReportsTabPreloadTarget(navigationRef.getRootState());
                if (!target) {
                    return;
                }

                navigationRef.dispatch({...CommonActions.preload(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR), target});
                markReportsTabPreloadDispatched(target);
            },
            {shouldUseFallbackTimer: false},
        );

        return () => task.cancel();
    }, [isLoadingApp, tabNavigatorStateKey]);

    return (
        <>
            {/* Only the host that serves both products uses the cookie, so the repair's Onyx reads exist nowhere else */}
            {isSharedProductHost() && <ExperienceCookieRepairHandler />}
            {/* Its own component, so its Onyx reads re-render only the cleanup. */}
            <DeleteSeededMyExpensesSearchHandler />
            {/* Its own component, so its Onyx reads re-render only the preload. Rendered here to reuse isLoadingApp and tabNavigatorStateKey. */}
            <SearchTabPreload
                isLoadingApp={isLoadingApp}
                tabNavigatorStateKey={tabNavigatorStateKey}
            />
        </>
    );
}

export default AuthScreensInitHandler;
