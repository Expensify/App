import type {VerticalBarEdge} from '@expensify/nitro-utils';

/**
 * Whether the tab bar is a column along the left side of the window. The App is always laid out left to right, so the
 * leading edge is the left one. The value is compared as a literal because importing VERTICAL_BAR_EDGE loads native
 * modules that exist only on iOS, and the More menu also renders on Android.
 */
function isVerticalBarOnLeft(verticalBarEdge: VerticalBarEdge): boolean {
    return verticalBarEdge === 'leading';
}

export default isVerticalBarOnLeft;
