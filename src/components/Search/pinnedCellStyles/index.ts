/** Styles for pinned rows. Read only while pins hold, which never happens on native. */
import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import CONST from '@src/CONST';

import type {ViewStyle} from 'react-native';
import type {TupleToUnion} from 'type-fest';

import {PINNED_COLUMN_SCALE_VARIABLE, PINNED_LINE_WIDTH_VARIABLE, PINNED_SHRINK_VARIABLE} from './pinnedScrollVariables';

/** The style keys a column holds its width in. */
const COLUMN_WIDTH_STYLE_KEYS = ['width', 'minWidth', 'flexBasis'] as const;

function toCSSLength(value: number | string): string {
    return typeof value === 'number' ? `${value}px` : value;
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
 * @param basisParts Padding, checkbox, gaps and column bases, as px numbers or CSS lengths.
 */
function getPinnedGroupFlexStyle(basisParts: Array<number | string>, flexGrow: number, canShrink: boolean): ViewStyle {
    const basis = basisParts.map(toCSSLength).join(' + ');
    return toViewStyle({flexGrow, flexShrink: canShrink ? 1 : 0, flexBasis: `calc(${basis})`});
}

/**
 * Narrows a pinned column by the factor that keeps the pinned groups within their share of the table, but never below the
 * narrowest a drag allows, nor below its own width when that is narrower already, so icons and checkboxes stay whole.
 * Only the painted width changes: the column still reads the width it was resized to, which stays saved as it was.
 *
 * A column that grows into spare room narrows from its basis too. It's only narrowed while the table scrolls, when there's
 * no spare room for it to grow back into.
 */
function getScaledPinnedColumnStyle(style: ViewStyle): ViewStyle {
    const scaledWidths: Partial<Record<TupleToUnion<typeof COLUMN_WIDTH_STYLE_KEYS>, string>> = {};
    for (const key of COLUMN_WIDTH_STYLE_KEYS) {
        const value = style[key];
        // A percentage or `auto` depends on the row, not on the column, so it can't be narrowed by a factor.
        if (typeof value !== 'number' && (typeof value !== 'string' || value === 'auto' || value.endsWith('%'))) {
            continue;
        }
        const length = toCSSLength(value);
        scaledWidths[key] = `max(min(${CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH}px, ${length}), calc(${length} * var(${PINNED_COLUMN_SCALE_VARIABLE}, 1)))`;
    }
    return {...style, ...scaledWidths};
}

/** The table's scroll extent less what narrowing the pinned columns saved, so the scroller doesn't end on empty room. */
function getPinnedScrollWidth(scrollWidth: number | string): string {
    return `calc(${toCSSLength(scrollWidth)} - var(${PINNED_SHRINK_VARIABLE}, 0px))`;
}

export {getPinnedGroupFlexStyle, getPinnedLineStyle, getPinnedScrollWidth, getScaledPinnedColumnStyle};
