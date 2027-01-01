import type isInLandscapeModeType from '@libs/isInLandscapeMode';

import {Dimensions} from 'react-native';

const mockIsTablet = jest.fn<boolean, []>(() => false);

jest.mock('@libs/Browser', () => ({isMobile: () => true, isMobileWebKit: () => true}));
jest.mock('@libs/isTablet', () => ({
    __esModule: true,
    default: () => mockIsTablet(),
    TABLET_MIN_SCREEN_DIMENSION: 600,
}));

/**
 * Jest resolves `@libs/isInLandscapeMode` to the native file. It reads `isTablet()` once when it is loaded, so it is loaded
 * again for each kind of device.
 */
function loadIsInLandscapeMode(isTabletDevice: boolean): typeof isInLandscapeModeType {
    mockIsTablet.mockReturnValue(isTabletDevice);

    let isInLandscapeMode: typeof isInLandscapeModeType | undefined;
    jest.isolateModules(() => {
        isInLandscapeMode = jest.requireActual<{default: typeof isInLandscapeModeType}>('@libs/isInLandscapeMode').default;
    });

    if (!isInLandscapeMode) {
        throw new Error('Failed to load isInLandscapeMode');
    }
    return isInLandscapeMode;
}

describe('isInLandscapeMode on native', () => {
    it('follows the window orientation on a phone', () => {
        // Given a phone, whose window never gets as big as a tablet's
        const isInLandscapeMode = loadIsInLandscapeMode(false);

        // When the window is wider than it is tall
        // Then the phone is in landscape mode, because the window is too short for the regular layout
        expect(isInLandscapeMode(852, 393)).toBe(true);

        // When the window is taller than it is wide
        // Then the phone is not in landscape mode
        expect(isInLandscapeMode(393, 852)).toBe(false);
    });

    it('is never in landscape mode on a tablet', () => {
        // Given a device that reports itself as a tablet
        const isInLandscapeMode = loadIsInLandscapeMode(true);

        // When the window is wider than it is tall
        // Then it is not in landscape mode, because a tablet has room for the regular layout in any orientation
        expect(isInLandscapeMode(1133, 744)).toBe(false);
    });

    it('is not in landscape mode on an unfolded foldable phone', () => {
        // Given a foldable phone, which reports itself as a phone even when it is unfolded
        const isInLandscapeMode = loadIsInLandscapeMode(false);

        // When it is unfolded, so its window is wider than it is tall but as big as a tablet's
        // Then it is not in landscape mode, so that screens keep their regular layout instead of the one meant for a short window
        expect(isInLandscapeMode(951, 669)).toBe(false);
    });

    it('follows the window orientation again once a foldable phone is folded', () => {
        // Given a foldable phone that was unfolded the last time the orientation was read
        const isInLandscapeMode = loadIsInLandscapeMode(false);
        expect(isInLandscapeMode(951, 669)).toBe(false);

        // When it is folded and its cover screen is held sideways
        // Then it is in landscape mode, because the window is read on every call and is now as short as a phone's
        expect(isInLandscapeMode(678, 466)).toBe(true);
    });

    it('treats a window whose short side is exactly the tablet minimum as a tablet window', () => {
        // Given a phone
        const isInLandscapeMode = loadIsInLandscapeMode(false);

        // When the short side of its window is one point below the tablet minimum
        // Then it is still in landscape mode
        expect(isInLandscapeMode(900, 599)).toBe(true);

        // When the short side reaches the tablet minimum
        // Then it is not in landscape mode
        expect(isInLandscapeMode(900, 600)).toBe(false);
    });
});

type Size = {width: number; height: number};

type WindowSizes = {
    /** The window size the browser reports */
    outer: Size;

    /** The viewport size that Dimensions reports */
    viewport: Size;

    /** The screen size the browser reports. Safari gives it in portrait whichever way the phone is held. */
    screen: Size;

    /** The way the phone is held, as the Screen Orientation API reports it. Undefined for a browser without that API. */
    orientation: OrientationType | undefined;
};

/** A phone that doesn't fold */
const PHONE_SCREEN: Size = {width: 393, height: 852};

/** The cover panel of a foldable iPhone. Safari reports it as the screen whichever panel is in use. */
const COVER_PANEL: Size = {width: 466, height: 678};

function setWindowSizes({outer, viewport, screen, orientation}: WindowSizes) {
    Object.defineProperty(window, 'outerWidth', {configurable: true, value: outer.width});
    Object.defineProperty(window, 'outerHeight', {configurable: true, value: outer.height});
    Object.defineProperty(window.screen, 'width', {configurable: true, value: screen.width});
    Object.defineProperty(window.screen, 'height', {configurable: true, value: screen.height});
    Object.defineProperty(window.screen, 'orientation', {configurable: true, value: orientation ? {type: orientation} : undefined});
    jest.spyOn(Dimensions, 'get').mockReturnValue({...viewport, scale: 1, fontScale: 1});
}

describe('isInLandscapeMode on web', () => {
    const isInLandscapeMode = jest.requireActual<{default: (windowWidth?: number, windowHeight?: number) => boolean}>('@libs/isInLandscapeMode/index.web.ts').default;

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('returns true for a phone in landscape', () => {
        // Given a phone held in landscape, whose viewport fits in the window
        setWindowSizes({outer: {width: 852, height: 393}, viewport: {width: 852, height: 337}, screen: PHONE_SCREEN, orientation: 'landscape-primary'});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(852);

        // Then the phone counts as being in landscape, because the width is its long side and it is not a tablet
        expect(result).toBe(true);
    });

    it('returns false for a phone in portrait', () => {
        // Given the cover panel of a foldable iPhone in portrait
        setWindowSizes({outer: COVER_PANEL, viewport: {width: 382, height: 580}, screen: COVER_PANEL, orientation: 'portrait-primary'});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(382);

        // Then it is not landscape, because the width is the short side
        expect(result).toBe(false);
    });

    it('returns true for a phone in landscape in a browser without the Screen Orientation API', () => {
        // Given a phone held in landscape in a browser that can't tell which way the screen is turned
        setWindowSizes({outer: {width: 852, height: 393}, viewport: {width: 852, height: 337}, screen: PHONE_SCREEN, orientation: undefined});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(852);

        // Then it is landscape, because the viewport fits in the screen and the window isn't a tablet's
        expect(result).toBe(true);
    });

    it('returns false for an unfolded foldable phone while Safari still reports the cover panel as the window', () => {
        // Given a foldable iPhone that was just unfolded in landscape: Safari still reports the cover panel as the window,
        // and the toolbars leave the viewport shorter than a tablet's short side, but the viewport is wider than the screen
        setWindowSizes({outer: COVER_PANEL, viewport: {width: 951, height: 537}, screen: COVER_PANEL, orientation: 'landscape-primary'});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(951);

        // Then it is not landscape, because a viewport bigger than the screen means the phone is on the inner panel.
        // Safari may never fire another event once it corrects the window size, so a wrong answer here would stay on screen
        expect(result).toBe(false);
    });

    it('returns false for an unfolded foldable phone once Safari reports the inner panel as the window', () => {
        // Given an unfolded foldable iPhone in landscape after Safari has corrected the window size
        setWindowSizes({outer: {width: 951, height: 669}, viewport: {width: 951, height: 537}, screen: COVER_PANEL, orientation: 'landscape-primary'});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(951);

        // Then it is treated as a tablet, because the viewport is bigger than the screen
        expect(result).toBe(false);
    });

    it('returns true for a foldable phone folded in landscape while Safari still reports the inner panel as the window', () => {
        // Given a foldable iPhone that was just folded while held in landscape: the viewport is already the cover panel's, but
        // Safari still reports the inner panel as the window, and the viewport fits in it
        setWindowSizes({outer: {width: 951, height: 669}, viewport: {width: 678, height: 286}, screen: COVER_PANEL, orientation: 'landscape-primary'});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(678);

        // Then it is landscape, because a viewport that fits in the cover panel means the phone is folded, whatever the window
        // says. Safari may never fire another event once it corrects the window size, so treating the phone as a tablet here
        // would leave the portrait layout on screen
        expect(result).toBe(true);
    });

    it('returns false for an unfolded foldable phone with the soft keyboard open', () => {
        // Given an unfolded foldable iPhone turned so that the inner panel is in portrait, with the soft keyboard open: the
        // viewport is no longer than the cover panel, but it is wider than the cover panel held the same way
        setWindowSizes({outer: {width: 669, height: 951}, viewport: {width: 669, height: 450}, screen: COVER_PANEL, orientation: 'portrait-primary'});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(669);

        // Then it is not landscape, because the viewport doesn't fit in the cover panel in portrait, and the window, which the
        // keyboard doesn't shrink, has a tablet's short side
        expect(result).toBe(false);
    });

    it('returns true for a phone rotated to landscape while the orientation is still portrait', () => {
        // Given a phone that doesn't fold, just rotated to landscape, while the Screen Orientation API still reports portrait
        setWindowSizes({outer: {width: 852, height: 393}, viewport: {width: 852, height: 337}, screen: PHONE_SCREEN, orientation: 'portrait-primary'});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(852);

        // Then it is landscape, because the window isn't a tablet's, so the phone isn't taken for an unfolded one
        expect(result).toBe(true);
    });

    it('returns true for a zoomed-out window in landscape', () => {
        // Given a phone-sized window in landscape with Safari's Page Zoom at 85%: the viewport is bigger than the window in CSS
        // pixels, but Dimensions reports it scaled back to the window's pixels
        setWindowSizes({outer: {width: 852, height: 393}, viewport: {width: 852, height: 337}, screen: PHONE_SCREEN, orientation: 'landscape-primary'});
        Object.defineProperty(window, 'innerWidth', {configurable: true, value: 1002});
        Object.defineProperty(window, 'innerHeight', {configurable: true, value: 396});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(852);

        // Then it is still landscape, because zooming out doesn't make the viewport bigger than the screen
        expect(result).toBe(true);
    });
});
