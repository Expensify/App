import useStoredColumnWidths from '@components/Table/columnResize/useStoredColumnWidths';

import usePermissions from '@hooks/usePermissions';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerticalScrollbarWidth from '@hooks/useVerticalScrollbarWidth';

import getSearchColumnContentToMeasure from '@libs/getSearchColumnContentToMeasure';
import {canMeasureText} from '@libs/measureTextWidth';
import type {ReportFieldColumnNames} from '@libs/SearchColumnsUtils';
import {getSearchColumnResizingID} from '@libs/SearchKeyUtils';
import {NO_PINNED_COLUMNS} from '@libs/SearchPinnedColumnsUtils';
import {isSearchTableRowSlot, SEARCH_TABLE_ROW_SLOT_WIDTHS} from '@libs/SearchUIUtils';

import type {GetReportTableColumnStylesParams} from '@styles/utils';

import CONST from '@src/CONST';
import type {CardList, PolicyCategories, PolicyTagLists} from '@src/types/onyx';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import type {SearchListItem} from './SearchList/ListItem/types';
import type {PinnedColumnsViewExtras} from './searchViewProps';
import type {SearchQueryJSON, SearchTableColumn} from './types';

import useSearchTableSizing from './hooks/useSearchTableSizing';
import {PinnedColumnsContext, usePinnedGroupTrailingInset} from './PinnedColumnsContext';
import HorizontalTableScroll from './primitives/HorizontalTableScroll';
import {canListScrollBothAxes} from './primitives/ListScrollAxesContext';
import SearchColumnResizeScope from './SearchColumnResizeScope';
import {useSearchQueryContext} from './SearchContext';

type SearchListViewLayoutProps = PinnedColumnsViewExtras & {
    /**
     * Every child of the table's rows, in order: the data columns, plus the checkbox and the arrow when the rows render
     * them. The table is sized and scrolled to exactly this.
     */
    columns: SearchTableColumn[];

    /** Search data type (sizes the action column). */
    type: SearchQueryJSON['type'];

    /** Whether the action column uses its wider variant. */
    isActionColumnWide: boolean;

    /** Which columns render in their wider variant, decided across the whole search and shared with the column header. */
    columnSizeOptions: GetReportTableColumnStylesParams;

    /** Whether a column header is present (gates horizontal scroll). */
    isHeaderVisible: boolean;

    /** Re-restores the saved horizontal offset whenever it changes (typically the list data). */
    dataKey: unknown;

    /** Whether the keyboard is shown (suppresses the bottom safe-area padding). */
    isKeyboardShown: boolean;

    /** The bottom safe-area padding style applied when the keyboard is hidden. */
    safeAreaPaddingBottomStyle: StyleProp<ViewStyle>;

    containerStyle: StyleProp<ViewStyle>;

    /**
     * The rendered rows, so the free-text columns are sized from them and the user can resize them. `undefined` opts the
     * view out, and its columns keep their styled widths.
     */
    data: SearchListItem[] | undefined;

    /** The viewer's non-personal and workspace cards, so the card column can be sized from the names it renders. */
    nonPersonalAndWorkspaceCards?: CardList;

    /** Every policy's categories, so the category GL code column can be sized from the codes it renders. */
    policyCategories?: OnyxCollection<PolicyCategories>;

    /** Every policy's tag lists, so the tag GL code column can be sized from the codes it renders. */
    policyTags?: OnyxCollection<PolicyTagLists>;

    /** Each report field column's workspace field name, so its heading is measured at the name it shows. */
    reportFieldColumnNames?: ReportFieldColumnNames;

    /** The list and any header/modal blocks, composed by the view (e.g. SelectionTopBar, BaseSearchList, long-press menu). */
    children: React.ReactNode;

    /** Lets the list scroll sideways itself. Only on web, behind the pinned columns beta, and with a table header. */
    shouldListScrollBothAxes?: boolean;
};

type SearchListViewLayoutContentProps = Omit<SearchListViewLayoutProps, 'leftPinnedColumns'> & {
    /** `undefined` when the table can't resize its columns. */
    columnResizingID: string | undefined;

    /** `undefined` until the first drag, and when the table can't resize its columns. */
    storedTableColumnWidths: StoredTableColumnWidths | undefined;
};

function SearchListViewLayoutContent({
    columns,
    type,
    isActionColumnWide,
    columnSizeOptions,
    isHeaderVisible,
    dataKey,
    isKeyboardShown,
    safeAreaPaddingBottomStyle,
    containerStyle,
    data,
    nonPersonalAndWorkspaceCards,
    policyCategories,
    policyTags,
    reportFieldColumnNames,
    columnResizingID,
    storedTableColumnWidths,
    children,
    shouldListScrollBothAxes,
}: SearchListViewLayoutContentProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();

    // A classic vertical scrollbar takes width from the table, so the columns are sized without it (0 for overlay bars).
    const {scrollbarWidth, measureScrollbarRef} = useVerticalScrollbarWidth();

    // Read here, above the list that provides whether it scrolls both ways, so the columns are sized for the pinned group too.
    const pinnedGroupTrailingInset = usePinnedGroupTrailingInset(canListScrollBothAxes(!!shouldListScrollBothAxes, isHeaderVisible));

    const tableSizing = useSearchTableSizing({
        columns,
        data: data ?? [],
        getColumnContent: (column, item, translate) =>
            getSearchColumnContentToMeasure(column, item, translate, {nonPersonalAndWorkspaceCards, policyCategories, policyTags, fallbackPolicyID: policyForMovingExpensesID}),
        reservedWidth: scrollbarWidth,
        // A header is only rendered in the table layout. Narrow layouts render rows as cards with no columns to size.
        isEnabled: isHeaderVisible && !!data,
        columnSizeOptions,
        columnResizingID,
        storedTableColumnWidths,
        reportFieldColumnNames,
        pinnedGroupTrailingInset,
    });
    const {columnWidths, resizableLayout, tableWidth} = tableSizing;

    // The scroller decides whether to scroll by summing what each column refuses to shrink below, which it otherwise has
    // to estimate. Every minimum it can be told exactly is resolved here instead: a dynamic column measured its own, and
    // any other column that declares a width is never laid out narrower than it. The estimates run several columns 70px
    // or more over their real width, so a table left on them reserves room it never uses, scrolls before it has run out
    // of space, and then stretches its columns across the width it wrongly claimed.
    //
    // Only for a table that is being sized. Correcting the scroller's arithmetic changes how wide the table lays out,
    // and a view that isn't sized has rows built for the widths it already had - a grouped view nests a whole table of
    // its own inside its rows, tuned against the old numbers. Handing those views a better answer to a question this
    // branch isn't yet answering for them moves their columns for no gain.
    const isSizingColumns = Object.keys(columnWidths).length > 0;

    const columnMinWidths: Partial<Record<SearchTableColumn, number>> = {};

    // What each column would rather have than its minimum. Only the dynamic columns differ between the two: everything
    // else is held at one width, so it wants exactly what it is never squeezed below.
    const columnContentWidths: Partial<Record<SearchTableColumn, number>> = {};

    for (const column of columns) {
        if (isSearchTableRowSlot(column)) {
            columnMinWidths[column] = SEARCH_TABLE_ROW_SLOT_WIDTHS[column];
            columnContentWidths[column] = SEARCH_TABLE_ROW_SLOT_WIDTHS[column];
            continue;
        }

        const sizing = columnWidths[column];

        if (sizing) {
            columnMinWidths[column] = sizing.minWidth;
            columnContentWidths[column] = sizing.contentWidth;
            continue;
        }

        const declaredWidth = StyleUtils.getReportTableColumnStyles(column, columnSizeOptions).width;

        // A column styled with flex alone declares no width, so the scroller keeps estimating that one.
        if (typeof declaredWidth === 'number') {
            columnMinWidths[column] = declaredWidth;
            columnContentWidths[column] = declaredWidth;
        }
    }

    return (
        // Wraps the scroller too, so one width write resizes its content along with the header and rows.
        <SearchColumnResizeScope
            tableSizing={tableSizing}
            style={styles.flex1}
        >
            <HorizontalTableScroll
                columns={columns}
                type={type}
                isActionColumnWide={isActionColumnWide}
                isHeaderVisible={isHeaderVisible}
                dataKey={dataKey}
                columnMinWidths={isSizingColumns ? columnMinWidths : undefined}
                columnContentWidths={isSizingColumns ? columnContentWidths : undefined}
                // Without the scrollbar, which the list shows whether or not the table fits.
                availableWidth={isSizingColumns ? tableWidth : undefined}
                resizableScrollWidth={resizableLayout?.scrollWidth}
                shouldListScrollBothAxes={shouldListScrollBothAxes}
                pinnedGroupTrailingInset={pinnedGroupTrailingInset}
                measureScrollbarRef={measureScrollbarRef}
            >
                <View style={[styles.flex1, !isKeyboardShown && safeAreaPaddingBottomStyle, containerStyle]}>{children}</View>
            </HorizontalTableScroll>
        </SearchColumnResizeScope>
    );
}

function SearchListViewLayoutWithStoredColumnWidths(props: Omit<SearchListViewLayoutContentProps, 'storedTableColumnWidths'> & {columnResizingID: string}) {
    const storedTableColumnWidths = useStoredColumnWidths(props.columnResizingID);

    return (
        <SearchListViewLayoutContent
            {...props}
            storedTableColumnWidths={storedTableColumnWidths}
        />
    );
}

/**
 * The shared chrome around every Search list view: the horizontal table scroller and the keyboard/safe-area
 * aware container. Purely presentational, each view composes its own header, list, and long-press menu as
 * children so view-specific blocks and list props (grouping, footers) stay with the view.
 */
function SearchListViewLayout({leftPinnedColumns = NO_PINNED_COLUMNS.left, ...props}: SearchListViewLayoutProps) {
    const {isBetaEnabled} = usePermissions();
    const {currentSearchKey} = useSearchQueryContext();

    // Saved widths are replayed by content sizing, so only tables that size from their rows can resize.
    // The header is left out so crossing the wide breakpoint doesn't remount the list.
    const canResizeColumns = !!props.data && canMeasureText();

    // Only pinned columns need the shared scroller, so it stays behind their beta.
    const shouldListScrollBothAxes = !!props.shouldListScrollBothAxes && isBetaEnabled(CONST.BETAS.PINNABLE_TABLE_COLUMNS);

    return (
        // Above the content, which sizes the columns for the pinned group.
        <PinnedColumnsContext.Provider value={leftPinnedColumns}>
            {canResizeColumns ? (
                <SearchListViewLayoutWithStoredColumnWidths
                    {...props}
                    shouldListScrollBothAxes={shouldListScrollBothAxes}
                    columnResizingID={getSearchColumnResizingID(props.type, currentSearchKey)}
                />
            ) : (
                // Only tables that can resize subscribe to stored widths.
                <SearchListViewLayoutContent
                    {...props}
                    shouldListScrollBothAxes={shouldListScrollBothAxes}
                    columnResizingID={undefined}
                    storedTableColumnWidths={undefined}
                />
            )}
        </PinnedColumnsContext.Provider>
    );
}

SearchListViewLayout.displayName = 'SearchListViewLayout';

export default SearchListViewLayout;
