import type {SearchFilterKey, SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {ValueOf} from 'type-fest';

type SearchKey = ValueOf<typeof CONST.SEARCH.SEARCH_KEYS> | `${typeof CONST.SEARCH.SAVED_SEARCH_PREFIX}${string}`;

type ReportKey = `${typeof ONYXKEYS.COLLECTION.REPORT}${string}`;

const EXPENSE_REPORT_TODO_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([
    CONST.SEARCH.SEARCH_KEYS.SUBMIT,
    CONST.SEARCH.SEARCH_KEYS.APPROVE,
    CONST.SEARCH.SEARCH_KEYS.PAY,
    CONST.SEARCH.SEARCH_KEYS.EXPORT,
]);

const TODO_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([...EXPENSE_REPORT_TODO_SEARCH_KEYS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);

/**
 * Filter keys whose positive values must stay equal to the search's defaults for a query to keep its search key.
 * My Expenses and My Reports are scoped by From; bill to-do badges count only the current user's bills, so changing
 * their action or user filter leaves the tab.
 */
const SEARCH_KEY_STRICT_FILTER_KEYS: Partial<Record<SearchKey, ReadonlyArray<ValueOf<typeof CONST.SEARCH.SYNTAX_FILTER_KEYS>>>> = {
    [CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]: [CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM],
    [CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]: [CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM],
    [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]: [CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION, CONST.SEARCH.SYNTAX_FILTER_KEYS.TO],
    [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]: [CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION, CONST.SEARCH.SYNTAX_FILTER_KEYS.PAYER],
};

/** Searches that exist only for the flatNav beta. My Expenses replaces the seeded saved search of the same name. */
const FLAT_NAV_ONLY_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS, CONST.SEARCH.SEARCH_KEYS.INVOICES]);

/** Searches that exist only for the flatNav and accountingWorkflows betas, because they live in an Accounting subtab */
const ACCOUNTING_WORKFLOWS_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([
    CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT,
    CONST.SEARCH.SEARCH_KEYS.MISSING_CODING,
    CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY,
]);

/** Searches that exist only for the newDotBillPay beta, because bills stay hidden without it */
const BILLS_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([CONST.SEARCH.SEARCH_KEYS.BILLS, CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);

const DATA_TYPE_TO_SEARCH_KEY: Partial<Record<SearchDataTypes, SearchKey>> = {
    [CONST.SEARCH.DATA_TYPES.EXPENSE]: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
    [CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT]: CONST.SEARCH.SEARCH_KEYS.REPORTS,
    [CONST.SEARCH.DATA_TYPES.BILL]: CONST.SEARCH.SEARCH_KEYS.BILLS,
    [CONST.SEARCH.DATA_TYPES.TRIP]: CONST.SEARCH.SEARCH_KEYS.TRIPS,
    [CONST.SEARCH.DATA_TYPES.INVOICE]: CONST.SEARCH.SEARCH_KEYS.INVOICES,
};

function savedSearchIDToSearchKey(id: string): SearchKey {
    return `${CONST.SEARCH.SAVED_SEARCH_PREFIX}${id}`;
}

function searchKeyToSavedSearchID(key: string | undefined) {
    return key?.startsWith(CONST.SEARCH.SAVED_SEARCH_PREFIX) ? key.replace(CONST.SEARCH.SAVED_SEARCH_PREFIX, '') : undefined;
}

function isExistingSearchKey(value: string | undefined, suggestedSearchKeys: SearchKey[], savedSearchIDs: string[]): value is SearchKey {
    if (!value) {
        return false;
    }

    const savedSearchID = searchKeyToSavedSearchID(value);
    if (savedSearchID) {
        return savedSearchIDs.includes(savedSearchID);
    }

    return suggestedSearchKeys.some((searchKey) => searchKey === value);
}

function getSearchKeyForDataType(type: SearchDataTypes | undefined): SearchKey | undefined {
    return type ? DATA_TYPE_TO_SEARCH_KEY[type] : undefined;
}

/**
 * One stored layout per search, kept across filter changes. Includes the data type, since a saved search can be edited
 * to another type with other columns. Queries matching no search share their data type's layout.
 */
function getSearchColumnResizingID(type: SearchDataTypes, searchKey: SearchKey | undefined): string {
    const dataTypeResizingID = `${CONST.TABLES.COLUMN_RESIZING_IDS.SEARCH_PREFIX}:${type}`;
    return searchKey ? `${dataTypeResizingID}:${searchKey}` : dataTypeResizingID;
}

/** Whether both queries filter by the exact same positive values for `filterKey`, ignoring order. A query without that filter matches none. */
function haveSamePositiveFilterValues(queryJSON: SearchQueryJSON | undefined, otherQueryJSON: SearchQueryJSON | undefined, filterKey: SearchFilterKey): boolean {
    const getValues = (json: SearchQueryJSON | undefined) => {
        const filters = json?.flatFilters.filter((filter) => filter.key === filterKey).flatMap((filter) => filter.filters);
        return filters?.length && filters.every((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO)
            ? new Set(filters.map((filter) => filter.value.toString()))
            : undefined;
    };
    const values = getValues(queryJSON);
    const otherValues = getValues(otherQueryJSON);
    return !!values && !!otherValues && values.size === otherValues.size && [...values].every((value) => otherValues.has(value));
}

function haveSameFromFilter(queryJSON: SearchQueryJSON | undefined, otherQueryJSON: SearchQueryJSON | undefined) {
    return haveSamePositiveFilterValues(queryJSON, otherQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
}

function isReportEntry(key: string): key is ReportKey {
    return key.startsWith(ONYXKEYS.COLLECTION.REPORT);
}

export {
    ACCOUNTING_WORKFLOWS_SEARCH_KEYS,
    BILLS_SEARCH_KEYS,
    EXPENSE_REPORT_TODO_SEARCH_KEYS,
    FLAT_NAV_ONLY_SEARCH_KEYS,
    getSearchColumnResizingID,
    getSearchKeyForDataType,
    haveSameFromFilter,
    haveSamePositiveFilterValues,
    isExistingSearchKey,
    isReportEntry,
    savedSearchIDToSearchKey,
    SEARCH_KEY_STRICT_FILTER_KEYS,
    searchKeyToSavedSearchID,
    TODO_SEARCH_KEYS,
};
export type {ReportKey, SearchKey};
