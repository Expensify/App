import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import getPlatform from '@libs/getPlatform';
import Log from '@libs/Log';
import TAB_SCREENS from '@libs/Navigation/AppNavigator/Navigators/TAB_SCREENS';
import buildTabNavigatorNestedState from '@libs/Navigation/helpers/buildTabNavigatorNestedState';
import getModalRouteOnTop from '@libs/Navigation/helpers/getModalRouteOnTop';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';
import hasNativeSwipeBackGesture from '@libs/Navigation/helpers/hasNativeSwipeBackGesture';
import isNavigationStateWithRoutes from '@libs/Navigation/helpers/isNavigationStateWithRoutes';
import {isFullScreenName, isPreMountBufferHostName} from '@libs/Navigation/helpers/isNavigatorName';
import {isLiveWideTabPreMountRouteKey, isStaleWideTabPreMountPreloadedRouteKey, isStaleWideTabPreMountRouteKey} from '@libs/Navigation/helpers/wideTabPreMountRouteKey';
import {SIDEBAR_TO_SPLIT, SPLIT_TO_SIDEBAR} from '@libs/Navigation/linkingConfig/RELATIONS';
import type {NavigationPartialRoute, ReportsSplitNavigatorParamList} from '@libs/Navigation/types';
import {hasKey, isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {CommonActions, NavigationState, PartialState, RouterConfigOptions, StackActionType, StackNavigationState} from '@react-navigation/native';
import type {ParamListBase, Router} from '@react-navigation/routers';

import {StackActions} from '@react-navigation/native';
import {deepEqual} from 'fast-equals';

import type {
    PushActionType,
    RemoveFullscreenUnderRHPActionType,
    ReplaceActionType,
    ReplaceFullscreenUnderRHPActionType,
    RootStackNavigatorAction,
    ToggleMfaModalNavigatorWithHistoryActionType,
    ToggleModalWithHistoryActionType,
    ToggleSidePanelWithHistoryActionType,
} from './types';

const SCREENS_WITH_NAVIGATION_TAB_BAR = new Set([
    ...Object.keys(SIDEBAR_TO_SPLIT),
    NAVIGATORS.WORKSPACE_NAVIGATOR,
    NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
    SCREENS.SEARCH.ROOT,
    SCREENS.WORKSPACES_LIST,
    SCREENS.HOME,
    SCREENS.INSIGHTS,
]);

const MODAL_ROUTES_TO_DISMISS = new Set<string>([
    NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
    NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
    NAVIGATORS.FEATURE_TRAINING_MODAL_NAVIGATOR,
    NAVIGATORS.SHARE_MODAL_NAVIGATOR,
    NAVIGATORS.TEST_TOOLS_MODAL_NAVIGATOR,
    NAVIGATORS.SUBMIT_PLAN_MODAL_NAVIGATOR,
    SCREENS.NOT_FOUND,
    SCREENS.REPORT_ATTACHMENTS,
    SCREENS.REPORT_ADD_ATTACHMENT,
    SCREENS.TRANSACTION_RECEIPT,
    SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW,
    SCREENS.MONEY_REQUEST.ODOMETER_PREVIEW,
    SCREENS.DYNAMIC_PROFILE_AVATAR,
    SCREENS.WORKSPACE_AVATAR,
    SCREENS.WORKSPACE_DOCUMENT,
    SCREENS.BILLING_RECEIPT,
    SCREENS.REPORT_AVATAR,
    SCREENS.CONCIERGE,
    SCREENS.SEARCH_ROUTER.ROOT,
]);

const screensWithEnteringAnimation = new Set<string>();
function getSidebarRouteName(routeName: string): string | undefined {
    return hasKey(SPLIT_TO_SIDEBAR, routeName) ? SPLIT_TO_SIDEBAR[routeName] : undefined;
}

// RN's deep-link initial-state hint keys, per `getStateFromParams` in
// @react-navigation/core/src/useNavigationBuilder.tsx. Stripped only when `params.screen` is
// set or `params.state` contains nested routes, so legitimate user keys on non-hydrated routes survive.
const STALE_DEEP_LINK_PARAM_KEYS = new Set(['state', 'screen', 'params', 'path', 'initial']);

/** Removes the RN deep-link hint chain from `route.params`. */
function withSanitizedDeepLinkParams<R extends {params?: unknown}>(route: R, focusParams: unknown): R {
    const rParamsRecord =
        isRecord(route.params) && (typeof route.params.screen === 'string' || (isRecord(route.params.state) && Array.isArray(route.params.state.routes))) ? route.params : undefined;

    // RN stores nested deep-link instructions under params.screen/params.params or params.state.
    const looksLikeDeepLinkInitialState = !!rParamsRecord;

    // Remove only RN's hint keys; keep any real params that were stored next to them.
    const sanitizedExistingParams = rParamsRecord ? Object.fromEntries(Object.entries(rParamsRecord).filter(([key]) => !STALE_DEEP_LINK_PARAM_KEYS.has(key))) : undefined;
    const hasSanitizedExistingParams = !!sanitizedExistingParams && Object.keys(sanitizedExistingParams).length > 0;
    const fallbackParams = hasSanitizedExistingParams ? sanitizedExistingParams : undefined;

    // The new focused tab params win; otherwise keep the cleaned existing params.
    const nextParams = focusParams ?? fallbackParams;

    if (nextParams !== undefined) {
        return {...route, params: nextParams};
    }
    if (looksLikeDeepLinkInitialState) {
        // If params only contained stale RN hints, remove params entirely.
        const routeWithoutParams = {...route};
        delete (routeWithoutParams as {params?: unknown}).params;
        return routeWithoutParams;
    }
    return {...route};
}

/**
 * Stores the original TAB_NAVIGATOR route before a tab-switch pre-insertion
 * (handleReplaceFullscreenUnderRHP). Restored on cancel by handleRemoveFullscreenUnderRHP,
 * or cleared by clearPreInsertedOriginalTabRoute when navigation commits successfully.
 */
let preInsertedOriginalTabRoute: StackNavigationState<ParamListBase>['routes'][number] | undefined;

function getPreInsertedOriginalTabRoute(): StackNavigationState<ParamListBase>['routes'][number] | undefined {
    return preInsertedOriginalTabRoute;
}

function clearPreInsertedOriginalTabRoute() {
    preInsertedOriginalTabRoute = undefined;
}

type PreMountReplaceOutcome = {
    /** Key of the pre-mounted route that REPLACE_FULLSCREEN_UNDER_RHP was asked to reveal */
    routeKey: string;

    /** True when the pre-mounted screen became the destination, false when the destination was built fresh without it */
    isRevealed: boolean;
};

/** Pre-mount key of the last REPLACE_FULLSCREEN_UNDER_RHP and whether it was revealed. Undefined if the replace was rejected. */
let lastPreMountReplaceOutcome: PreMountReplaceOutcome | undefined;

function consumePreMountReplaceOutcome(): PreMountReplaceOutcome | undefined {
    const outcome = lastPreMountReplaceOutcome;
    lastPreMountReplaceOutcome = undefined;
    return outcome;
}

/** Shape of `action.payload.params` when pushing the root tab navigator with a nested tab route (`screen` + optional `params`). */
type TabNavigatorPushPayloadParams = {
    screen: string;
    params?: Record<string, unknown>;
};

type TabRouteForReplacement = NavigationState['routes'][number] | NavigationPartialRoute;
type TabStateForReplacement = Omit<NavigationState, 'routes' | 'stale'> & {routes: TabRouteForReplacement[]; stale?: true | false; preloadedRouteKeys?: string[]};
type StaleTabStateOverrides = {routes: TabRouteForReplacement[]; index: number; routeNames?: string[]};

function toStaleTabState(existingTabState: NavigationState | PartialState<NavigationState> | undefined, overrides: StaleTabStateOverrides): TabStateForReplacement {
    return {
        type: existingTabState?.type ?? 'tab',
        key: existingTabState?.key ?? '',
        stale: true as const,
        routeNames: overrides.routeNames ?? existingTabState?.routeNames ?? [...TAB_SCREENS],
        routes: overrides.routes,
        index: overrides.index,
        history: existingTabState?.history ?? [],
    };
}

/**
 * Returns the nested `{ screen, params }` when this push is `TAB_NAVIGATOR` with a nested screen. That combination is the case we patch below:
 * the stack route can carry `screen`/`params` as *initial* child navigation hints, which is not the same as having a
 * full `params.state` subtree computed up front.
 */
function getTabNavigatorPushParams(action: PushActionType): TabNavigatorPushPayloadParams | undefined {
    const pushParams = action.payload.params;
    if (action.payload.name !== NAVIGATORS.TAB_NAVIGATOR || !isRecord(pushParams) || typeof pushParams.screen !== 'string') {
        return undefined;
    }
    return {screen: pushParams.screen, params: isRecord(pushParams.params) ? pushParams.params : undefined};
}

/**
 * Returns stack state after rehydrating a `TAB_NAVIGATOR` push, with `params.state` holding the full tab subtree
 * (same shape as deep links). Without that, `useNavigationBuilder` runs a follow-up NAVIGATE after mount and
 * `fullHistory` gains a duplicate entry (e.g. Home).
 */
function getRehydratedTabNavigatorStateAfterPush(rehydratedState: StackNavigationState<ParamListBase>, tabPushParams: TabNavigatorPushPayloadParams): StackNavigationState<ParamListBase> {
    const rehydratedLastRoute = rehydratedState.routes.at(-1);

    if (rehydratedLastRoute?.name !== NAVIGATORS.TAB_NAVIGATOR) {
        return rehydratedState;
    }

    const {screen: screenName, params: nestedParams} = tabPushParams;
    const existingTabState = rehydratedLastRoute.state;
    const existingTabRoute = existingTabState?.routes?.find((r) => r.name === screenName);
    const tabParams = nestedParams ?? existingTabRoute?.params;

    const selectedTabRoute: NavigationPartialRoute = {
        name: screenName,
        ...(tabParams ? {params: tabParams} : {}),
        ...(isNavigationStateWithRoutes(existingTabRoute?.state) ? {state: existingTabRoute.state} : {}),
    };

    const tabNavigatorNestedState = buildTabNavigatorNestedState(selectedTabRoute);
    const paramsWithoutNestedTarget = Object.fromEntries(
        Object.entries(isRecord(rehydratedLastRoute.params) ? rehydratedLastRoute.params : {}).filter(([key]) => key !== 'screen' && key !== 'params'),
    ) as Record<string, unknown>;

    const updatedLastRoute = {
        ...rehydratedLastRoute,
        params: {
            ...paramsWithoutNestedTarget,
            state: tabNavigatorNestedState,
        },
    };

    return {
        ...rehydratedState,
        routes: [...rehydratedState.routes.slice(0, -1), updatedLastRoute],
    } as StackNavigationState<ParamListBase>;
}

/**
 * Returns the focused route index, falling back to the first route for partial states.
 */
function getFocusedRouteIndex(navState: NavigationState | PartialState<NavigationState> | undefined): number | undefined {
    if (!navState?.routes?.length) {
        return undefined;
    }

    // Partial states from linking should include `index`; fall back to the first route.
    return typeof navState.index === 'number' && navState.routes[navState.index] !== undefined ? navState.index : 0;
}

function isNavigationPartialRoute(route: unknown): route is NavigationPartialRoute {
    return typeof route === 'object' && route !== null && 'name' in route && typeof route.name === 'string';
}

function isRealizedNavigationState(state: unknown): state is NavigationState {
    return isRecord(state) && state.stale === false && typeof state.key === 'string' && Array.isArray(state.routes);
}

function hasReportParams(params: unknown): params is ReportsSplitNavigatorParamList[typeof SCREENS.REPORT] {
    return typeof params === 'object' && params !== null && 'reportID' in params && typeof params.reportID === 'string';
}

/**
 * Returns the focused child route from a navigator `state` (respects `index`).
 * Using `routes.at(-1)` is wrong for TabNavigator: tab order follows TAB_SCREENS, not selection.
 */
function getFocusedRouteFromNavigatorState(navState: NavigationState | PartialState<NavigationState> | undefined): NavigationPartialRoute | undefined {
    const focusedRouteIndex = getFocusedRouteIndex(navState);
    const focusedRoute = focusedRouteIndex === undefined ? undefined : navState?.routes[focusedRouteIndex];
    return isNavigationPartialRoute(focusedRoute) ? focusedRoute : undefined;
}

function getKeylessRoute<R extends {key?: string}>(route: R): Omit<R, 'key'> {
    const {key, ...routeWithoutKey} = route;
    return routeWithoutKey;
}

function areSameReportRoutes(firstRoute: NavigationPartialRoute | undefined, secondRoute: NavigationPartialRoute | undefined): boolean {
    if (firstRoute?.name !== SCREENS.REPORT || secondRoute?.name !== SCREENS.REPORT) {
        return false;
    }

    const firstReportID = hasReportParams(firstRoute.params) ? firstRoute.params.reportID : undefined;
    const secondReportID = hasReportParams(secondRoute.params) ? secondRoute.params.reportID : undefined;

    return typeof firstReportID === 'string' && firstReportID === secondReportID;
}

function getTargetTabRoute(
    existingTabRoute: TabRouteForReplacement | undefined,
    focusedTargetTab: NavigationPartialRoute,
    shouldPreserveFocusedReportsStack = false,
    shouldKeepExistingTabScreens = false,
): TabRouteForReplacement {
    // Prepend a back-target route beneath the incoming screen when the incoming state starts with a
    // different screen, so back navigation lands somewhere sensible: the existing sidebar/root route
    // (e.g. Inbox) for most tabs, or WORKSPACES_LIST for the workspace navigator. When the existing tab
    // doesn't have nested routes (e.g. cold-start through a deep link that opens straight into a modal),
    // fall back to the split navigator's default sidebar route so there is still something to pop back to.
    let mergedNestedState = focusedTargetTab.state;
    const existingNestedState = isNavigationStateWithRoutes(existingTabRoute?.state) ? existingTabRoute.state : undefined;
    const existingNestedRoutes = existingNestedState?.routes;
    const newNestedRoutes = focusedTargetTab.state?.routes;
    const existingFirstRoute = existingNestedRoutes?.at(0);
    const newFirstRoute = newNestedRoutes?.at(0);
    const focusedExistingRoute = getFocusedRouteFromNavigatorState(existingNestedState);
    const focusedExistingRouteIndex = getFocusedRouteIndex(existingNestedState);
    const defaultSidebarRouteName = getSidebarRouteName(existingTabRoute?.name ?? focusedTargetTab.name);

    // The route prepended beneath the incoming screen so back navigation has a target. For most tabs this is
    // the sidebar/root route; for WORKSPACE_NAVIGATOR it is WORKSPACES_LIST (a list screen, not a sidebar).
    let backTargetRoute: NavigationPartialRoute | undefined;
    if (focusedTargetTab.name === NAVIGATORS.WORKSPACE_NAVIGATOR) {
        // Always seed a FRESH (keyless) WORKSPACES_LIST so it mounts born-non-top, even when the
        // user backed into the list and it is the mounted, visible top. Reusing the existing list's key
        // makes react-native-screens reorder it top->non-top during the reveal and flash it (#90985). A
        // keyless route is never the active top, so there is no reorder to flash; it gets a fresh key on
        // rehydration. The list's params (e.g. backTo) are carried over so the back target survives.
        // The prepend below is a no-op when the incoming state already starts with WORKSPACES_LIST.
        const existingListParams = existingFirstRoute?.name === SCREENS.WORKSPACES_LIST ? existingFirstRoute.params : undefined;
        backTargetRoute = {name: SCREENS.WORKSPACES_LIST, ...(existingListParams ? {params: existingListParams} : {})};
    } else {
        backTargetRoute = existingFirstRoute ?? (defaultSidebarRouteName ? {name: defaultSidebarRouteName} : undefined);
    }

    const shouldPreserveReportsStack =
        shouldPreserveFocusedReportsStack &&
        existingTabRoute?.name === NAVIGATORS.REPORTS_SPLIT_NAVIGATOR &&
        focusedTargetTab.name === NAVIGATORS.REPORTS_SPLIT_NAVIGATOR &&
        focusedExistingRoute?.name === SCREENS.REPORT &&
        newFirstRoute?.name === SCREENS.REPORT &&
        focusedExistingRouteIndex !== undefined &&
        existingNestedRoutes !== undefined &&
        newNestedRoutes !== undefined;

    if (shouldPreserveReportsStack) {
        // Keep only history through the focused report. Anything above it is forward history.
        // The old focused report becomes non-top, so it must be keyless to avoid the
        // react-native-screens top-to-non-top flash (#90985).
        const routesThroughFocusedRoute = existingNestedRoutes.slice(0, focusedExistingRouteIndex + 1).map((route, index) => {
            return index === focusedExistingRouteIndex ? getKeylessRoute(route) : route;
        });

        // Preserve and dedupe independently. If the incoming report is already focused,
        // replace that last route with the incoming one instead of dropping the full stack.
        const routesBeforeIncoming = areSameReportRoutes(routesThroughFocusedRoute.at(-1), newFirstRoute) ? routesThroughFocusedRoute.slice(0, -1) : routesThroughFocusedRoute;
        const mergedRoutes = [...routesBeforeIncoming, ...newNestedRoutes];
        mergedNestedState = {...focusedTargetTab.state, routes: mergedRoutes, index: mergedRoutes.length - 1};
    } else if (backTargetRoute && newFirstRoute && backTargetRoute.name !== newFirstRoute.name) {
        const prependedRoutes = [backTargetRoute, ...(newNestedRoutes ?? [])];
        mergedNestedState = {...focusedTargetTab.state, routes: prependedRoutes, index: prependedRoutes.length - 1};
    }

    // Browser history entries made on the screens already in the tab need those routes for browser Back to walk through them
    const incomingRoutes = mergedNestedState?.routes;
    if (shouldKeepExistingTabScreens && incomingRoutes?.length && existingNestedRoutes?.length && existingFirstRoute?.name === newFirstRoute?.name) {
        // Drop the hidden pre-mount and screens the incoming state brings, keep pre-mounts revealed by earlier submits
        const incomingKeys = new Set(incomingRoutes.map((route) => route.key));
        const keptRoutes = existingNestedRoutes.filter((route) => !isLiveWideTabPreMountRouteKey(route.key) && !incomingKeys.has(route.key));
        const stackedRoutes = [...keptRoutes, ...incomingRoutes];
        mergedNestedState = {...mergedNestedState, routes: stackedRoutes, index: stackedRoutes.length - 1};
    }

    if (!existingTabRoute) {
        return {
            name: focusedTargetTab.name,
            ...(focusedTargetTab.params ? {params: focusedTargetTab.params} : {}),
            ...(mergedNestedState ? {state: mergedNestedState} : {}),
        };
    }

    // Strip any RN deep-link hint chain from `existingTabRoute.params`; otherwise RN would run a
    // follow-up NAVIGATE from it and override the `state` we splice below.
    const sanitizedRoute = withSanitizedDeepLinkParams(existingTabRoute, focusedTargetTab.params);
    return {
        ...sanitizedRoute,
        ...(mergedNestedState !== undefined ? {state: mergedNestedState} : {}),
    };
}

function getTabStateWithExistingFocusedTarget(existingTabState: NavigationState, focusedTargetTab: NavigationPartialRoute): TabStateForReplacement | undefined {
    const targetTabIndex = existingTabState.routes.findIndex((r) => r.name === focusedTargetTab.name);

    if (targetTabIndex < 0) {
        return undefined;
    }

    const platform = getPlatform();
    const isNativePlatform = platform === CONST.PLATFORM.IOS || platform === CONST.PLATFORM.ANDROID;
    // Browser history does not receive an entry for the preserved nested report, so applying
    // this on web would make browser Back skip that report while React Navigation keeps it.
    const shouldPreserveFocusedReportsStack = isNativePlatform && targetTabIndex === existingTabState.index;

    // Spend screens have no sidebar to duplicate. Skipped when Spend is focused, so submits made on Spend do not grow its stack
    const shouldKeepExistingTabScreens =
        !isNativePlatform && !getIsNarrowLayout() && focusedTargetTab.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR && targetTabIndex !== existingTabState.index;

    const updatedTabRoutes = existingTabState.routes.map((route, index) => {
        if (index !== targetTabIndex) {
            return route;
        }
        return getTargetTabRoute(route, focusedTargetTab, shouldPreserveFocusedReportsStack, shouldKeepExistingTabScreens);
    });
    return {...existingTabState, routes: updatedTabRoutes, index: targetTabIndex};
}

function getTabStateWithFocusedTarget(existingTabState: NavigationState | undefined, focusedTargetTab: NavigationPartialRoute): TabStateForReplacement | undefined {
    if (existingTabState?.routes?.length) {
        const tabStateWithExistingTarget = getTabStateWithExistingFocusedTarget(existingTabState, focusedTargetTab);
        if (tabStateWithExistingTarget) {
            return tabStateWithExistingTarget;
        }
    }

    return getTabStateWithFreshTarget(existingTabState, focusedTargetTab);
}

/** Builds the target tab with fresh keys, keeping the other tabs and tab history from `existingTabState`. */
function getTabStateWithFreshTarget(
    existingTabState: NavigationState | PartialState<NavigationState> | undefined,
    focusedTargetTab: NavigationPartialRoute,
): TabStateForReplacement | undefined {
    const completeTabState = buildTabNavigatorNestedState(focusedTargetTab);
    const completeTargetTabIndex = completeTabState.routes.findIndex((route) => route.name === focusedTargetTab.name);
    if (completeTargetTabIndex < 0) {
        return undefined;
    }

    const updatedTabRoutes = completeTabState.routes.map((route) => {
        if (route.name === focusedTargetTab.name) {
            return getTargetTabRoute(undefined, focusedTargetTab);
        }
        // Keys are kept on purpose: tab history references them, so fresh keys would drop it after the reveal.
        return existingTabState?.routes.find((r) => r.name === route.name) ?? route;
    });

    // Mark the reconstructed state as stale so TabRouter.getRehydratedState()
    // assigns route keys and rebuilds history from scratch. Without this, the
    // state would inherit stale: false from the existing realized state, and the
    // router would trust the keyless partial routes as-is.
    // Preserve history so valid existing tab entries still work after the reveal;
    // TabRouter filters entries whose route keys are no longer present.
    return toStaleTabState(existingTabState, {
        routeNames: [...TAB_SCREENS],
        routes: updatedTabRoutes,
        index: completeTargetTabIndex,
    });
}

function handlePushFullscreenAction(
    state: StackNavigationState<ParamListBase>,
    action: PushActionType,
    configOptions: RouterConfigOptions,
    stackRouter: Router<StackNavigationState<ParamListBase>, CommonActions.Action | StackActionType>,
): StackNavigationState<ParamListBase> | PartialState<StackNavigationState<ParamListBase>> | null {
    const pushParams = action.payload?.params;
    const targetScreen = isRecord(pushParams) && typeof pushParams.screen === 'string' ? pushParams.screen : undefined;
    const navigatorName = action.payload.name;

    const stateWithNavigator = stackRouter.getStateForAction(state, action, configOptions);

    if (!stateWithNavigator) {
        Log.hmmm(`[handlePushAction] ${navigatorName} has not been found in the navigation state.`);
        return null;
    }

    let resultState = stateWithNavigator;

    // Pushing TAB_NAVIGATOR with only { screen, params } makes useNavigationBuilder apply a follow-up
    // NAVIGATE after mount; with backBehavior="fullHistory" that appends an extra tab history entry.
    // getRehydratedTabNavigatorStateAfterPush sets params.state like deep links and avoids that.
    // Rehydrate only in this branch — other fullscreen pushes rely on addRootHistoryRouterExtension alone.
    const tabPushParams = getTabNavigatorPushParams(action);
    if (tabPushParams) {
        const rehydratedState = stackRouter.getRehydratedState(stateWithNavigator, configOptions);
        resultState = getRehydratedTabNavigatorStateAfterPush(rehydratedState, tabPushParams);
    }

    const lastFullScreenRoute = resultState.routes.at(-1);

    // Cross-tab TAB_NAVIGATOR pushes animate/allow swipe-back even though targetScreen names a tab.
    const isTabNavigatorPush = navigatorName === NAVIGATORS.TAB_NAVIGATOR;
    if (lastFullScreenRoute?.key && targetScreen && (isTabNavigatorPush || !SCREENS_WITH_NAVIGATION_TAB_BAR.has(targetScreen))) {
        screensWithEnteringAnimation.add(lastFullScreenRoute.key);
    }
    return resultState;
}

function handleReplaceReportsSplitNavigatorAction(
    state: StackNavigationState<ParamListBase>,
    action: ReplaceActionType,
    configOptions: RouterConfigOptions,
    stackRouter: Router<StackNavigationState<ParamListBase>, CommonActions.Action | StackActionType>,
) {
    const stateWithReportsSplitNavigator = stackRouter.getStateForAction(state, action, configOptions);

    if (!stateWithReportsSplitNavigator) {
        Log.hmmm('[handleReplaceReportsSplitNavigatorAction] ReportsSplitNavigator has not been found in the navigation state.');
        return null;
    }

    const lastReportsSplitNavigator = stateWithReportsSplitNavigator.routes.at(-1);

    // ReportScreen should always be opened with an animation when replacing the navigator
    if (lastReportsSplitNavigator?.key) {
        screensWithEnteringAnimation.add(lastReportsSplitNavigator.key);
    }

    return stateWithReportsSplitNavigator;
}

/**
 * Strips the key from the focused tab route and marks the tab state as stale so
 * the tab router rehydrates and assigns a fresh key. This forces React to unmount
 * and remount the focused split navigator with the pre-inserted screen already in
 * its initial layout - avoiding the push-transition flash that react-native-screens
 * would otherwise play when a new screen is added to an existing ScreenStack.
 * The original tab history is preserved so valid non-focused tab back entries survive
 * rehydration; TabRouter filters out any entry whose route key no longer exists.
 */
function markFocusedTabRouteForRemount(tabState: TabStateForReplacement, existingTabState: NavigationState): TabStateForReplacement {
    const focusedRoute = tabState.routes[tabState.index];
    if (!focusedRoute || !('key' in focusedRoute)) {
        return tabState;
    }

    const patchedRoutes = [...tabState.routes];
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React Navigation types a keyless route's nested state as partial only, but the focused tab route keeps its mounted (realized) nested state here; the tab router accepts that mix.
    patchedRoutes[tabState.index] = getKeylessRoute(focusedRoute) as TabRouteForReplacement;

    return toStaleTabState(existingTabState, {
        routes: patchedRoutes,
        index: tabState.index,
    });
}

/**
 * Adds the focused tab to the end of the tab history the way the tab router does when switching tabs (fullHistory).
 * A realized state is not rehydrated, so without this the history would still end on the tab the user came from.
 */
function withFocusedTabInHistory(tabState: TabStateForReplacement): TabStateForReplacement {
    const focusedRoute = tabState.routes[tabState.index];
    if (tabState.stale === true || !tabState.history || !focusedRoute || !('key' in focusedRoute) || typeof focusedRoute.key !== 'string') {
        return tabState;
    }
    const lastRouteEntry = tabState.history.findLast((entry) => isRecord(entry) && entry.type === 'route');
    if (isRecord(lastRouteEntry) && lastRouteEntry.key === focusedRoute.key) {
        return tabState;
    }
    return {...tabState, history: [...tabState.history, {type: 'route', key: focusedRoute.key, params: focusedRoute.params}]};
}

/**
 * Puts the wide pre-mounted destination screen in place of the freshly built one, so the reveal shows the mounted instance.
 * Everything else comes from the regular replace, so the stack, tab history and back navigation end up the same as without it.
 */
function withPreMountedDestination(builtTabState: TabStateForReplacement, existingTabState: NavigationState | undefined, preMountedRouteKey: string): TabStateForReplacement | undefined {
    const targetTabRoute = builtTabState.routes[builtTabState.index];
    const existingTargetTabRoute = existingTabState?.routes.find((route) => route.name === targetTabRoute?.name);
    const existingNestedState = isNavigationStateWithRoutes(existingTargetTabRoute?.state) ? existingTargetTabRoute.state : undefined;
    const preMountedRoute = existingNestedState?.routes.find((route) => route.key === preMountedRouteKey);
    const builtNestedState = isNavigationStateWithRoutes(targetTabRoute?.state) ? targetTabRoute.state : undefined;
    const builtDestination = builtNestedState?.routes.at(-1);
    if (!targetTabRoute || !preMountedRoute || !builtNestedState || builtDestination?.name !== preMountedRoute.name) {
        Log.hmmm('[Navigation] Wide pre-mount does not match the revealed destination, replacing without it', {preMountedRouteKey});
        return undefined;
    }

    // Native keeps the focused report's history, which holds the pre-mount under it, so that copy is dropped to keep keys unique.
    const backRoutes = builtNestedState.routes.slice(0, -1).filter((route) => !('key' in route) || route.key !== preMountedRouteKey);
    const nestedRoutes = [...backRoutes, {...builtDestination, key: preMountedRouteKey}];

    // When every screen of the built stack is already mounted, the mounted stack state is kept with only its routes changed.
    // A partial state would be rehydrated under a new key, which makes the navigator re-render all of its screens.
    const mountedNestedState = isRealizedNavigationState(existingTargetTabRoute?.state) ? existingTargetTabRoute.state : undefined;

    // Params still come from the built routes, so both branches reveal the destination the action asked for. A route whose
    // params already match is kept as is, because a new route object re-renders the revealed screen.
    const mountedRoutes = nestedRoutes.map((route) => {
        const existing = mountedNestedState?.routes.find((mountedRoute) => 'key' in route && mountedRoute.key === route.key);
        if (!existing) {
            return undefined;
        }
        return deepEqual(existing.params ?? {}, route.params ?? {}) ? existing : {...existing, params: route.params};
    });
    const routes = [...builtTabState.routes];
    if (mountedNestedState && mountedRoutes.every((route): route is NonNullable<typeof route> => !!route) && 'key' in targetTabRoute && typeof targetTabRoute.key === 'string') {
        // Route snapshots added by addPushParamsRouterExtension are rebuilt from the routes, the same as a rehydrated stack gets them.
        const history = mountedNestedState.history ? {history: mountedRoutes.map((route) => ({...route}))} : {};
        routes[builtTabState.index] = {...targetTabRoute, key: targetTabRoute.key, state: {...mountedNestedState, routes: mountedRoutes, index: mountedRoutes.length - 1, ...history}};
    } else {
        routes[builtTabState.index] = {...targetTabRoute, state: {...builtNestedState, routes: nestedRoutes, index: nestedRoutes.length - 1}};
    }
    return withoutFocusedTabPreload({...builtTabState, routes});
}

/** Removes an unrevealed pre-mount from the target tab's stack, in case the built state reused the stack that holds it. */
function withoutPreMountedRoute(tabState: TabStateForReplacement, preMountedRouteKey: string): TabStateForReplacement {
    const targetTabRoute = tabState.routes[tabState.index];
    const nestedState = isNavigationStateWithRoutes(targetTabRoute?.state) ? targetTabRoute.state : undefined;
    if (!targetTabRoute || !nestedState?.routes.some((route) => 'key' in route && route.key === preMountedRouteKey)) {
        return tabState;
    }
    const nestedRoutes = nestedState.routes.filter((route) => !('key' in route) || route.key !== preMountedRouteKey);
    const routes = [...tabState.routes];
    routes[tabState.index] = {...targetTabRoute, state: {...nestedState, routes: nestedRoutes, index: nestedRoutes.length - 1}};
    return {...tabState, routes};
}

/** The pre-mount kept a covered tab unfrozen. It is focused from here, so it no longer needs that. */
function withoutFocusedTabPreload(tabState: TabStateForReplacement): TabStateForReplacement {
    const {preloadedRouteKeys} = tabState;
    const focusedTabRoute = tabState.routes[tabState.index];
    const focusedTabRouteKey = focusedTabRoute && 'key' in focusedTabRoute ? focusedTabRoute.key : undefined;
    return {...tabState, ...(preloadedRouteKeys ? {preloadedRouteKeys: preloadedRouteKeys.filter((key) => key !== focusedTabRouteKey)} : {})};
}

/**
 * Handles the REPLACE_FULLSCREEN_UNDER_RHP action.
 *
 * Pre-inserts a destination screen underneath the currently open RHP so that dismissing
 * the modal reveals the target without an extra navigation step.
 *
 * When the target is a TAB_NAVIGATOR screen (Home, Search, etc.), we switch tabs within
 * the single existing TAB_NAVIGATOR instance instead of pushing a duplicate. The original
 * TAB_NAVIGATOR route is saved to `preInsertedOriginalTabRoute` so it can be fully
 * restored if the user cancels (see handleRemoveFullscreenUnderRHP).
 *
 * State transition for tab targets: [Tab(A), RHP] -> [Tab(B), RHP]
 * State transition for other fullscreen targets: [FS, RHP] -> [FS, FS', RHP]
 *
 * @see removePreInsertedFullscreenIfNeeded in helpers/preMountBuffer.ts — the caller that cleans up
 *      the pre-insertion when the user cancels.
 */

/**
 * Guards against a native swipe-back gesture popping the RHP before JS cleanup runs; web has no such
 * gesture. Only inserted when the caller opts in, since some callers dismiss synchronously with no
 * gesture involved and never clear the buffer afterward - inserting one there would leave it stuck on top.
 */
function buildPreMountBufferRoute(rhpRouteKey: string, shouldInsertPreMountBuffer: boolean | undefined): StackNavigationState<ParamListBase>['routes'][number] | undefined {
    if (!hasNativeSwipeBackGesture() || !shouldInsertPreMountBuffer) {
        return undefined;
    }
    return {name: SCREENS.PRE_MOUNT_BUFFER, key: `pre-mount-buffer-${rhpRouteKey}`};
}

function handleReplaceFullscreenUnderRHP(
    state: StackNavigationState<ParamListBase>,
    action: ReplaceFullscreenUnderRHPActionType,
    configOptions: RouterConfigOptions,
    stackRouter: Router<StackNavigationState<ParamListBase>, CommonActions.Action | StackActionType>,
) {
    const stateFromPath = getStateFromPath(action.payload.route);
    const targetRoute = stateFromPath?.routes.findLast((r) => isFullScreenName(r.name));
    if (!targetRoute) {
        return null;
    }

    // Only operates when a modal (e.g. RHP) sits on top of the stack.
    const rhpRoute = getModalRouteOnTop(state);
    if (!rhpRoute) {
        return null;
    }

    const routesWithoutRHP = state.routes.slice(0, -1);

    // When the target is a TAB_NAVIGATOR screen, switch tabs within the existing instance
    // rather than pushing a duplicate navigator.
    if (targetRoute.name === NAVIGATORS.TAB_NAVIGATOR) {
        const tabNavIndex = routesWithoutRHP.findLastIndex((r) => r.name === NAVIGATORS.TAB_NAVIGATOR);
        if (tabNavIndex < 0) {
            return null;
        }
        const existingTabRoute = routesWithoutRHP.at(tabNavIndex);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the code below also handles a tab state that is still partial (toStaleTabState fills the missing fields), but TabStateForReplacement and the 9 functions in this file that build it type only a mounted one.
        const existingTabState = existingTabRoute?.state as NavigationState | undefined;
        if (!existingTabRoute) {
            return null;
        }
        const focusedTargetTab = getFocusedRouteFromNavigatorState(targetRoute.state);
        if (!focusedTargetTab) {
            return null;
        }

        const builtTabState = getTabStateWithFocusedTarget(existingTabState, focusedTargetTab);
        if (!builtTabState) {
            return null;
        }
        const {preMountedRouteKey} = action.payload;
        const preMountedTabState = preMountedRouteKey ? withPreMountedDestination(builtTabState, existingTabState, preMountedRouteKey) : undefined;

        // Writing module state from the router is safe here: the dispatch is synchronous and a wide pre-mount keeps every
        // root route key, so beforeRemove cannot reject the state after the outcome is written.
        lastPreMountReplaceOutcome = preMountedRouteKey ? {routeKey: preMountedRouteKey, isRevealed: !!preMountedTabState} : undefined;
        // The target tab is focused now, so its preload mark (e.g. from the idle Reports tab preload) is dropped as a tab
        // switch would drop it. A screen in a still preloaded tab holds work that assumes the user is looking.
        let updatedTabState = preMountedTabState;
        if (!updatedTabState) {
            updatedTabState = withoutFocusedTabPreload(preMountedRouteKey ? withoutPreMountedRoute(builtTabState, preMountedRouteKey) : builtTabState);
        }

        // The remount guards against a push-transition flash on narrow layout (#90985). Wide renders split screens without a
        // push animation, so it keeps the key: a remount would drop a pre-mounted screen and re-render the whole tab.
        let tabStateForReplace = updatedTabState;
        if (!getIsNarrowLayout()) {
            tabStateForReplace = withFocusedTabInHistory(updatedTabState);
        } else if (existingTabState) {
            tabStateForReplace = markFocusedTabRouteForRemount(updatedTabState, existingTabState);
        }

        // Drop consumed deep-link hints before remounting, or React Navigation can replay the old target over the new state.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React Navigation has no type for a tab state that mixes the kept mounted tab routes with the keyless rebuilt one; getRehydratedState below accepts it.
        const updatedTabRoute = {...withSanitizedDeepLinkParams(existingTabRoute, undefined), state: tabStateForReplace} as StackNavigationState<ParamListBase>['routes'][number];
        // Save original route so handleRemoveFullscreenUnderRHP can fully restore it on cancel.
        // In the cold-start fallback the tab navigator has no nested state yet, so saving the raw
        // route would leave it stateless and the dismiss-restore path (removePreInsertedFullscreenIfNeeded)
        // couldn't derive a tab to jump back to, stranding the user on the pre-inserted tab. Synthesize
        // the default Home tab state in that case so the restore lands on the tab the user started on.
        preInsertedOriginalTabRoute = existingTabState?.routes?.length
            ? existingTabRoute
            : ({...existingTabRoute, state: buildTabNavigatorNestedState({name: TAB_SCREENS[0]})} as StackNavigationState<ParamListBase>['routes'][number]);
        // Add Buffer to the routes this call returns, rather than as a separate dispatch afterward. A
        // second dispatch would re-run state rehydration on top of the placeholder tab state built
        // above, permanently locking in that placeholder instead of letting it resolve normally.
        const bufferRouteForTab = buildPreMountBufferRoute(rhpRoute.key, action.payload.shouldInsertPreMountBuffer);
        const newRoutes = [...routesWithoutRHP];
        newRoutes[tabNavIndex] = updatedTabRoute;
        if (bufferRouteForTab) {
            newRoutes.push(bufferRouteForTab);
        }
        newRoutes.push(rhpRoute);
        return stackRouter.getRehydratedState({...state, routes: newRoutes, index: newRoutes.length - 1}, configOptions);
    }

    // For non-tab fullscreen targets: push the route underneath the RHP (existing behavior).
    const stateAfterPop = stackRouter.getStateForAction(state, StackActions.pop(), configOptions);
    if (!stateAfterPop) {
        return null;
    }

    let pushParams = targetRoute.params;
    const nestedRoute = getFocusedRouteFromNavigatorState(targetRoute.state);
    if (nestedRoute) {
        pushParams = {
            ...pushParams,
            screen: nestedRoute.name,
            params: nestedRoute.params,
        };
    }

    const rehydratedStateAfterPop = stackRouter.getRehydratedState(stateAfterPop, configOptions);
    const stateAfterPush = stackRouter.getStateForAction(rehydratedStateAfterPop, StackActions.push(targetRoute.name, pushParams), configOptions);
    if (!stateAfterPush) {
        return null;
    }

    const rehydratedStateAfterPush = stackRouter.getRehydratedState(stateAfterPush, configOptions);
    // Build Buffer into this same dispatch (same reasoning as the tab branch above).
    const bufferRouteForPush = buildPreMountBufferRoute(rhpRoute.key, action.payload.shouldInsertPreMountBuffer);
    const routesWithRHP = [...rehydratedStateAfterPush.routes];
    if (bufferRouteForPush) {
        routesWithRHP.push(bufferRouteForPush);
    }
    routesWithRHP.push(rhpRoute);

    return {
        ...rehydratedStateAfterPush,
        routes: routesWithRHP,
        index: routesWithRHP.length - 1,
    };
}

/**
 * Reverses handleReplaceFullscreenUnderRHP when the user cancels without submitting.
 *
 * For the tab-switch path (target was a TAB_NAVIGATOR screen): restores the original
 * TAB_NAVIGATOR route that was saved during pre-insertion, putting the user back on
 * the tab they were on before with all state intact.
 * State transition: [Tab(B), RHP] -> [Tab(A), RHP]
 *
 * For the push path (target was a non-tab fullscreen): removes the pre-inserted route.
 * State transition: [FS, FS', RHP] -> [FS, RHP]
 */
function handleRemoveFullscreenUnderRHP(
    state: StackNavigationState<ParamListBase>,
    action: RemoveFullscreenUnderRHPActionType,
    configOptions: RouterConfigOptions,
    stackRouter: Router<StackNavigationState<ParamListBase>, CommonActions.Action | StackActionType>,
) {
    const rhpRoute = state.routes.at(-1);
    if (!isPreMountBufferHostName(rhpRoute?.name)) {
        return null;
    }

    const routesWithoutRHP = state.routes.slice(0, -1).filter((r) => r.name !== SCREENS.PRE_MOUNT_BUFFER);

    // Tab-switch path: restore the original TAB_NAVIGATOR route saved during pre-insertion.
    if (preInsertedOriginalTabRoute) {
        // The pre-insert kept the tab route key, so match by key. Another TAB_NAVIGATOR may have been pushed since,
        // and writing the saved route over it would leave two routes with the same key.
        const savedKey = preInsertedOriginalTabRoute.key;
        const tabNavIndex = routesWithoutRHP.findIndex((r) => r.key === savedKey);
        if (tabNavIndex < 0) {
            preInsertedOriginalTabRoute = undefined;
            return null;
        }
        const originalRoute = preInsertedOriginalTabRoute;
        preInsertedOriginalTabRoute = undefined;
        const newRoutes = [...routesWithoutRHP.slice(0, tabNavIndex), originalRoute, ...routesWithoutRHP.slice(tabNavIndex + 1), rhpRoute];
        return stackRouter.getRehydratedState({...state, routes: newRoutes, index: newRoutes.length - 1}, configOptions);
    }

    // Push path: remove the pre-inserted fullscreen route (existing behavior).
    if (routesWithoutRHP.length < 2) {
        return null;
    }

    const preInsertedRoute = routesWithoutRHP.at(-1);
    if (!preInsertedRoute || !isFullScreenName(preInsertedRoute.name) || preInsertedRoute.name !== action.payload.expectedRouteName) {
        return null;
    }

    const routesWithoutPreInserted = routesWithoutRHP.slice(0, -1);
    const newRoutes = [...routesWithoutPreInserted, rhpRoute];
    return stackRouter.getRehydratedState({...state, routes: newRoutes, index: newRoutes.length - 1}, configOptions);
}

/**
 * Handles the DISMISS_MODAL action.
 * If the last route is a modal route, it has to be popped from the navigation stack.
 */
function handleDismissModalAction(
    state: StackNavigationState<ParamListBase>,
    configOptions: RouterConfigOptions,
    stackRouter: Router<StackNavigationState<ParamListBase>, CommonActions.Action | StackActionType>,
) {
    const lastRoute = state.routes.at(-1);
    const newAction = StackActions.pop();

    if (!lastRoute?.name || !MODAL_ROUTES_TO_DISMISS.has(lastRoute?.name)) {
        Log.hmmm('[Navigation] dismissModal failed because there is no modal stack to dismiss');
        return null;
    }

    return stackRouter.getStateForAction(state, newAction, configOptions);
}

/**
 * Handles opening a new modal navigator from an existing one.
 */
function handleNavigatingToModalFromModal(
    state: StackNavigationState<ParamListBase>,
    action: PushActionType,
    configOptions: RouterConfigOptions,
    stackRouter: Router<StackNavigationState<ParamListBase>, CommonActions.Action | StackActionType>,
) {
    const modifiedState = {...state, routes: state.routes.slice(0, -1), index: state.index !== 0 ? state.index - 1 : 0};
    return stackRouter.getStateForAction(modifiedState, action, configOptions);
}

function handleToggleSidePanelWithHistoryAction(state: StackNavigationState<ParamListBase>, action: ToggleSidePanelWithHistoryActionType) {
    // This shouldn't ever happen as the history should be always defined. It's for type safety.
    if (!state?.history) {
        return state;
    }

    // If it's set to true, we need to add the side panel history entry if it's not already there.
    if (action.payload.isVisible && state.history.at(-1) !== CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_SIDE_PANEL) {
        return {...state, history: [...state.history, CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_SIDE_PANEL]};
    }

    // If it's set to false, we need to remove the side panel history entry if it's there.
    if (!action.payload.isVisible) {
        return {...state, history: state.history.filter((entry) => entry !== CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_SIDE_PANEL)};
    }

    // Else, do not change history.
    return state;
}

/**
 * Push or pop the MFA modal navigator marker on the root history.
 *
 * Idempotent: appends only if the marker is not already on top; removes by filter so
 * multiple removals are safe. useLinking mirrors these history changes to synthetic
 * browser entries that share the underlying screen's URL, giving the overlay a
 * back-button target without exposing it through routing.
 */
function handleToggleMfaModalNavigatorWithHistoryAction(state: StackNavigationState<ParamListBase>, action: ToggleMfaModalNavigatorWithHistoryActionType) {
    if (!state?.history) {
        return state;
    }

    if (action.payload.isVisible && state.history.at(-1) !== CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_MFA_MODAL_NAVIGATOR) {
        return {...state, history: [...state.history, CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_MFA_MODAL_NAVIGATOR]};
    }

    if (!action.payload.isVisible) {
        return {...state, history: state.history.filter((entry) => entry !== CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_MFA_MODAL_NAVIGATOR)};
    }

    return state;
}

function handleToggleModalWithHistoryAction(state: StackNavigationState<ParamListBase>, action: ToggleModalWithHistoryActionType) {
    // This shouldn't ever happen as the history should be always defined. It's for type safety.
    if (!state?.history) {
        return state;
    }

    // Each modal instance owns a uniquely-tagged history entry so nested modals can be added/removed
    // independently (LIFO), unlike the singleton side-panel entry.
    const entry = `${CONST.NAVIGATION.CUSTOM_HISTORY_ENTRY_MODAL}:${action.payload.modalId}`;

    // On open, append this modal's back-guard entry. useLinking sees history grow by one and
    // pushes a browser history entry, so browser Back closes the modal.
    // Skip if already present (e.g. browser Forward restored the saved nav state before our dispatch ran).
    if (action.payload.isVisible) {
        if (state.history.includes(entry)) {
            return state;
        }
        return {...state, history: [...state.history, entry]};
    }

    // On close, remove only this modal's own entry (the last matching one). Filtering by exact
    // tag keeps sibling/nested modal entries intact.
    const indexToRemove = state.history.lastIndexOf(entry);
    if (indexToRemove === -1) {
        return state;
    }
    return {...state, history: [...state.history.slice(0, indexToRemove), ...state.history.slice(indexToRemove + 1)]};
}

type ResetPayloadState = {routes: Array<{key?: string; state?: unknown}>; index?: number; preloadedRouteKeys?: string[]};

function isResetPayloadState(state: unknown): state is ResetPayloadState {
    return isRecord(state) && Array.isArray(state.routes);
}

/** Drops stale wide pre-mounts from a (nested) state, returning the same object when there is none. */
function removeStalePreMountsFromState<S extends ResetPayloadState>(state: S, rootRouteKeys: string[]): S {
    let hasChangedNestedState = false;
    const routes = state.routes.map((route) => {
        if (!isResetPayloadState(route.state)) {
            return route;
        }
        const nestedState = removeStalePreMountsFromState(route.state, rootRouteKeys);
        if (nestedState === route.state) {
            return route;
        }
        hasChangedNestedState = true;

        // A never-visited tab can hold only the pre-mount. Without a state, the navigator builds its initial route again.
        return {...route, state: nestedState.routes.length ? nestedState : undefined};
    });
    const hasStalePreload = !!state.preloadedRouteKeys?.some(isStaleWideTabPreMountPreloadedRouteKey);
    const preloads = hasStalePreload ? {preloadedRouteKeys: state.preloadedRouteKeys?.filter((key) => !isStaleWideTabPreMountPreloadedRouteKey(key))} : {};
    const staleFlags = routes.map((route, routeIndex) => isStaleWideTabPreMountRouteKey(route.key, routes.at(routeIndex + 1)?.key, rootRouteKeys));
    if (!staleFlags.includes(true)) {
        return hasChangedNestedState || hasStalePreload ? {...state, routes, ...preloads} : state;
    }
    const keptRoutes = routes.filter((route, routeIndex) => !staleFlags.at(routeIndex));
    const focusedIndex = state.index ?? routes.length - 1;

    // A stale pre-mount on top of a covered stack was its focused route, so focus falls back to the route under it.
    const index = Math.max(0, Math.min(focusedIndex - staleFlags.slice(0, focusedIndex).filter(Boolean).length, keptRoutes.length - 1));
    return {...state, routes: keptRoutes, index, ...preloads};
}

/** Drops pre-mounts nobody owns from a RESET, e.g. restored by browser back/forward from a saved history entry. */
function removeStalePreMountsFromResetAction(action: RootStackNavigatorAction): RootStackNavigatorAction {
    if (action.type !== CONST.NAVIGATION.ACTION_TYPE.RESET || !action.payload || !isResetPayloadState(action.payload)) {
        return action;
    }
    const rootRouteKeys = action.payload.routes.flatMap((route) => (route.key ? [route.key] : []));
    const payload = removeStalePreMountsFromState(action.payload, rootRouteKeys);
    return payload === action.payload ? action : ({...action, payload} as RootStackNavigatorAction);
}

export {
    handleDismissModalAction,
    handleNavigatingToModalFromModal,
    handlePushFullscreenAction,
    handleReplaceFullscreenUnderRHP,
    handleRemoveFullscreenUnderRHP,
    removeStalePreMountsFromResetAction,
    handleReplaceReportsSplitNavigatorAction,
    screensWithEnteringAnimation,
    handleToggleSidePanelWithHistoryAction,
    handleToggleMfaModalNavigatorWithHistoryAction,
    handleToggleModalWithHistoryAction,
    getPreInsertedOriginalTabRoute,
    consumePreMountReplaceOutcome,
    clearPreInsertedOriginalTabRoute,
    MODAL_ROUTES_TO_DISMISS,
    getFocusedRouteFromNavigatorState,
    getTargetTabRoute,
    // Exported for unit-test access; not used outside of testing.
    getTabStateWithFreshTarget,
    withSanitizedDeepLinkParams,
    getTabStateWithFocusedTarget,
    markFocusedTabRouteForRemount,
};
