import isVerticalBarOnLeft from '@libs/Navigation/MoreMenu/isVerticalBarOnLeft';

describe('isVerticalBarOnLeft', () => {
    it('puts a vertical bar on the leading edge on the left', () => {
        // Given an unfolded iPhone Duo with the App on the left half of a split, where iOS lays the tab bar along the leading edge
        // When the More menu decides which corner its card grows out of
        const isOnLeft = isVerticalBarOnLeft('leading');

        // Then the bar is on the left, since the App is always laid out left to right, so the card grows out of More there
        expect(isOnLeft).toBe(true);
    });

    it('does not put a vertical bar on the trailing edge on the left', () => {
        // Given the App on the right half of a split, or full screen, where the tab bar runs along the trailing edge
        // When the More menu decides which corner its card grows out of
        const isOnLeft = isVerticalBarOnLeft('trailing');

        // Then the bar is on the right, so the card keeps growing out of its bottom right corner
        expect(isOnLeft).toBe(false);
    });

    it('does not put the bar on the left while it runs along the bottom', () => {
        // Given a window with no vertical bar, as on a regular iPhone or on Android, where More ends the bottom bar on the right
        // When the More menu decides which corner its card grows out of
        const isOnLeft = isVerticalBarOnLeft('unspecified');

        // Then the bar is not on the left, so the card grows out of its bottom right corner above More
        expect(isOnLeft).toBe(false);
    });
});
