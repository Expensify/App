import ScrollView from '@components/ScrollView';
import usePinnedScrollVariables from '@components/Search/hooks/usePinnedScrollVariables';
import useTableScrollOffset from '@components/Search/hooks/useTableScrollOffset';
import type HorizontalScrollOffsetStore from '@components/Search/hooks/useTableScrollOffset/types';
import {PINNED_TABLE_SCROLLER_DATA_SET} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import type {SearchQueryJSON, SearchTableColumn} from '@components/Search/types';
import {TABLE_COLUMN_SCROLLER_DATA_SET} from '@components/Table/columnResize/columnWidthExpressions';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import type {ScrollableNodeHolder} from '@hooks/useVerticalScrollbarWidth/types';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {getTableMinWidth} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {NativeScrollEvent, NativeSyntheticEvent, ScrollView as RNScrollView} from 'react-native';

import React, {useLayoutEffect, useRef} from 'react';
import {View} from 'react-native';

import {canListScrollBothAxes, ListScrollAxesContext, ListScrollerContext} from './ListScrollAxesContext';

// Keep a ref to the horizontal scroll offset so we can restore it if users change the search query
let savedHorizontalScrollOffset = 0;

const savedHorizontalScrollOffsetStore: HorizontalScrollOffsetStore = {
    get: () => savedHorizontalScrollOffset,
    set: (offset) => {
        savedHorizontalScrollOffset = offset;
    },
};

/** A resizable table's scroller is also the one a column drag holds still. */
const RESIZABLE_LIST_SCROLLER_DATA_SET = {...PINNED_TABLE_SCROLLER_DATA_SET, ...TABLE_COLUMN_SCROLLER_DATA_SET};

type HorizontalTableScrollProps = {
    /** The table/list content to wrap. */
    children: React.ReactNode;

    /** Columns to render, drives the minimum table width. */
    columns: SearchTableColumn[];

    /** Search data type, drives the action-column sizing in getTableMinWidth. */
    type: SearchQueryJSON['type'];

    /** Whether the action column uses its wider variant (e.g. a deleted transaction is present). */
    isActionColumnWide?: boolean;

    /** Whether a table header is shown. Horizontal scroll only engages when the header is visible. */
    isHeaderVisible: boolean;

    /** Re-restores the saved horizontal offset whenever this value changes (typically the list data). */
    dataKey: unknown;

    /** Known minimums for the columns that have one, replacing the estimates `getTableMinWidth` assumes for them. */
    columnMinWidths?: Partial<Record<SearchTableColumn, number>>;

    /**
     * What each column wants rather than the least it can take. Used to size the scrolled content, so that once the
     * table scrolls its columns are laid out from what they hold instead of staying squeezed to the widths that only a
     * table short of room would have needed.
     */
    columnContentWidths?: Partial<Record<SearchTableColumn, number>>;

    /**
     * Measured width of the area the table lays out into. The page is inset from the window, so the window is wider and
     * comparing against it would leave the table overflowing its container without ever scrolling. Falls back to the
     * window width until the first layout.
     */
    availableWidth?: number;

    /**
     * CSS width expression used while the columns are resizable, so a drag past the edge starts scrolling without a render.
     * When set the scroller stays mounted, since mounting it mid-drag would remount the rows under the pointer.
     */
    resizableScrollWidth?: string;

    /** Lets the list scroll sideways itself instead of inside this ScrollView. Only on web, and only while a table header is shown. */
    shouldListScrollBothAxes?: boolean;

    /** Room the pinned groups keep between their columns and their borders, 0 while pins don't hold. Counted like gaps, so this agrees with the column sizing on whether the table fits. */
    pinnedGroupTrailingInset?: number;

    /** Measures the list's classic vertical scrollbar, so the table's width leaves room for it. */
    measureScrollbarRef?: (instance: ScrollableNodeHolder | null) => void;
};

/**
 * Wraps the Search table in a horizontal ScrollView when it is wider than the viewport, and restores
 * the saved horizontal offset across query changes (before paint, to avoid a visible shift). Extracted
 * from SearchList so ExpenseFlatSearchView can reuse it.
 */
function HorizontalTableScroll({
    children,
    columns,
    type,
    isActionColumnWide,
    isHeaderVisible,
    dataKey,
    columnMinWidths,
    columnContentWidths,
    availableWidth,
    resizableScrollWidth,
    shouldListScrollBothAxes = false,
    pinnedGroupTrailingInset = 0,
    measureScrollbarRef,
}: HorizontalTableScrollProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {windowWidth} = useWindowDimensions();
    // The row chrome is counted only alongside real column widths, which is the same thing as saying only for a table
    // whose columns were sized. Left off, this is the arithmetic every view had before any of them were sized.
    const isSizingColumns = !!columnMinWidths;
    // Even while the table fits, since pinned columns only hold in a list that scrolls both ways.
    const isListScrollingBothAxes = canListScrollBothAxes(shouldListScrollBothAxes, isHeaderVisible);
    const minTableWidth = getTableMinWidth(columns, type, isActionColumnWide, columnMinWidths, isSizingColumns, pinnedGroupTrailingInset);
    const tableWidth = availableWidth && availableWidth > 0 ? availableWidth : windowWidth;

    // Whether to scroll is decided on the minimums, so the table only gives up on fitting once it truly cannot. The
    // scrolled content is then laid out from what the columns want, since there is no longer any room to save by
    // squeezing them, and never narrower than the space already available.
    const shouldScrollHorizontally = !!resizableScrollWidth || (isHeaderVisible && minTableWidth > tableWidth);
    const contentTableWidth = Math.max(getTableMinWidth(columns, type, isActionColumnWide, columnContentWidths, isSizingColumns, pinnedGroupTrailingInset), minTableWidth, tableWidth);

    const horizontalScrollViewRef = useRef<ComponentRef<typeof RNScrollView>>(null);
    const containerRef = useRef<ComponentRef<typeof View>>(null);

    const handleHorizontalScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        savedHorizontalScrollOffset = event.nativeEvent.contentOffset.x;
    };

    // Restore horizontal scroll position synchronously before paint using useLayoutEffect to avoid a visible shift on the table
    // A list that scrolls both ways restores its own scroller (see useTableScrollOffset).
    useLayoutEffect(() => {
        if (!shouldScrollHorizontally || isListScrollingBothAxes || savedHorizontalScrollOffset <= 0) {
            return;
        }
        horizontalScrollViewRef.current?.scrollTo({x: savedHorizontalScrollOffset, animated: false});
    }, [dataKey, shouldScrollHorizontally, isListScrollingBothAxes]);

    // Runs after `useTableScrollOffset`, so the variables are written for the restored offset.
    useTableScrollOffset(containerRef, isListScrollingBothAxes, savedHorizontalScrollOffsetStore, dataKey);
    usePinnedScrollVariables(containerRef, isListScrollingBothAxes, dataKey);

    if (!shouldScrollHorizontally && !isListScrollingBothAxes) {
        return children;
    }

    // A table that fits sets no width, so the list's content fills the list and never scrolls sideways.
    const contentWidthStyle = shouldScrollHorizontally ? StyleUtils.getWidthStyle(resizableScrollWidth ?? contentTableWidth) : undefined;

    if (isListScrollingBothAxes) {
        return (
            <ListScrollAxesContext.Provider value>
                <ListScrollerContext.Provider
                    value={{contentWidthStyle, scrollerDataSet: resizableScrollWidth ? RESIZABLE_LIST_SCROLLER_DATA_SET : PINNED_TABLE_SCROLLER_DATA_SET, measureScrollbarRef}}
                >
                    {/* Carries the table's variables to the rows. */}
                    <View
                        ref={containerRef}
                        style={styles.flex1}
                    >
                        {children}
                    </View>
                </ListScrollerContext.Provider>
            </ListScrollAxesContext.Provider>
        );
    }

    return (
        <ScrollView
            ref={horizontalScrollViewRef}
            horizontal
            showsHorizontalScrollIndicator
            style={styles.flex1}
            contentContainerStyle={contentWidthStyle}
            contentOffset={{x: savedHorizontalScrollOffset, y: 0}}
            onScroll={handleHorizontalScroll}
            scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
            // Marks the scroller whose position a drag pins, so shrinking a column doesn't pull it sideways.
            dataSet={resizableScrollWidth ? TABLE_COLUMN_SCROLLER_DATA_SET : undefined}
        >
            {children}
        </ScrollView>
    );
}

export default HorizontalTableScroll;
