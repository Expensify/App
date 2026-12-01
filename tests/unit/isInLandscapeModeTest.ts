jest.mock('@libs/Browser', () => ({isMobile: () => true}));
jest.mock('@libs/isTablet', () => ({__esModule: true, default: () => false, TABLET_MIN_SCREEN_DIMENSION: 600}));

type Size = {width: number; height: number};

const isInLandscapeMode = jest.requireActual<{default: (windowWidth?: number, windowHeight?: number) => boolean}>('@libs/isInLandscapeMode/index.ts').default;

function setWindowSizes({outer, inner}: {outer: Size; inner: Size}) {
    Object.defineProperty(window, 'outerWidth', {configurable: true, value: outer.width});
    Object.defineProperty(window, 'outerHeight', {configurable: true, value: outer.height});
    Object.defineProperty(window, 'innerWidth', {configurable: true, value: inner.width});
    Object.defineProperty(window, 'innerHeight', {configurable: true, value: inner.height});
}

describe('isInLandscapeMode on web', () => {
    it('returns true for a phone in landscape', () => {
        // Given a phone held in landscape, whose viewport fits in the window
        setWindowSizes({outer: {width: 852, height: 393}, inner: {width: 852, height: 337}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(852);

        // Then the phone counts as being in landscape, because the width is its long side and it is not a tablet
        expect(result).toBe(true);
    });

    it('returns false for a phone in portrait', () => {
        // Given the cover panel of a foldable iPhone in portrait
        setWindowSizes({outer: {width: 466, height: 678}, inner: {width: 382, height: 580}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(382);

        // Then it is not landscape, because the width is the short side
        expect(result).toBe(false);
    });

    it('returns false for an unfolded foldable phone while Safari still reports the cover panel as the window', () => {
        // Given a foldable iPhone that was just unfolded in landscape: Safari still reports the cover panel as the window,
        // and the toolbars leave the viewport shorter than a tablet's short side, but the viewport is wider than that window
        setWindowSizes({outer: {width: 466, height: 678}, inner: {width: 951, height: 537}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(951);

        // Then it is not landscape, because a viewport that doesn't fit in the window means the phone is on the bigger panel.
        // Safari may never fire another event once it corrects the window size, so a wrong answer here would stay on screen
        expect(result).toBe(false);
    });

    it('returns false for an unfolded foldable phone once Safari reports the inner panel as the window', () => {
        // Given an unfolded foldable iPhone in landscape after Safari has corrected the window size
        setWindowSizes({outer: {width: 951, height: 669}, inner: {width: 951, height: 537}});

        // When the landscape check runs with the viewport width
        const result = isInLandscapeMode(951);

        // Then it is treated as a tablet, because the window's short side is a tablet's
        expect(result).toBe(false);
    });
});
