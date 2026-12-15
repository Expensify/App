/**
 * Gives a screen the safe area insets UIKit gives its view, rather than the window's. On a foldable iPhone the vertical
 * bar only reaches the safe area of the screens: with the app in the left half of a split screen, the bar sits on the
 * left edge, where the window has no inset. Full-height modals keep the screen's side insets, so their own bar fits too.
 * A screen presented as a native modal, like onboarding, lies outside the navigation stack and gets no bar inset from
 * UIKit, so it takes the side insets of the stack's screens.
 */
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {EdgeInsets} from 'react-native-safe-area-context';

import React, {createContext, useContext, useState, useSyncExternalStore} from 'react';
// eslint-disable-next-line no-restricted-imports -- The screen's insets replace the window's for everything under it, so they go in the library's own context.
import {SafeAreaInsetsContext, SafeAreaListener} from 'react-native-safe-area-context';

import type WindowSafeAreaInsetsProps from './types';
import type {ScreenSafeAreaInsetsProps} from './types';

type ScreenAndWindowInsets = {
    /** The window's insets */
    window: EdgeInsets;

    /** The screen's insets, which a modal inside another modal can no longer read from the library's context */
    screen: EdgeInsets;
};

/**
 * The window's and the screen's insets, kept for the modals of a screen. Every screen of a stack inside a screen shares
 * the outer screen's insets, so only the outermost one, where this is still null, measures them.
 */
const ScreenAndWindowInsetsContext = createContext<ScreenAndWindowInsets | null>(null);

type SideInsets = Pick<EdgeInsets, 'left' | 'right'>;

/** The side insets UIKit gives the screens of the navigation stack, all of them the same, kept for the screens presented over them. */
let navigationStackSideInsets: SideInsets = {left: 0, right: 0};
const navigationStackSideInsetsListeners = new Set<() => void>();

function setNavigationStackSideInsets({left, right}: EdgeInsets) {
    if (navigationStackSideInsets.left === left && navigationStackSideInsets.right === right) {
        return;
    }
    navigationStackSideInsets = {left, right};
    for (const listener of navigationStackSideInsetsListeners) {
        listener();
    }
}

function subscribeToNavigationStackSideInsets(onChange: () => void) {
    navigationStackSideInsetsListeners.add(onChange);
    return () => {
        navigationStackSideInsetsListeners.delete(onChange);
    };
}

const getNavigationStackSideInsets = () => navigationStackSideInsets;

function isSameInsets(first: EdgeInsets | null, second: EdgeInsets) {
    return first?.top === second.top && first.right === second.right && first.bottom === second.bottom && first.left === second.left;
}

function ScreenSafeAreaInsets({children, isInNavigationStack = true}: ScreenSafeAreaInsetsProps) {
    const insetsOfOuterScreen = useContext(ScreenAndWindowInsetsContext);
    const windowInsets = useContext(SafeAreaInsetsContext);
    // Starts from the window's insets, so the first layout doesn't wait for the native view to report its own.
    const [screenInsets, setScreenInsets] = useState(windowInsets);

    if (insetsOfOuterScreen) {
        return children;
    }

    // A native bar that is shown moves the top inset of its screen down to where the bar ends, even a transparent bar of
    // no height. The only one the app shows holds the items of the vertical bar and takes no room from the screen, so
    // the top inset never goes past the window's. Otherwise a screen would start lower than a modal opened from it.
    const insets = screenInsets && windowInsets ? {...screenInsets, top: Math.min(screenInsets.top, windowInsets.top)} : screenInsets;
    const screenAndWindowInsets = windowInsets && insets ? {window: windowInsets, screen: insets} : null;

    return (
        <SafeAreaListener
            onChange={({insets: newInsets}) => {
                if (isInNavigationStack) {
                    setNavigationStackSideInsets(newInsets);
                }
                setScreenInsets((previousInsets) => (isSameInsets(previousInsets, newInsets) ? previousInsets : newInsets));
            }}
        >
            <ScreenAndWindowInsetsContext.Provider value={screenAndWindowInsets}>
                <SafeAreaInsetsContext.Provider value={insets}>{children}</SafeAreaInsetsContext.Provider>
            </ScreenAndWindowInsetsContext.Provider>
        </SafeAreaListener>
    );
}

/** Gives a modal opened from a screen the window's insets again, as the screen's include e.g. the vertical bar in Split View. */
function WindowSafeAreaInsets({children, shouldKeepScreenSideInsets = false}: WindowSafeAreaInsetsProps) {
    // Read from the screen, not the library's context, which a modal this one is opened from has set to the window's.
    const insetsOfScreen = useContext(ScreenAndWindowInsetsContext);

    if (!insetsOfScreen) {
        return children;
    }

    const {window: windowInsets, screen: screenInsets} = insetsOfScreen;
    const modalInsets = shouldKeepScreenSideInsets ? {...windowInsets, left: screenInsets.left, right: screenInsets.right} : windowInsets;
    return <SafeAreaInsetsContext.Provider value={modalInsets}>{children}</SafeAreaInsetsContext.Provider>;
}

/**
 * Gives a screen presented as a native modal over the whole window, like onboarding, the side insets of the stack's
 * screens under it, which cover the vertical bar in Split View, where the window and the modal have none. The modal then
 * leaves room for its own bar there, like the screens do. Only for a screen that draws that bar, so ModalScreenVerticalBar
 * adds it, not the screen.
 */
function NavigationStackSideSafeAreaInsets({children}: ChildrenProps) {
    const insets = useContext(SafeAreaInsetsContext);
    const navigationStackInsets = useSyncExternalStore(subscribeToNavigationStackSideInsets, getNavigationStackSideInsets, getNavigationStackSideInsets);

    if (!insets) {
        return children;
    }

    // The larger of the two: outside Split View the modal's own insets already leave room for the bar.
    const modalInsets = {...insets, left: Math.max(insets.left, navigationStackInsets.left), right: Math.max(insets.right, navigationStackInsets.right)};
    return <SafeAreaInsetsContext.Provider value={modalInsets}>{children}</SafeAreaInsetsContext.Provider>;
}

export default ScreenSafeAreaInsets;
export {WindowSafeAreaInsets, NavigationStackSideSafeAreaInsets};
