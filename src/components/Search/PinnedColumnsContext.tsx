/** Pinned Spend columns and how rows group them. */
import useStyleUtils from '@hooks/useStyleUtils';

import type {PinnedColumns, PinnedColumnSide} from '@libs/SearchPinnedColumnsUtils';
import {NO_PINNED_COLUMNS} from '@libs/SearchPinnedColumnsUtils';

import type {GetReportTableColumnStylesParams} from '@styles/utils';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ColorValue, ViewStyle} from 'react-native';

import React, {createContext, useContext} from 'react';

import type {SearchColumnType} from './types';

import {getPinnedEndLineStyle, getPinnedGroupFlexStyle, getPinnedLineStyle, PINNED_GROUP_TRAILING_INSET} from './pinnedCellStyles';
import {useIsListScrollingBothAxes} from './primitives/ListScrollAxesContext';
import {useSearchColumnStyles} from './SearchColumnWidthsContext';

/** Shown pins on each edge, in pin order. */
const PinnedColumnsContext = createContext<PinnedColumns>(NO_PINNED_COLUMNS);

/** Group background, provided by each part of a table that holds pins: a row its state color, the header its own background. Context, so rows don't pass it down. */
const PinnedGroupBackgroundContext = createContext<ColorValue | undefined>(undefined);

/**
 * Header select-all checkbox, moved into the left group while left pins hold.
 * The header rendered under it must put `usePinnedHeaderLeading()` in its group, or the checkbox is lost. `SortableTableHeader` does.
 */
const PinnedHeaderLeadingContext = createContext<React.ReactNode>(null);

type PinnedColumnSplit<Column> = {
    /** Leading left-pinned columns that go into the left group. Empty while left pins don't hold. */
    pinnedColumns: Column[];

    /** Columns between the groups. */
    otherColumns: Column[];

    /** Left group size, `undefined` while left pins don't hold. */
    pinnedGroupFlexStyle: ViewStyle | undefined;

    /** Trailing right-pinned columns that go into the right group, followed by the Action column when the row ends with it. Empty while right pins don't hold. */
    rightPinnedColumns: Column[];

    /** Right group size, `undefined` while right pins don't hold. */
    rightPinnedGroupFlexStyle: ViewStyle | undefined;
};

function usePinnedColumns(): PinnedColumns {
    return useContext(PinnedColumnsContext);
}

/** Pins stick to the nearest scroller, so they hold only in a two-axis list. */
function getShouldHoldPins(sidePinned: SearchColumnType[], isListScrollingBothAxes: boolean): boolean {
    return sidePinned.length > 0 && isListScrollingBothAxes;
}

function useShouldHoldPins(side: PinnedColumnSide): boolean {
    const pinnedColumns = usePinnedColumns();
    const isListScrollingBothAxes = useIsListScrollingBothAxes();
    return getShouldHoldPins(pinnedColumns[side], isListScrollingBothAxes);
}

/** Either group holds, so the row has to be as wide as its cells for the groups to stick inside it. */
function useShouldHoldAnyPins(): boolean {
    const shouldHoldLeftPins = useShouldHoldPins(CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT);
    const shouldHoldRightPins = useShouldHoldPins(CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT);
    return shouldHoldLeftPins || shouldHoldRightPins;
}

/**
 * Width the pinned groups add to a row past its columns and gaps, one inset for each group that holds, so 0 while no pins hold.
 * The table's width math counts it, so pinning doesn't push the last column out of the row.
 *
 * @param isListScrollingBothAxes Whether the list scrolls both ways. Passed in by callers above the list, where the context isn't set yet.
 */
function usePinnedGroupTrailingInset(isListScrollingBothAxes: boolean): number {
    const {left: leftPinned, right: rightPinned} = usePinnedColumns();
    const heldGroups = [leftPinned, rightPinned].filter((sidePinned) => getShouldHoldPins(sidePinned, isListScrollingBothAxes));
    return heldGroups.length * PINNED_GROUP_TRAILING_INSET;
}

type PinnedColumnSplitOptions<Column> = {
    /** Shown columns, in order. */
    columns: Column[];

    /** Reads a column's name from a column config. */
    getColumnName: (column: Column) => SearchColumnType;

    /** Row or header padding each group covers at its own edge. */
    edgeInset: number;

    /** Left group starts with the checkbox. */
    hasCheckbox: boolean;

    /** The options the cells are styled with, so the groups match their widths. */
    columnStyleOptions: GetReportTableColumnStylesParams;
};

/**
 * Splits columns into the left group, the columns between the groups and the right group, the same way for the header and every row.
 *
 * Each group is sized from its columns' bases and growth, not its content, so every row's groups match the header's. The right group
 * also counts the trailing arrow, or the header's spacer as wide as it, which callers render at its end.
 */
function usePinnedColumnSplit<Column>({columns, getColumnName, edgeInset, hasCheckbox, columnStyleOptions}: PinnedColumnSplitOptions<Column>): PinnedColumnSplit<Column> {
    const {left: leftPinned, right: rightPinned} = usePinnedColumns();
    const shouldHoldLeftPins = useShouldHoldPins(CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT);
    const shouldHoldRightPins = useShouldHoldPins(CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT);
    const getSearchColumnStyles = useSearchColumnStyles();

    /**
     * @param leadingParts What comes before the first column, with the gap after it when it's an item of the group's row.
     * @param trailingParts What comes after the last column, with the gap before it when it's an item of the group's row.
     */
    const getGroupFlexStyle = (groupColumns: Column[], leadingParts: number[], trailingParts: number[]) => {
        const basisParts: Array<number | string> = [...leadingParts];
        let flexGrow = 0;
        let canShrink = false;
        for (const [index, column] of groupColumns.entries()) {
            const {flex, flexGrow: columnFlexGrow, flexShrink, flexBasis, width} = getSearchColumnStyles(getColumnName(column), columnStyleOptions);
            const flexValue = typeof flex === 'number' ? flex : 0;
            flexGrow += columnFlexGrow ?? flexValue;
            canShrink ||= (flexShrink ?? flexValue) > 0;
            if (index > 0) {
                basisParts.push(variables.searchTableColumnGap);
            }
            // On web a numeric `flex` expands to a zero basis, which discards a `width` declared beside it, so the cell starts from 0.
            const fallbackBasis = flexValue > 0 ? 0 : width;
            const basis = flexBasis !== undefined && flexBasis !== 'auto' ? flexBasis : fallbackBasis;
            basisParts.push(typeof basis === 'number' || typeof basis === 'string' ? basis : 0);
        }
        basisParts.push(...trailingParts);
        return getPinnedGroupFlexStyle(basisParts, flexGrow, canShrink);
    };

    // Left pins come first.
    let pinnedCount = 0;
    if (shouldHoldLeftPins) {
        for (const column of columns) {
            if (!leftPinned.includes(getColumnName(column))) {
                break;
            }
            pinnedCount++;
        }
    }

    // Right pins come last, but before the Action column, which ends the row and joins their group so the group reaches the row's end.
    // A column already in the left group never joins the right one.
    let rightStart = columns.length;
    if (shouldHoldRightPins) {
        const lastColumn = columns.at(-1);
        const hasTrailingAction = columns.length > pinnedCount && lastColumn !== undefined && getColumnName(lastColumn) === CONST.SEARCH.TABLE_COLUMNS.ACTION;
        const rightPinsEnd = hasTrailingAction ? columns.length - 1 : columns.length;
        let start = rightPinsEnd;
        for (let index = rightPinsEnd - 1; index >= pinnedCount; index--) {
            const column = columns.at(index);
            if (column === undefined || !rightPinned.includes(getColumnName(column))) {
                break;
            }
            start = index;
        }
        // An Action column with no right pins before it stays where it is.
        rightStart = start < rightPinsEnd ? start : columns.length;
    }

    const pinnedColumns = columns.slice(0, pinnedCount);
    const otherColumns = columns.slice(pinnedCount, rightStart);
    const rightPinnedColumns = columns.slice(rightStart);
    const leftLeadingParts = hasCheckbox ? [edgeInset, variables.tableCheckboxColumnWidth, variables.searchTableColumnGap] : [edgeInset];

    return {
        pinnedColumns,
        otherColumns,
        pinnedGroupFlexStyle: pinnedColumns.length ? getGroupFlexStyle(pinnedColumns, leftLeadingParts, [PINNED_GROUP_TRAILING_INSET]) : undefined,
        rightPinnedColumns,
        rightPinnedGroupFlexStyle: rightPinnedColumns.length
            ? getGroupFlexStyle(rightPinnedColumns, [PINNED_GROUP_TRAILING_INSET], [variables.searchTableColumnGap, variables.iconSizeNormal, edgeInset])
            : undefined,
    };
}

/**
 * Error line style while left pins hold, else `undefined`. Ends at the left group's edge with its border.
 *
 * @param rowPaddingHorizontal Row padding, the same `edgeInset` the row's group covers.
 * @param isSelected Row is selected, so the line's right border uses `borderSelected`, like the group's, and stays visible on the selected background.
 */
function usePinnedLineStyle(rowPaddingHorizontal: number, isSelected?: boolean): ViewStyle | undefined {
    const StyleUtils = useStyleUtils();
    const shouldHoldPins = useShouldHoldPins(CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT);
    return shouldHoldPins ? {...getPinnedLineStyle(rowPaddingHorizontal), ...StyleUtils.getSelectedBorderRightStyle(isSelected)} : undefined;
}

/**
 * Style of the strip that ends an error line while right pins hold, else `undefined`. It carries the right group's background and
 * border down the line, so the line's text passes beneath it like the cells pass beneath the group.
 *
 * @param rowPaddingHorizontal Row padding, the same `edgeInset` the row's right group covers.
 * @param isSelected Row is selected, so the strip's left border uses `borderSelected`, like the group's, and stays visible on the selected background.
 */
function usePinnedEndLineStyle(rowPaddingHorizontal: number, isSelected?: boolean): ViewStyle | undefined {
    const StyleUtils = useStyleUtils();
    const shouldHoldRightPins = useShouldHoldPins(CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT);
    const backgroundColor = usePinnedGroupBackground();
    if (!shouldHoldRightPins) {
        return undefined;
    }
    return {...getPinnedEndLineStyle(rowPaddingHorizontal), ...StyleUtils.getSelectedBorderLeftStyle(isSelected), ...(backgroundColor ? {backgroundColor} : {})};
}

function usePinnedGroupBackground(): ColorValue | undefined {
    return useContext(PinnedGroupBackgroundContext);
}

function usePinnedHeaderLeading(): React.ReactNode {
    return useContext(PinnedHeaderLeadingContext);
}

export {
    PinnedColumnsContext,
    PinnedGroupBackgroundContext,
    PinnedHeaderLeadingContext,
    usePinnedColumns,
    usePinnedColumnSplit,
    usePinnedEndLineStyle,
    usePinnedGroupBackground,
    usePinnedHeaderLeading,
    usePinnedGroupTrailingInset,
    usePinnedLineStyle,
    useShouldHoldAnyPins,
    useShouldHoldPins,
};
