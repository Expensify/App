import {isMobile, isMobileWebKit} from '@libs/Browser';
import isTablet, {TABLET_MIN_SCREEN_DIMENSION} from '@libs/isTablet';

import {Dimensions} from 'react-native';

/** Fixed at load, so components gated on it are never remounted. Use isInLandscapeMode() for the current screen. */
const isMobilePhoneWeb = isMobile() && !isTablet();

type Size = {width: number; height: number};

function getViewportWidth(): number {
    return Dimensions.get('window').width;
}

function getSides({width, height}: Size): {shortSide: number; longSide: number} {
    return {shortSide: Math.min(width, height), longSide: Math.max(width, height)};
}

/** Returns the size of the browser window. Unlike the viewport, it doesn't shrink with the soft keyboard. */
function getWindowSize(): Size {
    return {width: window.outerWidth || window.screen.width, height: window.outerHeight || window.screen.height};
}

/**
 * Returns whether this is a foldable iPhone that is unfolded. WebKit reports the cover panel as the screen, in portrait,
 * whichever panel is in use, so the viewport is compared with it. Dimensions gives the viewport without Safari's Page Zoom.
 * The window is the last resort, because right after folding or unfolding WebKit still reports the previous panel as it.
 */
function isUnfoldedIPhone(): boolean {
    const viewport = Dimensions.get('window');
    const screen = getSides(window.screen);

    // Only the inner panel has a viewport bigger than the screen
    if (Math.min(viewport.width, viewport.height) > screen.shortSide || Math.max(viewport.width, viewport.height) > screen.longSide) {
        return true;
    }

    // A viewport that fits in the screen held the same way is on the cover panel, or on an iPhone that doesn't fold.
    // Older WebKit has no Screen Orientation API.
    const orientation = window.screen.orientation;
    if (orientation) {
        const isHeldInLandscape = orientation.type.startsWith('landscape');
        const screenWidth = isHeldInLandscape ? screen.longSide : screen.shortSide;
        const screenHeight = isHeldInLandscape ? screen.shortSide : screen.longSide;
        if (viewport.width <= screenWidth && viewport.height <= screenHeight) {
            return false;
        }
    }

    // Left over: a viewport too wide for the screen as held, yet not bigger than it. That is the inner panel with the soft
    // keyboard open. The keyboard doesn't shrink the window, so a tablet-sized window confirms it.
    return getSides(getWindowSize()).shortSide >= TABLET_MIN_SCREEN_DIMENSION;
}

/**
 * Returns whether the device is currently in landscape orientation. Returns false on tablets and non-mobile browsers.
 * Derived from the width instead of the Screen Orientation API (its `change` event lands in a different task than
 * `resize`, causing a flicker) and instead of the height (the soft keyboard shrinks height).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function isInLandscapeMode(windowWidth: number = getViewportWidth(), windowHeight?: number): boolean {
    if (!isMobilePhoneWeb) {
        return false;
    }

    // An unfolded phone is a tablet
    const isIOS = isMobileWebKit();
    if (isIOS && isUnfoldedIPhone()) {
        return false;
    }

    // Read on every call, because folding or unfolding changes the window. On iOS the screen is used instead, because it
    // is never out of date. On other platforms the window follows the panel in use and the app's own window in split screen.
    const {shortSide, longSide} = getSides(isIOS ? window.screen : getWindowSize());
    if (shortSide >= TABLET_MIN_SCREEN_DIMENSION) {
        return false;
    }

    const distanceToLongSide = Math.abs(windowWidth - longSide);
    const distanceToShortSide = Math.abs(windowWidth - shortSide);

    return distanceToLongSide < distanceToShortSide;
}

export default isInLandscapeMode;
export {isMobilePhoneWeb};
