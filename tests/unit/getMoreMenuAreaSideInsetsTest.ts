import getMoreMenuAreaSideInsets from '@libs/Navigation/MoreMenu/getMoreMenuAreaSideInsets';

const LEFT_INSET = 62;
const RIGHT_INSET = 20;

describe('getMoreMenuAreaSideInsets', () => {
    it('keeps the area out of the vertical bar on the leading edge only', () => {
        // Given a foldable iPhone whose tab bar is a column along the leading edge, which is the left one in the App
        // When the More menu lays out the area that closes it
        const insets = getMoreMenuAreaSideInsets('leading', LEFT_INSET, RIGHT_INSET);

        // Then the area ends where the column begins, so a tap on a tab reaches the bar, and the other side stays covered
        expect(insets).toEqual({left: LEFT_INSET, right: 0});
    });

    it('keeps the area out of the vertical bar on the trailing edge only', () => {
        // Given the column along the trailing edge
        // When the More menu lays out the area that closes it
        const insets = getMoreMenuAreaSideInsets('trailing', LEFT_INSET, RIGHT_INSET);

        // Then the area ends where the column begins on the right
        expect(insets).toEqual({left: 0, right: RIGHT_INSET});
    });

    it('spans the whole width while the bar runs along the bottom', () => {
        // Given a window with no vertical bar, where the bar is the horizontal one below the area
        // When the More menu lays out the area that closes it
        const insets = getMoreMenuAreaSideInsets('unspecified', LEFT_INSET, RIGHT_INSET);

        // Then the area takes taps across the whole width, as the bar is not beside it
        expect(insets).toEqual({left: 0, right: 0});
    });
});
