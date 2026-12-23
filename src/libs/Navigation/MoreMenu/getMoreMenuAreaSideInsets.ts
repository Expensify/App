import type {VerticalBarEdge} from '@expensify/nitro-utils';

import isVerticalBarOnLeft from './isVerticalBarOnLeft';

type MoreMenuAreaSideInsets = {
    left: number;
    right: number;
};

/**
 * How far the More menu's area keeps from the sides of the tab host. The area takes the taps around the card to close the
 * menu, so it ends where the bar begins: a vertical bar fills the safe area inset of its edge, and a tap on a tab there
 * reaches the bar, which closes the menu and opens the tab as the horizontal bar does.
 */
function getMoreMenuAreaSideInsets(verticalBarEdge: VerticalBarEdge, leftInset: number, rightInset: number): MoreMenuAreaSideInsets {
    return {
        left: isVerticalBarOnLeft(verticalBarEdge) ? leftInset : 0,
        right: verticalBarEdge === 'trailing' ? rightInset : 0,
    };
}

export default getMoreMenuAreaSideInsets;
