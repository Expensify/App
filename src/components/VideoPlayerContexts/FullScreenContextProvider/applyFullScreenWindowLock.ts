/** Shared fullscreen window lock policy for useWindowDimensions and useResponsiveLayout, which both write the same lock. */
import {isMobile as isMobileBrowser} from '@libs/Browser';

import variables from '@styles/variables';

import type {FullScreenActionsContextType, LockedResponsiveLayoutResults, ResponsiveLayoutProperties} from './types';

/** Width-based breakpoints saved with the lock. useWindowDimensions and useResponsiveLayout both build them here, so the orientation check compares the same values. */
function getLockedResponsiveLayoutResults(windowWidth: number, windowHeight: number, screenHeight: number): LockedResponsiveLayoutResults {
    return {
        isSmallScreenWidth: windowWidth <= variables.mobileResponsiveWidthBreakpoint,
        // When the soft keyboard opens on mWeb, the window height changes. Use static screen height instead to get real screenHeight.
        isExtraSmallScreenHeight: screenHeight <= variables.extraSmallMobileResponsiveHeightBreakpoint,
        isExtraSmallScreenWidth: windowWidth <= variables.extraSmallMobileResponsiveWidthBreakpoint,
        isMediumScreenWidth: windowWidth > variables.mobileResponsiveWidthBreakpoint && windowWidth <= variables.tabletResponsiveWidthBreakpoint,
        isLargeScreenWidth: windowWidth > variables.tabletResponsiveWidthBreakpoint,
        isSmallScreen: Math.min(windowWidth, windowHeight) <= variables.mobileResponsiveWidthBreakpoint,
    };
}

type ApplyFullScreenWindowLockParams = Pick<FullScreenActionsContextType, 'lockWindowDimensions' | 'unlockWindowDimensions'> & {
    /** Dimensions saved when the lock is taken. */
    windowDimensions: ResponsiveLayoutProperties;

    /** Live window height used to detect a rotation. It differs from windowDimensions.windowHeight only while useWindowDimensions caches the viewport height. */
    liveWindowHeight: number;

    /** Whether a video is in fullscreen. */
    isFullScreen: boolean;

    /** The current lock, if any. */
    lockedWindowDimensions: ResponsiveLayoutProperties | null;
};

/**
 * Takes, keeps or releases the video fullscreen window lock. useWindowDimensions and useResponsiveLayout write the same lock, so both use this to decide when.
 * Returns the locked dimensions to render with, or null when the live dimensions apply. When fullscreen has ended, it releases the lock and returns the size that was locked.
 */
function applyFullScreenWindowLock({
    windowDimensions,
    liveWindowHeight,
    isFullScreen,
    lockedWindowDimensions,
    lockWindowDimensions,
    unlockWindowDimensions,
}: ApplyFullScreenWindowLockParams): ResponsiveLayoutProperties | null {
    if (!lockedWindowDimensions && !isFullScreen) {
        return null;
    }

    const {windowWidth, responsiveLayoutResults} = windowDimensions;

    // A rotation during fullscreen changes both window dimensions, so the lock is retaken with the rotated size.
    const didScreenChangeOrientation =
        isMobileBrowser() &&
        !!lockedWindowDimensions &&
        responsiveLayoutResults.isExtraSmallScreenWidth === lockedWindowDimensions.responsiveLayoutResults.isExtraSmallScreenHeight &&
        responsiveLayoutResults.isSmallScreenWidth === lockedWindowDimensions.responsiveLayoutResults.isSmallScreen &&
        responsiveLayoutResults.isMediumScreenWidth === lockedWindowDimensions.responsiveLayoutResults.isMediumScreenWidth &&
        responsiveLayoutResults.isLargeScreenWidth === lockedWindowDimensions.responsiveLayoutResults.isLargeScreenWidth &&
        lockedWindowDimensions.windowWidth !== windowWidth &&
        lockedWindowDimensions.windowHeight !== liveWindowHeight;

    // If video is in fullscreen mode, lock the window dimensions since they can change and cause the whole app to re-render
    if (!lockedWindowDimensions || didScreenChangeOrientation) {
        lockWindowDimensions(windowDimensions);
        return null;
    }

    // If video exits fullscreen mode, unlock the window dimensions
    if (!isFullScreen) {
        unlockWindowDimensions();
    }

    return lockedWindowDimensions;
}

export {applyFullScreenWindowLock, getLockedResponsiveLayoutResults};
