import {getRHPRouteWidth} from '@components/WideRHPContextProvider';
import {ALL_WIDE_RIGHT_MODALS, SUPER_WIDE_RIGHT_MODALS} from '@components/WideRHPContextProvider/WIDE_RIGHT_MODALS';

import SidePanelActions from '@libs/actions/SidePanel';
import clearSelectedText from '@libs/clearSelectedText/clearSelectedText';
import clearSelectedTextIfComposerBlurred from '@libs/clearSelectedTextIfComposerBlurred/clearSelectedTextIfComposerBlurred';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import {setupHadTabNavigation} from '@libs/hadTabNavigation';
import Log from '@libs/Log';
import {cancelSkipNextFocusRestore, skipNextFocusRestore} from '@libs/NavigationFocusReturn';
import {filterObject, isRecord, shallowCompare} from '@libs/ObjectUtils';
import {holdPendingSearchWriteFlush, releasePendingSearchWriteFlush} from '@libs/pendingSearchWrite';
import {getSpan, startSpan} from '@libs/telemetry/activeSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import SCREENS, {PROTECTED_SCREENS} from '@src/SCREENS';
import type {SidePanel} from '@src/types/onyx';

import type {EventArg, NavigationAction, NavigationContainerEventMap, NavigationState, PartialState} from '@react-navigation/native';
import type {OnyxEntry} from 'react-native-onyx';
import type {Writable} from 'type-fest';

import {findFocusedRoute, getActionFromState} from '@react-navigation/core';
import {CommonActions, StackActions, TabActions} from '@react-navigation/native';
import {Str} from 'expensify-common';
// eslint-disable-next-line you-dont-need-lodash-underscore/omit
import omit from 'lodash/omit';
import {DeviceEventEmitter, Dimensions} from 'react-native';
import Onyx from 'react-native-onyx';

import type {LinkToOptions} from './helpers/linkTo/types';
import type {NavigationPartialRoute, NavigationRef, NavigationRoute, NavigationStateRoute, ReportsSplitNavigatorParamList, RightModalNavigatorParamList, State} from './types';

import {
    clearPreInsertedOriginalTabRoute,
    consumePreMountReplaceOutcome,
    getFocusedRouteFromNavigatorState,
    getPreInsertedOriginalTabRoute,
} from './AppNavigator/createRootStackNavigator/GetStateForActionHandlers';
import getInitialSplitNavigatorState from './AppNavigator/createSplitNavigator/getInitialSplitNavigatorState';
import {clearPreservedNavigatorStates} from './AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import originalCloseRHPFlow from './helpers/closeRHPFlow';
import getActiveRoute from './helpers/getActiveRoute';
import getActiveTabName from './helpers/getActiveTabName';
import getFocusedReportParams, {getReportParamsFromRoute} from './helpers/getFocusedReportParams';
import getStateFromPath from './helpers/getStateFromPath';
import getTopmostReportParams from './helpers/getTopmostReportParams';
import hasDifferentSplitScope from './helpers/hasDifferentSplitScope';
import {isFullScreenName, isOnboardingFlowName, isSplitNavigatorName} from './helpers/isNavigatorName';
import isReportOpenInRHP from './helpers/isReportOpenInRHP';
import isReportTopmostSplitNavigator from './helpers/isReportTopmostSplitNavigator';
import isSideModalNavigator from './helpers/isSideModalNavigator';
import {clearLastVisitedTabPaths} from './helpers/lastVisitedTabPathUtils';
import linkTo from './helpers/linkTo';
import getMinimalAction, {getNestedAction, isNamedActionPayload} from './helpers/linkTo/getMinimalAction';
import {popAndRealignMfaMarker} from './helpers/mfaModalMarkerPreservation';
import {
    canNativeSwipeDismissRHP,
    captureBufferTransaction,
    clearFullscreenPreInsertedFlag,
    getIsFullscreenPreInsertedUnderRHP,
    getIsRevealingPreMountedFullscreen,
    getPreInsertedFullscreenRouteName,
    getPreMountedFullscreenRouteKey,
    markFullscreenPreInsertedUnderRHP,
    recoverFromPreMountBuffer,
    removePreInsertedFullscreenIfNeeded,
    setIsRevealingPreMountedFullscreen,
    takePreMountedFullscreenForReveal,
} from './helpers/preMountBuffer';
import replaceWithSplitNavigator from './helpers/replaceWithSplitNavigator';
import runAfterClosingScreenUnmount from './helpers/runAfterClosingScreenUnmount';
import setNavigationActionToMicrotaskQueue from './helpers/setNavigationActionToMicrotaskQueue';
import {cancelWideTabPreMount, discardWideTabPreMount, finishWideTabPreMountReveal, preMountWideDestinationInTab} from './helpers/wideTabPreMount';
import {setRevealedWideTabPreMountModalRouteKey} from './helpers/wideTabPreMountRouteKey';
import {config as linkingConfig} from './linkingConfig/config';
import {SPLIT_TO_SIDEBAR} from './linkingConfig/RELATIONS';
import navigationRef from './navigationRef';
import TransitionTracker from './TransitionTracker';

type FocusedScreen = {
    name: string;
    params?: Record<string, unknown>;
};

// Modality is module-load (must catch the first interaction); focus-return runs under NavigationRoot (needs navigationRef + a teardown point).
setupHadTabNavigation();

// Screens which are part of the 2FA setup flow - used to determine when to hide the RequireTwoFactorAuthOverlay
const SET_UP_2FA_SCREENS = new Set<string>([
    SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT,
    SCREENS.TWO_FACTOR_AUTH.DYNAMIC_SECURITY_CODE,
    SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY,
    SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY_ACCOUNT,
    SCREENS.TWO_FACTOR_AUTH.DYNAMIC_SUCCESS,
    SCREENS.TWO_FACTOR_AUTH.SUCCESS,
    SCREENS.TWO_FACTOR_AUTH.DISABLED,
    SCREENS.TWO_FACTOR_AUTH.DISABLE,
    SCREENS.TWO_FACTOR_AUTH.REPLACE_VERIFY_OLD,
    SCREENS.TWO_FACTOR_AUTH.REPLACE_VERIFY_NEW,
    SCREENS.RIGHT_MODAL.TWO_FACTOR_AUTH,
]);

const MFA_FLOW_SCREENS = new Set<string>(Object.values(SCREENS.MULTIFACTOR_AUTHENTICATION));

let sidePanelNVP: OnyxEntry<SidePanel>;
// `connectWithoutView` is used here because we want to avoid unnecessary re-renders when the side panel NVP changes
// Also it is not directly connected to any UI
Onyx.connectWithoutView({
    key: ONYXKEYS.NVP_SIDE_PANEL,
    callback: (value) => {
        sidePanelNVP = value;
    },
});

function isTwoFactorSetupScreen(screen: string | undefined): boolean {
    return screen ? SET_UP_2FA_SCREENS.has(screen) : false;
}

function isMFAFlowScreen(screen: string | undefined): boolean {
    return screen ? MFA_FLOW_SCREENS.has(screen) : false;
}

let resolveNavigationIsReadyPromise: () => void;
const navigationIsReadyPromise = new Promise<void>((resolve) => {
    resolveNavigationIsReadyPromise = resolve;
});

let pendingNavigationCall: {route: Route; options?: LinkToOptions} | null = null;

let shouldPopToSidebar = false;

/**
 * Inform the navigation that next time user presses UP we should pop all the state back to LHN.
 */
function setShouldPopToSidebar(shouldPopAllStateFlag: boolean) {
    shouldPopToSidebar = shouldPopAllStateFlag;
}

/**
 * Returns shouldPopToSidebar variable used to determine whether should we pop all state back to LHN
 * @returns shouldPopToSidebar
 */
function getShouldPopToSidebar() {
    return shouldPopToSidebar;
}

/**
 * Recursively get the deepest focused screen name from the navigation state.
 * Unlike findFocusedRoute, this also handles the case where the nested navigator
 * hasn't been mounted yet and the target screen is in params instead of state.
 */
function getDeepestFocusedScreen(route: NavigationRoute | NavigationState | PartialState<NavigationState> | undefined): FocusedScreen | undefined {
    if (!route) {
        return undefined;
    }

    // NavigationState case - has routes array
    if ('routes' in route && Array.isArray(route.routes)) {
        // When routes array is just one item, the index key is omitted
        let focusedRoute = route.routes[0];
        if ('index' in route && typeof route.index === 'number') {
            focusedRoute = route.routes[route.index];
        }
        return getDeepestFocusedScreen(focusedRoute);
    }

    // Route with nested state case
    if ('state' in route && route.state) {
        return getDeepestFocusedScreen(route.state);
    }

    // Route with params.screen case (initial navigation before sidebar navigator mounts)
    if ('params' in route && isRecord(route.params) && 'screen' in route.params) {
        const params = route.params;
        if (params.screen) {
            // A link that repeats `screen` parses it as an array, which names no screen, so no screen is focused.
            if (typeof params.screen !== 'string') {
                return undefined;
            }
            const nestedParams = isRecord(params.params) ? params.params : undefined;
            return getDeepestFocusedScreen({name: params.screen, params: nestedParams});
        }
    }

    // Leaf route - return the route data
    if ('name' in route) {
        const params = 'params' in route && isRecord(route.params) ? route.params : undefined;
        return {name: route.name, params};
    }

    return undefined;
}

type CanNavigateParams = {
    route?: Route;
    backToRoute?: Route;
};

/**
 * Checks if navigation is ready.
 */
function canNavigate(methodName: string, params: CanNavigateParams = {}): boolean {
    if (navigationRef.isReady()) {
        return true;
    }
    Log.hmmm(`[Navigation] ${methodName} failed because navigation ref was not yet ready`, params);
    return false;
}

/**
 * Extracts from the topmost report its id.
 */
const getTopmostReportId = (state = navigationRef.getState()) => getTopmostReportParams(state)?.reportID;

/**
 * Extracts the report ID the user is focused on across RHP, central-pane inbox, and search fullscreen.
 * Prefer this over getTopmostReportId when suppressing notifications; getTopmostReportId only reads the central-pane report.
 * At app start this can run before the navigation container is attached, and navigationRef.getState() would log a console.error then.
 * We don't check isReady() because on web the container already has the initial state while the navigators are still loading.
 */
const getFocusedReportId = (state = navigationRef.current?.getState()) => (state ? getFocusedReportParams(state)?.reportID : undefined);

/**
 * Extracts from the topmost report its action id.
 */
const getTopmostReportActionId = (state = navigationRef.getState()) => getTopmostReportParams(state)?.reportActionID;

/**
 * Re-exporting the closeRHPFlow here to fill in default value for navigationRef. The closeRHPFlow isn't defined in this file to avoid cyclic dependencies.
 */
const closeRHPFlow = (screenCount?: number) => originalCloseRHPFlow(navigationRef, screenCount);

/**
 * Close the side panel on narrow layout when navigating to a different screen.
 */
function closeSidePanelOnNarrowScreen(route: Route) {
    const isExtraLargeScreenWidth = Dimensions.get('window').width > variables.sidePanelResponsiveWidthBreakpoint;

    if (!sidePanelNVP?.openNarrowScreen || isExtraLargeScreenWidth) {
        return;
    }

    // Split "r/:reportID/attachment/add" by ":reportID" to get the prefix "r/" and suffix "/attachment/add"
    const addAttachmentPrefix = ROUTES.REPORT_ADD_ATTACHMENT.route.split(':reportID').at(0) ?? '';
    const addAttachmentSuffix = ROUTES.REPORT_ADD_ATTACHMENT.route.split(':reportID').at(1) ?? '';
    const attachmentPreviewRoute = ROUTES.REPORT_ATTACHMENTS.route;
    const isAddingAttachment = typeof route === 'string' && route.startsWith(addAttachmentPrefix) && route.includes(addAttachmentSuffix);
    const isPreviewingAttachment = typeof route === 'string' && route.startsWith(attachmentPreviewRoute);
    // If the user is navigating to an attachment route (previewing or adding), keep the side panel open
    // so they still have access to the chat.
    if (isAddingAttachment || isPreviewingAttachment) {
        return;
    }

    SidePanelActions.closeSidePanel(true);
}

/**
 * Returns the route of a report opened in RHP.
 */
function getReportRHPActiveRoute(): string {
    // Safe handling when navigation is not yet initialized
    if (!navigationRef.isReady()) {
        Log.hmmm('[src/libs/Navigation/Navigation.ts] NavigationRef is not ready. Returning empty string.');
        return '';
    }
    if (isReportOpenInRHP(navigationRef.getRootState())) {
        return getActiveRoute();
    }
    return '';
}

/**
 * Cleans the route path by removing redundant slashes and query parameters.
 * @param routePath The route path to clean.
 * @returns The cleaned route path.
 */
function cleanRoutePath(routePath: string): string {
    return routePath.replaceAll(CONST.REGEX.ROUTES.REDUNDANT_SLASHES, (match, p1) => (p1 ? '/' : '')).replaceAll(/\?.*/g, '');
}

/**
 * Check whether the passed route is currently Active or not.
 *
 * Building path with getPathFromState since navigationRef.current.getCurrentRoute().path
 * is undefined in the first navigation.
 *
 * @param routePath Path to check
 * @return is active
 */
function isActiveRoute(routePath: Route): boolean {
    let activeRoute = getActiveRouteWithoutParams();
    activeRoute = activeRoute.startsWith('/') ? activeRoute.substring(1) : activeRoute;

    // We remove redundant (consecutive and trailing) slashes from path before matching
    return cleanRoutePath(activeRoute) === cleanRoutePath(routePath);
}

function startOpenReportSpan(route: Route) {
    // Start a Sentry span for report navigation — only for exact report-open routes, not sub-pages.
    // Matches: r/<id>, search/r/<id>, search/view/<id>, e/<id>
    const reportOpenMatch = Str.cutAfter(route, '?').match(/^(search\/(?:r|view)|r|e)\/(\w+)$/);
    if (!reportOpenMatch) {
        return;
    }

    const routePrefix = reportOpenMatch.at(1);
    const reportID = reportOpenMatch.at(2);
    if (!reportID) {
        return;
    }

    const spanId = `${CONST.TELEMETRY.SPAN_OPEN_REPORT}_${reportID}`;
    let span = getSpan(spanId);
    if (!span) {
        const spanName = `/${routePrefix}/*`;
        span = startSpan(spanId, {
            name: spanName,
            op: CONST.TELEMETRY.SPAN_OPEN_REPORT,
        });
    }
    span?.setAttributes({
        [CONST.TELEMETRY.ATTRIBUTE_REPORT_ID]: reportID,
        [CONST.TELEMETRY.ATTRIBUTE_ROUTE_FROM]: getActiveRouteWithoutParams(),
        [CONST.TELEMETRY.ATTRIBUTE_ROUTE_TO]: Str.cutAfter(route, '?'),
    });
}

/**
 * Navigates to a specified route.
 * Main navigation method for redirecting to a route.
 * For detailed information about moving between screens,
 * see the NAVIGATION.md documentation.
 *
 * @param route - The route to navigate to.
 * @param options - Optional navigation options.
 * @param options.forceReplace - If true, the navigation action will replace the current route instead of pushing a new one.
 * @param options.shouldSkipInitialSplitNavigatorSidebar - If true, a direct split destination will not add its sidebar as an intermediate Back destination.
 */
function navigate(route: Route, options?: LinkToOptions) {
    clearSelectedText();
    if (!canNavigate('navigate', {route})) {
        if (!navigationRef.isReady()) {
            // Store intended route if the navigator is not yet available,
            // we will try again after the NavigationContainer is ready
            Log.hmmm(`[Navigation] Container not yet ready, storing route as pending: ${route}`);
            pendingNavigationCall = {route, options};
        }
        return;
    }

    startOpenReportSpan(route);
    const runImmediately = !options?.waitForTransition;
    TransitionTracker.runAfterTransitions({
        callback: () => {
            const targetRoute = route.startsWith(CONST.SAML_REDIRECT_URL) ? ROUTES.HOME : route;
            linkTo(navigationRef.current, targetRoute, options);
            closeSidePanelOnNarrowScreen(route);
            if (options?.afterTransition) {
                TransitionTracker.runAfterTransitions({callback: options.afterTransition, waitForUpcomingTransition: true});
            }
        },
        runImmediately,
    });
}
/**
 * When routes are compared to determine whether the fallback route passed to the goUp function is in the state,
 * these parameters shouldn't be included in the comparison.
 */
const routeParamsIgnore = ['path', 'initial', 'params', 'state', 'screen', 'policyID', 'pop'];

/**
 * @private
 * If we use destructuring, we will get an error if any of the ignored properties are not present in the object.
 * Empty-string params are dropped because they produce the same URL as a missing param, e.g. a cleared `reportActionID`.
 */
function getRouteParamsToCompare(routeParams: unknown): Record<string, unknown> {
    if (!isRecord(routeParams)) {
        return {};
    }
    return filterObject(omit(routeParams, routeParamsIgnore), (_key, value) => value !== '');
}

/**
 * @private
 * Private method used in goUp to determine whether a target route is present in the navigation state.
 */
function doesRouteMatchToMinimalActionPayload(route: NavigationStateRoute | NavigationPartialRoute, minimalAction: Writable<NavigationAction>, compareParams: boolean) {
    if (!isNamedActionPayload(minimalAction.payload)) {
        return false;
    }

    const areRouteNamesEqual = route.name === minimalAction.payload.name;

    if (!areRouteNamesEqual) {
        return false;
    }

    // `routeParamsIgnore` drops `policyID` and `domainAccountID`, so without this every workspace's split would
    // answer for every other.
    if (hasDifferentSplitScope(route, minimalAction.payload)) {
        return false;
    }

    if (!compareParams) {
        return true;
    }

    const routeParams = getRouteParamsToCompare(route.params);
    const minimalActionParams = getRouteParamsToCompare(minimalAction.payload.params);

    return shallowCompare(routeParams, minimalActionParams);
}

type RouteToPopTo = {
    /** Index of the route addressed by the action in the target state, or -1 when it is not there */
    indexOfBackToRoute: number;
    /** How many routes have to be popped to reach it from the focused one */
    distanceToPop: number;
};

/**
 * @private
 * Locates the route the given action addresses within the target state. The distance is counted from the focused
 * route, which is what `StackActions.pop` counts from and is not the last route in every navigator.
 */
function findRouteToPopTo(targetState: State, minimalAction: Writable<NavigationAction>, compareParams: boolean): RouteToPopTo {
    const indexOfBackToRoute = targetState.routes.findLastIndex((route) => doesRouteMatchToMinimalActionPayload(route, minimalAction, compareParams));
    return {indexOfBackToRoute, distanceToPop: (targetState.index ?? targetState.routes.length - 1) - indexOfBackToRoute};
}

type GoBackOptions = {
    /**
     * If we should compare params when searching for a route in state to go up to.
     * There are situations where we want to compare params when going up e.g. goUp to a specific report.
     * Sometimes we want to go up and update params of screen e.g. country picker.
     * In that case we want to goUp to a country picker with any params so we don't compare them.
     */
    compareParams?: boolean;
    // Callback to execute after the navigation transition animation completes.
    afterTransition?: () => void | Promise<void>;
    // If true, waits for ongoing transitions to finish before going back. Defaults to false (goes back immediately).
    waitForTransition?: boolean;
    /**
     * Save handlers pass this to skip the trigger-row focus restore that would otherwise hijack the destination form's next
     * Enter (parents whose Save is `pressOnEnter`). Esc/Back must not — they need default restore for WCAG 2.4.3.
     */
    shouldSkipFocusRestore?: boolean;
};

/**
 * @private
 * Whether the located route can be popped to within `targetState`. When it cannot, the caller replaces instead,
 * which keeps the visited pages that removing several root routes would throw away.
 */
function canPopToRoute(targetState: State, rootState: State, {indexOfBackToRoute, distanceToPop}: RouteToPopTo): boolean {
    const isRouteInState = indexOfBackToRoute !== -1;
    const isRootState = targetState.key === rootState.key;
    const wouldLoseVisitedPages = isRootState && distanceToPop > 1;
    return isRouteInState && !wouldLoseVisitedPages;
}

/**
 * @private
 * Returns the pops that focus the navigator holding `backToRoute` at every level covering it, outermost first, or
 * nothing when it is already focused all the way down.
 *
 * `getMinimalAction` descends through the *focused* route of each navigator, so it stops as soon as something else
 * covers the one holding `backToRoute` - a modal, or another workspace's split - and `goUp` would act on that level
 * instead. This walks the same path looking for the route that *matches*, popping every obstacle on the way.
 */
function getPopsToNavigatorWithBackToRoute(rootState: State, action: NavigationAction, compareParams: boolean): NavigationAction[] {
    const pops: NavigationAction[] = [];
    let state: State | undefined = rootState;
    let currentAction: Writable<NavigationAction> = action;

    // Every level is read before any of these pops is dispatched, which stays valid because a pop only discards the
    // routes above the one it focuses.
    while (state) {
        const routeToPopTo = findRouteToPopTo(state, currentAction, compareParams);

        // `goUp` replaces at a level it cannot pop to, and a pop here would discard the history that replace preserves.
        if (!canPopToRoute(state, rootState, routeToPopTo)) {
            return pops;
        }

        // An unmounted navigator leaves a stale state with no key to target the dispatch at.
        if (!state.key) {
            return pops;
        }

        if (routeToPopTo.distanceToPop > 0) {
            // Only `StackRouter` handles POP. Switching tabs is the `jumpTo` case `goUp` owns.
            if (state.type !== 'stack') {
                return pops;
            }

            pops.push({...StackActions.pop(routeToPopTo.distanceToPop), target: state.key});
        }

        // A negative distance lands here with nothing popped: the match sits after the focused route, so it is in
        // another tab. Descending still trims that tab's own stacks, so the `jumpTo` that `goUp` ends on reaches the
        // requested screen rather than whatever that tab was last left on.
        const nestedState: State | undefined = state.routes.at(routeToPopTo.indexOfBackToRoute)?.state;
        currentAction = nestedState ? getNestedAction(currentAction, nestedState) : currentAction;
        state = nestedState;
    }

    return pops;
}

const defaultGoBackOptions: Required<Pick<GoBackOptions, 'compareParams' | 'waitForTransition'>> = {
    compareParams: true,
    waitForTransition: false,
};

/**
 * @private
 * Navigate to the given backToRoute taking into account whether it is possible to go back to this screen. Within one nested navigator, we can go back by any number
 * of screens, but if as a result of going back we would have to remove more than one screen from the rootState,
 * replace is performed so as not to lose the visited pages.
 * If backToRoute is not found in the state, replace is also called then.
 *
 * @param backToRoute - The route to go up.
 * @param options - Optional configuration that affects navigation logic, such as parameter comparison.
 */
function goUp(backToRoute: Route, options?: GoBackOptions): boolean {
    if (!canNavigate('goUp', {backToRoute}) || !navigationRef.current) {
        Log.hmmm(`[Navigation] Unable to go up. Can't navigate.`);
        return false;
    }

    const navigationContainer = navigationRef.current;
    const compareParams = options?.compareParams ?? defaultGoBackOptions.compareParams;

    const stateFromPath = getStateFromPath(backToRoute);

    const action = getActionFromState(stateFromPath, linkingConfig);

    if (!action) {
        Log.hmmm(`[Navigation] Unable to go up. Action is undefined.`);
        return false;
    }

    // Checked up front: resolving an action only narrows the navigator it targets, never its type.
    if (action.type !== CONST.NAVIGATION.ACTION_TYPE.NAVIGATE) {
        Log.hmmm('[Navigation] Unable to go up. Action type is wrong.');
        return false;
    }

    // Arms the focus-restore skip before dispatch (PUSH_PARAMS consumes it inside the router) and disarms it if the
    // action was dropped, so a cancelled prompt can't leak it. Returns false when the action was dropped: prevented by a
    // `beforeRemove` guard or a no-op, both reported as a `noop` `__unsafe_action__`. Pinned by the tests in `GoBackTests.tsx`.
    const dispatch = (actionToDispatch: NavigationAction): boolean => {
        if (options?.shouldSkipFocusRestore) {
            skipNextFocusRestore();
        }
        let wasApplied = true;
        const unsubscribe = navigationContainer.addListener('__unsafe_action__', (event) => {
            if (event.data.action !== actionToDispatch) {
                return;
            }
            wasApplied = !event.data.noop;
        });
        navigationContainer.dispatch(actionToDispatch);
        unsubscribe();
        if (!wasApplied && options?.shouldSkipFocusRestore) {
            cancelSkipNextFocusRestore();
        }
        return wasApplied;
    };

    // Once these pops are out, going back has happened, so nothing below may report a failure to go up.
    const popsToNavigator = getPopsToNavigatorWithBackToRoute(navigationContainer.getRootState(), action, compareParams);
    for (const popToNavigator of popsToNavigator) {
        // A prevented pop hands control to its guard: going on would change screens under its prompt or re-send the pop,
        // which closes the prompt. On confirm the guard replays only this pop, which usually is the whole way back.
        if (!dispatch(popToNavigator)) {
            return true;
        }
    }
    const didPopToNavigator = popsToNavigator.length > 0;

    // Read again: dispatch updates the state ref synchronously, and this must resolve against what the pops left.
    const rootState = navigationContainer.getRootState();
    const {action: minimalAction, targetState} = getMinimalAction(action, rootState);

    // TabRouter does not handle POP or REPLACE (BaseRouter returns null). Switch tabs with jumpTo.
    if (targetState.type === 'tab' && targetState.key) {
        const payload = minimalAction.payload;
        if (!isNamedActionPayload(payload) || !payload.name) {
            Log.hmmm('[Navigation] Unable to switch tabs. Tab target missing screen name.');
            return didPopToNavigator;
        }
        // Cross-tab PUSH stacks a new TAB_NAVIGATOR on the root. When an underlying TAB_NAVIGATOR
        // already has the target tab active, pop to it instead of jumping — otherwise the pushed
        // tab's deep leaf lingers and resurfaces with a close animation on later tab switches.
        const topRootIndex = rootState.index ?? rootState.routes.length - 1;
        const underlyingTabNavIndex = rootState.routes.findLastIndex(
            (route, idx) => idx < topRootIndex && route.name === NAVIGATORS.TAB_NAVIGATOR && route.state?.routes?.at(route.state?.index ?? 0)?.name === payload.name,
        );
        const jumpParams = isRecord(payload.params) ? payload.params : undefined;
        let destinationTabState = targetState;
        if (underlyingTabNavIndex !== -1) {
            // A prevented pop leaves the tab navigator covered, so jumping in it would change the tab under the prompt.
            // Without a target, the deepest focused stack (e.g. Settings) would take the pop.
            if (!dispatch({...StackActions.pop(topRootIndex - underlyingTabNavIndex), target: rootState.key})) {
                return true;
            }
            // The uncovered tab navigator has the right tab active, but not necessarily the requested screen inside
            // it, so the jump still has to be applied there rather than to the tab navigator that was popped.
            const underlyingTabState = rootState.routes.at(underlyingTabNavIndex)?.state;
            if (!underlyingTabState?.key) {
                return true;
            }
            destinationTabState = underlyingTabState;
        }

        // jumpTo with params keeps the split the tab shows, so a split of another workspace or domain would keep its
        // sidebar. Replace it inside the tab instead, keeping the routes under it.
        const destinationTabIndex = destinationTabState.routes.findIndex((route) => route.name === payload.name);
        const destinationTabStack = destinationTabIndex === -1 ? undefined : destinationTabState.routes.at(destinationTabIndex)?.state;
        // Only a mounted tab has a split to replace.
        if (destinationTabStack?.key && destinationTabStack.stale === false) {
            const {
                action: splitAction,
                targetState: splitTargetState,
                isFocusedRouteInDifferentScope,
            } = getMinimalAction(getNestedAction(minimalAction, destinationTabStack), destinationTabStack);
            if (isFocusedRouteInDifferentScope && splitTargetState.key === destinationTabStack.key) {
                // A guard kept the other split, so don't show the tab with it.
                if (!dispatch({...splitAction, type: CONST.NAVIGATION.ACTION_TYPE.REPLACE, target: destinationTabStack.key})) {
                    return true;
                }
                if (destinationTabState.index !== destinationTabIndex) {
                    dispatch({...TabActions.jumpTo(payload.name), target: destinationTabState.key});
                }
                return true;
            }
        }
        dispatch({
            ...TabActions.jumpTo(payload.name, jumpParams),
            target: destinationTabState.key,
        });
        return true;
    }

    const routeToPopTo = findRouteToPopTo(targetState, minimalAction, compareParams);
    const {distanceToPop} = routeToPopTo;

    if (!canPopToRoute(targetState, rootState, routeToPopTo)) {
        const replaceAction = {...minimalAction, type: CONST.NAVIGATION.ACTION_TYPE.REPLACE} as NavigationAction;
        dispatch(replaceAction);
        return true;
    }

    /**
     * If we are not comparing params, we want to use popTo action because it will replace params in the route already existing in the state if necessary.
     */
    if (!compareParams) {
        dispatch({...minimalAction, type: CONST.NAVIGATION.ACTION_TYPE.POP_TO});
        return true;
    }

    // Already at the target — `StackActions.pop(0)` would be a no-op that leaks the just-armed skip into the next Back/Esc.
    if (distanceToPop <= 0) {
        return didPopToNavigator;
    }

    dispatch({...StackActions.pop(distanceToPop), target: targetState.key});
    return true;
}

/**
 * Navigate back to the previous screen or a specified route.
 * For detailed information about navigation patterns and best practices,
 * see the NAVIGATION.md documentation.
 * @param backToRoute - Fallback route if pop/goBack action should, but is not possible within RHP
 * @param options - Optional configuration that affects navigation logic
 */
function goBack(backToRoute?: Route, options?: GoBackOptions) {
    clearSelectedText();

    if (!canNavigate('goBack', {backToRoute})) {
        return;
    }

    const runImmediately = !options?.waitForTransition;
    TransitionTracker.runAfterTransitions({
        callback: () => {
            if (!backToRoute && !shouldPopToSidebar && !navigationRef.current?.canGoBack()) {
                // Without a fallback route and with nothing to pop, goBack() would do nothing and strand the user on
                // routes that are only reachable by a direct link. Reset to TAB_NAVIGATOR instead, which resolves to
                // the tab navigator in AuthScreens (default Home page) and to the sign-in page in PublicScreens.
                const rootState = navigationRef.current?.getRootState();
                const isAlreadyAtRoot = rootState?.routes.length === 1 && rootState.routes.at(0)?.name === NAVIGATORS.TAB_NAVIGATOR;

                // Nothing is stranded when the root already is the tab navigator, so keep the no-op.
                // SignInPage depends on it. At the public sign-in root it calls goBack() expecting nothing to
                // happen, then returns false so Android backgrounds the app. Resetting there would remount the
                // sign-in page and discard the email and magic code the user already entered. Without a root state
                // there is nothing to reset either, so log and stay put rather than falling through.
                if (!rootState || isAlreadyAtRoot) {
                    Log.hmmm('[Navigation] Unable to go back');
                    return;
                }

                // resetToHome() is deliberately not reused here. It seeds an INBOX split navigator state, which
                // assumes an authenticated stack, and this branch must also serve PublicScreens. NavigationRoot uses
                // the same bare payload as its post logout fallback for the same reason.
                resetToAppRoot();
                return;
            }

            popAndRealignMfaMarker(
                () => {
                    if (backToRoute) {
                        goUp(backToRoute, options);
                    } else if (shouldPopToSidebar) {
                        popToSidebar({shouldSkipFocusRestore: options?.shouldSkipFocusRestore});
                    } else if (navigationRef.current) {
                        if (options?.shouldSkipFocusRestore) {
                            skipNextFocusRestore();
                        }
                        navigationRef.current.goBack();
                    }
                },
                (callback) => TransitionTracker.runAfterTransitions({callback, waitForUpcomingTransition: true}),
            );

            if (options?.afterTransition) {
                TransitionTracker.runAfterTransitions({callback: options.afterTransition, waitForUpcomingTransition: true});
            }
        },
        runImmediately,
    });
}

/**
 * Navigate back to the sidebar screen in SplitNavigator and pop all central screens from the navigator at the same time.
 * For detailed information about moving between screens,
 * see the NAVIGATION.md documentation.
 */
function popToSidebar(options?: {shouldSkipFocusRestore?: boolean}): boolean {
    setShouldPopToSidebar(false);

    const rootState = navigationRef.current?.getRootState();
    const currentRoute = rootState?.routes.at(-1);

    if (!currentRoute) {
        Log.hmmm('[popToSidebar] Unable to pop to sidebar, no current root found in navigator');
        return false;
    }

    // Split navigators can be nested inside TAB_NAVIGATOR → WORKSPACE_NAVIGATOR.
    // Drill through the nesting to find the actual split navigator.
    // Drill through TAB_NAVIGATOR → WORKSPACE_NAVIGATOR to find the active split navigator.
    let activeRoute: NavigationRoute | undefined = currentRoute;
    if (currentRoute.name === NAVIGATORS.TAB_NAVIGATOR) {
        const tabRoutes = currentRoute.state?.routes;
        const activeTab = tabRoutes?.[currentRoute.state?.index ?? 0];
        if (activeTab?.name === NAVIGATORS.WORKSPACE_NAVIGATOR) {
            activeRoute = activeTab.state?.routes?.at(-1);
        } else {
            activeRoute = activeTab;
        }
    }

    if (!activeRoute || !isSplitNavigatorName(activeRoute.name)) {
        Log.hmmm('[popToSidebar] must be invoked only from SplitNavigator');
        return false;
    }

    const armFocusSkipIfRequested = () => {
        if (!options?.shouldSkipFocusRestore) {
            return;
        }
        skipNextFocusRestore();
    };

    const topRoute = activeRoute.state?.routes.at(0);
    const lastRoute = activeRoute.state?.routes.at(-1);

    const currentRouteName = activeRoute.name as keyof typeof SPLIT_TO_SIDEBAR;
    if (topRoute?.name !== SPLIT_TO_SIDEBAR[currentRouteName]) {
        const params = activeRoute.name === NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR || activeRoute.name === NAVIGATORS.DOMAIN_SPLIT_NAVIGATOR ? {...lastRoute?.params} : undefined;

        const sidebarName = SPLIT_TO_SIDEBAR[currentRouteName];

        armFocusSkipIfRequested();
        navigationRef.dispatch({payload: {name: sidebarName, params}, type: CONST.NAVIGATION.ACTION_TYPE.REPLACE});
        return true;
    }

    armFocusSkipIfRequested();
    navigationRef.current?.dispatch(StackActions.popToTop());
    return true;
}

/**
 * Resets the whole stack to the app root. TAB_NAVIGATOR is the tab navigator in AuthScreens and hosts
 * SignInPage in PublicScreens, so this is the one target that resolves in both. Unlike resetToHome() it
 * seeds no nested state, which is what makes it safe to use before we know the stack is authenticated.
 */
function resetToAppRoot() {
    navigationRef.current?.reset({index: 0, routes: [{name: NAVIGATORS.TAB_NAVIGATOR}]});
}

/** Called on every session boundary (sign-out, copilot switch), so add any new per-session navigation cache here. */
function clearSessionNavigationState() {
    clearPreservedNavigatorStates();
    clearLastVisitedTabPaths();
}

/**
 * Reset the navigation state to Home page.
 */
function resetToHome() {
    clearFullscreenPreInsertedFlag();

    const isNarrowLayout = getIsNarrowLayout();
    const rootState = navigationRef.getRootState();
    navigationRef.dispatch({...StackActions.popToTop(), target: rootState.key});
    const splitNavigatorMainScreen = !isNarrowLayout
        ? {
              name: SCREENS.REPORT,
          }
        : undefined;
    const payload = getInitialSplitNavigatorState({name: SCREENS.INBOX}, splitNavigatorMainScreen);
    navigationRef.dispatch({payload, type: CONST.NAVIGATION.ACTION_TYPE.REPLACE, target: rootState.key});
}

/**
 * The goBack function doesn't support recursive pop e.g. pop route from root and then from nested navigator.
 * There is only one case where recursive pop is needed which is going back to home.
 * This function will cover this case.
 * We will implement recursive pop if more use cases will appear.
 */
function goBackToHome() {
    const isNarrowLayout = getIsNarrowLayout();

    // This set the right split navigator.
    goBack(ROUTES.HOME);

    // We want to keep the report screen in the split navigator on wide layout.
    if (!isNarrowLayout) {
        return;
    }

    // This set the right route in this split navigator.
    goBack(ROUTES.HOME);
}

/**
 * Update route params for the specified route.
 *
 * @param targetKey - Optional navigator key to target the dispatch at. When provided,
 *   the SET_PARAMS action is delivered directly to that navigator, which is required for
 *   routes nested inside split navigators (where the default dispatch would fail if a
 *   modal is focused). Can be obtained via `navigation.getState()?.key` in a component.
 */
function setParams(params: Record<string, unknown>, routeKey = '', targetKey?: string) {
    navigationRef.current?.dispatch({
        ...CommonActions.setParams(params),
        source: routeKey,
        ...(targetKey && {target: targetKey}),
    });
}

/**
 * Returns the current active route without the URL params.
 */
function getActiveRouteWithoutParams(): string {
    return getActiveRoute().replaceAll(/\?.*/g, '');
}

/**
 * Returns the active route name from a state event from the navigationRef.
 */
function getRouteNameFromStateEvent(event: EventArg<'state', false, NavigationContainerEventMap['state']['data']>): string | undefined {
    if (!event.data.state) {
        return;
    }
    const currentRouteName = event.data.state.routes.at(-1)?.name;

    // Check to make sure we have a route name
    if (currentRouteName) {
        return currentRouteName;
    }
}

/**
 * @private
 * Navigate to the route that we originally intended to go to
 * but the NavigationContainer was not ready when navigate() was called
 */
function goToPendingRoute() {
    if (pendingNavigationCall === null) {
        return;
    }
    Log.hmmm(`[Navigation] Container now ready, going to pending route: ${pendingNavigationCall.route}`);
    navigate(pendingNavigationCall.route, pendingNavigationCall.options);
    pendingNavigationCall = null;
}

function isNavigationReady(): Promise<void> {
    return navigationIsReadyPromise;
}

/**
 * Runs the callback after any active navigation transition completes. If no transitions are
 * active, the callback fires synchronously. Use this when you need to defer work behind an
 * in-flight transition but the work is not itself a Navigation call (e.g. pushing on an
 * independent navigator like the MFA modal).
 */
function runAfterTransition(callback: () => void) {
    return TransitionTracker.runAfterTransitions({callback});
}

/**
 * Like {@link runAfterTransition} but waits for the next transition to start before queuing the
 * callback (with {@link CONST.MAX_TRANSITION_START_WAIT_MS} safety net). Use after dispatching a
 * navigation action whose transition has not yet started.
 */
function runAfterUpcomingTransition(callback: () => void) {
    return TransitionTracker.runAfterTransitions({callback, waitForUpcomingTransition: true});
}

function setIsNavigationReady() {
    goToPendingRoute();
    resolveNavigationIsReadyPromise();
}

/**
 * @private
 * Checks if the navigation state contains routes that are protected (over the auth wall).
 *
 * @param state - react-navigation state object
 */
function navContainsProtectedRoutes(state: State | undefined): boolean {
    if (!state?.routeNames || !Array.isArray(state.routeNames)) {
        return false;
    }

    // If one protected screen is in the routeNames then other screens are there as well.
    return state?.routeNames.includes(PROTECTED_SCREENS.CONCIERGE);
}

/**
 * Waits for the navigation state to contain protected routes specified in PROTECTED_SCREENS constant.
 * If the navigation is in a state, where protected routes are available, the promise resolve immediately.
 *
 * @function
 * @returns A promise that resolves when the one of the PROTECTED_SCREENS screen is available in the nav tree.
 *
 * @example
 * waitForProtectedRoutes()
 *     .then(()=> console.log('Protected routes are present!'))
 */
function waitForProtectedRoutes() {
    return new Promise<void>((resolve) => {
        isNavigationReady().then(() => {
            // `getState()` and the `state` event expose the container's own copy of the state, which has
            // `routeNames` stripped until a navigator pushes its state up after mounting. Use `getRootState()`,
            // which reads the hydrated state from the navigator and always carries `routeNames`.
            if (navContainsProtectedRoutes(navigationRef.getRootState())) {
                resolve();
                return;
            }

            const unsubscribe = navigationRef.addListener('state', () => {
                if (!navContainsProtectedRoutes(navigationRef.getRootState())) {
                    return;
                }
                unsubscribe();
                resolve();
            });
        });
    });
}

function getReportRouteByID(reportID?: string, routes: NavigationRoute[] = navigationRef.getRootState().routes): NavigationRoute | null {
    if (!reportID || !routes?.length) {
        return null;
    }
    for (const route of routes) {
        if (route.name === SCREENS.REPORT && !!route.params && 'reportID' in route.params && route.params.reportID === reportID) {
            return route;
        }
        if (route.state?.routes) {
            const partialRoute = getReportRouteByID(reportID, route.state.routes);
            if (partialRoute) {
                return partialRoute;
            }
        }
    }
    return null;
}

/**
 * A `SEARCH_REPORT` route is super wide only while it shows a report as a table, so it isn't in
 * `SUPER_WIDE_RIGHT_MODALS`. Its screen registers its width by route key instead.
 */
function isSuperWideRHPRoute(route: {key?: string; name: string}): boolean {
    return SUPER_WIDE_RIGHT_MODALS.has(route.name) || getRHPRouteWidth(route.key) === 'super-wide';
}

/**
 * Get the report ID from the topmost Super Wide RHP modal in the navigation stack.
 */
function getTopmostSuperWideRHPReportID(state: NavigationState = navigationRef.getRootState()): string | undefined {
    if (!state) {
        return;
    }
    const topmostRightModalNavigator = state.routes?.at(-1);

    if (topmostRightModalNavigator?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
        return;
    }

    const topmostSuperWideRHP = topmostRightModalNavigator.state?.routes.findLast(isSuperWideRHPRoute);

    return getReportParamsFromRoute(topmostSuperWideRHP)?.reportID;
}

/**
 * Closes the modal navigator (RHP, onboarding).
 *
 * @param options - Configuration object
 * @param options.ref - Navigation ref to use (defaults to navigationRef)
 * @param options.afterTransition - Optional callback to execute after the navigation transition animation completes.
 *
 * For detailed information about dismissing modals,
 * see the NAVIGATION.md documentation.
 */
function dismissModal({ref = navigationRef, afterTransition, waitForTransition}: {ref?: NavigationRef; afterTransition?: () => void | Promise<void>; waitForTransition?: boolean} = {}) {
    clearSelectedTextIfComposerBlurred();
    const runImmediately = !waitForTransition;
    const performDismiss = () => {
        TransitionTracker.runAfterTransitions({
            callback: () => {
                ref.dispatch({type: CONST.NAVIGATION.ACTION_TYPE.DISMISS_MODAL});

                if (afterTransition) {
                    TransitionTracker.runAfterTransitions({callback: afterTransition, waitForUpcomingTransition: true});
                }
            },
            runImmediately,
        });
    };

    if (ref.isReady()) {
        performDismiss();
    } else {
        isNavigationReady().then(performDismiss);
    }
}

/**
 * Dismisses the modal and opens the given report.
 * For detailed information about dismissing modals,
 * see the NAVIGATION.md documentation.
 * @param options.onBeforeNavigate - Called before performing navigation with whether the report will be opened (true) or we only dismiss because already on that report (false).
 * @param options.forceReplace - If true, the report is opened by replacing the topmost report screen instead of pushing on top of it. Use this when the screen we dismiss back onto has been deleted (e.g. after merging its only expense away), so it is removed from the stack instead of lingering underneath and flashing a "not found" page when the user taps back.
 */
const dismissModalWithReport = (
    {reportID, reportActionID, referrer, backTo}: ReportsSplitNavigatorParamList[typeof SCREENS.REPORT],
    ref = navigationRef,
    options?: {onBeforeNavigate?: (willOpenReport: boolean) => void; afterTransition?: () => void; forceReplace?: boolean},
) => {
    const dismissAndOpenReport = () => {
        const topmostSuperWideRHPReportID = getTopmostSuperWideRHPReportID();
        let areReportsIDsDefined = !!topmostSuperWideRHPReportID && !!reportID;

        if (topmostSuperWideRHPReportID === reportID && areReportsIDsDefined) {
            options?.onBeforeNavigate?.(false);
            dismissToSuperWideRHP({afterTransition: options?.afterTransition});
            return;
        }

        const topmostReportID = getTopmostReportId();
        areReportsIDsDefined = !!topmostReportID && !!reportID;
        const isReportsSplitTopmostFullScreen = isReportTopmostSplitNavigator();
        if (topmostReportID === reportID && areReportsIDsDefined && isReportsSplitTopmostFullScreen) {
            options?.onBeforeNavigate?.(false);
            // Clear any pre-insert/buffer state for this report before dismissing, or the buffer logic
            // sees the RHP disappear unexpectedly and reverts back to whatever was showing before this
            // report was pre-inserted, replacing it even though it's already the report we want to end up on.
            if (getIsFullscreenPreInsertedUnderRHP()) {
                clearFullscreenPreInsertedFlag();
            }
            dismissModal({afterTransition: options?.afterTransition});
            return;
        }
        options?.onBeforeNavigate?.(true);
        const reportRoute = ROUTES.REPORT_WITH_ID.getRoute(reportID, reportActionID, referrer, backTo);
        dismissModal({
            afterTransition: () => {
                navigate(reportRoute, {afterTransition: options?.afterTransition, forceReplace: options?.forceReplace});
            },
        });
    };

    if (ref.isReady()) {
        dismissAndOpenReport();
    } else {
        isNavigationReady().then(dismissAndOpenReport);
    }
};

function popRootToTop() {
    const rootState = navigationRef.getRootState();
    navigationRef.current?.dispatch({...StackActions.popToTop(), target: rootState.key});
}

function pop(target: string) {
    navigationRef.current?.dispatch({...StackActions.pop(), target});
}

function removeScreenFromNavigationState(screen: string) {
    isNavigationReady().then(() => {
        navigationRef.current?.dispatch((state) => {
            const routes = state.routes?.filter((item) => item.name !== screen);
            return CommonActions.reset({
                ...state,
                routes,
                index: routes.length < state.routes.length ? state.index - 1 : state.index,
            });
        });
    });
}

function isTopmostRouteModalScreen() {
    const topmostRouteName = navigationRef.getRootState()?.routes?.at(-1)?.name;
    return isSideModalNavigator(topmostRouteName);
}

function removeScreenByKey(key: string) {
    isNavigationReady().then(() => {
        navigationRef.current?.dispatch((state) => {
            const routes = state.routes?.filter((item) => item.key !== key);
            return CommonActions.reset({
                ...state,
                routes,
                index: routes.length < state.routes.length ? state.index - 1 : state.index,
            });
        });
    });
}

function removeReportScreen(reportIDSet: Set<string>) {
    isNavigationReady().then(() => {
        navigationRef.current?.dispatch((state) => {
            const routes = state?.routes.filter((route) => {
                if (route.name === SCREENS.REPORT && route.params && 'reportID' in route.params) {
                    return typeof route.params.reportID !== 'string' || !reportIDSet.has(route.params.reportID);
                }
                return true;
            });
            return CommonActions.reset({
                ...state,
                routes,
                index: routes.length < state.routes.length ? state.index - 1 : state.index,
            });
        });
    });
}

function isOnboardingFlow() {
    const state = navigationRef.getRootState();
    const currentFocusedRoute = findFocusedRoute(state);
    return isOnboardingFlowName(currentFocusedRoute?.name);
}

function isValidateLoginFlow(state: NavigationState | undefined) {
    return !!state && findFocusedRoute(state)?.name === SCREENS.VALIDATE_LOGIN;
}

function clearPreloadedRoutes() {
    const rootStateWithoutPreloadedRoutes = {...navigationRef.getRootState(), preloadedRoutes: []} as NavigationState;
    navigationRef.reset(rootStateWithoutPreloadedRoutes);
}

/**
 * When multiple screens are open in RHP, returns to the last modal stack the predicate matches. If none are found, it dismisses the entire modal.
 *
 * @param isModalStackToDismissTo - whether a route is one of the modal stacks we want to dismiss to
 */
function dismissToModalStack(isModalStackToDismissTo: (route: {key?: string; name: string}) => boolean, options: {afterTransition?: () => void} = {}) {
    const rootState = navigationRef.getRootState();
    if (!rootState) {
        return;
    }

    const rhpState = rootState.routes.findLast((route) => route.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR)?.state;

    if (!rhpState) {
        return;
    }

    const lastFoundModalStackIndex = rhpState.routes.slice(0, -1).findLastIndex(isModalStackToDismissTo);
    const routesToPop = rhpState.routes.length - lastFoundModalStackIndex - 1;

    if (routesToPop <= 0 || lastFoundModalStackIndex === -1) {
        dismissModal(options);
        return;
    }

    navigationRef.dispatch({...StackActions.pop(routesToPop), target: rhpState.key});

    if (options?.afterTransition) {
        TransitionTracker.runAfterTransitions({callback: options.afterTransition, waitForUpcomingTransition: true});
    }
}

/**
 * Pops the topmost RHP back to a route below the focused screen, instead of opening that screen again.
 *
 * @returns whether the route was found and popped to
 */
function popToRHPRoute(routeKey: string): boolean {
    const rhpState = navigationRef.getRootState()?.routes.findLast((route) => route.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR)?.state;
    if (!rhpState?.key) {
        return false;
    }

    const routeIndex = rhpState.routes.findIndex((route) => route.key === routeKey);
    const routesToPop = (rhpState.index ?? rhpState.routes.length - 1) - routeIndex;
    if (routeIndex === -1 || routesToPop <= 0) {
        return false;
    }

    clearSelectedText();
    navigationRef.dispatch({...StackActions.pop(routesToPop), target: rhpState.key});
    return true;
}

/**
 * Dismiss top layer modal and go back to the Wide/Super Wide RHP.
 */
function dismissToPreviousRHP(options: {afterTransition?: () => void} = {}) {
    return dismissToModalStack((route) => ALL_WIDE_RIGHT_MODALS.has(route.name), options);
}

function navigateBackToLastSuperWideRHPScreen(options: {afterTransition?: () => void} = {}) {
    return dismissToModalStack(isSuperWideRHPRoute, options);
}

function dismissToSuperWideRHP(options: {afterTransition?: () => void | Promise<void>} = {}) {
    navigateBackToLastSuperWideRHPScreen(options);
}

/**
 * Swaps the fullscreen route under the open RHP and leaves the RHP open.
 *
 * It is synchronous so it can run inside a beforeRemove listener. If the listener doesn't cancel the removal,
 * React Navigation runs the same action again on the new state (see `getState() !== state` in useOnAction),
 * so the back lands on this route.
 *
 * This is not a pre-insert, so the saved original tab route is cleared. Otherwise the next pre-insert would use it.
 */
function replaceFullscreenUnderRHP(route: Route) {
    if (!canNavigate('replaceFullscreenUnderRHP', {route}) || !navigationRef.current) {
        Log.hmmm(`[Navigation] Unable to replace fullscreen under RHP. Can't navigate.`, {route});
        return;
    }

    navigationRef.current.dispatch({
        type: CONST.NAVIGATION.ACTION_TYPE.REPLACE_FULLSCREEN_UNDER_RHP,
        payload: {route},
    });
    clearPreInsertedOriginalTabRoute();
}

/**
 * Reveals the destination fullscreen route under the currently open RHP before dismissing it.
 * Used after expense submission (and similar flows) so the target screen (e.g. Search inside TabNavigator)
 * is ready behind the modal: one dismiss animation instead of dismiss-then-navigate (two animations).
 *
 * Two-frame sequence:
 *   Frame 1 - REPLACE_FULLSCREEN_UNDER_RHP inserts the target fullscreen route underneath
 *             the modal (e.g. a new TabNavigator slice with Search selected): [Tab, RHP] -> [Tab, Tab', RHP].
 *             Browser history is NOT touched (the custom history extension preserves the old history array).
 *   Frame 2 - DISMISS_MODAL pops the RHP: [Tab, Tab', RHP] -> [Tab, Tab'].
 *             useLinking syncs browser history to the new top fullscreen route.
 */
function revealRouteBeforeDismissingModal(route: Route, options?: {afterTransition?: () => void}) {
    if (!canNavigate('revealRouteBeforeDismissingModal', {route}) || !navigationRef.current) {
        Log.hmmm(`[Navigation] Unable to reveal route before dismissing modal. Can't navigate.`, {route});
        return;
    }

    const preMountedRouteKey = takePreMountedFullscreenForReveal(route);

    // The revealed Search re-renders its whole list when the new expense lands, which would block the RHP slide.
    if (preMountedRouteKey) {
        holdPendingSearchWriteFlush();
    }

    // Wrapped only when the pre-mount is revealed, so a cancelled or discarded one does not delay the caller's work.
    let afterTransition = options?.afterTransition;

    requestAnimationFrame(() => {
        // Key of the RHP covering the pre-mount, read before the replace. A history entry that still has this RHP is from before
        // the reveal, and for a cross-tab pre-mount it is the only way to tell.
        const modalRouteKey = navigationRef.getRootState()?.routes.at(-1)?.key;
        navigationRef.current?.dispatch({
            type: CONST.NAVIGATION.ACTION_TYPE.REPLACE_FULLSCREEN_UNDER_RHP,
            payload: {route, preMountedRouteKey},
        });

        // No outcome means the replace was rejected (e.g. Browser Back closed the RHP first), leaving the pre-mount hidden.
        // Otherwise the outcome from handleReplaceFullscreenUnderRHP says whether it showed the pre-mount.
        const preMountOutcome = preMountedRouteKey ? consumePreMountReplaceOutcome() : undefined;
        if (preMountedRouteKey && preMountOutcome?.routeKey !== preMountedRouteKey) {
            cancelWideTabPreMount();

            // Nothing is revealed, so a Search focus before the dismiss ends must not skip its overlay or wait for the flush.
            setIsRevealingPreMountedFullscreen(false);
            releasePendingSearchWriteFlush();
        } else if (preMountedRouteKey && preMountOutcome?.isRevealed) {
            finishWideTabPreMountReveal(preMountedRouteKey);

            // The revealing flag is reset once the dismiss ends. Left set, a later Search focus would skip its overlay and defer its re-arm.
            afterTransition = () => {
                setIsRevealingPreMountedFullscreen(false);

                // Recorded only once the RHP is gone. Any state that still has this RHP loses the pre-mount, and during the dismiss
                // that includes the current one. Until then, a Browser Back during the slide can restore an entry that keeps it.
                if (modalRouteKey) {
                    setRevealedWideTabPreMountModalRouteKey(preMountedRouteKey, modalRouteKey);
                }

                // The write and Search flush re-render the revealed screen, so they are deferred past the RHP removal.
                runAfterClosingScreenUnmount(() => {
                    releasePendingSearchWriteFlush();
                    options?.afterTransition?.();
                });
            };
        } else if (preMountedRouteKey) {
            discardWideTabPreMount();

            // The destination was built fresh, so a Search focus before the dismiss ends must not skip its overlay or wait for the flush.
            setIsRevealingPreMountedFullscreen(false);
            releasePendingSearchWriteFlush();
        }
        // Nested rAF: the first frame commits the route insertion, the second
        // frame starts the dismiss. This ensures React processes the two dispatches
        // in separate renders so the dismiss animation is preserved. On narrow,
        // wait for the hidden destination transition first so the RHP slides out
        // over the final page instead of briefly revealing the previous page.
        requestAnimationFrame(() => {
            dismissModal({afterTransition, waitForTransition: getIsNarrowLayout()});
        });
    });
}

/**
 * Wide layout counterpart of the narrow pre-insert. The destination is visible next to the RHP on wide, so it cannot go
 * under the RHP. Instead, the destination screen is mounted hidden inside the current TAB_NAVIGATOR (see wideTabPreMount),
 * and revealRouteBeforeDismissingModal later shows that instance through the regular REPLACE.
 */
function preMountFullscreenOnWide(route: Route, outermostFullScreen: NavigationPartialRoute | undefined, targetRouteName: string | undefined) {
    if (outermostFullScreen?.name !== NAVIGATORS.TAB_NAVIGATOR) {
        return;
    }
    const focusedTargetTab = getFocusedRouteFromNavigatorState(outermostFullScreen.state);
    const preMountedRouteKey = focusedTargetTab && preMountWideDestinationInTab(focusedTargetTab);
    if (!preMountedRouteKey) {
        return;
    }
    markFullscreenPreInsertedUnderRHP(targetRouteName, {routeKey: preMountedRouteKey, route});
}

/**
 * Mounts the submit destination (e.g. Search) ahead of the submit, while the RHP is still open.
 * On narrow layout the route goes underneath the fullscreen RHP, so a later submit can simply dismiss the RHP to reveal
 * the already-mounted screen. On wide layout the destination is visible next to the RHP, so it is pre-mounted hidden
 * instead (see preMountFullscreenOnWide).
 *
 * Unlike revealRouteBeforeDismissingModal, this runs eagerly (on confirmation screen mount) rather than at
 * submission time, giving React time to mount the destination component tree while
 * the user is still filling in details.
 */
function preInsertFullscreenUnderRHP(route: Route) {
    if (getIsFullscreenPreInsertedUnderRHP()) {
        return;
    }

    if (!canNavigate('preInsertFullscreenUnderRHP', {route}) || !navigationRef.current) {
        Log.hmmm(`[Navigation] Unable to pre-insert fullscreen under RHP. Can't navigate.`, {route});
        return;
    }

    const stateFromPath = getStateFromPath(route);
    const outermostFullScreen = stateFromPath?.routes.findLast((r) => isFullScreenName(r.name));
    // Use the active inner tab name (e.g. REPORTS_SPLIT_NAVIGATOR) when the outermost
    // fullscreen is a TAB_NAVIGATOR wrapper, so callers comparing against specific tab names match.
    const targetRouteName = getActiveTabName(outermostFullScreen);

    if (!getIsNarrowLayout()) {
        preMountFullscreenOnWide(route, outermostFullScreen, targetRouteName);
        return;
    }

    const stateBefore = navigationRef.current.getRootState();
    const routeCountBefore = stateBefore.routes.length;
    const lastKeyBefore = stateBefore.routes.at(-1)?.key;

    navigationRef.current.dispatch({
        type: CONST.NAVIGATION.ACTION_TYPE.REPLACE_FULLSCREEN_UNDER_RHP,
        payload: {route, shouldInsertPreMountBuffer: canNativeSwipeDismissRHP()},
    });

    const stateAfter = navigationRef.current.getRootState();
    // When the target is a tab (no push), route count and the top key are unchanged.
    // Check the stored original route to detect a successful tab-switch pre-insertion.
    const wasTabSwitched = !!getPreInsertedOriginalTabRoute();
    if (!wasTabSwitched && stateAfter.routes.length === routeCountBefore && stateAfter.routes.at(-1)?.key === lastKeyBefore) {
        Log.hmmm(`[Navigation] preInsertFullscreenUnderRHP dispatch was ignored`, {route});
        return;
    }

    markFullscreenPreInsertedUnderRHP(targetRouteName);

    DeviceEventEmitter.emit(CONST.MODAL_EVENTS.DISABLE_RHP_ANIMATION);

    captureBufferTransaction(stateAfter, wasTabSwitched);
}

function getTopmostSearchReportRouteParams(state = navigationRef.getRootState()): RightModalNavigatorParamList[typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT] | undefined {
    if (!state) {
        return undefined;
    }

    const lastRoute = state.routes?.at(-1);
    if (lastRoute?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
        return undefined;
    }

    const nestedRoutes = lastRoute.state?.routes ?? [];
    const lastSearchReport = [...nestedRoutes].reverse().find((route) => route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React Navigation route state stores nested route params as an untyped object, and matching SEARCH_REPORT does not narrow params or its stored backTo route
    return lastSearchReport?.params as RightModalNavigatorParamList[typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT] | undefined;
}

function getTopmostSearchReportID(state = navigationRef.getRootState()): string | undefined {
    const params = getTopmostSearchReportRouteParams(state);
    return params?.reportID;
}

export default {
    setShouldPopToSidebar,
    getShouldPopToSidebar,
    popToSidebar,
    navigate,
    setParams,
    dismissModal,
    dismissModalWithReport,
    isActiveRoute,
    getActiveRoute,
    getActiveRouteWithoutParams,
    getReportRHPActiveRoute,
    goBack,
    runAfterTransition,
    runAfterUpcomingTransition,
    isNavigationReady,
    setIsNavigationReady,
    getTopmostReportId,
    getFocusedReportId,
    getRouteNameFromStateEvent,
    getTopmostReportActionId,
    waitForProtectedRoutes,
    resetToHome,
    resetToAppRoot,
    clearSessionNavigationState,
    goBackToHome,
    closeRHPFlow,
    setNavigationActionToMicrotaskQueue,
    popRootToTop,
    pop,
    removeScreenFromNavigationState,
    removeScreenByKey,
    removeReportScreen,
    getReportRouteByID,
    replaceWithSplitNavigator,
    isTopmostRouteModalScreen,
    isOnboardingFlow,
    clearPreloadedRoutes,
    isValidateLoginFlow,
    dismissToPreviousRHP,
    dismissToSuperWideRHP,
    popToRHPRoute,
    replaceFullscreenUnderRHP,
    revealRouteBeforeDismissingModal,
    getPreMountedFullscreenRouteKey,
    getIsRevealingPreMountedFullscreen,
    preInsertFullscreenUnderRHP,
    getIsFullscreenPreInsertedUnderRHP,
    getPreInsertedFullscreenRouteName,
    clearFullscreenPreInsertedFlag,
    recoverFromPreMountBuffer,
    removePreInsertedFullscreenIfNeeded,
    getTopmostSearchReportID,
    getTopmostSuperWideRHPReportID,
    getTopmostSearchReportRouteParams,
    navigateBackToLastSuperWideRHPScreen,
};

export {navigationRef, getDeepestFocusedScreen, isTwoFactorSetupScreen, isMFAFlowScreen, startOpenReportSpan};
