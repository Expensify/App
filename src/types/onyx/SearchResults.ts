import type {
    ReportActionListItemType,
    TaskListItemType,
    TransactionGroupListItemType,
    TransactionListItemType,
    TransactionReportGroupListItemType,
    TripListItemType,
} from '@components/Search/SearchList/ListItem/types';
import type {SearchFooterTotal, SearchGroupBy, SearchSortBy, SortOrder} from '@components/Search/types';

import type CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type ONYXKEYS from '@src/ONYXKEYS';
import type PrefixedRecord from '@src/types/utils/PrefixedRecord';

import type {ValueOf} from 'type-fest';

import type {BankName} from './Bank';
import type {PendingAction, Errors} from './OnyxCommon';
import type PersonalDetails from './PersonalDetails';
import type Policy from './Policy';
import type Report from './Report';
import type ReportAction from './ReportAction';
import type ReportMetadata from './ReportMetadata';
import type ReportNameValuePairs from './ReportNameValuePairs';
import type Transaction from './Transaction';
import type {TransactionViolation} from './TransactionViolation';

/** Types of search data */
type SearchDataTypes = ValueOf<typeof CONST.SEARCH.DATA_TYPES>;

/** Model of search list item data type */
type ListItemDataType<C extends SearchDataTypes, G extends SearchGroupBy | undefined> = C extends typeof CONST.SEARCH.DATA_TYPES.CHAT
    ? ReportActionListItemType[]
    : C extends typeof CONST.SEARCH.DATA_TYPES.TASK
      ? TaskListItemType[]
      : C extends typeof CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT | typeof CONST.SEARCH.DATA_TYPES.BILL
        ? TransactionReportGroupListItemType[]
        : C extends typeof CONST.SEARCH.DATA_TYPES.TRIP
          ? TripListItemType[] | TransactionListItemType[]
          : G extends SearchGroupBy
            ? TransactionGroupListItemType[]
            : TransactionListItemType[];

/** Model of search result state */
type SearchResultsInfo = {
    /** Current search results offset/cursor */
    offset: number;

    type: SearchDataTypes;

    /** The hash of the current search */
    hash: number;

    /** Client-only query string this snapshot was searched with, used to add optimistic expenses to matching snapshots */
    inputQuery?: string;

    /** Client-only footer breakdown the snapshot's `total` answers. Written once a response lands, as it can replace `snapshot.search` */
    footerTotal?: SearchFooterTotal;

    /** Whether the user can fetch more search results */
    hasMoreResults: boolean;

    /** Whether the user has any valid data on the current search type, for instance,
     * whether they have created any invoice yet when the search type is invoice */
    hasResults: boolean;

    isLoading: boolean;
    sortBy: SearchSortBy;

    /** The sort order of the current search */
    sortOrder: SortOrder;

    /** Explicit lifecycle state of the most recent search request for this snapshot.
     * Optional because snapshots persisted before this field existed (and snapshots written by
     * non-search actions) may not carry it.
     *
     * Search pages use this state to decide whether to show a loading skeleton. If the app reloads while
     * the state is `loading`, `useSearchPageSetup` starts the search again. `search()` ignores the call when
     * the same request is already running. */
    state?: ValueOf<typeof CONST.SEARCH.SNAPSHOT_STATE>;

    /** Whether the results were copied from the same search with other columns. The server's answer replaces the whole snapshot, which clears it. */
    isCopy?: boolean;

    /** Whether a copy was made for a column that the server hasn't answered for, so values that are only sent when their column is shown can be missing. */
    isMissingColumnValues?: boolean;

    /** jsonCode of the most recent failed search response for this snapshot. Cleared when a new request starts.
     *
     * The error view reads it to tell an invalid query, where retrying cannot help, apart from a retryable
     * failure. That verdict otherwise lives in component state, which a reload resets while the errored
     * snapshot survives, so without this a reload would offer a pointless Retry. */
    responseJsonCode?: number;

    /** Client-only validation message key. Cleared when a new search starts so a previous failure cannot supply its message. */
    errorTranslationKey?: TranslationPaths;

    /** The number of results */
    count?: number;

    /** The number of matching reports across all pages, returned by the server for expense-report searches.
     * Distinct from `count`, which is the number of expenses; used to label "Select all matching" on the Reports tab. */
    reportCount?: number;

    /** Expense reports a to-do search's responses held since its count. Those this device listed and no longer does come off `reportCount`. */
    countedReportIDs?: Record<string, boolean>;

    /** The total spend */
    total?: number;

    /** The currency of the total spend */
    currency?: string;

    /** The date from which violation snapshots are available for search */
    violationSnapshotStartedAt?: string;
};

/** The action that can be performed for the transaction */
type SearchTransactionAction = ValueOf<typeof CONST.SEARCH.ACTION_TYPES>;

/** Model of a trip room returned by a trip search sent with shouldReturnTripRooms */
type SearchTrip = Report & {
    /** When the trip starts */
    startDate?: string;

    /** When the trip ends */
    endDate?: string;

    /** The trip's status, worked out by the backend */
    status?: ValueOf<typeof CONST.SEARCH.TRIP_STATUS>;

    /** The account ID of the traveler, who created the trip room */
    travelerAccountID?: number;
};

/** Model of tasks search result */
type SearchTask = {
    /** The type of the response */
    type: ValueOf<typeof CONST.SEARCH.DATA_TYPES>;

    /** The account ID of the user who created the task */
    accountID: number;

    /** When the task was created */
    created: string;

    /** The description of the task that needs to be done */
    description: string;

    /** The person the task was assigned to */
    managerID: number;

    /** The chat report that the task was created in */
    parentReportID: string;

    /** The ID of the report that the task is associated with */
    reportID: string;

    /** The title of the task */
    reportName: string;

    /** The state of the task */
    stateNum: ValueOf<typeof CONST.REPORT.STATE_NUM>;

    /** The status of the task */
    statusNum: ValueOf<typeof CONST.REPORT.STATUS_NUM>;
};

/** Fields every grouped search result carries, whatever it is grouped by */
type SearchGroupBase = {
    /** Number of transactions */
    count: number;

    /** Total value of transactions */
    total: number;

    /** Currency of total value */
    currency: string;

    /** The group's share of `search.total` in percentage points */
    percentOfTotal?: number;

    /** Total value of the group's reimbursable transactions. Absent on an answer that predates the per-group breakdowns, where it means unknown rather than zero. */
    reimbursableTotal?: number;

    /** Total value of the group's non-reimbursable transactions. Absent on an answer that predates the per-group breakdowns, where it means unknown rather than zero. */
    nonReimbursableTotal?: number;

    /** Total value of the group's billable transactions. Absent on an answer that predates the per-group breakdowns, where it means unknown rather than zero. */
    billableTotal?: number;

    /** Total value of the group's non-billable transactions. Absent on an answer that predates the per-group breakdowns, where it means unknown rather than zero. */
    nonBillableTotal?: number;

    /** Set to `delete` while every expense in the group is being deleted, so the row can leave the list before the next Search response drops the group */
    pendingAction?: PendingAction;
};

/** Model of member grouped search result */
type SearchMemberGroup = SearchGroupBase & {
    /** Account ID */
    accountID: number;

    /** Average time the member's reports spent in the charted workflow stage, in seconds. Only Insights returns it, and it is null when no report completed the stage. */
    averageDuration?: number | null;
};

/** Data used to localize a card feed label in Search. */
type SearchFeedLabel = {type: 'literal' | 'default'; name: string; ownerAccountID?: number} | {type: 'personal' | 'deleted' | 'travel'};

/** Model of card grouped search result */
type SearchCardGroup = SearchGroupBase & {
    /** Cardholder account ID */
    accountID: number;

    /** Bank name */
    bank: string;

    /** Card name */
    cardName: string;

    /** Card ID */
    cardID: number;

    /** Last four Primary Account Number digits */
    lastFourPAN: string;

    /** Expensify Card program (e.g. `TRAVEL_US`) */
    feedCountry?: string;

    /** Null displays blank; older snapshots omit this and look up the feed name locally. */
    feedLabel?: SearchFeedLabel | null;
};

/** Model of withdrawal ID grouped search result */
type SearchWithdrawalIDGroup = SearchGroupBase & {
    /** Withdrawal ID */
    entryID: number;

    /** Masked account number */
    accountNumber: string;

    bankName: BankName;

    /** When the withdrawal completed */
    debitPosted: string;

    /** Settlement state (5/6/7=failed, 8=cleared, others=pending) */
    state: number;

    /** What the company was debited, when the settlement converted currencies */
    debitedAmount?: number;

    /** Currency the company was debited in */
    debitedCurrency?: string;

    /** What the employee was credited, when the settlement converted currencies */
    creditedAmount?: number;

    /** Currency the employee was credited in */
    creditedCurrency?: string;

    /** Workspace ID for the grouped settlement */
    policyID?: string;

    /** Expensify Card program for the grouped settlement */
    feedCountry?: string;

    /** The feed the settlement belongs to; absent when it spans more than one feed */
    fundID?: number;

    /** Whether the current user may export this settlement as a statement PDF (set by the backend, which applies the same admin authorization it uses to generate the PDF) */
    canExportStatement?: boolean;

    /** Whether this group is an ACH cash back credit rather than a card settlement withdrawal */
    isCashBack?: boolean;

    /** The feed a cash back credit was paid through; matches the fundID of that feed's settlements */
    domainAccountID?: number;
};

/** Model of category grouped search result */
type SearchCategoryGroup = SearchGroupBase & {
    /** Category name */
    category: string;
};

/** Model of merchant grouped search result */
type SearchMerchantGroup = SearchGroupBase & {
    /** Merchant name */
    merchant: string;
};

/** Model of tag grouped search result */
type SearchTagGroup = SearchGroupBase & {
    /** Tag name */
    tag: string;

    /** 1-based position; absent on legacy full-tag groups. */
    tagLevel?: number;

    /** Encoded ancestor path for dependent tags, empty for independent tags. */
    parentTagPath?: string;
};

/** Average time a time bucket's reports spent in each workflow stage, in seconds. Only Insights returns them, and each is null when no report completed that stage. */
type SearchWorkflowStageDurations = {
    /** From creation to submission */
    submitAverageTime?: number | null;

    /** From submission to approval */
    approveAverageTime?: number | null;

    /** From approval to payment */
    reimburseAverageTime?: number | null;
};

/** Model of day grouped search result */
type SearchDayGroup = SearchGroupBase &
    SearchWorkflowStageDurations & {
        /** Date in YYYY-MM-DD format */
        day: string;
    };

/** Model of month grouped search result */
type SearchMonthGroup = SearchGroupBase &
    SearchWorkflowStageDurations & {
        /** Year */
        year: number;

        /** Month (1-12) */
        month: number;
    };

/** Model of week grouped search result */
type SearchWeekGroup = SearchGroupBase &
    SearchWorkflowStageDurations & {
        /** Week start date in YYYY-MM-DD format */
        week: string;
    };

/** Model of year grouped search result */
type SearchYearGroup = SearchGroupBase &
    SearchWorkflowStageDurations & {
        /** Year */
        year: number;
    };

/** Model of quarter grouped search result */
type SearchQuarterGroup = SearchGroupBase &
    SearchWorkflowStageDurations & {
        /** Year */
        year: number;

        /** Quarter (1-4) */
        quarter: number;
    };

/** Model of approver grouped search result */
type SearchApproverGroup = SearchGroupBase & {
    /** Account ID of the approver */
    accountID: number;

    /** Average time the approver's reports spent in the charted workflow stage, in seconds. Only Insights returns it, and it is null when no report completed the stage. */
    averageDuration?: number | null;
};

/** Model of violation type grouped search result */
type SearchViolationGroup = SearchGroupBase & {
    /** Violation name, e.g. `missingComment` */
    violation: string;
};

/** Model of workflow stage grouped search result */
type SearchWorkflowStageGroup = SearchGroupBase & {
    /** The workflow stage the group's reports spent time in */
    workflowStage: ValueOf<typeof CONST.SEARCH.WORKFLOW_STAGES>;

    /** Average time the group's reports spent in the stage, in seconds */
    averageDuration: number | null;
};

/** Model of a grouped search result counting reports by who finished a workflow stage. Only Insights returns it. */
type SearchHandledByGroup = SearchGroupBase & {
    /** Whether people, an AI agent or rules finished the stage */
    handledBy: ValueOf<typeof CONST.INSIGHTS.HANDLED_BY_SOURCE>;

    /** The AI agent's account ID, set only when `handledBy` is `agent` */
    accountID?: number;

    /** Average time the group's reports spent in the stage, in seconds, null when no report finished it */
    averageDuration: number | null;
};

/** Any group entry of a grouped search result */
type SearchGroup =
    | SearchMemberGroup
    | SearchCardGroup
    | SearchWithdrawalIDGroup
    | SearchCategoryGroup
    | SearchMerchantGroup
    | SearchTagGroup
    | SearchDayGroup
    | SearchMonthGroup
    | SearchWeekGroup
    | SearchYearGroup
    | SearchQuarterGroup
    | SearchApproverGroup
    | SearchViolationGroup
    | SearchWorkflowStageGroup
    | SearchHandledByGroup;

/** Model of an expense in the search results */
type SearchTransaction = Transaction & {
    /** Whether the expense was ever rejected, only returned when the Rejected column is shown or sorted by */
    declined?: boolean;

    /** Submit-time violation names without those the submitter dismissed, only returned with a has:submitted-violation filter */
    submittedViolations?: string[];

    /** Approve-time violation names without those the submitter dismissed, only returned with a has:approved-violation filter */
    approvedViolations?: string[];

    /** Fallback feed name from older Search snapshots. */
    feedName?: string;

    /** Null displays blank; older snapshots omit this and use feedName. */
    feedLabel?: SearchFeedLabel | null;
};

/** Model of a report in the search results */
type SearchReport = Report & {
    /** Whether the expense report was ever rejected, only returned when the Rejected column is shown or sorted by */
    declined?: boolean;

    /** Approval changes made on the report, each listed once in the order it first happened. Only returned when the Approval change column is shown or sorted by. It is null when the report has none. */
    approvalChange?: Array<ValueOf<typeof CONST.SEARCH.APPROVAL_CHANGE>> | null;
};

/** SearchResultDataType */
type SearchResultDataType = PrefixedRecord<typeof ONYXKEYS.COLLECTION.TRANSACTION, SearchTransaction> &
    Partial<Record<typeof ONYXKEYS.PERSONAL_DETAILS_LIST, Record<string, PersonalDetails> | undefined>> &
    PrefixedRecord<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS, Record<string, ReportAction>> &
    Partial<PrefixedRecord<typeof ONYXKEYS.COLLECTION.REPORT_METADATA, ReportMetadata>> &
    // Trip rooms returned by a trip search carry the trip's fields on top of the report
    PrefixedRecord<typeof ONYXKEYS.COLLECTION.REPORT, SearchTrip> &
    PrefixedRecord<typeof ONYXKEYS.COLLECTION.REPORT, SearchReport> &
    PrefixedRecord<typeof ONYXKEYS.COLLECTION.POLICY, Policy> &
    PrefixedRecord<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, TransactionViolation[]> &
    PrefixedRecord<typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, ReportNameValuePairs> &
    PrefixedRecord<typeof CONST.SEARCH.GROUP_PREFIX, SearchGroup>;

/** Model of search results */
type SearchResults = {
    /** Identifies the GetInsights response that filled this snapshot, if any. */
    insightsResponseID?: string;

    search: SearchResultsInfo;
    data: SearchResultDataType;

    /** Groups an Insights ranking chart left out of `data` because the user excluded them, so their values can still be listed */
    excludedGroups?: PrefixedRecord<typeof CONST.SEARCH.GROUP_PREFIX, SearchGroup>;

    /** Keys of the results in `data`, in the order the server sorted them */
    orderedKeys?: string[];

    /** Whether search data is being fetched from server */
    isLoading?: boolean;

    /** Whether search data fetch has failed */
    errors?: Errors;
};

export default SearchResults;

export type {
    ListItemDataType,
    SearchTask,
    SearchTrip,
    SearchTransaction,
    SearchReport,
    SearchTransactionAction,
    SearchDataTypes,
    SearchResultsInfo,
    SearchResultDataType,
    SearchGroupBase,
    SearchGroup,
    SearchMemberGroup,
    SearchCardGroup,
    SearchFeedLabel,
    SearchWithdrawalIDGroup,
    SearchCategoryGroup,
    SearchMerchantGroup,
    SearchTagGroup,
    SearchDayGroup,
    SearchMonthGroup,
    SearchWorkflowStageDurations,
    SearchWeekGroup,
    SearchYearGroup,
    SearchQuarterGroup,
    SearchApproverGroup,
    SearchViolationGroup,
    SearchWorkflowStageGroup,
    SearchHandledByGroup,
};
