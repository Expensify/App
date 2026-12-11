/** Styles for pinned rows. Read only while pins hold, which never happens on native. */
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import type {ViewStyle} from 'react-native';

import {PINNED_END_LINE_WIDTH_VARIABLE, PINNED_LINE_WIDTH_VARIABLE} from './pinnedScrollVariables';

/**
 * Sticks the error line after the row padding and ends it at the group's edge.
 *
 * @param rowPaddingHorizontal Row padding, included in the group width.
 */
function getPinnedLineStyle(rowPaddingHorizontal: number): ViewStyle {
    return toViewStyle({position: 'sticky', left: rowPaddingHorizontal, width: `calc(var(${PINNED_LINE_WIDTH_VARIABLE}) - ${rowPaddingHorizontal}px)`});
}

/**
 * Holds an error line's end at the right edge, as wide as the right group, so the group's edge runs down past the cells. It ends the
 * line's row, so it rests at the row's end and sticks like the group.
 *
 * @param rowPaddingHorizontal Row padding after the line, which the group covers too.
 */
function getPinnedEndLineStyle(rowPaddingHorizontal: number): ViewStyle {
    return toViewStyle({
        position: 'sticky',
        right: 0,
        marginLeft: 'auto',
        marginRight: -rowPaddingHorizontal,
        alignSelf: 'stretch',
        flexShrink: 0,
        width: `var(${PINNED_END_LINE_WIDTH_VARIABLE})`,
    });
}

/**
 * Sizes the group from its columns' summed bases and growth. An `auto` basis would size it by content, so rows would mismatch the header.
 *
 * @param basisParts Padding, checkbox, gaps and column bases, as px numbers or CSS lengths.
 */
function getPinnedGroupFlexStyle(basisParts: Array<number | string>, flexGrow: number, canShrink: boolean): ViewStyle {
    const basis = basisParts.map((part) => (typeof part === 'number' ? `${part}px` : part)).join(' + ');
    return toViewStyle({flexGrow, flexShrink: canShrink ? 1 : 0, flexBasis: `calc(${basis})`});
}

export {getPinnedEndLineStyle, getPinnedGroupFlexStyle, getPinnedLineStyle};
