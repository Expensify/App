import {PINNED_HEADER_ROW_DATA_SET} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import SearchSelectAllMenu from '@components/Search/SearchList/SearchSelectAllMenu';
import {useColumnResizeController} from '@components/Table/columnResize/ColumnResizeContext';
import {TABLE_ROW_DATA_SET} from '@components/Table/columnResize/columnWidthExpressions';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

type SelectionTopBarProps = {
    /** Wide-layout flag, drives the compact header style. */
    isLargeScreenWidth: boolean;

    /** Whether grouped rows are split into sticky pairs (adds the sticky-overlap style). Always false in the flat view. */
    shouldSplitGroups: boolean;

    /** Whether the list supports multi-select (renders the select-all menu). */
    canSelectMultiple: boolean;

    /** Whether every selectable row is selected. */
    isSelectAllChecked: boolean | undefined;

    /** Count of currently-selected rows. */
    selectedItemsLength: number;

    /** Count of selectable rows. */
    totalItems: number;

    /** Whether all transactions are loaded (gates the fully-checked state in grouped views). */
    hasLoadedAllTransactions: boolean | undefined;

    /** Whether to render the textual select-all button (no column header present). */
    selectAllButtonVisible: boolean;

    /** Fired when the header checkbox / select-all button is pressed. */
    onAllCheckboxPress: () => void;

    /** The column header element rendered to the right of the select-all control. */
    SearchTableHeader?: React.JSX.Element;
};

/**
 * The Search list's sticky header bar: an optional select-all control plus the column header.
 * Extracted from SearchList so ExpenseFlatSearchView can reuse it. Purely presentational,
 * the consumer computes the selection counts and passes them in so a checkbox press does not re-render
 * the whole bar subtree through a selection subscription here.
 */
function SelectionTopBar({
    isLargeScreenWidth,
    shouldSplitGroups,
    canSelectMultiple,
    isSelectAllChecked,
    selectedItemsLength,
    totalItems,
    hasLoadedAllTransactions,
    selectAllButtonVisible,
    onAllCheckboxPress,
    SearchTableHeader,
}: SelectionTopBarProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    // A table header row has no vertical padding of its own, so the headings and their resize handles span its full
    // height. The checkbox carries that padding, and the row keeps the same height without one.
    const isTableHeader = !!SearchTableHeader;
    const columnResize = useColumnResizeController();

    return (
        <View
            style={[
                styles.searchListHeaderContainerStyle,
                isLargeScreenWidth ? [styles.listTableHeaderCompact, styles.searchListHeaderTableStyle, styles.mh5] : styles.listTableHeader,
                isLargeScreenWidth && shouldSplitGroups && styles.searchListHeaderTableStickyOverlap,
                // Resize lines hang below the column header, so keep them above the rows. Without one there are no handles.
                !!columnResize && !!SearchTableHeader && styles.zIndex1,
                isTableHeader && [styles.pv0, styles.pb0, StyleUtils.getMinimumHeight(variables.tableHeaderContentHeight + 2 * styles.pv2.paddingVertical)],
            ]}
            // The resize line starts at the row with this marker, and the sticky header's height is measured on it.
            dataSet={{...(columnResize ? TABLE_ROW_DATA_SET : {}), ...(SearchTableHeader ? PINNED_HEADER_ROW_DATA_SET : {})}}
        >
            {canSelectMultiple && (
                <View style={[styles.flexRow, styles.alignItemsCenter, isTableHeader && styles.pv2]}>
                    <SearchSelectAllMenu
                        isSelectAllChecked={isSelectAllChecked}
                        isIndeterminate={selectedItemsLength > 0 && (selectedItemsLength !== totalItems || !hasLoadedAllTransactions)}
                        selectedItemsLength={selectedItemsLength}
                        totalItems={totalItems}
                        shouldShowTextButton={selectAllButtonVisible}
                        onAllCheckboxPress={onAllCheckboxPress}
                    />
                </View>
            )}

            {SearchTableHeader}
        </View>
    );
}

export default SelectionTopBar;
