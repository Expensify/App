import ModalContext from '@components/Modal/ModalContext';
import {FullScreenActionsContext, FullScreenStateContext} from '@components/VideoPlayerContexts/FullScreenContextProvider';
import {applyFullScreenWindowLock, getLockedResponsiveLayoutResults} from '@components/VideoPlayerContexts/FullScreenContextProvider/applyFullScreenWindowLock';
import type {FullScreenActionsContextType, FullScreenStateContextType} from '@components/VideoPlayerContexts/FullScreenContextProvider/types';

import isInLandscapeModeUtil from '@libs/isInLandscapeMode';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';

import type {EventSubscription} from 'react-native';

import {NavigationContainerRefContext, NavigationContext} from '@react-navigation/native';
import {useContext, useSyncExternalStore} from 'react';
import {Dimensions} from 'react-native';

import type ResponsiveLayoutResult from './types';

type ResponsiveBreakpoints = Omit<ResponsiveLayoutResult, 'shouldUseNarrowLayout' | 'isInNarrowPaneModal'>;

let cachedSnapshot: ResponsiveBreakpoints | undefined;
let dimensionsSubscription: EventSubscription | undefined;
const listeners = new Set<() => void>();

function computeResponsiveBreakpoints(windowWidth: number, windowHeight: number, screenHeight: number): ResponsiveBreakpoints {
    const isInLandscapeMode = isInLandscapeModeUtil(windowWidth, windowHeight);

    // When the soft keyboard opens on mWeb, the window height changes. Use static screen height instead to get real screenHeight.
    const isExtraSmallScreenHeight = screenHeight <= variables.extraSmallMobileResponsiveHeightBreakpoint;
    const isSmallScreenWidth = windowWidth <= variables.mobileResponsiveWidthBreakpoint || isInLandscapeMode;
    const isMediumScreenWidth = windowWidth > variables.mobileResponsiveWidthBreakpoint && windowWidth <= variables.tabletResponsiveWidthBreakpoint && !isInLandscapeMode;
    const onboardingIsMediumOrLargerScreenWidth = !isInLandscapeMode && windowWidth > variables.mobileResponsiveWidthBreakpoint;
    const isLargeScreenWidth = windowWidth > variables.tabletResponsiveWidthBreakpoint;
    const isExtraLargeScreenWidth = windowWidth > variables.sidePanelResponsiveWidthBreakpoint;
    const isExtraSmallScreenWidth = windowWidth <= variables.extraSmallMobileResponsiveWidthBreakpoint;

    return {
        isInLandscapeMode,
        isExtraSmallScreenHeight,
        isSmallScreenWidth,
        isMediumScreenWidth,
        onboardingIsMediumOrLargerScreenWidth,
        isLargeScreenWidth,
        isExtraLargeScreenWidth,
        isExtraSmallScreenWidth,
    };
}

function areBreakpointsEqual(a: ResponsiveBreakpoints, b: ResponsiveBreakpoints): boolean {
    return (
        a.isInLandscapeMode === b.isInLandscapeMode &&
        a.isExtraSmallScreenHeight === b.isExtraSmallScreenHeight &&
        a.isSmallScreenWidth === b.isSmallScreenWidth &&
        a.isMediumScreenWidth === b.isMediumScreenWidth &&
        a.onboardingIsMediumOrLargerScreenWidth === b.onboardingIsMediumOrLargerScreenWidth &&
        a.isLargeScreenWidth === b.isLargeScreenWidth &&
        a.isExtraLargeScreenWidth === b.isExtraLargeScreenWidth &&
        a.isExtraSmallScreenWidth === b.isExtraSmallScreenWidth
    );
}

function getResponsiveBreakpointsSnapshot(): ResponsiveBreakpoints {
    const {width: windowWidth, height: windowHeight} = Dimensions.get('window');
    const {height: screenHeight} = Dimensions.get('screen');
    const next = computeResponsiveBreakpoints(windowWidth, windowHeight, screenHeight);

    if (cachedSnapshot && areBreakpointsEqual(cachedSnapshot, next)) {
        return cachedSnapshot;
    }

    cachedSnapshot = next;
    return cachedSnapshot;
}

function handleDimensionsChange() {
    const prev = cachedSnapshot;
    const next = getResponsiveBreakpointsSnapshot();
    if (next === prev) {
        return;
    }
    for (const listener of listeners) {
        listener();
    }
}

function subscribeToResponsiveBreakpoints(listener: () => void) {
    if (listeners.size === 0) {
        getResponsiveBreakpointsSnapshot();
        dimensionsSubscription = Dimensions.addEventListener('change', handleDimensionsChange);
    }
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
        if (listeners.size > 0) {
            return;
        }
        dimensionsSubscription?.remove();
        dimensionsSubscription = undefined;
    };
}

function resolveFullScreenBreakpoints(
    liveBreakpoints: ResponsiveBreakpoints,
    isFullScreen: boolean,
    fullScreenState: FullScreenStateContextType | null,
    fullScreenActions: FullScreenActionsContextType | null,
): ResponsiveBreakpoints {
    if (!fullScreenState) {
        return liveBreakpoints;
    }

    const lockedDimensions = fullScreenState.lockedWindowDimensionsRef.current;
    if (!lockedDimensions && !isFullScreen) {
        return liveBreakpoints;
    }

    const {width: windowWidth, height: windowHeight} = Dimensions.get('window');
    const {height: screenHeight} = Dimensions.get('screen');

    const lockedWindowDimensions = applyFullScreenWindowLock({
        windowDimensions: {windowWidth, windowHeight, responsiveLayoutResults: getLockedResponsiveLayoutResults(windowWidth, windowHeight, screenHeight)},
        liveWindowHeight: windowHeight,
        isFullScreen,
        lockedWindowDimensions: lockedDimensions,
        lockWindowDimensions: fullScreenActions?.lockWindowDimensions ?? (() => {}),
        unlockWindowDimensions: fullScreenActions?.unlockWindowDimensions ?? (() => {}),
    });

    // Once fullscreen has ended, the viewport is back to its normal size, so live breakpoints apply right away.
    if (!lockedWindowDimensions || !isFullScreen) {
        return liveBreakpoints;
    }

    return computeResponsiveBreakpoints(lockedWindowDimensions.windowWidth, lockedWindowDimensions.windowHeight, screenHeight);
}

/**
 * Hook to determine if we are on mobile devices or in the Modal Navigator. It also provides booleans for our breakpoints
 * Use "shouldUseNarrowLayout" for "on mobile or in RHP", "isSmallScreenWidth" for "on mobile", "isInNarrowPaneModal" for "in RHP".
 *
 * There are two kinds of modals in this app:
 *     1. Modal stack navigators from react-navigation
 *     2. Modal components that use react-native-reanimated
 *
 * This hook is designed to handle both. `shouldUseNarrowLayout` will return `true` if any of the following are true:
 *     1. The device screen width is narrow
 *     2. The consuming component is the child of a "right docked" react-native-reanimated component
 *     3. The consuming component is a screen in a modal stack navigator and not a child of a "non-right-docked" react-native-reanimated component.
 *
 * For more details on the various modal types we've defined for this app and implemented using react-native-reanimated, see `ModalType`.
 */
export default function useResponsiveLayout(): ResponsiveLayoutResult {
    // Subscribe to a single shared breakpoint store so consumers only re-render when a breakpoint boolean changes, not on every pixel resize.
    const liveBreakpoints = useSyncExternalStore(subscribeToResponsiveBreakpoints, getResponsiveBreakpointsSnapshot);
    const fullScreenState = useContext(FullScreenStateContext);
    const fullScreenActions = useContext(FullScreenActionsContext);
    const isFullScreen = fullScreenState?.isFullScreen ?? false;

    const {
        isInLandscapeMode,
        isExtraSmallScreenHeight,
        isSmallScreenWidth,
        isMediumScreenWidth,
        onboardingIsMediumOrLargerScreenWidth,
        isLargeScreenWidth,
        isExtraLargeScreenWidth,
        isExtraSmallScreenWidth,
    } = resolveFullScreenBreakpoints(liveBreakpoints, isFullScreen, fullScreenState, fullScreenActions);

    // Note: activeModalType refers to our react-native-reanimated component wrapper, not react-navigation's modal stack navigators.
    // This means it will only be defined if the component calling this hook is a child of a modal component. See BaseModal for the provider.
    const {activeModalType} = useContext(ModalContext);

    // We are using these contexts directly instead of useNavigation/useNavigationState, because those will throw an error if used outside a navigator.
    // This hook can be used within or outside a navigator, so using useNavigationState does not work.
    // Furthermore, wrapping useNavigationState in a try/catch does not work either, because that breaks the rules of hooks.
    // Note that these three lines are copied closely from the internal implementation of useNavigation: https://github.com/react-navigation/react-navigation/blob/52a3234b7aaf4d4fcc9c0155f44f3ea2233f0f40/packages/core/src/useNavigation.tsx#L18-L28
    const navigationContainerRef = useContext(NavigationContainerRefContext);
    const navigator = useContext(NavigationContext);
    const currentNavigator = navigator ?? navigationContainerRef;

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React Navigation types getParent's navigator ID parameter as undefined on the generic context navigator even though string IDs work at runtime
    const isDisplayedInNarrowModalNavigator = !!currentNavigator?.getParent?.(NAVIGATORS.RIGHT_MODAL_NAVIGATOR as unknown as undefined);

    // The component calling this hook is in a "narrow pane modal" if:
    const isInNarrowPaneModal =
        // it's a child of the right-docked modal
        activeModalType === CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED ||
        // or there's a "right modal navigator" or "left modal navigator" on the top of the root navigation stack
        // and the component calling this hook is not the child of another modal type, such as a confirm modal
        (isDisplayedInNarrowModalNavigator && !activeModalType);

    const shouldUseNarrowLayout = isSmallScreenWidth || isInNarrowPaneModal;

    return {
        shouldUseNarrowLayout,
        isSmallScreenWidth,
        isInNarrowPaneModal,
        isExtraSmallScreenHeight,
        isExtraSmallScreenWidth,
        isMediumScreenWidth,
        onboardingIsMediumOrLargerScreenWidth,
        isLargeScreenWidth,
        isExtraLargeScreenWidth,
        isInLandscapeMode,
    };
}
