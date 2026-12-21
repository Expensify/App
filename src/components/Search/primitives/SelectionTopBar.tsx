import Checkbox from '@components/Checkbox';
import {PINNED_HEADER_ROW_DATA_SET} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedGroupBackgroundContext, PinnedHeaderLeadingContext, useShouldHoldPins} from '@components/Search/PinnedColumnsContext';
import SearchSelectAllMenu from '@components/Search/SearchList/SearchSelectAllMenu';
import {useColumnResizeController} from '@components/Table/columnResize/ColumnResizeContext';
import {TABLE_ROW_DATA_SET} from '@components/Table/columnResize/columnWidthExpressions';
import TableCheckbox from '@components/Table/TableCheckbox';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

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
    // A table header row has no vertical padding of its own, so the headings, their resize handles and the checkbox span
    // its full height. Its min height sets that height.
    const isTableHeader = !!SearchTableHeader;
    const columnResize = useColumnResizeController();
    // Header keeps the checkbox in its left group, beside the left-pinned headings.
    const shouldPinCheckbox = useShouldHoldPins(CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT) && isTableHeader;

    const selectAllCheckbox = canSelectMultiple && (
        // In a table header it fills the header's height, and is raised above the column headings, whose left padding the
        // checkbox's click area reaches into.
        <View style={[styles.flexRow, styles.alignItemsCenter, isTableHeader && [styles.alignSelfStretch, styles.zIndex1]]}>
            <SearchSelectAllMenu
                isSelectAllChecked={isSelectAllChecked}
                isIndeterminate={selectedItemsLength > 0 && (selectedItemsLength !== totalItems || !hasLoadedAllTransactions)}
                selectedItemsLength={selectedItemsLength}
                totalItems={totalItems}
                shouldShowTextButton={selectAllButtonVisible}
                onAllCheckboxPress={onAllCheckboxPress}
                CheckboxComponent={isTableHeader ? TableCheckbox : Checkbox}
            />
        </View>
    );

    return (
        <View
            style={[
                styles.searchListHeaderContainerStyle,
                isLargeScreenWidth ? [styles.listTableHeaderCompact, styles.searchListHeaderTableStyle, styles.mh5] : styles.listTableHeader,
                isLargeScreenWidth && shouldSplitGroups && styles.searchListHeaderTableStickyOverlap,
                // Resize lines hang below the column header, so keep them above the rows. Without one there are no handles.
                !!columnResize && !!SearchTableHeader && styles.zIndex1,
                isTableHeader && [styles.pv0, styles.pb0],
            ]}
            // Resize line starts here; sticky header height and group width are measured here.
            dataSet={{...(columnResize ? TABLE_ROW_DATA_SET : {}), ...(SearchTableHeader ? PINNED_HEADER_ROW_DATA_SET : {})}}
        >
            {!shouldPinCheckbox && selectAllCheckbox}
            {/* The header's pinned group covers the headings scrolling beneath with the header's own background. */}
            <PinnedGroupBackgroundContext.Provider value={styles.searchListHeaderTableStyle.backgroundColor}>
                {shouldPinCheckbox ? <PinnedHeaderLeadingContext.Provider value={selectAllCheckbox}>{SearchTableHeader}</PinnedHeaderLeadingContext.Provider> : SearchTableHeader}
            </PinnedGroupBackgroundContext.Provider>
        </View>
    );
}

export default SelectionTopBar;
