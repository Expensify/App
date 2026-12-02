/** `position: sticky` holds the group and error lines in the same frame as the scroll. */
import {toDimensionValue, toViewStyle} from '@libs/WebOnlyStyleUtils';

import type {ViewStyle} from 'react-native';

import {PINNED_LINE_WIDTH_VARIABLE, PINNED_START_EDGE_OPACITY_VARIABLE} from './pinnedScrollVariables';

/** Above the row's other cells. Every View has `z-index: 0` on web, so it stays below the sticky header. */
const PINNED_GROUP_STYLE = toViewStyle({position: 'sticky', left: 0, zIndex: 1});

/**
 * Sticks the error line after the row padding and ends it at the group's edge.
 *
 * @param rowPaddingHorizontal Row padding, included in the group width.
 */
function getPinnedLineStyle(rowPaddingHorizontal: number): ViewStyle {
    return toViewStyle({position: 'sticky', left: rowPaddingHorizontal, maxWidth: `calc(var(${PINNED_LINE_WIDTH_VARIABLE}) - ${rowPaddingHorizontal}px)`});
}

/**
 * Sizes the group from its columns' summed bases and growth. An `auto` basis would size it by content, so rows would mismatch the header.
 *
 * @param basisParts Padding, checkbox, gaps and column bases, as px numbers or CSS lengths.
 */
function getPinnedGroupFlexStyle(basisParts: Array<number | string>, flexGrow: number, canShrink: boolean): ViewStyle {
    const basis = basisParts.map((part) => (typeof part === 'number' ? `${part}px` : part)).join(' + ');
    return {flexGrow, flexShrink: canShrink ? 1 : 0, flexBasis: toDimensionValue(`calc(${basis})`)};
}

/** Right divider, shown once columns pass beneath. */
function getPinnedDividerStyle(borderColor: string, shadow: string): React.CSSProperties {
    return {
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        borderRight: `1px solid ${borderColor}`,
        boxShadow: shadow,
        opacity: `var(${PINNED_START_EDGE_OPACITY_VARIABLE}, 0)`,
        // Shadow shows only on the right, over the scrolling columns.
        clipPath: 'inset(0 -100% 0 0)',
    };
}

export {PINNED_GROUP_STYLE, getPinnedDividerStyle, getPinnedGroupFlexStyle, getPinnedLineStyle};
