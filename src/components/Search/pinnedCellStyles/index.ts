/** Styles for pinned rows. Read only while pins hold, which never happens on native. */
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import variables from '@styles/variables';

import type {ViewStyle} from 'react-native';

import {PINNED_LINE_WIDTH_VARIABLE} from './pinnedScrollVariables';

/**
 * Room the group keeps after its last column, a full gap. Its border then sits as far from the last pinned column's content as the
 * checkbox sits from the first column, and the row's gap after it keeps the next column just as far away.
 */
const PINNED_GROUP_TRAILING_INSET = variables.searchTableColumnGap;

/**
 * Covers the row padding before the group and keeps a gap after it. The negative margin hands the padding back to the row. The
 * trailing gap is the group's own, so the columns after it move right by it, and the table's width counts it while pins hold.
 *
 * @param edgeInset Row or header padding before the group.
 */
function getPinnedGroupEdgeStyle(edgeInset: number): ViewStyle {
    return {marginLeft: -edgeInset, paddingLeft: edgeInset, paddingRight: PINNED_GROUP_TRAILING_INSET};
}

/**
 * Sticks the error line after the row padding and ends it at the group's edge. It keeps the group's trailing gap inside, so a cut
 * line's ellipsis stays as far from the border as the last pinned column's content does.
 *
 * @param rowPaddingHorizontal Row padding, included in the group width.
 */
function getPinnedLineStyle(rowPaddingHorizontal: number): ViewStyle {
    return toViewStyle({
        position: 'sticky',
        left: rowPaddingHorizontal,
        width: `calc(var(${PINNED_LINE_WIDTH_VARIABLE}) - ${rowPaddingHorizontal}px)`,
        paddingRight: PINNED_GROUP_TRAILING_INSET,
    });
}

/**
 * Sizes the group from its columns' summed bases and growth. An `auto` basis would size it by content, so rows would mismatch the header.
 *
 * @param basisParts Paddings, checkbox, gaps and column bases, as px numbers or CSS lengths.
 */
function getPinnedGroupFlexStyle(basisParts: Array<number | string>, flexGrow: number, canShrink: boolean): ViewStyle {
    const basis = basisParts.map((part) => (typeof part === 'number' ? `${part}px` : part)).join(' + ');
    return toViewStyle({flexGrow, flexShrink: canShrink ? 1 : 0, flexBasis: `calc(${basis})`});
}

export {PINNED_GROUP_TRAILING_INSET, getPinnedGroupEdgeStyle, getPinnedGroupFlexStyle, getPinnedLineStyle};
