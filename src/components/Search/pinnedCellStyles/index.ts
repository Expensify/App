/** Styles for pinned rows. Read only while pins hold, which never happens on native. */
import {toDimensionValue, toViewStyle} from '@libs/WebOnlyStyleUtils';

import type {ViewStyle} from 'react-native';

import {PINNED_LINE_WIDTH_VARIABLE} from './pinnedScrollVariables';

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

export {getPinnedGroupFlexStyle, getPinnedLineStyle};
