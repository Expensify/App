import {isMobile, isMobileWebKit} from '@libs/Browser';
import isTablet, {TABLET_MIN_SCREEN_DIMENSION} from '@libs/isTablet';

import {Dimensions} from 'react-native';

/** Fixed at load, so components gated on it are never remounted. Use isInLandscapeMode() for the current screen. */
const isMobilePhoneWeb = isMobile() && !isTablet();

function getViewportWidth(): number {
    return Dimensions.get('window').width;
}

/**
 * Returns the sides of the browser window. Unlike the viewport, it doesn't shrink with the soft keyboard. Unlike
 * `window.screen`, it follows the active panel of a foldable phone and the app's own window in split screen.
 */
function getWindowSides(): {shortSide: number; longSide: number} {
    const width = window.outerWidth || window.screen.width;
    const height = window.outerHeight || window.screen.height;

    return {shortSide: Math.min(width, height), longSide: Math.max(width, height)};
}

/**
 * After a foldable iPhone is unfolded, WebKit can keep reporting the cover panel as the window and correct it later without
 * an event. A window always contains its viewport, so a viewport that doesn't fit means the phone is on the bigger panel.
 * Dimensions gives the viewport without Safari's Page Zoom, which makes `innerWidth` bigger than the window.
 */
function isWindowSizeOutOfDate(shortSide: number, longSide: number): boolean {
    // Only WebKit on iOS has been seen doing this
    if (!isMobileWebKit()) {
        return false;
    }

    const viewport = Dimensions.get('window');

    return Math.min(viewport.width, viewport.height) > shortSide || Math.max(viewport.width, viewport.height) > longSide;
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

    // Read on every call, because folding or unfolding changes the window. An unfolded phone is a tablet.
    const {shortSide, longSide} = getWindowSides();
    if (shortSide >= TABLET_MIN_SCREEN_DIMENSION) {
        return false;
    }

    if (isWindowSizeOutOfDate(shortSide, longSide)) {
        return false;
    }

    const distanceToLongSide = Math.abs(windowWidth - longSide);
    const distanceToShortSide = Math.abs(windowWidth - shortSide);

    return distanceToLongSide < distanceToShortSide;
}

export default isInLandscapeMode;
export {isMobilePhoneWeb};
