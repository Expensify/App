import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';

import {useCurrentReportIDActions} from '@hooks/useCurrentReportID';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';
import useTheme from '@hooks/useTheme';

import FS from '@libs/Fullstory';
import {buildPageViewedEvent, trackFullstoryEvent} from '@libs/Fullstory/utils';
import Log from '@libs/Log';
import {setupNavigationFocusReturn, teardownNavigationFocusReturn} from '@libs/NavigationFocusReturn';
import {getRouteFromLink} from '@libs/ReportUtils';
import {sanitizeUrlForLogging} from '@libs/sanitizeLogParams';
import shouldOpenLastVisitedPath from '@libs/shouldOpenLastVisitedPath';
import {getPathFromURL} from '@libs/Url';

import {updateLastVisitedPath} from '@userActions/App';
import {updateOnboardingLastVisitedPath} from '@userActions/Welcome';

import CONST from '@src/CONST';
import {endSpan, getSpan} from '@src/libs/telemetry/activeSpans';
import {recordScreen} from '@src/libs/telemetry/frameDrops/frameDropTimeline';
import {navigationIntegration} from '@src/libs/telemetry/integrations';
import useStartSpansOnRender from '@src/libs/telemetry/useStartSpansOnRender';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import type {NavigationState} from '@react-navigation/native';

import {findFocusedRoute, NavigationContainer} from '@react-navigation/native';
import {hasCompletedGuidedSetupFlowSelector} from '@selectors/Onboarding';
import * as Sentry from '@sentry/react-native';
import React, {useContext, useEffect, useRef, useState} from 'react';

import AppNavigator from './AppNavigator';
import {cleanPreservedNavigatorStates} from './AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import getNavigationBaseTheme from './getNavigationBaseTheme';
import createDynamicRoute from './helpers/dynamicRoutesUtils/createDynamicRoute';
import getActiveTabName from './helpers/getActiveTabName';
import getAdaptedStateFromPath from './helpers/getAdaptedStateFromPath';
import getPathFromState from './helpers/getPathFromState';
import getStateToResetAfterLogout from './helpers/getStateToResetAfterLogout';
import isJoinWorkspaceTaskPath, {isGuidedOnboardingPath, isOnboardingPath} from './helpers/isJoinWorkspaceTaskPath';
import {isSplitNavigatorName} from './helpers/isNavigatorName';
import {saveSettingsTabPathToSessionStorage, saveWorkspacesTabPathToSessionStorage} from './helpers/lastVisitedTabPathUtils';
import {linkingConfig} from './linkingConfig';
import Navigation, {navigationRef} from './Navigation';

type NavigationRootProps = {
    /** Whether the current user is logged in with an authToken */
    authenticated: boolean;

    /** Stores path of last visited page */
    lastVisitedPath: Route;

    initialUrl: string | null;

    /** Fired when react-navigation is ready */
    onReady: () => void;
};

let previousFullstoryPath: string | undefined;

function trackFullstoryPageView(state: NavigationState) {
    const currentPath = getPathFromState(state);
    const isTransitionRoute = currentPath.startsWith(`/${ROUTES.TRANSITION_BETWEEN_APPS}`);
    const focusedRouteName = findFocusedRoute(state)?.name;
    if (!focusedRouteName || isTransitionRoute) {
        return;
    }

    new FS.Page(focusedRouteName, {path: currentPath}).start();
    trackFullstoryEvent('Page_viewed', buildPageViewedEvent(focusedRouteName, currentPath, previousFullstoryPath));
    previousFullstoryPath = currentPath;
}

/**
 * Intercept navigation state changes and log it
 */
function parseAndLogRoute(state: NavigationState, authenticated: boolean) {
    if (!state) {
        return;
    }

    const currentPath = getPathFromState(state);

    const focusedRoute = findFocusedRoute(state);

    // Signed-out screens are never restored, and saving one would overwrite the page a forced re-auth returns to.
    if (authenticated && focusedRoute && !CONST.EXCLUDE_FROM_LAST_VISITED_PATH.includes(focusedRoute?.name)) {
        updateLastVisitedPath(currentPath);
        if (currentPath.startsWith(`/${ROUTES.ONBOARDING_ROOT.route}`)) {
            updateOnboardingLastVisitedPath(currentPath);
        }
    }

    // Don't log the route transitions from OldDot because they contain authTokens
    if (currentPath.includes('/transition')) {
        Log.info('Navigating from transition link from OldDot using short lived authToken');
    } else {
        Log.info('Navigating to route', false, {path: sanitizeUrlForLogging(currentPath)});
    }

    Navigation.setIsNavigationReady();

    const lastRoute = state.routes.at(-1);
    const activeTabName = getActiveTabName(lastRoute);

    // Skip saving when the focused route is the navigator itself (no nested screen yet), e.g. during
    // the intermediate state right after `TabActions.jumpTo(WORKSPACE_NAVIGATOR)` and before the
    // navigator mounts. The path collapses to `/` in that moment and would clobber the real path
    // that WorkspaceRouter.getInitialState needs to read.
    const isFocusedOnEmptyNavigator = focusedRoute?.name === activeTabName;
    if (!isFocusedOnEmptyNavigator) {
        if (activeTabName === NAVIGATORS.WORKSPACE_NAVIGATOR) {
            saveWorkspacesTabPathToSessionStorage(currentPath);
        } else if (activeTabName === NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR) {
            saveSettingsTabPathToSessionStorage(currentPath);
        }
    }

    trackFullstoryPageView(state);
}

/** Guided setup screens that useOnboardingFlowRouter reopens on its own. Test Drive and the join-workspace task screens are not among them. */
function isGuidedSetupPath(path: string) {
    return isOnboardingPath(path) && !isJoinWorkspaceTaskPath(path) && !path.replace(/^\//, '').startsWith(ROUTES.TEST_DRIVE_DEMO_ROOT);
}

let lastNewDotScreenName: string | undefined;

function setNewDotScreenContext() {
    const name = navigationRef.getCurrentRoute()?.name;
    if (name === lastNewDotScreenName) {
        return;
    }
    lastNewDotScreenName = name;
    Sentry.setContext(CONST.TELEMETRY.CONTEXT_NEWDOT_SCREEN, {name, timestamp: Date.now() / 1000});
}

function NavigationRoot({authenticated, lastVisitedPath, initialUrl, onReady}: NavigationRootProps) {
    useStartSpansOnRender([
        {
            spanId: CONST.TELEMETRY.SPAN_NAVIGATION_ROOT_READY,
            options: {
                name: CONST.TELEMETRY.SPAN_NAVIGATION_ROOT_READY,
                op: CONST.TELEMETRY.SPAN_NAVIGATION_ROOT_READY,
                parentSpan: getSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ROOT),
            },
        },
    ]);

    const firstRenderRef = useRef(true);
    const theme = useTheme();
    const {cleanStaleScrollOffsets} = useContext(ScrollOffsetContext);

    const {updateCurrentReportID} = useCurrentReportIDActions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    const [isOnboardingCompleted = true] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {
        selector: hasCompletedGuidedSetupFlowSelector,
    });
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();

    const previousAuthenticated = usePrevious(authenticated);

    const [initialState] = useState(() => {
        const path = initialUrl ? getPathFromURL(initialUrl) : null;
        const isOnboardingURL = !!path && isOnboardingPath(path) && !isJoinWorkspaceTaskPath(path);
        // An initial state skips OnboardingGuard, so copilot and supportal sessions are kept out of onboarding here too.
        // A signed-in user's cached onboarding NVP can be stale, so useOnboardingFlowRouter opens guided setup once fresh app data confirms it.
        if (((isOnboardingCompleted || shouldSuppressPromotionalUI) && isOnboardingURL) || (authenticated && !!path && isGuidedSetupPath(path))) {
            return getAdaptedStateFromPath(ROUTES.HOME);
        }

        // React Navigation would open onboarding straight from the URL, before the server says whether the user still needs it.
        // useOnboardingFlowRouter resumes the saved step from Home if they do.
        // getRouteFromLink is used because the path of a native link (new-expensify://onboarding/purpose) loses its first segment.
        if (authenticated && initialUrl && isGuidedOnboardingPath(getRouteFromLink(initialUrl))) {
            return getAdaptedStateFromPath(ROUTES.HOME);
        }

        if (path?.includes(DYNAMIC_ROUTES.MIGRATED_USER_WELCOME.path) && shouldOpenLastVisitedPath(lastVisitedPath) && isOnboardingCompleted && authenticated) {
            Navigation.isNavigationReady().then(() => {
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MIGRATED_USER_WELCOME.path, lastVisitedPath));
            });

            return getAdaptedStateFromPath(lastVisitedPath);
        }

        const isTransitioning = path?.includes(ROUTES.TRANSITION_BETWEEN_APPS);

        // If we have a transition URL, don't restore last visited path - let React Navigation handle it
        // This prevents reusing deep links after logout regardless of authentication status
        if (isTransitioning) {
            return undefined;
        }

        if (shouldOpenLastVisitedPath(lastVisitedPath) && authenticated && !isGuidedSetupPath(lastVisitedPath)) {
            // Only skip restoration if there's a specific deep link that's not the root
            // This allows restoration when app is killed and reopened without a deep link
            const isRootPath = !path || path === '' || path === '/';
            const isSpecificDeepLink = path && !isRootPath;

            // useOnboardingFlowRouter resumes onboarding from ONBOARDING_LAST_VISITED_PATH once it knows the user still needs it
            if (!isSpecificDeepLink && !isGuidedOnboardingPath(lastVisitedPath)) {
                Log.info('Restoring last visited path on app startup', false, {lastVisitedPath, initialUrl, path});
                return getAdaptedStateFromPath(lastVisitedPath);
            }
        }

        // Default behavior - let React Navigation handle the initial state
        return undefined;
    });

    // https://reactnavigation.org/docs/themes
    const defaultNavigationTheme = getNavigationBaseTheme(theme.colorScheme);
    const navigationTheme = {
        ...defaultNavigationTheme,
        colors: {
            ...defaultNavigationTheme.colors,
            /**
             * We want to have a stack with variable size of screens in RHP (wide layout).
             * The stack is the size of the biggest screen in RHP. Screens that should be smaller will reduce its size with margin.
             * The stack has to be this size because it has a container with overflow: hidden.
             * On wide layout, background: 'transparent' is used to make the bottom of the card stack transparent.
             * On narrow layout, we use theme.appBG to match the standard app background.
             */
            background: shouldUseNarrowLayout ? theme.appBG : 'transparent',
        },
    };

    useEffect(() => {
        if (firstRenderRef.current) {
            // we don't want to make the report back button go back to LHN if the user
            // started on the small screen so we don't set it on the first render
            // making it only work on consecutive changes of the screen size
            firstRenderRef.current = false;
            return;
        }

        // After resizing the screen from wide to narrow, if we have visited multiple central screens, we want to go back to the LHN screen, so we set shouldPopToSidebar to true.
        // Now when this value is true, Navigation.goBack with the option {shouldPopToTop: true} will remove all visited central screens in the given tab from the navigation stack and go back to the LHN.
        // More context here: https://github.com/Expensify/App/pull/59300
        if (!shouldUseNarrowLayout) {
            return;
        }

        const lastRoute = navigationRef?.getRootState()?.routes?.at(-1);

        // Sidebar is a separate screen only in SplitNavigators, so shouldPopToSidebar should only be set when the last route is a SplitNavigator.
        // When the last route is TAB_NAVIGATOR, check the active tab inside it.
        const effectiveName = lastRoute?.name === NAVIGATORS.TAB_NAVIGATOR ? getActiveTabName(lastRoute) : lastRoute?.name;
        if (!isSplitNavigatorName(effectiveName)) {
            return;
        }

        Navigation.setShouldPopToSidebar(true);
    }, [shouldUseNarrowLayout]);

    useEffect(() => {
        // After logout, reset the nav state so a logged-out user can't stay on a protected or
        // consumed route.
        const hasUserLoggedOut = !authenticated && !!previousAuthenticated;
        if (!hasUserLoggedOut) {
            return;
        }

        previousFullstoryPath = undefined;

        if (!navigationRef.isReady()) {
            return;
        }

        // Drop the previous session's navigation caches. Otherwise restoreTabNavigatorRoutes reattaches
        // the prior TAB_NAVIGATOR subtree to the public sign-in route (which shares that name).
        Navigation.clearSessionNavigationState();

        const stateToReset = getStateToResetAfterLogout(navigationRef.getRootState());
        if (!stateToReset) {
            return;
        }

        try {
            navigationRef.reset(stateToReset);
        } catch (error) {
            // A synthesized reset state can be rejected by RN; fall back to a known-valid
            // TAB_NAVIGATOR (PublicScreens maps "/" → SignInPage) instead of leaving a blank screen.
            Log.alert('[NavigationRoot] Post-logout navigation reset failed', {error: String(error)});
            Navigation.resetToAppRoot();
        }
    }, [authenticated, previousAuthenticated]);

    const handleStateChange = (state: NavigationState | undefined) => {
        if (!state) {
            return;
        }
        const currentRoute = navigationRef.getCurrentRoute();
        Sentry.addBreadcrumb({message: `[NAVIGATION] screen: ${currentRoute?.name}, params: ${JSON.stringify(currentRoute?.params ?? {})}`, category: 'navigation'});
        setNewDotScreenContext();
        recordScreen(currentRoute?.name);

        updateCurrentReportID(state);
        parseAndLogRoute(state, authenticated);

        // We want to clean saved scroll offsets for screens that aren't anymore in the state.
        cleanStaleScrollOffsets(state);
        cleanPreservedNavigatorStates(state);
    };

    const onReadyWithSentry = () => {
        endSpan(CONST.TELEMETRY.SPAN_NAVIGATION_ROOT_READY);
        endSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.NAVIGATION);
        onReady();
        navigationIntegration.registerNavigationContainer(navigationRef);
        trackFullstoryPageView(navigationRef.getRootState());
        setupNavigationFocusReturn();

        // React Navigation does not fire onStateChange for the initial state, so on a cold start that
        // restores directly into a report (via initialState) currentReportID would stay unset. Seed it
        // from the restored root state so the first report screen counts as current right away.
        updateCurrentReportID(navigationRef.getRootState());

        // Records the first screen, for the same reason.
        setNewDotScreenContext();
        recordScreen(navigationRef.getCurrentRoute()?.name);
    };

    // Re-establish on (re)mount — StrictMode's cleanup-then-remount otherwise leaves us listener-less; setup is idempotent.
    useEffect(() => {
        setupNavigationFocusReturn();
        return teardownNavigationFocusReturn;
    }, []);

    return (
        <NavigationContainer
            initialState={initialState}
            onStateChange={handleStateChange}
            onReady={onReadyWithSentry}
            theme={navigationTheme}
            ref={navigationRef}
            linking={linkingConfig}
            documentTitle={{
                enabled: false,
            }}
        >
            <AppNavigator authenticated={authenticated} />
        </NavigationContainer>
    );
}

export default NavigationRoot;
