import * as API from '@libs/API';
import type {GenerateSpotnanaTokenParams} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import asyncOpenURL from '@libs/asyncOpenURL';
import buildOldDotURL from '@libs/buildOldDotURL';
import {getOldDotURLFromEnvironment} from '@libs/Environment/Environment';
import {getCachedEnvironment} from '@libs/Environment/getEnvironment';
import {isSharedProductHost, readExperienceCookie} from '@libs/ExperienceCookie';
import getCurrentOrigin from '@libs/getCurrentOrigin';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Growl from '@libs/Growl';
import isAppPathOnSharedProductHost from '@libs/isAppPathOnSharedProductHost';
import isPublicScreenRoute from '@libs/isPublicScreenRoute';
import {translate} from '@libs/Localize';
import Log from '@libs/Log';
import {setDeepLinkToOpenAfterOnboarding} from '@libs/navigateAfterOnboarding';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';
import {hasJoinWorkspaceTaskParam} from '@libs/Navigation/helpers/isJoinWorkspaceTaskPath';
import isNativeShareLink from '@libs/Navigation/helpers/isNativeShareLink';
import {isOnboardingFlowName} from '@libs/Navigation/helpers/isNavigatorName';
import normalizePath from '@libs/Navigation/helpers/normalizePath';
import {setPendingNativeShare, shouldParkNativeShare} from '@libs/Navigation/helpers/pendingNativeShare';
import shouldOpenOnAdminRoom from '@libs/Navigation/helpers/shouldOpenOnAdminRoom';
import swapBackgroundTabForRHPTarget from '@libs/Navigation/helpers/swapBackgroundTabForRHPTarget';
import willRouteNavigateToRHP from '@libs/Navigation/helpers/willRouteNavigateToRHP';
import isNativeAuthCallbackURL from '@libs/Navigation/linkingConfig/isNativeAuthCallbackURL';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import {getIsOffline} from '@libs/NetworkState';
import openExternalLink from '@libs/openExternalLink';
import {findLastAccessedReport, getReportIDFromLink, getReportOrDraftReport, getRouteFromLink, isMoneyRequestReport} from '@libs/ReportUtils';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';
import shouldSkipDeepLinkNavigation from '@libs/shouldSkipDeepLinkNavigation';
import {endSpan, getSpan, startSpan} from '@libs/telemetry/activeSpans';
import * as Url from '@libs/Url';
import addTrailingForwardSlash from '@libs/UrlUtils';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {hasCompletedGuidedSetupFlowSelector, wasInvitedToNewDotSelector} from '@src/selectors/Onboarding';
import type {IntroSelected, PersonalDetailsList, Report, ReportNameValuePairs, Session} from '@src/types/onyx';

import type {Connection, OnyxCollection, OnyxEntry, OnyxValue} from 'react-native-onyx';

import {findFocusedRoute} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import {doneCheckingPublicRoom, navigateToConciergeChat, openReport} from './Report';
import {canAnonymousUserAccessRoute, isAnonymousUser, signOutAndRedirectToSignIn, waitForUserSignIn} from './Session';
import {setOnboardingErrorMessage} from './Welcome';

let currentUserAccountID: number = CONST.DEFAULT_NUMBER_ID;
let currentSession: OnyxEntry<Session>;
const pendingDeepLinkCleanups = new Set<() => void>();

registerSessionCleanupCallback(() => {
    for (const cleanup of pendingDeepLinkCleanups) {
        cleanup();
    }
});

// Use connectWithoutView since this is to open an external link and doesn't affect any UI.
// It also keeps the session live for deep links, which sign out after sign-in finishes, so a value captured when the link was opened would be stale.
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        currentUserAccountID = value?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        currentSession = value;
    },
});

/**
 * Whether the shared product host serves New Expensify on the URL's path and query, for the product this browser's `experience` cookie selects.
 */
function isAppURLOnSharedProductHost({pathname, search}: URL): boolean {
    return isAppPathOnSharedProductHost(`${pathname}${search}`, readExperienceCookie());
}

/**
 * Whether the shared product host this page is served from is also the Expensify Classic host. In environments where Classic has its own host, the shared product host only serves New Expensify.
 */
function isOldDotOnSharedProductHost(): boolean {
    return isSharedProductHost() && Url.isURLOnOrigin(getOldDotURLFromEnvironment(getCachedEnvironment()), getCurrentOrigin());
}

/**
 * Whether an Expensify Classic link still opens Classic without a token. A host that serves both products opens New Expensify again when it serves New Expensify on the link's path.
 */
function canOpenOldDotLinkWithoutToken(url: string): boolean {
    if (!isOldDotOnSharedProductHost()) {
        return true;
    }
    return !isAppURLOnSharedProductHost(new URL(url, getCurrentOrigin()));
}

function showOpenOldDotLinkError() {
    Growl.error({bodyText: translate(IntlStore.getCurrentLocale(), 'common.genericErrorMessage')});
}

async function openOldDotLink(url: string, shouldOpenInSameTab = false) {
    const canOpenWithoutToken = canOpenOldDotLinkWithoutToken(url);

    if (getIsOffline()) {
        if (!canOpenWithoutToken) {
            showOpenOldDotLinkError();
            return;
        }
        const oldDotURL = await buildOldDotURL(url);
        openExternalLink(oldDotURL, undefined, shouldOpenInSameTab);
        return;
    }

    // If shortLivedAuthToken is not accessible, fallback to opening the link without the token where that still opens Expensify Classic.
    asyncOpenURL(
        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.OPEN_OLD_DOT_LINK, {}, {})
            .then((response) => {
                if (!canOpenWithoutToken && !response?.shortLivedAuthToken) {
                    throw new Error('No short-lived auth token to open Expensify Classic');
                }
                return response ? buildOldDotURL(url, response.shortLivedAuthToken) : buildOldDotURL(url);
            })
            .catch((error: unknown) => {
                if (canOpenWithoutToken) {
                    return buildOldDotURL(url);
                }
                Log.warn('[Link] Could not open Expensify Classic on the shared product host without a short-lived auth token', {error});
                showOpenOldDotLinkError();
                throw error;
            }),
        (oldDotURL) => oldDotURL,
        undefined,
        shouldOpenInSameTab,
    );
}

function buildTravelDotURL(spotnanaToken: string, isTestAccount: boolean, postLoginPath?: string): string {
    const environmentURL = isTestAccount ? CONST.STAGING_TRAVEL_DOT_URL : CONST.TRAVEL_DOT_URL;
    const tmcID = isTestAccount ? CONST.STAGING_SPOTNANA_TMC_ID : CONST.SPOTNANA_TMC_ID;

    const authCode = `authCode=${spotnanaToken}`;
    const tmcIDParam = `tmcId=${tmcID}`;
    const redirectURL = postLoginPath ? `redirectUrl=${encodeURIComponent(Url.addLeadingForwardSlash(postLoginPath))}` : '';

    const paramsArray = [authCode, tmcIDParam, redirectURL];
    const params = paramsArray.filter(Boolean).join('&');
    const travelDotDomain = addTrailingForwardSlash(environmentURL);
    return `${travelDotDomain}auth/code?${params}`;
}

/**
 * @param postLoginPath When provided, we will redirect the user to this path post login on travelDot. eg: 'trips/:tripID'
 */
function openTravelDotLink(policyID: OnyxEntry<string>, postLoginPath?: string) {
    if (policyID === null || policyID === undefined) {
        return;
    }

    const parameters: GenerateSpotnanaTokenParams = {
        policyID,
    };

    return new Promise((resolve, reject) => {
        const error = new Error('Failed to generate spotnana token.');

        asyncOpenURL(
            // eslint-disable-next-line rulesdir/no-api-side-effects-method
            API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GENERATE_SPOTNANA_TOKEN, parameters, {})
                .then((response) => {
                    if (!response?.spotnanaToken) {
                        reject(error);
                        throw error;
                    }
                    const travelURL = buildTravelDotURL(response.spotnanaToken, response.isTestAccount ?? false, postLoginPath);
                    resolve(undefined);
                    return travelURL;
                })
                .catch(() => {
                    reject(error);
                    throw error;
                }),
            (travelDotURL) => travelDotURL ?? '',
        );
    });
}

const NEW_EXPENSIFY_ORIGINS = [CONST.NEW_EXPENSIFY_URL, CONST.STAGING_NEW_EXPENSIFY_URL, CONST.QA_NEW_EXPENSIFY_URL];

/**
 * On the shared product host, a link to the page's own origin is a New Expensify link when the host serves New Expensify on its path.
 * Other paths on that origin are Expensify Classic pages, so they open like any other Expensify Classic link.
 */
function isSharedProductHostAppLink(href: string): boolean {
    return isSharedProductHost() && Url.isURLOnOrigin(href, getCurrentOrigin()) && isAppURLOnSharedProductHost(new URL(href));
}

function getInternalNewExpensifyPath(href: string) {
    if (!href) {
        return '';
    }

    const attrPath = Url.getPathFromURL(href);
    // The dev server's port varies, so dev is matched by prefix instead of by origin.
    const hasNewExpensifyOrigin =
        NEW_EXPENSIFY_ORIGINS.some((origin) => Url.hasSameExpensifyOrigin(href, origin)) || href.startsWith(CONST.DEV_NEW_EXPENSIFY_URL) || isSharedProductHostAppLink(href);
    const isExternalPath = CONST.PATHS_TO_TREAT_AS_EXTERNAL.some((path) => attrPath.startsWith(path));

    return hasNewExpensifyOrigin && !isExternalPath ? attrPath : '';
}

/** Expensify Classic paths that run commands instead of showing a page */
const OLD_DOT_COMMAND_PATHS = new Set(['api', 'api.php', '_support']);

/** Commands App opens in Expensify Classic to connect an integration, which need the user signed in there */
const OLD_DOT_INTEGRATION_SETUP_COMMANDS = new Set<string>([
    READ_COMMANDS.CONNECT_POLICY_TO_QUICKBOOKS_ONLINE,
    READ_COMMANDS.CONNECT_POLICY_TO_XERO,
    READ_COMMANDS.CONNECT_POLICY_TO_NETSUITE_OAUTH,
    READ_COMMANDS.CONNECT_POLICY_TO_GUSTO,
    READ_COMMANDS.CONNECT_POLICY_TO_ZENEFITS,
    READ_COMMANDS.CONNECT_POLICY_TO_MERGE,
    READ_COMMANDS.CONNECT_POLICY_TO_DIGITS,
    READ_COMMANDS.CONNECT_POLICY_TO_ZOHO_BOOKS,
    READ_COMMANDS.CONNECT_POLICY_TO_FINANCIAL_FORCE,
    READ_COMMANDS.CONNECT_POLICY_TO_COUNT,
]);

/**
 * Whether a Classic link can be opened with the user's auth token. Anyone can post a link in a chat, and a GET with the token runs
 * write commands as the user, so links that run commands open without it, except the integration setup ones App itself opens.
 */
function canOpenOldDotLinkSignedIn(href: string): boolean {
    let url: URL;
    let decodedPathname: string;
    try {
        url = new URL(href);
        decodedPathname = decodeURIComponent(url.pathname);
    } catch {
        // A link we can't read could still reach a command, so it opens without the token
        return false;
    }

    // Classic's web server decodes the path and resolves repeated slashes and dot segments before routing it, so read it the same way
    const segments: string[] = [];
    for (const segment of decodedPathname.split('/')) {
        if (segment === '..') {
            segments.pop();
        } else if (segment && segment !== '.') {
            segments.push(segment);
        }
    }
    const [firstSegment = '', command = ''] = segments;
    if (!OLD_DOT_COMMAND_PATHS.has(firstSegment)) {
        return true;
    }

    // PHP decodes query param names and drops their leading spaces, so an encoded `command` param would replace the command in the path
    const hasCommandParam = [...url.searchParams.keys()].some((key) => key.trimStart().startsWith('command'));
    // The web server passes everything after `api/` to PHP as the command, so a path like `api/<command>/&command=X` would run X
    return firstSegment === 'api' && segments.length === 2 && OLD_DOT_INTEGRATION_SETUP_COMMANDS.has(command) && !hasCommandParam;
}

function getInternalExpensifyPath(href: string) {
    if (!href) {
        return '';
    }

    const attrPath = Url.getPathFromURL(href);
    const hasExpensifyOrigin = Url.hasSameExpensifyOrigin(href, CONFIG.EXPENSIFY.EXPENSIFY_URL) || Url.hasSameExpensifyOrigin(href, CONFIG.EXPENSIFY.STAGING_API_ROOT);
    if (
        !hasExpensifyOrigin ||
        attrPath.startsWith(CONFIG.EXPENSIFY.CONCIERGE_URL_PATHNAME) ||
        attrPath.startsWith(CONFIG.EXPENSIFY.DEVPORTAL_URL_PATHNAME) ||
        !canOpenOldDotLinkSignedIn(href)
    ) {
        return '';
    }

    return attrPath;
}

type ReportLinkRouteParams = {
    reportID: string;
    reportActionID?: string;
    route: Route;
    isLegacyNewDotReportLink?: boolean;
};

type NavigationRouteWithState = {
    key?: string;
    name?: string;
    params?: unknown;
    state?: {
        key?: string;
        index?: number;
        routes?: NavigationRouteWithState[];
    };
};

type FocusedSearchReportActionRoute = {
    routeKey: string;
    navigatorKey: string;
};

function isReportRoute(route: string): route is Route {
    return route.startsWith(addTrailingForwardSlash(ROUTES.REPORT));
}

function getReportRouteParamValues(params: unknown): {reportID: string; reportActionID?: string} | undefined {
    if (!params || typeof params !== 'object' || !('reportID' in params) || typeof params.reportID !== 'string') {
        return;
    }

    const reportActionID = 'reportActionID' in params && typeof params.reportActionID === 'string' ? params.reportActionID : undefined;
    return {reportID: params.reportID, reportActionID};
}

function getLegacyNewDotReportID(href: string, hasExpensifyOrigin: boolean): string | undefined {
    if (!hasExpensifyOrigin || !href.includes('newdotreport?reportID=')) {
        return;
    }

    try {
        return new URL(href).searchParams.get('reportID') ?? undefined;
    } catch {
        return href.split('newdotreport?reportID=').pop()?.split(/[&#]/).at(0);
    }
}

function getReportRouteParamsFromRoute(route: string): ReportLinkRouteParams | undefined {
    const normalizedRoute = route.startsWith('/') ? route.slice(1) : route;
    if (!isReportRoute(normalizedRoute)) {
        return;
    }

    const reportID = getReportIDFromLink(normalizedRoute);
    if (!reportID) {
        return;
    }

    try {
        const state = getStateFromPath(normalizedRoute);
        const focusedRoute = findFocusedRoute(state);
        if (focusedRoute?.name !== SCREENS.REPORT) {
            return;
        }

        const params = getReportRouteParamValues(focusedRoute.params);
        if (!params) {
            return;
        }

        return {
            reportID: params.reportID,
            reportActionID: params.reportActionID,
            route: normalizedRoute,
        };
    } catch {
        return undefined;
    }
}

function getReportLinkRouteParams(href: string, internalNewExpensifyPath: string, hasSameOrigin: boolean, hasExpensifyOrigin: boolean): ReportLinkRouteParams | undefined {
    const legacyNewDotReportID = getLegacyNewDotReportID(href, hasExpensifyOrigin);
    const legacyNewDotReportRouteParams: ReportLinkRouteParams | undefined = legacyNewDotReportID
        ? {
              reportID: legacyNewDotReportID,
              route: ROUTES.REPORT_WITH_ID.getRoute(legacyNewDotReportID),
              isLegacyNewDotReportLink: true,
          }
        : undefined;
    const internalNewExpensifyReportRouteParams = internalNewExpensifyPath && hasSameOrigin ? getReportRouteParamsFromRoute(internalNewExpensifyPath) : undefined;

    return legacyNewDotReportRouteParams ?? internalNewExpensifyReportRouteParams;
}

function getFocusedRoute(route: NavigationRouteWithState | undefined): NavigationRouteWithState | undefined {
    let focusedRoute = route;
    while (focusedRoute?.state?.routes?.length) {
        const {routes, index} = focusedRoute.state;
        focusedRoute = routes.at(index ?? routes.length - 1);
    }

    return focusedRoute;
}

function getFocusedCentralReportRoute(currentState: ReturnType<typeof navigationRef.getRootState>): NavigationRouteWithState | undefined {
    const rootRoutes = currentState?.routes as NavigationRouteWithState[] | undefined;
    const focusedRootIndex = currentState?.index ?? (rootRoutes?.length ?? 0) - 1;
    const focusedRootRoute = focusedRootIndex >= 0 ? rootRoutes?.at(focusedRootIndex) : undefined;
    const focusedRoute = getFocusedRoute(focusedRootRoute);
    if (focusedRoute?.name === SCREENS.REPORT) {
        return focusedRoute;
    }

    if (focusedRootRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
        return;
    }

    const tabNavigatorRoute = rootRoutes?.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR);
    const tabState = tabNavigatorRoute?.state;
    const activeTabRoute = tabState?.routes?.at(tabState.index ?? 0);
    if (activeTabRoute?.name !== NAVIGATORS.REPORTS_SPLIT_NAVIGATOR) {
        return;
    }

    return getFocusedRoute(activeTabRoute);
}

function isFocusedCentralReport(reportID: string, currentState: ReturnType<typeof navigationRef.getRootState>): boolean {
    const focusedRoute = getFocusedCentralReportRoute(currentState);
    if (focusedRoute?.name !== SCREENS.REPORT) {
        return false;
    }

    return getReportRouteParamValues(focusedRoute.params)?.reportID === reportID;
}

function getFocusedSearchReportActionRoute(
    reportRouteParams: ReportLinkRouteParams | undefined,
    currentState: ReturnType<typeof navigationRef.getRootState>,
): FocusedSearchReportActionRoute | undefined {
    if (!reportRouteParams?.reportActionID) {
        return;
    }

    const focusedRootRoute = currentState?.routes?.at(currentState.index ?? (currentState.routes.length ? currentState.routes.length - 1 : -1)) as NavigationRouteWithState | undefined;
    if (focusedRootRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
        return;
    }

    const rhpState = focusedRootRoute.state;
    const focusedRHPRoute = rhpState?.routes?.at(rhpState.index ?? (rhpState.routes.length ? rhpState.routes.length - 1 : -1));
    if (focusedRHPRoute?.name !== SCREENS.RIGHT_MODAL.SEARCH_REPORT || !focusedRHPRoute.key || !rhpState?.key) {
        return;
    }

    const focusedRHPReportParams = getReportRouteParamValues(focusedRHPRoute.params);
    if (focusedRHPReportParams?.reportID !== reportRouteParams.reportID) {
        return;
    }

    return {
        routeKey: focusedRHPRoute.key,
        navigatorKey: rhpState.key,
    };
}

function getReportLinkRoute(
    reportRouteParams: ReportLinkRouteParams | undefined,
    isNarrowLayout: boolean,
    currentState: ReturnType<typeof navigationRef.getRootState>,
    shouldKeepReportRoute = false,
): Route | undefined {
    if (!reportRouteParams) {
        return;
    }

    // On narrow layouts (e.g. mobile web) the RHP is full-screen, so preserving the background Inbox does not apply
    // and report links are kept on the standard navigation as a safeguard. Regular internal report links return
    // undefined so they fall through to the standard internal-link handling, exactly as before this feature. Legacy
    // Concierge (`newdotreport`) links have no internal path that can be parsed, so they keep the explicit report
    // route to stay on the pre-existing internal navigation instead of falling back to OldDot link handling.
    if (isNarrowLayout) {
        return reportRouteParams.isLegacyNewDotReportLink ? reportRouteParams.route : undefined;
    }

    if (shouldKeepReportRoute || isFocusedCentralReport(reportRouteParams.reportID, currentState)) {
        return reportRouteParams.route;
    }

    const backTo = Navigation.getActiveRoute();
    const report = getReportOrDraftReport({reportID: reportRouteParams.reportID});
    if (!reportRouteParams.reportActionID && isMoneyRequestReport(report)) {
        return ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: reportRouteParams.reportID, backTo});
    }

    const searchReportRoute = ROUTES.SEARCH_REPORT.getRoute({
        reportID: reportRouteParams.reportID,
        reportActionID: reportRouteParams.reportActionID,
        backTo,
    });

    if (!report && !reportRouteParams.reportActionID) {
        return Url.appendParam(searchReportRoute, REPORT_LINK_ROUTE_PARAMS.SHOULD_REPLACE_WITH_EXPENSE_REPORT_RHP, 'true');
    }

    return searchReportRoute;
}

function openLink(href: string, environmentURL: string, isAttachment: boolean, session: OnyxEntry<Session>) {
    const hasSameOrigin = Url.hasSameExpensifyOrigin(href, environmentURL) || isSharedProductHostAppLink(href);
    const hasExpensifyOrigin = Url.hasSameExpensifyOrigin(href, CONFIG.EXPENSIFY.EXPENSIFY_URL) || Url.hasSameExpensifyOrigin(href, CONFIG.EXPENSIFY.STAGING_API_ROOT);
    const internalNewExpensifyPath = getInternalNewExpensifyPath(href);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the path comes from the link's URL, and nothing checks a string against Route at runtime
    const internalNewExpensifyRoute = internalNewExpensifyPath as Route;
    const internalExpensifyPath = getInternalExpensifyPath(href);

    const isNarrowLayout = getIsNarrowLayout();
    const currentState = navigationRef.getRootState();
    const reportLinkRouteParams = getReportLinkRouteParams(href, internalNewExpensifyPath, hasSameOrigin, hasExpensifyOrigin);
    const reportLinkRoute = getReportLinkRoute(reportLinkRouteParams, isNarrowLayout, currentState, isAnonymousUser(session));
    const focusedSearchReportActionRoute = getFocusedSearchReportActionRoute(reportLinkRouteParams, currentState);
    const routeToNavigate = reportLinkRoute ?? internalNewExpensifyRoute;
    const isRHPOpen = currentState?.routes?.at(-1)?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
    const isOnboardingTaskLink = !!routeToNavigate && hasJoinWorkspaceTaskParam(routeToNavigate);
    let shouldCloseRHP = false;
    if (!isNarrowLayout && isRHPOpen && !focusedSearchReportActionRoute) {
        const targetWillNavigateToRHP = willRouteNavigateToRHP(routeToNavigate);
        if (!targetWillNavigateToRHP && !isOnboardingTaskLink) {
            shouldCloseRHP = true;
        } else if (hasSameOrigin && !isOnboardingTaskLink) {
            // Cross-tab RHP→RHP: swap the background tab in place so the RHP stays mounted and the
            // user sees only the RHP content update + the underlying tab animate, no close+reopen
            // flicker (issue: https://github.com/Expensify/App/issues/89710).
            swapBackgroundTabForRHPTarget(currentState, routeToNavigate);
        }
    }

    if (reportLinkRoute) {
        if (internalNewExpensifyPath && hasSameOrigin && isAnonymousUser(session) && !canAnonymousUserAccessRoute(internalNewExpensifyPath)) {
            signOutAndRedirectToSignIn(session);
            return;
        }
        if (focusedSearchReportActionRoute && reportLinkRouteParams?.reportActionID) {
            // The link is to one of the report's own comments, so no expense thread holds it
            Navigation.setParams(
                {reportActionID: reportLinkRouteParams.reportActionID, transactionThreadReportID: undefined},
                focusedSearchReportActionRoute.routeKey,
                focusedSearchReportActionRoute.navigatorKey,
            );
            return;
        }
        if (shouldCloseRHP) {
            Navigation.closeRHPFlow();
        }
        Navigation.navigate(reportLinkRoute);
        return;
    }

    // If we are handling a New Expensify link then we will assume this should be opened by the app internally. This ensures that the links are opened internally via react-navigation
    // instead of in a new tab or with a page refresh (which is the default behavior of an anchor tag)
    if (internalNewExpensifyPath && hasSameOrigin) {
        if (isAnonymousUser(session) && !canAnonymousUserAccessRoute(internalNewExpensifyPath)) {
            signOutAndRedirectToSignIn(session);
            return;
        }
        if (shouldCloseRHP) {
            Navigation.closeRHPFlow();
        }
        Navigation.navigate(internalNewExpensifyRoute);
        return;
    }
    // If we are handling an old dot Expensify link we need to open it with openOldDotLink() so we can navigate to it with the user already logged in.
    // As attachments also use expensify.com we don't want it working the same as links.
    const isPublicOldDotURL = (Object.values(CONST.OLD_DOT_PUBLIC_URLS) as string[]).includes(href);
    if (internalExpensifyPath && !isAttachment && !isPublicOldDotURL) {
        openOldDotLink(internalExpensifyPath);
        return;
    }

    openExternalLink(href);
}

function openReportFromDeepLink(
    url: string,
    reports: OnyxCollection<Report>,
    isAuthenticated: boolean,
    conciergeReportID: string | undefined,
    introSelected: OnyxEntry<IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    hasCompletedGuidedSetupFlow: boolean | undefined,
    callerAccountID: number,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    conciergePersonalDetails: OnyxEntry<PersonalDetailsList>,
) {
    const reportID = getReportIDFromLink(url);

    if (reportID && !isAuthenticated) {
        // Start span for public room API call
        startSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.PUBLIC_ROOM_API, {
            name: CONST.TELEMETRY.SPAN_BOOTSPLASH.PUBLIC_ROOM_API,
            op: CONST.TELEMETRY.SPAN_BOOTSPLASH.PUBLIC_ROOM_API,
            parentSpan: getSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.PUBLIC_ROOM_CHECK),
        });

        openReport({
            reportID,
            introSelected,
            // Unauthenticated public-room path: there is no signed-in user, so no Concierge chat exists to thread.
            conciergeChat: undefined,
            // The public room already exists on the server, so no optimistic report is created and the personal details are never read.
            personalDetails: undefined,
            parentReportActionID: '0',
            isFromDeepLink: true,
            hasReportActions: false,
            currentUserAccountID: callerAccountID,
            hasCompletedGuidedSetupFlow,
        });

        // Show the sign-in page if the app is offline
        if (getIsOffline()) {
            endSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.PUBLIC_ROOM_API);
            doneCheckingPublicRoom();
        }
    } else {
        // If we're not opening a public room (no reportID) or the user is authenticated, we unblock the UI (hide splash screen)
        doneCheckingPublicRoom();
    }

    let route = getRouteFromLink(url);

    // Bing search results still link to /signin when searching for “Expensify”, but the /signin route no longer exists in our repo, so we redirect it to the home page to avoid showing a Not Found page.
    if (normalizePath(route) === CONST.SIGNIN_ROUTE) {
        route = '';
    }

    // React Navigation generates /Home (capitalized) for the root URL because PublicScreens uses SCREENS.HOME ('Home')
    // at the root level without a path mapping. Treat it as empty route to avoid showing a “not found” page after sign-in.
    if (normalizePath(route) === `/${SCREENS.HOME}`) {
        route = '';
    }

    // If we are not authenticated and are navigating to a public screen, we don't want to navigate again to the screen after sign-in/sign-up
    if (!isAuthenticated && isPublicScreenRoute(route)) {
        return;
    }

    // If the route is the transition route, we don't want to navigate and start the onboarding flow
    if (route?.includes(ROUTES.TRANSITION_BETWEEN_APPS)) {
        return;
    }

    // The Plaid OAuth redirect URI is handled by the native Plaid SDK on iOS — skip navigation to avoid showing NotFound
    if (route?.includes(CONST.PLAID.OAUTH_REDIRECT_PATH_IOS)) {
        return;
    }

    // Native auth callbacks are consumed by the session that opened them. linkingConfig.filter already drops
    // them for signed-in users, but this post-sign-in navigate runs outside react-navigation's linking.
    if (isNativeAuthCallbackURL(url)) {
        return;
    }

    // A native share that arrives before it is known whether onboarding comes first is parked, not replayed below.
    // useOnboardingFlowRouter or the onboarding exit opens it. See #101425.
    // An anonymous session is not parked: the replay below sends it to sign-in, since it cannot access the share flow.
    if (isNativeShareLink(route) && shouldParkNativeShare(isAuthenticated) && !isAnonymousUser(currentSession)) {
        setPendingNativeShare();
        return;
    }

    // Navigate to the report after sign-in/sign-up.
    waitForUserSignIn().then(() => {
        // A Submit-via-PDF secure access link must reach the report regardless of onboarding status: the report screen
        // is where JoinReportViaSecureLink runs, and onboarding is suppressed for secure-link visitors. The generic
        // handling below intentionally drops deep links for users who still need to onboard, so branch out first.
        if (Url.hasSecureLinkKey(route)) {
            Navigation.waitForProtectedRoutes().then(() => {
                // Secure links grant workspace + report access to a real account via JoinReportViaSecureLink, so an
                // anonymous session can never fulfill them even though report routes are otherwise anonymous-accessible
                // (canAnonymousUserAccessRoute would allow it). Force a real sign-in first; the deep link is re-processed
                // after sign-in. Without this the user lands on /r/:id?secureKey with no join, stuck loading/404.
                if (isAnonymousUser(currentSession)) {
                    signOutAndRedirectToSignIn(currentSession, undefined, undefined, undefined, {shouldResetToHome: true});
                    return;
                }
                // On cold launch the report is already the initial route; navigating again would stack a duplicate
                // that renders "not found" until the join grants access. Only navigate when we're not already there.
                if (Navigation.getTopmostReportId() === reportID) {
                    return;
                }
                const secureKey = new URLSearchParams(route.split('?').at(1) ?? '').get('secureKey') ?? undefined;
                Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(reportID, undefined, undefined, undefined, secureKey), {waitForTransition: true});
            });
            return;
        }

        // `false` when the user still had to onboard as this deep link was captured (fresh sign-up, or a
        // stale react-native-web URL); honoring it after onboarding flashes the "Not here" page (#91437).
        let initialHasCompletedGuidedSetupFlow: boolean | undefined;
        let latestOnboarding: OnyxValue<typeof ONYXKEYS.NVP_ONBOARDING>;
        let hasNonPersonalPolicy = false;
        let wasInvitedToNewDot = false;
        let isPending = true;
        let isActive = true;
        const connections: Connection[] = [];

        const disconnectSubscriptions = () => {
            for (const connection of connections) {
                connection.unsubscribe();
            }
            connections.length = 0;
        };

        const cleanup = () => {
            isPending = false;
            isActive = false;
            disconnectSubscriptions();
            pendingDeepLinkCleanups.delete(cleanup);
        };

        // Subscribe to onboarding data using connectWithoutView to determine if user has completed the onboarding flow without affecting UI
        const onboardingSubscription = {
            key: ONYXKEYS.NVP_ONBOARDING,
            callback: (val: OnyxValue<typeof ONYXKEYS.NVP_ONBOARDING>) => {
                latestOnboarding = val;
                if (!isPending || (!val && !isAnonymousUser(currentSession))) {
                    return;
                }

                // Capture once. Use the raw flag, not the selector, which returns `true` for the empty NVP a fresh sign-up briefly has.
                if (!isAuthenticated && initialHasCompletedGuidedSetupFlow === undefined && val && !isAnonymousUser(currentSession)) {
                    initialHasCompletedGuidedSetupFlow = val.hasCompletedGuidedSetupFlow;
                }

                Navigation.waitForProtectedRoutes().then(() => {
                    if (!isPending) {
                        return;
                    }

                    if (route && isAnonymousUser(currentSession) && !canAnonymousUserAccessRoute(route)) {
                        signOutAndRedirectToSignIn(currentSession, undefined, undefined, undefined, {shouldResetToHome: true});
                        return;
                    }

                    // We don't want to navigate to the exitTo route when creating a new workspace from a deep link,
                    // because we already handle creating the optimistic policy and navigating to it in App.setUpPoliciesAndNavigate,
                    // which is already called when AuthScreens mounts.
                    if (!CONFIG.IS_HYBRID_APP && url && new URL(url).searchParams.get('exitTo') === ROUTES.WORKSPACE_NEW) {
                        return;
                    }

                    const state = navigationRef.getRootState();
                    const currentFocusedRoute = findFocusedRoute(state);
                    const isOnboardingOpen = state.routes.some((stateRoute) => stateRoute.name === NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR) || isOnboardingFlowName(currentFocusedRoute?.name);
                    // Invited users and workspace members skip onboarding, but an open flow must keep control until it finishes.
                    const shouldSkipOnboarding = (hasNonPersonalPolicy || wasInvitedToNewDot) && !isOnboardingOpen;

                    const handleDeeplinkNavigation = () => {
                        // Stop re-evaluating onboarding, but keep later loading and report waiters cancellable until navigation finishes.
                        isPending = false;
                        disconnectSubscriptions();

                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the route is the path of the deep link URL, and nothing checks a string against Route at runtime
                        const deeplinkRoute = route as Route;

                        const navigateHandler = (reportParam?: OnyxEntry<Report>) => {
                            if (!isActive) {
                                return;
                            }
                            cleanup();

                            // Skip if the user already is in the deeplinked route.
                            if (deeplinkRoute && Navigation.isActiveRoute(deeplinkRoute)) {
                                return;
                            }

                            // Check if the report exists in the collection
                            const report = reportParam ?? reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                            // If the report does not exist, navigate to the last accessed report or Concierge chat
                            if (reportID && (!report?.reportID || report.errorFields?.notFound)) {
                                // TODO: Pass guideAccountIDs in Phase B. findLastAccessedReport reaches hasExpensifyGuidesEmails, which falls back to the personal details store until then. See https://github.com/Expensify/App/issues/66413.
                                const lastAccessedReportID = findLastAccessedReport(
                                    false,
                                    undefined,
                                    isAnonymousUser(currentSession),
                                    shouldOpenOnAdminRoom(),
                                    reportID,
                                    reportNameValuePairs,
                                )?.reportID;
                                if (lastAccessedReportID) {
                                    const lastAccessedReportRoute = ROUTES.REPORT_WITH_ID.getRoute(lastAccessedReportID);
                                    Navigation.navigate(lastAccessedReportRoute, {forceReplace: Navigation.getTopmostReportId() === reportID, waitForTransition: true});
                                    return;
                                }
                                navigateToConciergeChat({
                                    conciergeReportID,
                                    introSelected,
                                    currentUserAccountID,
                                    isSelfTourViewed,
                                    hasCompletedGuidedSetupFlow,
                                    conciergePersonalDetails,
                                    shouldDismissModal: false,
                                });
                                return;
                            }

                            // If the last route is an RHP, we want to replace it so it won't be covered by the full-screen navigator.
                            const forceReplace = navigationRef.getRootState().routes.at(-1)?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
                            Navigation.navigate(deeplinkRoute, {forceReplace, waitForTransition: true});
                        };

                        const openDeepLink = () => {
                            if (!isActive) {
                                return;
                            }

                            // OpenApp and OpenReport may not have written this report yet, and navigateHandler would read the missing
                            // report as "does not exist" and send the user to the last accessed report or Concierge instead.
                            if (reportID && !isAuthenticated && !reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.reportID) {
                                connections.push(
                                    Onyx.connectWithoutView({
                                        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                                        callback: (report) => {
                                            if (!report?.errorFields?.notFound && !report?.reportID && !(report === undefined && CONST.REGEX.NON_NUMERIC.test(reportID))) {
                                                return;
                                            }
                                            navigateHandler(report);
                                        },
                                    }),
                                );
                                return;
                            }

                            navigateHandler();
                        };

                        // Shared with the onboarding branch below, which sits above this check and would otherwise let a parked link
                        // replay past it.
                        const shouldDropDeepLink = () => shouldSkipDeepLinkNavigation(route) || (currentFocusedRoute?.name !== SCREENS.HOME && route === ROUTES.HOME);

                        // Opening the link while onboarding still owns the screen flashes the "Not here" page, so hand it to
                        // navigateAfterOnboarding, which runs after the modal is gone and would otherwise lose it.
                        const deferUntilAfterOnboarding = () => {
                            if (initialHasCompletedGuidedSetupFlow !== false || shouldSkipOnboarding || shouldDropDeepLink()) {
                                return false;
                            }

                            setDeepLinkToOpenAfterOnboarding(() => {
                                if (!isActive) {
                                    return false;
                                }

                                // A new account can finish onboarding before OpenApp does. Opening the link then shows its loading
                                // skeleton, so wait until report data has loaded. This runs in navigation code, outside React, so
                                // useOnyx is not available.
                                const loadingConnection = Onyx.connectWithoutView({
                                    key: ONYXKEYS.IS_LOADING_REPORT_DATA,
                                    callback: (isLoadingReportData) => {
                                        if (!isActive || isLoadingReportData) {
                                            return;
                                        }
                                        loadingConnection.unsubscribe();

                                        // The concierge route is a URL entry page that redirects itself, and on wide layouts it slides in as a
                                        // panel first, so open the chat the way the rest of the app does instead.
                                        if (findFocusedRoute(getStateFromPath(deeplinkRoute))?.name === SCREENS.CONCIERGE) {
                                            cleanup();
                                            navigateToConciergeChat({
                                                conciergeReportID,
                                                introSelected,
                                                currentUserAccountID,
                                                isSelfTourViewed,
                                                hasCompletedGuidedSetupFlow: hasCompletedGuidedSetupFlowSelector(val),
                                                conciergePersonalDetails,
                                            });
                                            return;
                                        }
                                        openDeepLink();
                                    },
                                });
                                connections.push(loadingConnection);
                                return true;
                            });
                            return true;
                        };

                        if (isOnboardingFlowName(currentFocusedRoute?.name)) {
                            if (deferUntilAfterOnboarding()) {
                                return;
                            }

                            if (hasCompletedGuidedSetupFlowSelector(val) === false) {
                                setOnboardingErrorMessage('onboarding.purpose.errorBackButton');
                            }
                            cleanup();
                            return;
                        }

                        if (shouldDropDeepLink()) {
                            cleanup();
                            return;
                        }

                        // Navigation for signed users is handled by react-navigation.
                        if (isAuthenticated) {
                            cleanup();
                            return;
                        }

                        if (deferUntilAfterOnboarding()) {
                            return;
                        }

                        openDeepLink();
                    };

                    if (hasCompletedGuidedSetupFlowSelector(val) || isAnonymousUser(currentSession) || shouldSkipOnboarding) {
                        handleDeeplinkNavigation();
                    }
                });
            },
        };

        connections.push(Onyx.connectWithoutView(onboardingSubscription));
        // OpenApp may load membership after onboarding data. This action runs outside React, so useOnyx cannot observe that change here.
        connections.push(
            Onyx.connectWithoutView({
                key: ONYXKEYS.HAS_NON_PERSONAL_POLICY,
                callback: (value) => {
                    hasNonPersonalPolicy = !!value;
                    onboardingSubscription.callback(latestOnboarding);
                },
            }),
        );
        // Invitation status can arrive after sign-in; this action must react to it even when workspace membership stays false.
        connections.push(
            Onyx.connectWithoutView({
                key: ONYXKEYS.NVP_INTRO_SELECTED,
                callback: (value) => {
                    wasInvitedToNewDot = wasInvitedToNewDotSelector(value) ?? false;
                    onboardingSubscription.callback(latestOnboarding);
                },
            }),
        );
        pendingDeepLinkCleanups.add(cleanup);
    });
}

function getTravelDotLink(policyID: OnyxEntry<string>) {
    if (policyID === null || policyID === undefined) {
        return Promise.reject(new Error('Policy ID is required'));
    }

    const parameters: GenerateSpotnanaTokenParams = {
        policyID,
    };

    // eslint-disable-next-line rulesdir/no-api-side-effects-method
    return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GENERATE_SPOTNANA_TOKEN, parameters, {}).then((response) => {
        if (!response?.spotnanaToken) {
            throw new Error('Failed to generate spotnana token.');
        }
        return response;
    });
}

/**
 * Fetches a short-lived auth token for the current session. Resolves to undefined if the request fails.
 */
async function getShortLivedAuthToken(): Promise<string | undefined> {
    try {
        // eslint-disable-next-line rulesdir/no-api-side-effects-method -- The token comes back in the response, not in Onyx data
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.OPEN_OLD_DOT_LINK, {}, {});
        return response?.shortLivedAuthToken;
    } catch (error) {
        Log.warn('[Link] Failed to fetch short-lived auth token', {error});
        return undefined;
    }
}

/**
 * Fetches a short-lived auth token and appends it to the given setup link.
 * Falls back to returning the original link if the token request fails.
 */
async function getShortLivedAuthTokenURL(setupLink: string): Promise<string> {
    const shortLivedAuthToken = await getShortLivedAuthToken();
    return shortLivedAuthToken ? Url.appendParam(setupLink, 'authToken', shortLivedAuthToken) : setupLink;
}

export {
    openOldDotLink,
    openExternalLink,
    openLink,
    getInternalNewExpensifyPath,
    getInternalExpensifyPath,
    openTravelDotLink,
    buildTravelDotURL,
    getTravelDotLink,
    openReportFromDeepLink,
    getShortLivedAuthToken,
    getShortLivedAuthTokenURL,
};
