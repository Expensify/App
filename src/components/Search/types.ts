import type {ChartDataPoint} from '@components/Charts';
import type {PaymentMethod} from '@components/KYCWall/types';
import type {SelectionListStyle} from '@components/SelectionList/types';

import type {SearchKey} from '@libs/SearchKeyUtils';
import type {SearchTypeMenuItem} from '@libs/SearchSuggestionUtils';

import type CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Report, ReportAction, SearchResults, Transaction, TransactionViolation} from '@src/types/onyx';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import type IconAsset from '@src/types/utils/IconAsset';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {
    ReportActionListItemType,
    SearchListItem,
    TaskListItemType,
    TransactionCardGroupListItemType,
    TransactionCategoryGroupListItemType,
    TransactionDayGroupListItemType,
    TransactionGroupListItemType,
    TransactionListItemType,
    TransactionMemberGroupListItemType,
    TransactionMerchantGroupListItemType,
    TransactionMonthGroupListItemType,
    TransactionQuarterGroupListItemType,
    TransactionTagGroupListItemType,
    TransactionApproverGroupListItemType,
    TransactionViolationGroupListItemType,
    TransactionPaidByGroupListItemType,
    TransactionWorkflowStageGroupListItemType,
    TransactionHandledByGroupListItemType,
    TransactionWeekGroupListItemType,
    TransactionWithdrawalIDGroupListItemType,
    TransactionYearGroupListItemType,
} from './SearchList/ListItem/types';

/** A header check that covers a selected transaction through a group other than the one it is stored under */
type OtherGroupCheck = {
    /** The group-by count at the header check, lowered if that count falls. A rise past it means a new expense joined. */
    claimedGroupCount?: number;
};

/** An expense unchecked out of a group checked while collapsed, as it was when unchecked */
type UncheckedGroupRow = SelectedTransactionInfo & {
    /**
     * The group's count when the expense was unchecked, raised if the count rises while it's still there. Once the expense is deleted or merged, the
     * group leaves it out until the count falls below this, since the count and total keep it until the group's search runs again.
     */
    groupCountWhenUnchecked?: number;
};

/** Model of the selected transaction */
type SelectedTransactionInfo = {
    /** The transaction itself */
    transaction?: Transaction;

    /** Whether the transaction is selected */
    isSelected: boolean;

    /** If the transaction can be rejected */
    canReject: boolean;

    /** If the transaction can be put on hold */
    canHold: boolean;

    /** If the transaction can be splitted */
    canSplit: boolean;

    /** If the transaction has been splitted */
    hasBeenSplit: boolean;

    /** Whether the transaction is currently held */
    isHeld: boolean;

    /** If the transaction can be removed from hold */
    canUnhold: boolean;

    /** The action that can be performed for the transaction */
    action: ValueOf<typeof CONST.SEARCH.ACTION_TYPES>;

    /** The reportID of the transaction */
    reportID?: string;

    /** The policyID tied to the report the transaction is reported on */
    policyID: string | undefined;

    /** The transaction amount as a magnitude, used for bulk pay. Signed only on the reconcile path. */
    amount: number;

    /** The signed amount the row displays */
    displayAmount: number;

    /** The transaction currency */
    currency: string;

    /** The transaction converted amount in `groupCurrency` currency */
    groupAmount?: number;

    /** The group currency if the transaction is grouped. Defaults to the active policy currency if group has no target currency */
    groupCurrency?: string;

    /** The exchange rate of the transaction if the transaction is grouped. Defaults to the exchange rate against the active policy currency if group has no target currency */
    groupExchangeRate?: number;

    /** The currency conversion rate from the transaction currency to the report currency */
    currencyConversionRate?: string;

    /** Whether it is the only expense of the parent expense report */
    isFromOneTransactionReport: boolean;

    /** Account ID of the report owner */
    ownerAccountID?: number;

    reportAction?: ReportAction;

    report?: Report;

    /** The group key this transaction belongs to when in a grouped view */
    groupKey?: string;

    /** Whether the transaction was selected through its group header */
    isSelectedViaGroup?: boolean;

    /**
     * Other groups whose header check also covers the transaction, each with the group-by count it was checked at, when one expense can sit in several
     * groups (as with violations). `groupKey` stays the group the row is stored under, so loading or unchecking another group changes only that group's check.
     */
    otherGroupChecks?: Record<string, OtherGroupCheck>;

    /** Whether every transaction in the group is selected. Only a fully loaded group earns it, and a partly loaded one can only keep it. */
    isEntireGroupSelected?: boolean;

    /** The group-by count at the header check, lowered if that count falls. A rise past it means a new expense joined. */
    claimedGroupCount?: number;

    /** Set on a group selected under its own key: the totals the server returned for it, keyed by the breakdown each
     * one belongs to. The client cannot derive them, since the group stands for rows it never loaded. */
    groupTotalsByBreakdown?: Partial<Record<SearchFooterTotal, number>>;

    /**
     * Set on a group checked while collapsed whose expenses were then unchecked one by one under other groups, keyed like their rows, each as it was when
     * unchecked. The group's entry stands for every other expense in it, so its count and total leave these out.
     */
    uncheckedRows?: Record<string, UncheckedGroupRow>;

    /** The group's count when the selection last covered all of it, so a rise past it means a new expense joined */
    coveredGroupCount?: number;

    /** Set on a row a refresh left off its group's loaded page and kept selected, whose amount and flags date from when it last loaded */
    isKeptOffPage?: boolean;
};

/** Model of selected transactions */
type SelectedTransactions = Record<string, SelectedTransactionInfo>;

/** Model of selected reports */
type SelectedReports = {
    reportID: string | undefined;
    policyID: string | undefined;
    action: ValueOf<typeof CONST.SEARCH.ACTION_TYPES>;
    canPay: boolean;
    canApprove: boolean;
    canSubmit: boolean;
    canChangeApprover: boolean;
    canReject: boolean;
    total: number;
    currency?: string;
    chatReportID: string | undefined;
    managerID?: number;
    ownerAccountID?: number;
    parentReportActionID?: string;
    parentReportID?: string;
    type?: string;
};

/** Model of payment data used by Search bulk actions */
type PaymentData = {
    reportID: string;
    amount: number;
    paymentType: ValueOf<typeof CONST.IOU.PAYMENT_TYPE>;
    payAsBusiness?: boolean;
    bankAccountID?: number;
    fundID?: number;
    policyID?: string;
    adminsChatReportID?: string;
    adminsCreatedReportActionID?: number;
    expenseChatReportID?: string;
    expenseCreatedReportActionID?: number;
    customUnitRateID?: string;
    customUnitID?: string;
    ownerEmail?: string;
    policyName?: string;
};
type BulkPaySelectionData = {
    bankAccountID?: number;
    payAsBusiness?: boolean;
    paymentMethod?: string;
};

type SortOrder = ValueOf<typeof CONST.SEARCH.SORT_ORDER>;
type SearchColumnType = ValueOf<typeof CONST.SEARCH.TABLE_COLUMNS>;

/** A row child that isn't a data column: the selection checkbox before the columns, or the arrow after them. */
type SearchTableRowSlot = ValueOf<typeof CONST.SEARCH.TABLE_ROW_SLOTS>;

/** Everything a Search table row lays out in order, so the table can be sized to exactly what its rows render. */
type SearchTableColumn = SearchColumnType | SearchTableRowSlot;
type SearchSortBy = SearchColumnType | ValueOf<typeof CONST.SEARCH.SORT_BY_COLUMNS>;
type ExpenseSearchStatus = ValueOf<typeof CONST.SEARCH.STATUS.EXPENSE>;
type ExpenseReportSearchStatus = ValueOf<typeof CONST.SEARCH.STATUS.EXPENSE_REPORT>;
type InvoiceSearchStatus = ValueOf<typeof CONST.SEARCH.STATUS.INVOICE>;
type TripSearchStatus = ValueOf<typeof CONST.SEARCH.STATUS.TRIP>;
type TripRoomSearchStatus = ValueOf<typeof CONST.SEARCH.TRIP_STATUS>;
type TaskSearchStatus = ValueOf<typeof CONST.SEARCH.STATUS.TASK>;
type SingularSearchStatus = ExpenseSearchStatus | ExpenseReportSearchStatus | InvoiceSearchStatus | TripSearchStatus | TripRoomSearchStatus | TaskSearchStatus;
type SearchGroupBy = ValueOf<typeof CONST.SEARCH.GROUP_BY>;
type SearchView = ValueOf<typeof CONST.SEARCH.VIEW>;
type SearchFooterCount = ValueOf<typeof CONST.SEARCH.FOOTER_COUNT>;
type SearchFooterTotal = ValueOf<typeof CONST.SEARCH.FOOTER_TOTAL>;
type SearchCompareMode = ValueOf<typeof CONST.SEARCH.COMPARE>;
type SearchChartMetric = ValueOf<typeof CONST.SEARCH.CHART_METRIC>;
type SearchChartCountDimension = ValueOf<typeof CONST.SEARCH.CHART_COUNT_DIMENSION>;
// PieChart is not implemented so we exclude it here to prevent TypeScript errors in `SearchChartView.tsx`.
type ChartView = Exclude<SearchView, 'table'>;
type TableColumnSize = ValueOf<typeof CONST.SEARCH.TABLE_COLUMN_SIZES>;

/** A table column's heading: its label or icon, and how it sorts. */
type SearchColumnConfig = {
    columnName: SearchColumnType;
    translationKey: TranslationPaths | undefined;
    icon?: IconAsset;
    isColumnSortable: boolean;
    sortColumnName?: SearchSortBy;
    canEdit?: boolean;
};
type SearchDatePreset = ValueOf<typeof CONST.SEARCH.DATE_PRESETS>;
type SearchWithdrawalType = ValueOf<typeof CONST.SEARCH.WITHDRAWAL_TYPE>;
type SearchWithdrawalStatus = Array<ValueOf<typeof CONST.SEARCH.SETTLEMENT_STATUS>>;
type SearchPaidStatus = Array<ValueOf<typeof CONST.SEARCH.PAID_STATUS>>;
type SearchApprovalChange = Array<ValueOf<typeof CONST.SEARCH.APPROVAL_CHANGE>>;
type SyntaxFilterKey = ValueOf<typeof CONST.SEARCH.SYNTAX_FILTER_KEYS>;

type SearchCustomColumnIds =
    | ValueOf<typeof CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE>
    | ValueOf<typeof CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE_REPORT>
    | ValueOf<typeof CONST.SEARCH.TYPE_CUSTOM_COLUMNS.TRIP>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.CARD>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.FROM>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.WITHDRAWAL_ID>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.CATEGORY>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.MERCHANT>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.TAG>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.DAY>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.MONTH>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.WEEK>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.YEAR>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.QUARTER>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.APPROVER>
    | ValueOf<typeof CONST.SEARCH.GROUP_CUSTOM_COLUMNS.VIOLATION>;

type SearchQueryContextValue = {
    currentSearchHash: number;
    currentSimilarSearchHash: number;
    currentSearchKey: SearchKey | undefined;
    currentSearchQueryJSON: Readonly<SearchQueryJSON> | undefined;
    currentDefaultSearchQueryJSON: SearchQueryJSON | undefined;
    currentDefaultSearchQueryFilterKeys: Set<QueryFilterKey>;
    suggestedSearches: Partial<Record<SearchKey, SearchTypeMenuItem>>;
    shouldResetSearchQuery: boolean;
    isWaitingForCardFeedData?: boolean;
    /** Keeps the Search header visible while the query waits for a default feed before it can run. */
    pendingCardSearchQueryJSON?: SearchQueryJSON;
};

type SearchQueryActionsValue = {
    setShouldResetSearchQuery: (shouldReset: boolean) => void;
    getSearchKeyForQuery: (queryJSON: SearchQueryJSON | undefined) => SearchKey | undefined;
    /**
     * Lets event handlers read the current search key without re-rendering the component when it changes.
     * Call only from event handlers, as a value read during render can be stale. Use `useSearchQueryContext().currentSearchKey` when rendering.
     */
    getCurrentSearchKey: () => SearchKey | undefined;
};

type SearchResultsContextValue = {
    currentSearchResults: SearchResults | undefined;
    currentSearchTransactionsByReportID: Map<string, Transaction[]>;
    currentSearchViolations: OnyxCollection<TransactionViolation[]>;
    /** Whether we're on a main to-do search and should use live Onyx data instead of snapshots */
    shouldUseLiveData: boolean;
    sortedReportIDs: ReadonlyArray<string | undefined>;
    sortedReportIDsAnsweredOffset: number;
    nextPageState: SearchNextPageState;
    shouldShowFiltersBarLoading: boolean;
    lastSearchType: string | undefined;
};

type SearchNextPageState = {
    /** Whether the server may still have a page after the loaded ones */
    canLoadNextPage: boolean;

    /** Whether a request the next page has to wait for is running */
    isLoadingNextPage: boolean;

    /** Whether the last page request failed */
    didLastPageFail: boolean;

    /** Offset of the last page the results hold */
    loadedOffset: number;

    /** Offset of the last page whose response arrived */
    answeredOffset: number;

    /** Row cap of a live (to-do) search */
    liveRowLimit: number;
};

type LoadNextPageOptions = {
    /** Rows the caller holds, before any cap */
    rowCount: number;

    shouldCalculateTotals?: boolean;

    /** Whether a page whose request failed can be asked for again */
    shouldRetryFailedPage?: boolean;

    skipWaitForWrites?: boolean;
};

/** The offset the caller now waits for and whether its request went out, or `undefined` when the call changed nothing */
type LoadNextPageResult = {wantedOffset: number | undefined; isRequested: boolean} | undefined;

type SearchResultsActionsValue = {
    setSortedReportIDs: (ids: ReadonlyArray<string | undefined>, owner: string, answeredOffset: number) => void;
    clearSortedReportIDs: (owner: string) => void;
    loadNextPage: (options: LoadNextPageOptions) => LoadNextPageResult;
    setShouldShowFiltersBarLoading: (shouldShow: boolean) => void;
    setLastSearchType: (type: string | undefined) => void;
};

type SearchSelectionContextValue = {
    currentSelectedTransactionReportID: string | undefined;
    selectedTransactions: SelectedTransactions;
    /** Loaded transactions explicitly excluded from an all-matching selection. */
    excludedTransactions: SelectedTransactions;
    selectedTransactionIDs: string[];
    selectedReports: SelectedReports[];
    shouldTurnOffSelectionMode: boolean;
    /** True when at least one transaction is selected. */
    hasSelectedTransactions: boolean;
    areAllMatchingItemsSelected: boolean;
};

/** The exclusions and the select-all-matching flag from the same state update as the selection map, so an updater never combines a new map with stale values */
type PreviousSelectionSlices = {
    excludedTransactions: SelectedTransactions;
    areAllMatchingItemsSelected: boolean;
};

type SearchSelectionActionsValue = {
    /**
     * If you want to set `selectedTransactionIDs`, pass an array as the first argument, object/record otherwise.
     * The optional `data` argument lets callers atomically update `selectedReports` in the same commit
     * to avoid a transient render where the two pieces of state are out of sync.
     */
    setSelectedTransactions: {
        (selectedTransactionIDs: string[], unused?: undefined): void;
        (selectedTransactions: SelectedTransactions, data?: SearchData): void;
    };
    /**
     * Atomically transform the current selection. The updater receives the previous selection map and returns the
     * next one, so callers (e.g. the screen-level write actions) can read-modify-write without subscribing to — and
     * thus re-rendering on — selection state. Passing `data` derives `selectedReports` in the same commit; passing
     * `totalSelectableItemsCount` unchecks "select all matching" when the new selection no longer covers every item.
     * `shouldPreserveAllMatchingSelection` keeps that mode active for row toggles and records removed rows as exclusions.
     * `shouldClearAllMatchingSelectionWhenEmpty` exits that mode when no selected rows or additional results remain.
     * `reconciledExcludedTransactions` refreshes or prunes exclusions when the underlying search data changes.
     * `deselectedWithoutEntry` names keys deselected while they had no entry of their own, such as a group excluded whole,
     * which the previous/next diff cannot see leave.
     */
    applySelection: (
        updater: (previousSelectedTransactions: SelectedTransactions, previousSelection: PreviousSelectionSlices) => SelectedTransactions,
        options?: {
            data?: SearchData;
            totalSelectableItemsCount?: number;
            shouldPreserveAllMatchingSelection?: boolean;
            shouldClearAllMatchingSelectionWhenEmpty?: boolean;
            reconciledExcludedTransactions?: SelectedTransactions;
            deselectedWithoutEntry?: SelectedTransactions;
        },
    ) => void;
    /** Read on demand without subscribing, so a handler can anchor from the live selection without re-rendering every row */
    getSelectedTransactions: () => SelectedTransactions;
    getExcludedTransactions: () => SelectedTransactions;
    getAreAllMatchingItemsSelected: () => boolean;
    setSelectedReports: (reports: SelectedReports[]) => void;
    setCurrentSelectedTransactionReportID: (reportID: string | undefined) => void;
    /** If you want to clear `selectedTransactionIDs`, pass `true` as the first argument */
    clearSelectedTransactions: {
        (hash?: number, shouldTurnOffSelectionMode?: boolean): void;
        (clearIDs: true, unused?: undefined): void;
    };
    /** Takes an expense out of the selection after an action on it. A deleted expense leaves its group. One rejected or moved stays in it, which makes a group checked through its header a partial selection */
    removeTransaction: (transactionID: string | undefined, options: {isDeleted: boolean}) => void;
    selectAllMatchingItems: (on: boolean) => void;
};

/** The displayed (filtered, grouped) search rows. A homogeneous list of one of the four list-item kinds. */
type SearchData = TransactionListItemType[] | TransactionGroupListItemType[] | ReportActionListItemType[] | TaskListItemType[];

/**
 * Stable-identity selection write actions consumed by rows and the table header. Provided at screen level by
 * `SearchWriteActionsProvider` (which owns the screen-derived data the actions operate on) and kept on its own
 * context — separate from both the selection state context and the bulk-action setters — so pressing a checkbox
 * never re-renders consumers that only need to dispatch.
 */
type SearchRowSelectionActionsValue = {
    /** Toggle selection of a single transaction row or a group (report / grouped rows). `shiftKey` extends a range. */
    toggle: (item: SearchListItem, itemTransactions?: TransactionListItemType[], shiftKey?: boolean) => void;
    /** Toggle selection of all currently selectable items. */
    toggleAll: () => void;
};

/** Lets whoever owns a group's expanded state say whether a shift+click range may reach the rows it renders. */
type SearchShiftRangeGroupsActions = {
    addGroupToRange: (groupKey: string) => void;
    removeGroupFromRange: (groupKey: string) => void;
    /** Changes when the registry is dropped for a new search, so a group left open across the change reopens */
    registryGeneration: number | undefined;
};

/** Composed value of all three Search state contexts. Kept as a union for callers that need the full bag shape (e.g. test fixtures, action `searchContext` payloads). */
type SearchStateContextValue = SearchQueryContextValue & SearchResultsContextValue & SearchSelectionContextValue;

/** Composed value of all three Search actions contexts. See `SearchStateContextValue`. */
type SearchActionsContextValue = SearchQueryActionsValue & SearchResultsActionsValue & SearchSelectionActionsValue;

type ASTNode = {
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;
    left: SyntaxFilterKey | ASTNode;
    right: string | ASTNode | string[];
};

type QueryFilter = {
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;
    value: string | number;
};

type Filter = {
    value: string[] | undefined;
    isNegated: boolean;
};

// Report fields are dynamic keys, that policies can configure. They match:
// reportField-<key> : Normal report field
// reportField<modifier>-<key> : Report field with a modifier, such as On, After, Before, Not, so that we can handle Dates and negation
type ReportFieldTextKey = `${typeof CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}${string}`;
type ReportFieldNegatedKey = `${typeof CONST.SEARCH.REPORT_FIELD.NOT_PREFIX}${string}`;
type ReportFieldDateKey = `${typeof CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX}${ValueOf<typeof CONST.SEARCH.DATE_MODIFIERS>}-${string}`;
type ReportFieldKey = ReportFieldTextKey | ReportFieldDateKey | ReportFieldNegatedKey;

type SearchTextFilterKeys =
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_ID
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_USER_ID
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_PAYROLL_ID
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.ORDER_DEAL_NUMBERS
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT
    | ReportFieldTextKey;

type SearchDateFilterKeys =
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN
    | ReportFieldTextKey;

type SearchDateKey = `${SearchDateFilterKeys}${ValueOf<typeof CONST.SEARCH.DATE_MODIFIERS>}` | ReportFieldDateKey;

type SearchAmountFilterKeys =
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED;
type SearchAmountValues = Partial<Record<ValueOf<typeof CONST.SEARCH.AMOUNT_MODIFIERS>, string>>;

type UserFriendlyKey = ValueOf<typeof CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS>;
type QueryFilterKey = SyntaxFilterKey | ReportFieldTextKey;
type QueryFilters = Array<{
    key: QueryFilterKey;
    filters: QueryFilter[];
}>;

type SearchFilterKey =
    | QueryFilterKey
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.COLUMNS
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LEFT_PINNED_COLUMNS
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.RIGHT_PINNED_COLUMNS
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.COMPARE
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_LEVEL
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS;

/** A filter key the way query text spells it: its user-friendly spelling, `report-field-` plus the name for a report field, or the key itself when it has no user-friendly spelling */
type SearchQueryTextKey =
    | UserFriendlyKey
    | `${typeof CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.REPORT_FIELD}${string}`
    | SearchFilterKey
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER;

type RawFilterKey = SyntaxFilterKey | ValueOf<typeof CONST.SEARCH.SYNTAX_ROOT_KEYS>;

type RawQueryFilter = {
    key: RawFilterKey;
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;
    value: string | string[];
    isDefault?: boolean;
};

type SearchQueryString = string;

type SearchQueryAST = {
    type: SearchDataTypes;
    sortBy: SearchSortBy;
    sortOrder: SortOrder;
    groupBy?: SearchGroupBy;
    view: SearchView;
    filters: ASTNode;
    rawFilterList?: RawQueryFilter[];
    columns?: SearchCustomColumnIds | SearchCustomColumnIds[];
    /** Columns moved to the table's start, in the order they were pinned. They change only how the table is laid out, so they never change the search's hash. */
    leftPinnedColumns?: SearchColumnType | SearchColumnType[];
    /** Columns moved to the table's end, in the order they were pinned. */
    rightPinnedColumns?: SearchColumnType | SearchColumnType[];
    groupColumns?: SearchColumnType[];
    limit?: number;
    compare?: SearchCompareMode;

    /** 1-based position; omitted queries retain full-tag grouping and text matching. */
    tagLevel?: number;

    /** Encoded ancestor path for an exact level-aware tag filter; empty selects independent tags. */
    tagParent?: string;

    /** Violation names left out of each expense's violations, so an expense still matches through its other violations */
    excludedViolations?: string[];
};

type SearchQueryJSON = {
    inputQuery: SearchQueryString;
    hash: number;
    /** Hash used for putting queries in recent searches list. It ignores sortOrder and sortBy, because we want to treat queries differing only in sort params as the same query */
    recentSearchHash: number;
    /** Use similarSearchHash to test if two searchers are similar i.e. have same filters but not necessary same values */
    similarSearchHash: number;
    flatFilters: QueryFilters;
    isViewExplicitlySet?: boolean;
} & SearchQueryAST;

/** The query whose results are on screen and the query of the search the user is on, named so the two can't be swapped. */
type ShownAndCurrentSearchQueries = {
    /** The query whose results are on screen */
    shownQueryJSON: SearchQueryJSON;

    /** The query of the search the user is on */
    currentSearchQueryJSON: SearchQueryJSON;
};

type SearchAutocompleteResult = {
    autocomplete: SearchAutocompleteQueryRange | null;
    ranges: SearchAutocompleteQueryRange[];
};

type SearchAutocompleteQueryRange = {
    key: SearchFilterKey;
    negated?: boolean;
    length: number;
    start: number;
    value: string;
};

type SearchParams = {
    queryJSON: Readonly<SearchQueryJSON>;
    searchKey: SearchKey | undefined;
    offset: number;
    shouldCalculateTotals: boolean;
    isLoading: boolean;
    shouldSaveRecentSearch?: boolean;
};

type BankAccountMenuItem = {
    text: string;
    description: string;
    icon: IconAsset;
    methodID: number | undefined;
    value: PaymentMethod;
};

/** Union type representing all possible grouped transaction item types used in chart views */
type GroupedItem =
    | TransactionMemberGroupListItemType
    | TransactionCardGroupListItemType
    | TransactionWithdrawalIDGroupListItemType
    | TransactionCategoryGroupListItemType
    | TransactionMerchantGroupListItemType
    | TransactionTagGroupListItemType
    | TransactionDayGroupListItemType
    | TransactionMonthGroupListItemType
    | TransactionWeekGroupListItemType
    | TransactionYearGroupListItemType
    | TransactionQuarterGroupListItemType
    | TransactionApproverGroupListItemType
    | TransactionViolationGroupListItemType
    | TransactionPaidByGroupListItemType
    | TransactionWorkflowStageGroupListItemType
    | TransactionHandledByGroupListItemType;

type SearchChartDataRow = {
    /** The point plotted on the chart */
    point: ChartDataPoint;

    /** The grouped search result the point was built from, left out for a point only the compared period has */
    item?: GroupedItem;
};

type SearchFilterCommonProps<T> = {
    value: T;
    selectionListTextInputStyle?: StyleProp<ViewStyle>;
    selectionListStyle?: SelectionListStyle;
    autoFocus?: boolean;
    ready?: boolean;
    isNegatable?: boolean;
    footer?: React.ReactNode;
    onChange: (value: T) => void;
};

export type {
    SearchNextPageState,
    LoadNextPageOptions,
    LoadNextPageResult,
    OtherGroupCheck,
    SelectedTransactionInfo,
    UncheckedGroupRow,
    SelectedTransactions,
    SearchColumnType,
    SearchTableColumn,
    SearchTableRowSlot,
    SearchSortBy,
    SearchDateFilterKeys,
    SearchDateKey,
    SearchAmountFilterKeys,
    SearchAmountValues,
    SearchQueryJSON,
    SearchQueryString,
    ShownAndCurrentSearchQueries,
    ReportFieldKey,
    ReportFieldTextKey,
    ReportFieldDateKey,
    ReportFieldNegatedKey,
    SortOrder,
    SearchStateContextValue,
    SearchActionsContextValue,
    SearchQueryContextValue,
    SearchQueryActionsValue,
    SearchResultsContextValue,
    SearchResultsActionsValue,
    SearchSelectionContextValue,
    SearchSelectionActionsValue,
    SearchData,
    SearchRowSelectionActionsValue,
    SearchShiftRangeGroupsActions,
    ASTNode,
    QueryFilter,
    Filter,
    QueryFilters,
    QueryFilterKey,
    SyntaxFilterKey,
    RawQueryFilter,
    SearchFilterKey,
    UserFriendlyKey,
    SearchQueryTextKey,
    SearchAutocompleteResult,
    PaymentData,
    BulkPaySelectionData,
    SearchAutocompleteQueryRange,
    SearchParams,
    TableColumnSize,
    SearchColumnConfig,
    SearchGroupBy,
    SearchView,
    SearchFooterCount,
    SearchFooterTotal,
    SearchCompareMode,
    ChartView,
    SingularSearchStatus,
    SearchDatePreset,
    SearchWithdrawalType,
    SearchWithdrawalStatus,
    SearchPaidStatus,
    SearchApprovalChange,
    SelectedReports,
    SearchTextFilterKeys,
    BankAccountMenuItem,
    SearchCustomColumnIds,
    GroupedItem,
    SearchChartDataRow,
    SearchChartMetric,
    SearchChartCountDimension,
    SearchFilterCommonProps,
};
