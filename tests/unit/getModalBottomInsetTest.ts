import getModalBottomInset from '@libs/getModalBottomInset';

describe('getModalBottomInset', () => {
    it('returns the navigation bar height in HybridApp portrait', () => {
        // Given a HybridApp portrait modal inset by the status and navigation bars, while the keyboard height includes the navigation bar
        // When the inset is calculated
        const inset = getModalBottomInset({frameHeight: 914, windowHeight: 842, safeAreaPaddingTop: 24, safeAreaPaddingBottom: 48});

        // Then it is the navigation bar overlap, so the sheet doesn't lift by it twice
        expect(inset).toBe(48);
    });

    it('returns nothing in HybridApp landscape', () => {
        // Given a HybridApp landscape modal, where only the status bar insets the window
        // When the inset is calculated
        const inset = getModalBottomInset({frameHeight: 411, windowHeight: 387, safeAreaPaddingTop: 24, safeAreaPaddingBottom: 0});

        // Then nothing is taken off the keyboard height
        expect(inset).toBe(0);
    });

    it('returns nothing with edge-to-edge in portrait', () => {
        // Given a standalone edge-to-edge modal that covers the whole frame
        // When the inset is calculated
        const inset = getModalBottomInset({frameHeight: 914, windowHeight: 914, safeAreaPaddingTop: 24, safeAreaPaddingBottom: 48});

        // Then nothing is taken off the keyboard height
        expect(inset).toBe(0);
    });

    it('returns nothing in split screen', () => {
        // Given the app in the lower split-screen pane, where the frame and window heights match
        // When the inset is calculated
        const inset = getModalBottomInset({frameHeight: 464, windowHeight: 464, safeAreaPaddingTop: 0, safeAreaPaddingBottom: 48});

        // Then the window-relative keyboard height is used as is
        expect(inset).toBe(0);
    });
});
