import getMatchingFullScreenRoute from '@libs/Navigation/helpers/getMatchingFullScreenRoute';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';
import {isFullScreenName} from '@libs/Navigation/helpers/isNavigatorName';
import normalizePath from '@libs/Navigation/helpers/normalizePath';
import {getTabState} from '@libs/Navigation/helpers/tabNavigatorUtils';
import {config as linkingConfig} from '@libs/Navigation/linkingConfig/config';
import {isRecord, shallowCompare} from '@libs/ObjectUtils';

import getMatchingNewRoute from '@navigation/helpers/getMatchingNewRoute';
import type {NavigationPartialRoute, NavigationRoute, RootNavigatorParamList, StackNavigationAction} from '@navigation/types';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationAction, NavigationContainerRef, NavigationState, PartialState} from '@react-navigation/native';

import {getActionFromState} from '@react-navigation/core';
import {CommonActions, findFocusedRoute} from '@react-navigation/native';

import type {LinkToOptions} from './types';

import setNavigationActionToMicrotaskQueue from '../setNavigationActionToMicrotaskQueue';
import getMinimalAction, {isNamedActionPayload} from './getMinimalAction';

type FullScreenRoute = Omit<NavigationPartialRoute, 'state'> & Pick<NavigationRoute, 'state'>;

const defaultLinkToOptions = {
    forceReplace: false,
    shouldSkipInitialSplitNavigatorSidebar: false,
    skipMatchingFullScreenRoute: false,
} satisfies Pick<LinkToOptions, 'forceReplace' | 'shouldSkipInitialSplitNavigatorSidebar' | 'skipMatchingFullScreenRoute'>;

/** The split router reads this transient marker from the innermost screen params. */
function addSkipInitialSidebarParam(params: unknown): Record<string, unknown> {
    const navigationParams = isRecord(params) ? params : {};
    if (typeof navigationParams.screen === 'string' && (navigationParams.params === undefined || isRecord(navigationParams.params))) {
        return {...navigationParams, params: addSkipInitialSidebarParam(navigationParams.params)};
    }
    return {...navigationParams, shouldSkipInitialSidebar: true};
}

function addSkipInitialSidebarParamToAction(action: NavigationAction): NavigationAction {
    if (!isNamedActionPayload(action.payload)) {
        return action;
    }
    return {...action, payload: {...action.payload, params: addSkipInitialSidebarParam(action.payload.params)}};
}

/**
 * Leaf screen names that represent the root/landing view of each tab.
 * Used to distinguish plain tab switches from cross-tab deep navigations.
 */
const ROOT_TAB_SCREENS = new Set<string>([SCREENS.HOME, SCREENS.INBOX, SCREENS.SEARCH.ROOT, SCREENS.INSIGHTS, SCREENS.SETTINGS.ROOT, SCREENS.WORKSPACES_LIST]);

function areNamesAndParamsEqual(currentState: NavigationState, stateFromPath: PartialState<NavigationState>) {
    const currentFocusedRoute = findFocusedRoute(currentState);
    const targetFocusedRoute = findFocusedRoute(stateFromPath);

    const areNamesEqual = currentFocusedRoute?.name === targetFocusedRoute?.name;
    const areParamsEqual = shallowCompare(
        isRecord(currentFocusedRoute?.params) ? currentFocusedRoute.params : undefined,
        isRecord(targetFocusedRoute?.params) ? targetFocusedRoute.params : undefined,
    );

    return areNamesEqual && areParamsEqual;
}

function arePathAndBackToEqual(stateFromPath: PartialState<NavigationState>) {
    const focusedRouteFromPath = findFocusedRoute(stateFromPath);
    const params = focusedRouteFromPath?.params ?? {};

    if (!focusedRouteFromPath?.path || !('backTo' in params) || !params.backTo || typeof params.backTo !== 'string') {
        return false;
    }
    let cleanedPath = focusedRouteFromPath.path.replaceAll(/\?.*/g, '');
    let cleanedBackTo = params.backTo.replaceAll(/\?.*/g, '');
    cleanedPath = cleanedPath.endsWith('/') ? cleanedPath.slice(0, -1) : cleanedPath;
    cleanedBackTo = cleanedBackTo.endsWith('/') ? cleanedBackTo.slice(0, -1) : cleanedBackTo;

    return cleanedPath === cleanedBackTo;
}

function shouldCheckFullScreenRouteMatching(action: StackNavigationAction): action is StackNavigationAction & {type: 'PUSH'; payload: {name: typeof NAVIGATORS.RIGHT_MODAL_NAVIGATOR}} {
    return action?.type === 'PUSH' && action.payload.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
}

function isNavigatingToAttachmentScreen(focusedRouteName?: string) {
    return focusedRouteName === SCREENS.REPORT_ATTACHMENTS;
}

function getReportNavigationIDs(params: NavigationPartialRoute['params']) {
    return {
        reportID: params && 'reportID' in params ? params.reportID : undefined,
        reportActionID: params && 'reportActionID' in params ? params.reportActionID : undefined,
    };
}

function isNavigatingToReportWithSameReportID(currentRoute: NavigationPartialRoute, newRoute: NavigationPartialRoute) {
    if (currentRoute.name !== SCREENS.REPORT || newRoute.name !== SCREENS.REPORT) {
        return false;
    }

    const currentParams = getReportNavigationIDs(currentRoute.params);
    const newParams = getReportNavigationIDs(newRoute.params);

    return currentParams.reportID === newParams.reportID;
}

function isNavigatingToReportActionWithinSameReport(currentRoute: NavigationPartialRoute, newRoute: NavigationPartialRoute) {
    if (currentRoute.name !== SCREENS.REPORT || newRoute.name !== SCREENS.REPORT) {
        return false;
    }

    const currentParams = getReportNavigationIDs(currentRoute.params);
    const newParams = getReportNavigationIDs(newRoute.params);

    return currentParams.reportID === newParams.reportID && currentParams.reportActionID !== newParams.reportActionID;
}

/**
 * Returns true when both current and target states are within TabNavigator (tab switching).
 * In this case we must keep NAVIGATE (not PUSH) because tab navigators use jumpTo/navigate.
 */
function isSwitchingTabsWithinTabNavigator(currentState: NavigationState, stateFromPath: PartialState<NavigationState>) {
    const lastFullScreenRoute = currentState.routes.findLast((route) => isFullScreenName(route.name));
    const targetFullScreenRoute = stateFromPath.routes?.findLast((route) => isFullScreenName(route.name));

    return lastFullScreenRoute?.name === NAVIGATORS.TAB_NAVIGATOR && targetFullScreenRoute?.name === NAVIGATORS.TAB_NAVIGATOR;
}

/**
 * For TAB_NAVIGATOR routes, returns the focused (active) tab screen name.
 * For other routes, returns the last nested route name (original behavior).
 */
function getActiveScreenInRoute(route: FullScreenRoute): string | undefined {
    const tabState = getTabState(route);
    if (tabState) {
        const index = tabState.index ?? 0;
        return tabState.routes?.at(index)?.name;
    }
    return route.state?.routes?.at(-1)?.name;
}

function shouldChangeToMatchingFullScreen(newFocusedRoute: ReturnType<typeof findFocusedRoute>, matchingFullScreenRoute: FullScreenRoute, lastFullScreenRoute: FullScreenRoute) {
    if (matchingFullScreenRoute.name !== lastFullScreenRoute.name) {
        return true;
    }

    // When both are TAB_NAVIGATOR, compare the active tab inside rather than the last declared route.
    const lastActiveScreen = getActiveScreenInRoute(lastFullScreenRoute);
    const matchingActiveScreen = getActiveScreenInRoute(matchingFullScreenRoute);
    if (matchingFullScreenRoute.name === NAVIGATORS.TAB_NAVIGATOR && lastActiveScreen !== matchingActiveScreen) {
        return true;
    }

    return false;
}

/**
 * Preserves nested split state under `params.state`, where React Navigation expects it.
 * Omitting it rebuilds the workspace split without its policy-scoped route history.
 */
function getMatchingFullScreenRouteParams(matchingFullScreenRoute: FullScreenRoute): FullScreenRoute['params'] | {screen: string; params: FullScreenRoute['params'] | undefined} {
    const lastRoute = matchingFullScreenRoute.state?.routes?.at(-1);
    if (!lastRoute) {
        return matchingFullScreenRoute.params;
    }

    return {
        screen: lastRoute.name,
        params: lastRoute.state ? {...lastRoute.params, state: lastRoute.state} : lastRoute.params,
    };
}

export {isSwitchingTabsWithinTabNavigator, getActiveScreenInRoute, getMatchingFullScreenRouteParams, shouldChangeToMatchingFullScreen, isNavigatingToReportActionWithinSameReport};

export default function linkTo(navigation: NavigationContainerRef<RootNavigatorParamList> | null, path: Route, options?: LinkToOptions) {
    if (!navigation) {
        throw new Error("Couldn't find a navigation object. Is your component inside a screen in a navigator?");
    }

    const {forceReplace, shouldSkipInitialSplitNavigatorSidebar, skipMatchingFullScreenRoute} = {...defaultLinkToOptions, ...options};

    const normalizedPath = normalizePath(path);
    const normalizedPathAfterRedirection = getMatchingNewRoute(normalizedPath) ?? normalizedPath;

    // This is the state generated with the default getStateFromPath function.
    // It won't include the whole state that will be generated for this path but the focused route will be correct.
    // It is necessary because getActionFromState will generate RESET action for whole state generated with our custom getStateFromPath function.
    const stateFromPath = getStateFromPath(normalizedPathAfterRedirection);
    const currentState = navigation.getRootState();

    const focusedRouteFromPath = findFocusedRoute(stateFromPath);
    const currentFocusedRoute = findFocusedRoute(currentState);

    // For type safety. It shouldn't ever happen.
    if (!focusedRouteFromPath || !currentFocusedRoute) {
        return;
    }

    const action: StackNavigationAction = getActionFromState(stateFromPath, linkingConfig);

    // If there is no action, just reset the whole state.
    if (!action) {
        navigation.resetRoot(stateFromPath);
        return;
    }

    // We don't want to dispatch action to push/replace with exactly the same route that is already focused.
    if (areNamesAndParamsEqual(currentState, stateFromPath) || arePathAndBackToEqual(stateFromPath)) {
        return;
    }

    if (forceReplace) {
        action.type = CONST.NAVIGATION.ACTION_TYPE.REPLACE;
    }

    // Attachment screen - This is a special case. We want to navigate to it instead of push. If there is no screen on the stack, it will be pushed.
    // If not, it will be replaced. This way, navigating between one attachment screen and another won't be added to the browser history.
    // Report screen - Also a special case. If we are navigating to the report with same reportID we want to replace it (navigate will do that).
    // This covers the case when we open a specific message in report (reportActionID).
    else if (
        action.type === CONST.NAVIGATION.ACTION_TYPE.NAVIGATE &&
        !isNavigatingToAttachmentScreen(focusedRouteFromPath?.name) &&
        !isNavigatingToReportWithSameReportID(currentFocusedRoute, focusedRouteFromPath) &&
        !isSwitchingTabsWithinTabNavigator(currentState, stateFromPath)
    ) {
        // We want to PUSH by default to add entries to the browser history.
        action.type = CONST.NAVIGATION.ACTION_TYPE.PUSH;
    }

    // When we link to a report action in the current report, we want to push instead of replace so that back navigation
    // works naturally.
    else if (isNavigatingToReportActionWithinSameReport(currentFocusedRoute, focusedRouteFromPath)) {
        action.type = CONST.NAVIGATION.ACTION_TYPE.PUSH;
    }

    // When something other than TAB_NAVIGATOR is on top of the stack and we're navigating
    // to TAB_NAVIGATOR, PUSH a new instance above (e.g., above RHP).
    const currentTopRoute = currentState.routes[currentState.index];
    if (currentTopRoute?.name !== NAVIGATORS.TAB_NAVIGATOR && 'payload' in action && isNamedActionPayload(action.payload) && action.payload.name === NAVIGATORS.TAB_NAVIGATOR) {
        action.type = CONST.NAVIGATION.ACTION_TYPE.PUSH;
    }

    // Cross-tab navigation to a deep leaf (e.g. Settings → Concierge): PUSH a new TAB_NAVIGATOR so
    // swipe-back reveals the original tab. Skipped when the target is a tab root (plain tab switch).
    const targetTopRoute = stateFromPath.routes?.at(-1);
    const currentActiveScreen = currentTopRoute?.name === NAVIGATORS.TAB_NAVIGATOR ? getActiveScreenInRoute(currentTopRoute) : undefined;
    const targetActiveScreen = targetTopRoute?.name === NAVIGATORS.TAB_NAVIGATOR ? getActiveScreenInRoute(targetTopRoute) : undefined;
    const isTargetAtTabRoot = ROOT_TAB_SCREENS.has(focusedRouteFromPath?.name ?? '');
    if (currentActiveScreen && targetActiveScreen && currentActiveScreen !== targetActiveScreen && !isTargetAtTabRoot) {
        action.type = CONST.NAVIGATION.ACTION_TYPE.PUSH;
        navigation.dispatch(shouldSkipInitialSplitNavigatorSidebar ? addSkipInitialSidebarParamToAction(action) : action);
        return;
    }

    // If we deep link to a RHP page, we want to make sure we have the correct full screen route under the overlay.
    // Skip when current top is already RHP — the underlying tab is already in place, and the extra dispatch
    // would corrupt the navigation state. Issue: https://github.com/Expensify/App/issues/89006
    if (!skipMatchingFullScreenRoute && shouldCheckFullScreenRouteMatching(action) && currentState.routes[currentState.index]?.name !== NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
        const newFocusedRoute = findFocusedRoute(stateFromPath);
        if (newFocusedRoute) {
            // getMatchingFullScreenRoute returns a TAB_NAVIGATOR wrapper; unwrap it to get the
            // actual inner tab route (e.g. REPORTS_SPLIT_NAVIGATOR) at the correct index.
            const matchingTabNavigatorRoute = getMatchingFullScreenRoute(newFocusedRoute);
            const matchingTabState = matchingTabNavigatorRoute ? getTabState(matchingTabNavigatorRoute) : undefined;
            const matchingFullScreenRoute: FullScreenRoute | undefined = matchingTabState ? matchingTabState.routes?.at(matchingTabState.index ?? 0) : undefined;
            // Full-screen routes only exist inside TAB_NAVIGATOR, so look at the active tab directly.
            const tabRoute = currentState.routes.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR);
            const tabState = tabRoute ? getTabState(tabRoute) : undefined;
            const tabNavigatorStateKey = tabRoute?.state?.key;
            const lastFullScreenRoute: FullScreenRoute | undefined = tabState?.routes?.at(tabState.index ?? 0);
            if (matchingFullScreenRoute && lastFullScreenRoute && shouldChangeToMatchingFullScreen(newFocusedRoute, matchingFullScreenRoute, lastFullScreenRoute)) {
                const matchingFullScreenRouteInTabRootState = tabState?.routes?.find((route) => route.name === matchingFullScreenRoute.name);
                if (matchingFullScreenRouteInTabRootState && matchingFullScreenRouteInTabRootState.state === undefined) {
                    // If matchingFullScreenRoute state is uninitialized (has never been visited)
                    // Dispatch matchingFullScreenRoute as well so that its sidebarScreen route is added to the stack
                    const additionalAction: StackNavigationAction = {
                        type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                        payload: {
                            name: matchingFullScreenRoute.name,
                            params: {
                                ...(matchingFullScreenRoute.params ?? {}),
                                ...(matchingFullScreenRoute.state ? {state: matchingFullScreenRoute.state} : {}),
                            },
                        },
                        target: tabNavigatorStateKey,
                    };
                    navigation.dispatch(additionalAction);
                } else {
                    // Navigate within the existing TAB_NAVIGATOR (tab switch) rather than pushing a new one.
                    const additionalAction = CommonActions.navigate(NAVIGATORS.TAB_NAVIGATOR, {
                        screen: matchingFullScreenRoute.name,
                        params: getMatchingFullScreenRouteParams(matchingFullScreenRoute),
                    });
                    navigation.dispatch(additionalAction);
                }
            }
        }
    }

    const {action: resolvedAction, isFocusedRouteInDifferentScope, isFocusedNavigatorStateMissing} = getMinimalAction(action, navigation.getRootState());
    const resolvedActionName = isNamedActionPayload(resolvedAction.payload) ? resolvedAction.payload.name : undefined;

    // A focused split in another workspace or domain needs a sibling in the same stack.
    const shouldPushSiblingSplit = isFocusedRouteInDifferentScope && resolvedAction.type === CONST.NAVIGATION.ACTION_TYPE.NAVIGATE;
    const shouldPushTabNavigator = action.type === CONST.NAVIGATION.ACTION_TYPE.NAVIGATE && action.payload.name === NAVIGATORS.TAB_NAVIGATOR && !isFullScreenName(resolvedActionName);
    const minimalAction: NavigationAction = shouldPushSiblingSplit || shouldPushTabNavigator ? {...resolvedAction, type: CONST.NAVIGATION.ACTION_TYPE.PUSH} : resolvedAction;
    const dispatchMinimalAction = (actionToDispatch: NavigationAction) => {
        navigation.dispatch(shouldSkipInitialSplitNavigatorSidebar ? addSkipInitialSidebarParamToAction(actionToDispatch) : actionToDispatch);
    };

    // The focused navigator has not attached its nested state yet (e.g. a just-mounted
    // RightModalNavigator). Dispatching now would build a second top-level modal on top
    // of the one that already holds the screen, so wait one frame for the state to
    // attach and retry once with the fresh state. If the state is still missing on the
    // retry, dispatch exactly as today (no second deferral).
    if (isFocusedNavigatorStateMissing) {
        setNavigationActionToMicrotaskQueue(() => {
            const retry = getMinimalAction(action, navigation.getRootState());
            const retryActionName = isNamedActionPayload(retry.action.payload) ? retry.action.payload.name : undefined;
            const retryShouldPushSiblingSplit = retry.isFocusedRouteInDifferentScope && retry.action.type === CONST.NAVIGATION.ACTION_TYPE.NAVIGATE;
            const retryShouldPushTabNavigator =
                action.type === CONST.NAVIGATION.ACTION_TYPE.NAVIGATE && action.payload.name === NAVIGATORS.TAB_NAVIGATOR && !isFullScreenName(retryActionName);
            const retryMinimalAction: NavigationAction =
                retryShouldPushSiblingSplit || retryShouldPushTabNavigator ? {...retry.action, type: CONST.NAVIGATION.ACTION_TYPE.PUSH} : retry.action;
            dispatchMinimalAction(retryMinimalAction);
        });
        return;
    }
    dispatchMinimalAction(minimalAction);
}
