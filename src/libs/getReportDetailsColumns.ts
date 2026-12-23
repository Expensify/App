/** Shares the report column preference and data-driven defaults across the table, picker and expense fields. */
import type {SearchCustomColumnIds} from '@components/Search/types';

import CONST from '@src/CONST';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import {isBillableEnabledOnPolicy} from './MoneyRequestReportUtils';
import {isPolicyTaxEnabled} from './PolicyUtils';
import {isIOUReport} from './ReportUtils';
import {getColumnsToShow, getRequiredExpenseFieldsColumns, isReportDetailsCustomColumn} from './SearchUIUtils';
import {hasNonReimbursableTransactions} from './TransactionUtils';

type GetReportDetailsColumnsParams = {
    report: Report | undefined;
    policy: Policy | undefined;
    transactions: Transaction[];
    columns?: SearchCustomColumnIds[];
    shouldShowCommentsColumn?: boolean;
    isVendorColumnAvailable?: boolean;
    shouldUseWorkspaceColumnPreferences?: boolean;
    fallbackPolicyID?: string;
};

function getConfiguredReportDetailsColumns(columns: readonly string[] | undefined, isVendorColumnAvailable: boolean): SearchCustomColumnIds[] {
    const configuredColumns = (columns ?? []).filter(isReportDetailsCustomColumn);
    return isVendorColumnAvailable ? configuredColumns : configuredColumns.filter((column) => column !== CONST.SEARCH.TABLE_COLUMNS.VENDOR);
}

function getReportDetailsColumns({
    report,
    policy,
    transactions,
    columns,
    shouldShowCommentsColumn,
    isVendorColumnAvailable,
    shouldUseWorkspaceColumnPreferences,
    fallbackPolicyID,
}: GetReportDetailsColumnsParams) {
    const isExpenseReportViewFromIOUReport = isIOUReport(report) && !shouldUseWorkspaceColumnPreferences;
    return getColumnsToShow({
        currentAccountID: undefined,
        data: transactions,
        report,
        // IOU report views do not expose column customization, so workspace column preferences must not alter them.
        visibleColumns: isExpenseReportViewFromIOUReport ? [] : columns,
        isExpenseReportView: true,
        isExpenseReportViewFromIOUReport,
        shouldShowBillableColumn: isBillableEnabledOnPolicy(policy),
        shouldShowCommentsColumn,
        shouldShowReimbursableColumn: hasNonReimbursableTransactions(transactions),
        reportCurrency: report?.currency,
        isPolicyTaxEnabled: isPolicyTaxEnabled(policy),
        fallbackPolicyID,
        isVendorColumnAvailable,
    });
}

type ExpenseFieldsVisibility = Record<
    | typeof CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION
    | typeof CONST.SEARCH.TABLE_COLUMNS.CATEGORY
    | typeof CONST.SEARCH.TABLE_COLUMNS.VENDOR
    | typeof CONST.SEARCH.TABLE_COLUMNS.TAG
    | typeof CONST.SEARCH.TABLE_COLUMNS.CARD
    | typeof CONST.SEARCH.TABLE_COLUMNS.TAX_RATE
    | typeof CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT
    | typeof CONST.SEARCH.TABLE_COLUMNS.ATTENDEES
    | typeof CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE
    | typeof CONST.SEARCH.TABLE_COLUMNS.BILLABLE,
    boolean
>;

/**
 * Which optional expense fields the expense details show. No configured columns shows every field.
 * Returned as one object so callers read flags instead of passing the columns around, which keeps React Compiler caching intact.
 */
function getExpenseFieldsVisibility(configuredColumns: SearchCustomColumnIds[]): ExpenseFieldsVisibility {
    const isVisible = (column: SearchCustomColumnIds) => !configuredColumns.length || getRequiredExpenseFieldsColumns().has(column) || configuredColumns.includes(column);
    return {
        [CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]: isVisible(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION),
        [CONST.SEARCH.TABLE_COLUMNS.CATEGORY]: isVisible(CONST.SEARCH.TABLE_COLUMNS.CATEGORY),
        [CONST.SEARCH.TABLE_COLUMNS.VENDOR]: isVisible(CONST.SEARCH.TABLE_COLUMNS.VENDOR),
        [CONST.SEARCH.TABLE_COLUMNS.TAG]: isVisible(CONST.SEARCH.TABLE_COLUMNS.TAG),
        [CONST.SEARCH.TABLE_COLUMNS.CARD]: isVisible(CONST.SEARCH.TABLE_COLUMNS.CARD),
        [CONST.SEARCH.TABLE_COLUMNS.TAX_RATE]: isVisible(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE),
        [CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT]: isVisible(CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT),
        [CONST.SEARCH.TABLE_COLUMNS.ATTENDEES]: isVisible(CONST.SEARCH.TABLE_COLUMNS.ATTENDEES),
        [CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE]: isVisible(CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE),
        [CONST.SEARCH.TABLE_COLUMNS.BILLABLE]: isVisible(CONST.SEARCH.TABLE_COLUMNS.BILLABLE),
    };
}

export default getReportDetailsColumns;
export {getConfiguredReportDetailsColumns, getExpenseFieldsVisibility};
