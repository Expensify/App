/** Left-pinned Spend columns and how rows group them. */
import useStyleUtils from '@hooks/useStyleUtils';

import {NO_PINNED_COLUMNS} from '@libs/SearchPinnedColumnsUtils';

import type {GetReportTableColumnStylesParams} from '@styles/utils';
import variables from '@styles/variables';

import type {ColorValue, ViewStyle} from 'react-native';

import React, {createContext, useContext} from 'react';

import type {SearchColumnType} from './types';

import {getPinnedGroupFlexStyle, getPinnedLineStyle, PINNED_GROUP_TRAILING_INSET} from './pinnedCellStyles';
import {useIsListScrollingBothAxes} from './primitives/ListScrollAxesContext';
import {useSearchColumnStyles} from './SearchColumnWidthsContext';

const PinnedColumnsContext = createContext<SearchColumnType[]>(NO_PINNED_COLUMNS.left);

/** Group background, provided by each part of a table that holds pins: a row its state color, the header its own background. Context, so rows don't pass it down. */
const PinnedGroupBackgroundContext = createContext<ColorValue | undefined>(undefined);

/**
 * Header select-all checkbox, moved into the group while pins hold.
 * The header rendered under it must put `usePinnedHeaderLeading()` in its group, or the checkbox is lost. `SortableTableHeader` does.
 */
const PinnedHeaderLeadingContext = createContext<React.ReactNode>(null);

type PinnedColumnSplit<Column> = {
    /** Leading pinned columns that go into the group. Empty while pins don't hold. */
    pinnedColumns: Column[];

    /** Columns after the group. */
    otherColumns: Column[];

    /** Group size, `undefined` without pins. */
    pinnedGroupFlexStyle: ViewStyle | undefined;
};

function useLeftPinnedColumns(): SearchColumnType[] {
    return useContext(PinnedColumnsContext);
}

/** Pins stick to the nearest scroller, so they hold only in a two-axis list. */
function getShouldHoldPins(leftPinned: SearchColumnType[], isListScrollingBothAxes: boolean): boolean {
    return leftPinned.length > 0 && isListScrollingBothAxes;
}

function useShouldHoldPins(): boolean {
    const leftPinned = useLeftPinnedColumns();
    const isListScrollingBothAxes = useIsListScrollingBothAxes();
    return getShouldHoldPins(leftPinned, isListScrollingBothAxes);
}

/**
 * Left-pinned columns while pins hold, empty otherwise, so the table only caps the pinned group where it sticks.
 *
 * @param isListScrollingBothAxes Whether the list scrolls both ways. Passed in by callers above the list, where the context isn't set yet.
 */
function useHeldLeftPinnedColumns(isListScrollingBothAxes: boolean): SearchColumnType[] {
    const leftPinned = useLeftPinnedColumns();
    return getShouldHoldPins(leftPinned, isListScrollingBothAxes) ? leftPinned : NO_PINNED_COLUMNS.left;
}

/**
 * Width the pinned group adds to a row past its columns and gaps, 0 while pins don't hold. The table's width math counts it, so
 * pinning doesn't push the last column out of the row.
 *
 * @param isListScrollingBothAxes Whether the list scrolls both ways. Passed in by callers above the list, where the context isn't set yet.
 */
function usePinnedGroupTrailingInset(isListScrollingBothAxes: boolean): number {
    return useHeldLeftPinnedColumns(isListScrollingBothAxes).length > 0 ? PINNED_GROUP_TRAILING_INSET : 0;
}

type PinnedColumnSplitOptions<Column> = {
    /** Shown columns, in order. */
    columns: Column[];

    /** Reads a column's name from a column config. */
    getColumnName: (column: Column) => SearchColumnType;

    /** Row or header padding the group covers. */
    edgeInset: number;

    /** Group starts with the checkbox. */
    hasCheckbox: boolean;

    /** The options the cells are styled with, so the group matches their widths. */
    columnStyleOptions: GetReportTableColumnStylesParams;
};

/**
 * Splits columns into the pinned group and the rest, the same way for the header and every row.
 *
 * The group is sized from its columns' bases and growth, not its content, so every row's group matches the header's.
 */
function usePinnedColumnSplit<Column>({columns, getColumnName, edgeInset, hasCheckbox, columnStyleOptions}: PinnedColumnSplitOptions<Column>): PinnedColumnSplit<Column> {
    const leftPinned = useLeftPinnedColumns();
    const shouldHoldPins = useShouldHoldPins();
    const getSearchColumnStyles = useSearchColumnStyles();

    // Pinned columns come first.
    let pinnedCount = 0;
    if (shouldHoldPins) {
        for (const column of columns) {
            if (!leftPinned.includes(getColumnName(column))) {
                break;
            }
            pinnedCount++;
        }
    }
    const pinnedColumns = columns.slice(0, pinnedCount);
    const otherColumns = columns.slice(pinnedCount);
    if (!pinnedCount) {
        return {pinnedColumns, otherColumns, pinnedGroupFlexStyle: undefined};
    }

    const basisParts: Array<number | string> = hasCheckbox ? [edgeInset, variables.tableCheckboxColumnWidth] : [edgeInset];
    let flexGrow = 0;
    let canShrink = false;
    for (const [index, column] of pinnedColumns.entries()) {
        const {flex, flexGrow: columnFlexGrow, flexShrink, flexBasis, width} = getSearchColumnStyles(getColumnName(column), columnStyleOptions);
        const flexValue = typeof flex === 'number' ? flex : 0;
        flexGrow += columnFlexGrow ?? flexValue;
        canShrink ||= (flexShrink ?? flexValue) > 0;
        if (index > 0 || hasCheckbox) {
            basisParts.push(variables.searchTableColumnGap);
        }
        // On web a numeric `flex` expands to a zero basis, which discards a `width` declared beside it, so the cell starts from 0.
        const fallbackBasis = flexValue > 0 ? 0 : width;
        const basis = flexBasis !== undefined && flexBasis !== 'auto' ? flexBasis : fallbackBasis;
        basisParts.push(typeof basis === 'number' || typeof basis === 'string' ? basis : 0);
    }
    basisParts.push(PINNED_GROUP_TRAILING_INSET);
    return {pinnedColumns, otherColumns, pinnedGroupFlexStyle: getPinnedGroupFlexStyle(basisParts, flexGrow, canShrink)};
}

/**
 * Error line style while pins hold, else `undefined`. Ends at the group's edge with its border.
 *
 * @param rowPaddingHorizontal Row padding, the same `edgeInset` the row's group covers.
 * @param isSelected Row is selected, so the line's right border uses `borderSelected`, like the group's, and stays visible on the selected background.
 */
function usePinnedLineStyle(rowPaddingHorizontal: number, isSelected?: boolean): ViewStyle | undefined {
    const StyleUtils = useStyleUtils();
    const shouldHoldPins = useShouldHoldPins();
    return shouldHoldPins ? {...getPinnedLineStyle(rowPaddingHorizontal), ...StyleUtils.getSelectedBorderRightStyle(isSelected)} : undefined;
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
    useHeldLeftPinnedColumns,
    useLeftPinnedColumns,
    usePinnedColumnSplit,
    usePinnedGroupBackground,
    usePinnedHeaderLeading,
    usePinnedGroupTrailingInset,
    usePinnedLineStyle,
    useShouldHoldPins,
};
