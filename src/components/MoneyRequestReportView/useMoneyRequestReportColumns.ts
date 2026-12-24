import type {SearchColumnType, TableColumnSize} from '@components/Search/types';

import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useStableArrayReference from '@hooks/useStableArrayReference';
import useStyleUtils from '@hooks/useStyleUtils';
import useWindowDimensions from '@hooks/useWindowDimensions';

import getReportDetailsColumns, {getConfiguredReportDetailsColumns} from '@libs/getReportDetailsColumns';
import {hasVendorFeature} from '@libs/PolicyUtils';
import {isIOUReport} from '@libs/ReportUtils';
import {getTableMinWidth, hasFlexColumn, isTransactionAmountTooLong, isTransactionTaxAmountTooLong} from '@libs/SearchUIUtils';
import shouldShowTransactionPostedYear from '@libs/TransactionUtils/shouldShowTransactionPostedYear';
import shouldShowTransactionYear from '@libs/TransactionUtils/shouldShowTransactionYear';

import type {GetReportTableColumnStylesParams} from '@styles/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {StableReport} from '@src/selectors/Report';
import type * as OnyxTypes from '@src/types/onyx';

type UseMoneyRequestReportColumnsParams = {
    /** The money request report containing the transactions */
    report: StableReport;

    /** The workspace to which the report belongs */
    policy: OnyxTypes.Policy | undefined;

    /** List of transactions belonging to one report */
    transactions: OnyxTypes.Transaction[];

    /** Report actions of the report, used to decide whether the comments column shows */
    reportActions: OnyxTypes.ReportAction[];

    /** Measured width of the list the table lays out in; falls back to the window width until measured */
    availableWidth?: number;
};

type UseMoneyRequestReportColumnsResult = {
    /** The columns the table renders, in order */
    columnsToShow: SearchColumnType[];

    /** Width bucket of the date column */
    dateColumnSize: TableColumnSize;

    /** Width bucket of the posted-date column */
    postedColumnSize: TableColumnSize;

    /** Width bucket of the amount column */
    amountColumnSize: TableColumnSize;

    /** Width bucket of the tax-amount column */
    taxAmountColumnSize: TableColumnSize;

    /** Which columns render in their wider variant, as the header and rows are told */
    columnSizeOptions: GetReportTableColumnStylesParams;

    /** Narrowest width the table rows lay out at, including the checkbox, arrow, gaps and padding */
    minTableWidth: number;

    /** True when the table is wider than the list and needs its own horizontal scroller */
    shouldScrollHorizontally: boolean;

    /** True when the rows render as the table rather than as cards at medium width */
    shouldShowTableAtMediumWidth: boolean;

    /** True when the Columns button shows above the table */
    shouldShowColumnsButton: boolean;

    /** True when opened from an IOU report, which hides column customization */
    isExpenseReportViewFromIOUReport: boolean;
};

function hasVisibleComments(reportActions: readonly OnyxTypes.ReportAction[]): boolean {
    return Object.values(reportActions ?? {}).some((action) => (action?.childVisibleActionCount ?? 0) > 0);
}

/**
 * Derives which columns the transaction table shows and how wide they are, from the report's
 * transactions and the user's saved column preferences.
 */
function useMoneyRequestReportColumns({report, policy, transactions, reportActions, availableWidth}: UseMoneyRequestReportColumnsParams): UseMoneyRequestReportColumnsResult {
    const [reportDetailsColumns] = useOnyx(ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS);
    const StyleUtils = useStyleUtils();
    const {windowWidth} = useWindowDimensions();
    const {shouldUseNarrowLayout} = useResponsiveLayoutOnWideRHP();
    const {isBetaEnabled} = usePermissions();

    // Always use default columns for money request report view (don't use user-customized search columns)
    const isExpenseReportViewFromIOUReport = isIOUReport(report);
    const shouldShowCommentsColumn = hasVisibleComments(reportActions);
    // The saved column list is account-wide, so the vendor column only shows on reports whose workspace has the vendor feature.
    const isVendorColumnAvailable = hasVendorFeature(policy, isBetaEnabled(CONST.BETAS.VENDOR_MATCHING));
    const configuredColumns = getConfiguredReportDetailsColumns(reportDetailsColumns, isVendorColumnAvailable);
    const columnsToShow = useStableArrayReference(
        getReportDetailsColumns({
            report,
            policy,
            transactions,
            columns: configuredColumns,
            shouldShowCommentsColumn,
            isVendorColumnAvailable,
        }),
    );

    const isAmountColumnWide = transactions.some((transaction) => isTransactionAmountTooLong(transaction));
    const isTaxAmountColumnWide = transactions.some((transaction) => isTransactionTaxAmountTooLong(transaction));
    const shouldShowYearForSomeTransaction = transactions.some((transaction) => shouldShowTransactionYear(transaction));
    const shouldShowPostedYearForSomeTransaction = transactions.some((transaction) => shouldShowTransactionPostedYear(transaction));

    const columnSizeOptions: GetReportTableColumnStylesParams = {
        isDateColumnWide: shouldShowYearForSomeTransaction,
        isPostedColumnWide: shouldShowPostedYearForSomeTransaction,
        isAmountColumnWide,
        isTaxAmountColumnWide,
        shouldRemoveTotalColumnFlex: hasFlexColumn(columnsToShow),
    };

    // Use the widths the columns render at; flex columns (Merchant, Category...) would shrink to 0, so give them the free-text floor.
    const columnMinWidths: Partial<Record<SearchColumnType, number>> = {};
    for (const column of columnsToShow) {
        const {width, flex} = StyleUtils.getReportTableColumnStyles(column, columnSizeOptions);
        const declaredWidth = typeof width === 'number' ? width : 0;
        columnMinWidths[column] = flex ? Math.max(declaredWidth, CONST.TABLES.DYNAMIC_COLUMNS.MIN_FREE_TEXT_COLUMN_WIDTH) : declaredWidth;
    }

    const minTableWidth = getTableMinWidth(columnsToShow, undefined, undefined, columnMinWidths, true);

    // The report pane is narrower than the window, so compare against the pane.
    const tableWidth = availableWidth && availableWidth > 0 ? availableWidth : windowWidth;
    const shouldScrollHorizontally = !shouldUseNarrowLayout && minTableWidth > tableWidth;

    // IOU reports always use the default columns, so they have nothing to customize.
    const shouldShowColumnsButton = !shouldUseNarrowLayout && !isExpenseReportViewFromIOUReport;

    // The cards show a fixed set of fields and ignore the selected columns, so wherever the Columns button shows, the
    // rows render as the table and every change in Columns is visible.
    const shouldShowTableAtMediumWidth = shouldScrollHorizontally || shouldShowColumnsButton;

    return {
        columnsToShow,
        dateColumnSize: shouldShowYearForSomeTransaction ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL,
        postedColumnSize: shouldShowPostedYearForSomeTransaction ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL,
        amountColumnSize: isAmountColumnWide ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL,
        taxAmountColumnSize: isTaxAmountColumnWide ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL,
        columnSizeOptions,
        minTableWidth,
        shouldScrollHorizontally,
        shouldShowTableAtMediumWidth,
        shouldShowColumnsButton,
        isExpenseReportViewFromIOUReport,
    };
}

export default useMoneyRequestReportColumns;
