import {Dimensions} from 'react-native';

jest.mock('@libs/Browser', () => ({isMobile: () => true, isMobileWebKit: () => true}));
jest.mock('@libs/isTablet', () => ({__esModule: true, default: () => false, TABLET_MIN_SCREEN_DIMENSION: 600}));

type Size = {width: number; height: number};

const isInLandscapeMode = jest.requireActual<{default: (windowWidth?: number, windowHeight?: number) => boolean}>('@libs/isInLandscapeMode/index.ts').default;

/** Sets the window size the browser reports and the viewport size that Dimensions reports. */
function setWindowSizes({outer, viewport}: {outer: Size; viewport: Size}) {
    Object.defineProperty(window, 'outerWidth', {configurable: true, value: outer.width});
    Object.defineProperty(window, 'outerHeight', {configurable: true, value: outer.height});
    jest.spyOn(Dimensions, 'get').mockReturnValue({...viewport, scale: 1, fontScale: 1});
}

describe('isInLandscapeMode on web', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('returns true for a phone in landscape', () => {
        // Given a phone held in landscape, whose viewport fits in the window
        setWindowSizes({outer: {width: 852, height: 393}, viewport: {width: 852, height: 337}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(852);

        // Then the phone counts as being in landscape, because the width is its long side and it is not a tablet
        expect(result).toBe(true);
    });

    it('returns false for a phone in portrait', () => {
        // Given the cover panel of a foldable iPhone in portrait
        setWindowSizes({outer: {width: 466, height: 678}, viewport: {width: 382, height: 580}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(382);

        // Then it is not landscape, because the width is the short side
        expect(result).toBe(false);
    });

    it('returns false for an unfolded foldable phone while Safari still reports the cover panel as the window', () => {
        // Given a foldable iPhone that was just unfolded in landscape: Safari still reports the cover panel as the window,
        // and the toolbars leave the viewport shorter than a tablet's short side, but the viewport is wider than that window
        setWindowSizes({outer: {width: 466, height: 678}, viewport: {width: 951, height: 537}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(951);

        // Then it is not landscape, because a viewport that doesn't fit in the window means the phone is on the bigger panel.
        // Safari may never fire another event once it corrects the window size, so a wrong answer here would stay on screen
        expect(result).toBe(false);
    });

    it('returns false for an unfolded foldable phone once Safari reports the inner panel as the window', () => {
        // Given an unfolded foldable iPhone in landscape after Safari has corrected the window size
        setWindowSizes({outer: {width: 951, height: 669}, viewport: {width: 951, height: 537}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(951);

        // Then it is treated as a tablet, because the window's short side is a tablet's
        expect(result).toBe(false);
    });

    it('returns true for a zoomed-out window in landscape', () => {
        // Given a phone-sized window in landscape with Safari's Page Zoom at 85%: the viewport is bigger than the window in CSS
        // pixels, but Dimensions reports it scaled back to the window's pixels
        setWindowSizes({outer: {width: 852, height: 393}, viewport: {width: 852, height: 337}});
        Object.defineProperty(window, 'innerWidth', {configurable: true, value: 1002});
        Object.defineProperty(window, 'innerHeight', {configurable: true, value: 396});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(852);

        // Then it is still landscape, because zooming out doesn't make the window size out of date
        expect(result).toBe(true);
    });
});
