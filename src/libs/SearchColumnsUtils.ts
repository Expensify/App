/** Which Search table columns users can pick, which they can't remove, and which an export leaves out. Reads only CONST, so the query utils can use it without importing the UI utils. */
import type {ReportFieldTextKey, SearchColumnType, SearchCustomColumnIds, SearchGroupBy, SearchSortBy} from '@components/Search/types';

import CONST from '@src/CONST';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

const groupByRequiredColumns: Partial<Record<SearchGroupBy, SearchCustomColumnIds[]>> = {
    [CONST.SEARCH.GROUP_BY.FROM]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM],
    [CONST.SEARCH.GROUP_BY.CARD]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_CARD],
    [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID],
    [CONST.SEARCH.GROUP_BY.CATEGORY]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY],
    [CONST.SEARCH.GROUP_BY.MERCHANT]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT],
    [CONST.SEARCH.GROUP_BY.TAG]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG],
    [CONST.SEARCH.GROUP_BY.DAY]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY],
    [CONST.SEARCH.GROUP_BY.MONTH]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH],
    [CONST.SEARCH.GROUP_BY.WEEK]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK],
    [CONST.SEARCH.GROUP_BY.YEAR]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_YEAR],
    [CONST.SEARCH.GROUP_BY.QUARTER]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_QUARTER],
    [CONST.SEARCH.GROUP_BY.APPROVER]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER],
    [CONST.SEARCH.GROUP_BY.VIOLATION]: [CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION],
};

/** The columns users can pick for a table of this data type, or of this grouping. */
function getCustomColumns(value?: SearchDataTypes | SearchGroupBy): SearchCustomColumnIds[] {
    switch (value) {
        case CONST.SEARCH.DATA_TYPES.EXPENSE:
            return Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE);
        case CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT:
        case CONST.SEARCH.DATA_TYPES.BILL:
            return Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE_REPORT);
        case CONST.SEARCH.DATA_TYPES.INVOICE:
            return Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.INVOICE);
        case CONST.SEARCH.DATA_TYPES.TASK:
            return Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.TASK);
        case CONST.SEARCH.DATA_TYPES.TRIP:
            return Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.TRIP);
        case CONST.SEARCH.DATA_TYPES.CHAT:
            return Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.CHAT);
        case CONST.SEARCH.GROUP_BY.CARD:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.CARD);
        case CONST.SEARCH.GROUP_BY.FROM:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.FROM);
        case CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.WITHDRAWAL_ID);
        case CONST.SEARCH.GROUP_BY.CATEGORY:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.CATEGORY);
        case CONST.SEARCH.GROUP_BY.MERCHANT:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.MERCHANT);
        case CONST.SEARCH.GROUP_BY.TAG:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.TAG);
        case CONST.SEARCH.GROUP_BY.DAY:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.DAY);
        case CONST.SEARCH.GROUP_BY.MONTH:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.MONTH);
        case CONST.SEARCH.GROUP_BY.WEEK:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.WEEK);
        case CONST.SEARCH.GROUP_BY.YEAR:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.YEAR);
        case CONST.SEARCH.GROUP_BY.QUARTER:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.QUARTER);
        case CONST.SEARCH.GROUP_BY.APPROVER:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.APPROVER);
        case CONST.SEARCH.GROUP_BY.VIOLATION:
            return Object.values(CONST.SEARCH.GROUP_CUSTOM_COLUMNS.VIOLATION);
        default:
            return [];
    }
}

/** Names each report field column after its field. Workspaces name their own fields, so these labels aren't translations. */
type ReportFieldColumnNames = Record<ReportFieldTextKey, string>;

/** Whether a column shows a report field, which only reports have. */
function isReportFieldColumn(column: string): column is ReportFieldTextKey {
    return column.startsWith(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX);
}

/** The part of a report field's search keys that names the field, after the prefix saying how it's filtered. */
function getReportFieldNameAsKey(fieldName: string): string {
    return fieldName.toLowerCase().replaceAll(' ', '-');
}

/** Rebuilds a readable report field name from the part of its keys that names it, for when the field itself isn't at hand. */
function getReportFieldNameFromKey(nameAsKey: string): string {
    return nameAsKey
        .split('-')
        .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
        .join(' ');
}

/** The key a report field's filter and column share, so fields with the same name in different workspaces share one. */
function getReportFieldKeyFromName(fieldName: string): ReportFieldTextKey {
    return `${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}${getReportFieldNameAsKey(fieldName)}`;
}

/** Whether a table of this data type can show report field columns. Reports show their own fields, and expenses show their report's. */
function canShowReportFieldColumns(value?: SearchDataTypes | SearchGroupBy): boolean {
    return value === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT || value === CONST.SEARCH.DATA_TYPES.EXPENSE;
}

/** The columns of a grouped table's expenses. Report field columns only show on ungrouped tables, so a grouping added after picking them leaves them out. */
function getGroupedExpenseColumns(columns: SearchCustomColumnIds[] | undefined): SearchCustomColumnIds[] | undefined {
    return columns?.filter((column) => !isReportFieldColumn(column));
}

/**
 * Whether users can pick a column for a table of this data type, or of this grouping. Reports and expenses can also show any
 * report field, and which ones exist depends on the user's workspaces, so those columns aren't listed in CONST.
 */
function isCustomColumn(column: SearchSortBy, value?: SearchDataTypes | SearchGroupBy): boolean {
    if (canShowReportFieldColumns(value) && isReportFieldColumn(column)) {
        return true;
    }
    return getCustomColumns(value).some((customColumn) => customColumn === column);
}

/**
 * Columns users can't remove. At least one column has to flex for the table to lay out, and the totals make sense in
 * every expense table, so they always stay. A search filtering by violations also keeps the column showing them.
 */
function getRequiredSearchColumns(shouldRequireViolationsColumn: boolean): Set<SearchCustomColumnIds> {
    const requiredColumns = new Set<SearchCustomColumnIds>([CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TOTAL, ...Object.values(groupByRequiredColumns).flat()]);

    if (shouldRequireViolationsColumn) {
        requiredColumns.add(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
    }

    return requiredColumns;
}

/**
 * Whether a column can be saved and shown for a search. The Violations column only applies to a search that filters by violations, since
 * only those searches return violation data, so it's left out of every other search.
 */
function isColumnAvailableForViolationFilter(column: string, hasViolationFilter: boolean): boolean {
    return hasViolationFilter || column !== CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS;
}

const NON_EXPORTABLE_COLUMNS = new Set<SearchColumnType>([CONST.SEARCH.TABLE_COLUMNS.AVATAR, CONST.SEARCH.TABLE_COLUMNS.ACTION]);

function getExportableColumns(columns: SearchColumnType[]): SearchColumnType[] {
    return columns.filter((column) => !NON_EXPORTABLE_COLUMNS.has(column));
}

function getSortByForColumn(column: SearchColumnType): SearchSortBy {
    // The trip columns sort by the trip search's own sort keys
    if (column === CONST.SEARCH.TABLE_COLUMNS.START_DATE) {
        return CONST.SEARCH.TABLE_COLUMNS.DATE;
    }
    if (column === CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME) {
        return CONST.SEARCH.TABLE_COLUMNS.TITLE;
    }
    if (column === CONST.SEARCH.TABLE_COLUMNS.TRAVELER) {
        return CONST.SEARCH.TABLE_COLUMNS.FROM;
    }
    if (column === CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE) {
        return CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE;
    }
    if (column === CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE) {
        return CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE;
    }
    return column;
}

export {
    canShowReportFieldColumns,
    groupByRequiredColumns,
    getCustomColumns,
    getExportableColumns,
    getGroupedExpenseColumns,
    getReportFieldKeyFromName,
    getReportFieldNameAsKey,
    getReportFieldNameFromKey,
    getRequiredSearchColumns,
    getSortByForColumn,
    isColumnAvailableForViolationFilter,
    isCustomColumn,
    isReportFieldColumn,
};
export type {ReportFieldColumnNames};
