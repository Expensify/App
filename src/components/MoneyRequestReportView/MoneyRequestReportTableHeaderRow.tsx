import Checkbox from '@components/Checkbox';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {useSearchSelectionContext} from '@components/Search/SearchContext';
import type {SearchColumnType, SearchSortBy, SortOrder, TableColumnSize} from '@components/Search/types';
import type {CheckboxProps} from '@components/SelectionButton';
import TableCheckbox from '@components/Table/TableCheckbox';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import type {SortableColumnName} from '@libs/ReportUtils';
import {hasFlexColumn} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import React from 'react';
import {View} from 'react-native';

import MoneyRequestReportTableHeader from './MoneyRequestReportTableHeader';

type MoneyRequestReportTableHeaderRowProps = {
    /** IDs of the rows Select All selects. The checkbox's checked state comes from the same list, so the two cannot disagree */
    selectableTransactionIDs: string[];

    /** Called when the Select All checkbox is pressed. The list decides whether to select every selectable row or clear the selection */
    onToggleAll: () => void;

    /** The report's offline pending action, shown as feedback on the whole row */
    pendingAction: PendingAction | undefined;

    /** The columns the table renders, in order */
    columns: SearchColumnType[];

    /** The column the table is currently sorted by */
    sortBy: SortableColumnName;

    /** The current sort direction */
    sortOrder: SortOrder;

    /** Column-header sort handler */
    onSortPress: (selectedSortBy: SearchSortBy, selectedSortOrder: SortOrder) => void;

    /** Width bucket of the date column */
    dateColumnSize: TableColumnSize;

    /** Width bucket of the posted-date column */
    postedColumnSize: TableColumnSize;

    /** Width bucket of the amount column */
    amountColumnSize: TableColumnSize;

    /** Width bucket of the tax-amount column */
    taxAmountColumnSize: TableColumnSize;

    /** True when the rows render as the table at medium width, so the column headers must stay visible */
    shouldShowTableAtMediumWidth: boolean;

    /** Replaces each column's heading. See `SortableTableHeader`. */
    children?: React.ReactNode;
};

/**
 * The transaction table's header row: the select-all checkbox plus the sortable column headers.
 */
function MoneyRequestReportTableHeaderRow({
    selectableTransactionIDs,
    onToggleAll,
    pendingAction,
    columns,
    sortBy,
    sortOrder,
    onSortPress,
    dateColumnSize,
    postedColumnSize,
    amountColumnSize,
    taxAmountColumnSize,
    shouldShowTableAtMediumWidth,
    children,
}: MoneyRequestReportTableHeaderRowProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {isMediumScreenWidth} = useResponsiveLayout();
    const {shouldUseNarrowLayout} = useResponsiveLayoutOnWideRHP();
    const {selectedTransactionIDs} = useSearchSelectionContext();
    const selectedTransactionIDSet = new Set(selectedTransactionIDs);
    const isSelectAllChecked = selectableTransactionIDs.length > 0 && selectableTransactionIDs.every((transactionID) => selectedTransactionIDSet.has(transactionID));

    const isDesktopTableLayout = !shouldUseNarrowLayout;

    const selectAllCheckboxProps: CheckboxProps = {
        sentryLabel: CONST.SENTRY_LABEL.REPORT.TABLE_HEADER_SELECT_ALL,
        onPress: onToggleAll,
        accessibilityLabel: translate('accessibilityHints.selectAllTransactions'),
        isIndeterminate: selectedTransactionIDs.length > 0 && !isSelectAllChecked,
        isChecked: isSelectAllChecked,
    };

    return (
        <OfflineWithFeedback pendingAction={pendingAction}>
            <View
                style={[
                    styles.dFlex,
                    styles.flexRow,
                    !isDesktopTableLayout && styles.pl5,
                    isDesktopTableLayout ? styles.pr11 : styles.pr16,
                    styles.alignItemsCenter,
                    isDesktopTableLayout && [styles.highlightBG, styles.tableTopRadius, styles.mh5],
                    StyleUtils.getSelectedBorderBottomStyle(selectedTransactionIDs.length > 0),
                ]}
            >
                <View
                    style={[
                        styles.dFlex,
                        styles.flexRow,
                        styles.alignItemsCenter,
                        styles.pv2,
                        !isDesktopTableLayout && styles.pr4,
                        StyleUtils.getPaddingLeft(variables.w12),
                        isDesktopTableLayout && [styles.alignSelfStretch, styles.tableGroupRowMinHeight],
                    ]}
                >
                    {isDesktopTableLayout ? (
                        <TableCheckbox
                            {...selectAllCheckboxProps}
                            rowPaddingStyle={styles.pv2}
                            // The click area's right padding keeps the 12px gap before the first heading
                            style={styles.mr0}
                        />
                    ) : (
                        <Checkbox {...selectAllCheckboxProps} />
                    )}
                    {isMediumScreenWidth && !shouldShowTableAtMediumWidth && <Text style={[styles.labelStrong]}>{translate('workspace.people.selectAll')}</Text>}
                </View>
                {(!isMediumScreenWidth || shouldShowTableAtMediumWidth) && (
                    <MoneyRequestReportTableHeader
                        shouldShowSorting
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        shouldRemoveTotalColumnFlex={hasFlexColumn(columns)}
                        columns={columns}
                        dateColumnSize={dateColumnSize}
                        postedColumnSize={postedColumnSize}
                        amountColumnSize={amountColumnSize}
                        taxAmountColumnSize={taxAmountColumnSize}
                        onSortPress={onSortPress}
                    >
                        {children}
                    </MoneyRequestReportTableHeader>
                )}
            </View>
        </OfflineWithFeedback>
    );
}

export default MoneyRequestReportTableHeaderRow;
