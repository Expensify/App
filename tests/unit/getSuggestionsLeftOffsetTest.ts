import getLeftOffset from '@components/AutoCompleteSuggestions/getSuggestionsLeftOffset';

const NO_INSETS = {top: 0, right: 0, bottom: 0, left: 0};
// The left inset a foldable iPhone gives a screen in the left half of a split screen, for its vertical bar.
const VERTICAL_BAR_INSETS = {...NO_INSETS, left: 84};
const BIG_SCREEN_LEFT_OFFSET = 500;
const MENU_WIDTH = 300;
const WINDOW_WIDTH = 900;

describe('getSuggestionsLeftOffset', () => {
    it('places the suggestions under the composer of a narrow screen with no left inset', () => {
        // Given a narrow screen with no left inset, so the screen starts at the window edge
        const composerX = 12;

        // When the left offset of the suggestions is computed from the composer's position in the window
        const leftOffset = getLeftOffset(composerX, NO_INSETS, BIG_SCREEN_LEFT_OFFSET, true, MENU_WIDTH, WINDOW_WIDTH, false);

        // Then the window position is already the position in the screen
        expect(leftOffset).toBe(composerX);
    });

    it('takes the left inset off for a narrow screen kept out of the vertical bar', () => {
        // Given a narrow screen kept out of the vertical bar, so both the screen and the composer start past the bar
        const composerX = VERTICAL_BAR_INSETS.left + 12;

        // When the left offset of the suggestions is computed from the composer's position in the window
        const leftOffset = getLeftOffset(composerX, VERTICAL_BAR_INSETS, BIG_SCREEN_LEFT_OFFSET, true, MENU_WIDTH, WINDOW_WIDTH, false);

        // Then the suggestions, placed inside the screen, line up with the composer instead of moving past it by the bar's width
        expect(leftOffset).toBe(12);
    });

    it('keeps the window position when it already leaves the left inset out', () => {
        // Given a composer position that is smaller than the inset, as some Android devices report it without the inset
        const composerX = 12;

        // When the left offset of the suggestions is computed in landscape
        const leftOffset = getLeftOffset(composerX, VERTICAL_BAR_INSETS, BIG_SCREEN_LEFT_OFFSET, true, MENU_WIDTH, WINDOW_WIDTH, true);

        // Then the position is kept, as taking the inset off would move the suggestions off screen
        expect(leftOffset).toBe(composerX);
    });

    it('uses the big screen offset on a wide layout', () => {
        // Given a wide layout, where the suggestions follow the cursor rather than spanning the composer
        const composerX = VERTICAL_BAR_INSETS.left + 12;

        // When the left offset of the suggestions is computed
        const leftOffset = getLeftOffset(composerX, VERTICAL_BAR_INSETS, BIG_SCREEN_LEFT_OFFSET, false, MENU_WIDTH, WINDOW_WIDTH, false);

        // Then the big screen offset is used unchanged
        expect(leftOffset).toBe(BIG_SCREEN_LEFT_OFFSET);
    });
});
