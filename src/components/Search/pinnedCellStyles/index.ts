/** Styles for pinned rows. Read only while pins hold, which never happens on native. */
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import variables from '@styles/variables';

import type {ViewStyle} from 'react-native';

import {PINNED_LINE_WIDTH_VARIABLE} from './pinnedScrollVariables';

/**
 * How far the group reaches into the gap after its last column. Its border then sits mid-gap, as far from the last pinned column's
 * content as from the next column's, instead of on a cell's edge where a thumbnail or a full-width label touches it.
 */
const PINNED_GROUP_TRAILING_INSET = variables.searchTableColumnGap / 2;

/**
 * Covers the row padding before the group and half the gap after it. The negative margins hand that room back to the row, so pinning
 * a column moves no cell.
 *
 * @param edgeInset Row or header padding before the group.
 */
function getPinnedGroupEdgeStyle(edgeInset: number): ViewStyle {
    return {marginLeft: -edgeInset, paddingLeft: edgeInset, marginRight: -PINNED_GROUP_TRAILING_INSET, paddingRight: PINNED_GROUP_TRAILING_INSET};
}

/**
 * Sticks the error line after the row padding and ends it at the group's edge.
 *
 * @param rowPaddingHorizontal Row padding, included in the group width.
 */
function getPinnedLineStyle(rowPaddingHorizontal: number): ViewStyle {
    return toViewStyle({position: 'sticky', left: rowPaddingHorizontal, width: `calc(var(${PINNED_LINE_WIDTH_VARIABLE}) - ${rowPaddingHorizontal}px)`});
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
