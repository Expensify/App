import type {SearchColumnType, SearchGroupBy, SearchQueryJSON} from '@components/Search/types';
import type {ListItemProps} from '@components/SelectionList/ListItem/types';
import type {ListItem} from '@components/SelectionList/types';

import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import type CONST from '@src/CONST';
import type {
    BillingGraceEndPeriod,
    CardList,
    LastPaymentMethod,
    PersonalDetails,
    PersonalDetailsList,
    Policy,
    PolicyTagLists,
    Report,
    ReportAction,
    SearchResults,
    TransactionViolation,
    TransactionViolations,
} from '@src/types/onyx';
import type {Icon} from '@src/types/onyx/OnyxCommon';
import type {
    SearchApproverGroup,
    SearchViolationGroup,
    SearchWorkflowStageGroup,
    SearchHandledByGroup,
    SearchCardGroup,
    SearchCategoryGroup,
    SearchDataTypes,
    SearchDayGroup,
    SearchMemberGroup,
    SearchMerchantGroup,
    SearchMonthGroup,
    SearchQuarterGroup,
    SearchReport,
    SearchTagGroup,
    SearchTask,
    SearchTransaction,
    SearchTransactionAction,
    SearchTrip,
    SearchWeekGroup,
    SearchWithdrawalIDGroup,
    SearchYearGroup,
} from '@src/types/onyx/SearchResults';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

type SearchListActionProps = {
    /** The last payment method used per policy */
    lastPaymentMethod?: OnyxEntry<LastPaymentMethod>;
    personalPolicyID?: string;
    /** Billing grace period end dates for workspace owners (shared across all list items) */
    userBillingGracePeriodEnds?: OnyxCollection<BillingGraceEndPeriod>;
    /** The workspace owner's billing grace period end date */
    ownerBillingGracePeriodEnd?: OnyxEntry<number>;
};

type ChatListItemProps<TItem extends ListItem> = ListItemProps<TItem> & {
    report?: Report;
    /** Called on long press of the row (opens the hold menu) */
    onLongPressRow?: (item: TItem, itemTransactions?: TransactionListItemType[]) => void;
};

type ExpenseReportListItemProps<TItem extends ListItem> = ListItemProps<TItem> &
    SearchListActionProps & {
        /** The visible columns for the report */
        columns?: SearchColumnType[];

        /** Called on long press of the row (opens the hold menu) */
        onLongPressRow?: (item: TItem, itemTransactions?: TransactionListItemType[]) => void;

        /** Whether the item's action is loading */
        isLoading?: boolean;
    };

type TransactionListItemType = ListItem &
    SearchTransaction & {
        /** Report to which the transaction belongs */
        report: Report | undefined;

        /** The date the report was submitted */
        submitted?: string;

        /** The date the report was approved */
        approved?: string;

        /** The date the report was paid */
        paid?: string;

        /** The date the report was posted */
        posted?: string;

        /** The date the report was exported */
        exported?: string;

        /** The date of the current failed export of the report, used for displaying and sorting the "Export failed" column */
        exportFailed?: string;

        /** Names of the integrations/templates the report was exported to, used for sorting the "Exported to" column */
        exportedTo?: string;

        /** Policy to which the transaction belongs */
        policy: Policy | undefined;

        /** Report IOU action to which the transaction belongs */
        reportAction: ReportAction | undefined;

        /** Transaction thread HOLD action if the transaction is on hold */
        holdReportAction: ReportAction | undefined;

        /** The personal details of the user requesting money */
        from: PersonalDetails;

        /** The personal details of the user paying the request */
        to: PersonalDetails;

        /**
         * Login of the report's manager, looked up once when the row is built from the personal details the search returned.
         */
        reportManagerLogin: string | undefined;

        /** Login of the report's owner. `from` can be the cardholder or the action author, so it can't stand in for the owner. */
        reportOwnerLogin: string | undefined;

        /** final and formatted "from" value used for displaying and sorting */
        formattedFrom: string;

        /** final and formatted "to" value used for displaying and sorting */
        formattedTo: string;

        /** final and formatted "total" value used for displaying and sorting */
        formattedTotal: number;

        /** final and formatted "merchant" value used for displaying and sorting */
        formattedMerchant: string;

        /**
         * Violation messages sorted alphabetically for the Violations column.
         */
        formattedViolations?: string;

        /**
         * Names of the violations the expense had when its report was submitted or approved, as the search's `has` filter picks them.
         * Violation groups hold the expense by these, which stay after the violation itself is resolved.
         */
        violationNames?: string[];

        /** The original amount of the transaction */
        originalAmount?: number;

        /** The original currency of the transaction */
        originalCurrency?: string;

        /** final "date" value used for sorting */
        date: string;

        /** Whether we should show the merchant column */
        shouldShowMerchant: boolean;

        /** Whether we should show the transaction year.
         * This is true if at least one transaction in the dataset was created in past years
         */
        shouldShowYear: boolean;

        /** Whether we should show the year for the submitted date.
         * This is true if at least one transaction in the dataset was submitted in past years
         */
        shouldShowYearSubmitted: boolean;

        /** Whether we should show the year for the approved date.
         * This is true if at least one transaction in the dataset was approved in past years
         */
        shouldShowYearApproved: boolean;

        /** Whether we should show the year for the paid date.
         * This is true if at least one transaction in the dataset belongs to a report paid in past years
         */
        shouldShowYearPaid?: boolean;

        /** Whether we should show the year for the posted date.
         * This is true if at least one transaction in the dataset was posted in past years
         */
        shouldShowYearPosted: boolean;

        /** Whether we should show the year for the exported date.
         * This is true if at least one transaction in the dataset was exported in past years
         */
        shouldShowYearExported: boolean;

        isAmountColumnWide: boolean;

        isTaxAmountColumnWide: boolean;

        /** Whether the action column should use its wider variant.
         * This is true if at least one transaction in the dataset is deleted.
         */
        isActionColumnWide?: boolean;

        /** Key used internally by React */
        keyForList: string;

        /** Parent selection key when this transaction is rendered inside a lazily loaded group. */
        selectionGroupKey?: string;

        /** The name of the file used for a receipt */
        filename?: string;

        /** Precomputed violations */
        violations?: TransactionViolation[];

        /** The CC for this transaction */
        cardID?: number;

        /** The display name of the purchaser card, if any */
        cardName?: string;

        /** The available actions that can be performed for the transaction */
        allActions: SearchTransactionAction[];

        /** The main action that can be performed for the transaction */
        action: SearchTransactionAction;

        /** Whether the current user can pay this report */
        canPay: boolean;

        /** Whether the current user can approve this report */
        canApprove: boolean;

        /** Whether the current user can submit this report */
        canSubmit: boolean;

        /** Whether the current user can change the approver of this report */
        canChangeApprover: boolean;

        /** The tax code of the transaction */
        taxCode?: string;
    };

type TransactionGroupListItemType = ListItem & {
    /** List of grouped transactions */
    transactions: TransactionListItemType[];

    /** Whether the report has a single transaction */
    isOneTransactionReport?: boolean;

    transactionsQueryJSON?: SearchQueryJSON;

    /** Expenses the group's own search returned that the list no longer shows, because they stopped matching it after it ran */
    hiddenTransactionIDs?: string[];

    /** Whether the group's own search has expenses it has not returned yet, which its Show more link loads */
    hasMoreTransactions?: boolean;

    /** Where the group's own search last started reading, which only its Show more link moves past the first page */
    transactionsOffset?: number;

    /** Whether the report has visible violations for user */
    hasVisibleViolations?: boolean;

    /** Whether the report was rejected (REJECTED or REJECTEDTOSUBMITTER) */
    isRejectedReport?: boolean;

    /** Total value of transactions in the group */
    total?: number;

    /** Currency of the group total */
    currency?: string;
};

type ExpenseReportListItemType = TransactionReportGroupListItemType;

type TransactionReportGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} & SearchReport & {
        /** The personal details of the user requesting money */
        from: PersonalDetails;

        /** The personal details of the user paying the request */
        to: PersonalDetails;

        /** Final and formatted "status" value used for displaying and sorting */
        formattedStatus?: string;

        /** Final and formatted "paid status" value (Marked as paid / Withdrawing / Confirmed) used for displaying and sorting */
        formattedPaidStatus?: string;

        /** Translated "approval change" values used for displaying */
        formattedApprovalChange?: string;

        /** Final and formatted "from" value used for displaying and sorting */
        formattedFrom?: string;

        /** Final and formatted "to" value used for displaying and sorting */
        formattedTo?: string;

        /** The date the report was exported */
        exported?: string;

        /** The date of the current failed export of the report, used for displaying and sorting the "Export failed" column */
        exportFailed?: string;

        /** Names of the integrations/templates the report was exported to, used for sorting the "Exported to" column */
        exportedTo?: string;

        /** The date of the report's first approval (created date of the earliest APPROVED/FORWARDED report action) */
        firstApproved?: string;

        /** The date the report was paid (created date of the latest payment report action that was not cancelled) */
        paid?: string;

        firstApproverAvatar?: AvatarSource;

        /** Account ID of the first approver (actor on the earliest APPROVED/FORWARDED report action) */
        firstApproverAccountID?: number;

        /** Final and formatted "first approver" value used for displaying and sorting */
        formattedFirstApprover?: string;

        /** The avatar of the user the report was paid by */
        paidByAvatar?: AvatarSource;

        /** Account ID of the user the report was paid by (actor on the latest payment report action) */
        paidByAccountID?: number;

        /** Final and formatted "paid by" value used for displaying and sorting */
        formattedPaidBy?: string;

        shouldShowStatusAsPending?: boolean;

        /**
         * Whether we should show the report year.
         * This is true if at least one report in the dataset was created in past years
         */
        shouldShowYear: boolean;

        /**
         * Whether we should show the year for the submitted date.
         * This is true if at least one report in the dataset was submitted in past years
         */
        shouldShowYearSubmitted: boolean;

        /**
         * Whether we should show the year for the approved date.
         * This is true if at least one report in the dataset was approved in past years
         */
        shouldShowYearApproved: boolean;

        /**
         * Whether we should show the year for the exported date.
         * This is true if at least one report in the dataset was exported in past years
         */
        shouldShowYearExported: boolean;

        /**
         * Whether we should show the year for the paid date.
         * This is true if at least one report in the dataset was paid in past years
         */
        shouldShowYearPaid?: boolean;

        /** The main action that can be performed for the report */
        action: SearchTransactionAction | undefined;

        /** The available actions that can be performed for the report */
        allActions?: SearchTransactionAction[];

        /** Whether the current user can pay this report */
        canPay: boolean;

        /** Whether the current user can approve this report */
        canApprove: boolean;

        /** Whether the current user can submit this report */
        canSubmit: boolean;

        /** Whether the current user can change the approver of this report */
        canChangeApprover: boolean;

        /** Whether the current user can reject this report, by the same check as the report's own Reject action */
        canReject: boolean;

        /** Pre-computed total display spend amount */
        totalDisplaySpend?: number;

        /** Pre-computed non-reimbursable spend amount */
        nonReimbursableSpend?: number;

        /** Pre-computed reimbursable spend amount */
        reimbursableSpend?: number;

        /** Whether the amount column should use the wide layout */
        isAmountColumnWide?: boolean;

        /** Whether the action column should use its wider variant when any transaction in the dataset is deleted */
        isActionColumnWide?: boolean;

        /** Pre-computed flag indicating whether all transactions are scanning */
        isAllScanning?: boolean;

        /** Pre-computed primary avatar icon for the report */
        primaryAvatar?: Icon;

        /** Pre-computed secondary avatar icon for the report (workspace icon for subscript display) */
        secondaryAvatar?: Icon;

        /** Layout type for the report avatar, matching CONST.REPORT_ACTION_AVATARS.TYPE */
        avatarType?: ValueOf<typeof CONST.REPORT_ACTION_AVATARS.TYPE>;
    };

type TaskListItemProps<TItem extends ListItem> = ListItemProps<TItem> & {
    /** Whether the item's action is loading */
    isLoading?: boolean;

    /** Called on long press of the row (opens the hold menu) */
    onLongPressRow?: (item: TItem, itemTransactions?: TransactionListItemType[]) => void;

    /** The copilot's accountID, read once by the list so each row doesn't subscribe to it */
    delegateAccountID: number | undefined;
};

type TaskListItemType = ListItem &
    Omit<SearchTask, 'parentReportID'> & {
        /** The chat report that the task was created in. The row is built from a report-typed search entry, which may lack it */
        parentReportID?: string;

        /** The personal details of the user who is assigned to the task */
        assignee: PersonalDetails;

        /** The personal details of the user who created the task */
        createdBy: PersonalDetails;

        /** final and formatted "assignee" value used for displaying and sorting */
        formattedAssignee: string;

        /** final and formatted "createdBy" value used for displaying and sorting */
        formattedCreatedBy: string;

        /** The name of the parent report room */
        parentReportName?: string;

        /** The icon of the parent  report room */
        parentReportIcon?: Icon;

        /** The report details of the task */
        report?: Report;

        /** Key used internally by React */
        keyForList: string;

        /**
         * Whether we should show the task year.
         * This is true if at least one task in the dataset was created in past years
         */
        shouldShowYear: boolean;
    };

type TripListItemType = ListItem &
    SearchTrip & {
        /** The personal details of the traveler */
        traveler: PersonalDetails;

        /** Final and formatted "traveler" value used for displaying and sorting */
        formattedTraveler: string;

        /** The personal details of the approver the Approver column shows, when the trip has one */
        approver?: PersonalDetails;

        /** Final and formatted "approver" value used for displaying */
        formattedApprover: string;

        /** Review when a booking waits on the current user, View otherwise */
        action: SearchTransactionAction;

        /** The trip room's name, used as the trip name */
        tripName: string;

        /** Key used internally by React */
        keyForList: string;
    };

type TripListItemProps = ListItemProps<TripListItemType> & {
    /** Columns to show */
    columns?: SearchColumnType[];
};

type ReportActionListItemType = ListItem &
    ReportAction & {
        /** The personal details of the user posting comment */
        from: PersonalDetails;

        /** final and formatted "from" value used for displaying and sorting */
        formattedFrom: string;

        /** final "date" value used for sorting */
        date: string;

        /** Key used internally by React */
        keyForList: string;

        reportName: string;
    };

type SearchListItem = TransactionListItemType | TransactionGroupListItemType | ReportActionListItemType | TaskListItemType | ExpenseReportListItemType | TripListItemType;

type TransactionCardGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.CARD} & PersonalDetails &
    SearchCardGroup & {
        /** Final and formatted "cardName" value used for displaying and sorting */
        formattedCardName?: string;

        /** Final and formatted "feedName" value used for displaying and sorting */
        formattedFeedName?: string;
    };

type TransactionMemberGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.FROM} & PersonalDetails &
    SearchMemberGroup & {
        /** Final and formatted "from" value used for displaying and sorting */
        formattedFrom?: string;
    };

type TransactionDayGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.DAY} & SearchDayGroup & {
        formattedDay: string;

        /** Compact "day" value used where space is tight, e.g. bar chart axis labels, adding the year when the groups span several years */
        shortFormattedDay: string;

        /** Day label for line chart axes, e.g. "Aug 15", adding the year only outside the current year */
        lineChartFormattedDay: string;
    };

type TransactionMonthGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.MONTH} & SearchMonthGroup & {
        formattedMonth: string;

        /** Compact "month" value used where space is tight, e.g. chart axis labels */
        shortFormattedMonth: string;

        sortKey: number;
    };

type TransactionWithdrawalIDGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID} & SearchWithdrawalIDGroup & {
        /** Final and formatted "withdrawalID" value used for displaying and sorting */
        formattedWithdrawalID?: string;

        /** Value used for sorting the "withdrawal status" column */
        settlementStatusRank?: number;

        /** Whether any withdrawn date in the current results belongs to a past year */
        shouldShowYearWithdrawn?: boolean;
    };

type TransactionCategoryGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.CATEGORY} & SearchCategoryGroup & {
        /** Final and formatted "category" value used for displaying and sorting */
        formattedCategory?: string;
    };

type TransactionMerchantGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.MERCHANT} & SearchMerchantGroup & {
        /** Final and formatted "merchant" value used for displaying and sorting */
        formattedMerchant?: string;
    };

type TransactionTagGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.TAG} & SearchTagGroup & {
        /** Final and formatted "tag" value used for displaying and sorting */
        formattedTag?: string;

        /** Selected-level display name without dependent parents; absent on legacy full-tag rows. */
        formattedTagName?: string;
    };

type TransactionWeekGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.WEEK} & SearchWeekGroup & {
        formattedWeek: string;

        /** Compact week range used where space is tight, e.g. bar chart axis labels, adding the year when the groups span several years */
        shortFormattedWeek: string;

        /** Week start label for line chart axes, e.g. "Sep 6", adding the year only outside the current year */
        lineChartFormattedWeek: string;
    };

type TransactionYearGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.YEAR} & SearchYearGroup & {
        formattedYear: string;
        sortKey: number;
    };

type TransactionQuarterGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.QUARTER} & SearchQuarterGroup & {
        formattedQuarter: string;

        /** Compact "quarter" value used where space is tight, e.g. chart axis labels */
        shortFormattedQuarter: string;

        sortKey: number;
    };

type TransactionApproverGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.APPROVER} & PersonalDetails &
    SearchApproverGroup & {
        /** Final and formatted approver name used for displaying and sorting */
        formattedApprover?: string;
    };

type TransactionViolationGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.VIOLATION} & SearchViolationGroup & {
        /** Violation name translated for display and sorting */
        formattedViolation: string;
    };

type TransactionPaidByGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.PAID_BY} & PersonalDetails &
    SearchMemberGroup & {
        /** Final and formatted name of the member who paid the reports, used for displaying and sorting */
        formattedPaidBy?: string;
    };

type TransactionWorkflowStageGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE} & SearchWorkflowStageGroup & {
        /** Stage name translated for display */
        formattedWorkflowStage: string;
    };

type TransactionHandledByGroupListItemType = TransactionGroupListItemType & {groupedBy: typeof CONST.SEARCH.GROUP_BY.HANDLED_BY} & SearchHandledByGroup & {
        /** Source name for display: Members, Agents or Rules */
        formattedHandledBy: string;
    };

type TransactionListItemProps<TItem extends ListItem> = ListItemProps<TItem> &
    SearchListActionProps & {
        /** Whether the item's action is loading */
        isLoading?: boolean;
        columns?: SearchColumnType[];
        /** Called on long press of the row (opens the hold menu) */
        onLongPressRow?: (item: TItem, itemTransactions?: TransactionListItemType[]) => void;
        /** Non-personal and workspace cards for company card display */
        nonPersonalAndWorkspaceCards?: CardList;
        /** All policies' tag lists, drilled from the list level so each row can resolve its policy's tags without an Onyx subscription per row */
        policyTags?: OnyxCollection<PolicyTagLists>;
        onUndelete?: (transaction: Transaction) => Promise<void>;
    };

type TransactionGroupListItemProps<TItem extends ListItem> = ListItemProps<TItem> &
    SearchListActionProps & {
        /** Called on long press of the row (opens the hold menu) */
        onLongPressRow?: (item: TItem, itemTransactions?: TransactionListItemType[]) => void;
        groupBy?: SearchGroupBy;
        searchType?: SearchDataTypes;
        accountID?: number;
        columns?: SearchColumnType[];
        /** Non-personal and workspace cards for company card display */
        nonPersonalAndWorkspaceCards?: CardList;
        onUndelete?: (transaction: Transaction) => Promise<void>;

        /** Owned by the list */
        isExpanded: boolean;

        /** Asks the list to open or close the group */
        onToggle: () => void;
    };

type TransactionGroupListExpandedProps = Pick<
    TransactionGroupListItemProps<TransactionListItemType>,
    'showTooltip' | 'canSelectMultiple' | 'onSelectionButtonPress' | 'columns' | 'groupBy' | 'accountID' | 'nonPersonalAndWorkspaceCards' | 'onUndelete'
> & {
    /** Called with the expense row that was opened, and the personal details loaded for the group's expenses */
    onSelectRow: (item: TransactionListItemType, shouldSetOptimisticPreviewData?: boolean, event?: ModifiedMouseEvent, rowPersonalDetails?: PersonalDetailsList) => void;

    /** Whether the network is offline */
    isOffline?: boolean;
    violations?: Record<string, TransactionViolations | undefined> | undefined;
    transactions: TransactionListItemType[];
    transactionsVisibleLimit: number;
    setTransactionsVisibleLimit: React.Dispatch<React.SetStateAction<number>>;
    isEmpty: boolean;
    isExpenseReportType: boolean;
    transactionsSnapshot?: SearchResults;
    shouldDisplayEmptyView: boolean;
    transactionsQueryJSON?: SearchQueryJSON;
    isInSingleTransactionReport: boolean;
    searchTransactions: (pageSize?: number) => void;
    onLongPress: (transaction: TransactionListItemType) => void;
    hideSearchTableHeader?: boolean;

    /** Sync key that ties these rows' horizontal scroll to the group's column header, which lives in a sibling row. */
    syncScrollKey?: string;
};

const GROUP_ITEM_TYPES = {
    GROUP_HEADER: 'group_header',
    CHILDREN_CONTAINER: 'children_container',
} as const;

type GroupHeaderListItemType = {listItemType: typeof GROUP_ITEM_TYPES.GROUP_HEADER; groupKeyForList: string};

type GroupHeaderItemType =
    | (TransactionReportGroupListItemType & GroupHeaderListItemType)
    | (TransactionMemberGroupListItemType & GroupHeaderListItemType)
    | (TransactionCardGroupListItemType & GroupHeaderListItemType)
    | (TransactionWithdrawalIDGroupListItemType & GroupHeaderListItemType)
    | (TransactionCategoryGroupListItemType & GroupHeaderListItemType)
    | (TransactionMerchantGroupListItemType & GroupHeaderListItemType)
    | (TransactionTagGroupListItemType & GroupHeaderListItemType)
    | (TransactionDayGroupListItemType & GroupHeaderListItemType)
    | (TransactionMonthGroupListItemType & GroupHeaderListItemType)
    | (TransactionWeekGroupListItemType & GroupHeaderListItemType)
    | (TransactionYearGroupListItemType & GroupHeaderListItemType)
    | (TransactionQuarterGroupListItemType & GroupHeaderListItemType)
    | (TransactionApproverGroupListItemType & GroupHeaderListItemType)
    | (TransactionViolationGroupListItemType & GroupHeaderListItemType)
    | (TransactionPaidByGroupListItemType & GroupHeaderListItemType)
    | (TransactionWorkflowStageGroupListItemType & GroupHeaderListItemType)
    | (TransactionHandledByGroupListItemType & GroupHeaderListItemType)
    | (TransactionGroupListItemType & GroupHeaderListItemType);

type GroupChildrenContainerItemType = TransactionGroupListItemType & {
    listItemType: typeof GROUP_ITEM_TYPES.CHILDREN_CONTAINER;
    groupKeyForList: string;
};

function isGroupHeaderItem(item: SearchListItem): item is GroupHeaderItemType {
    return 'listItemType' in item && item.listItemType === GROUP_ITEM_TYPES.GROUP_HEADER;
}

function isGroupChildrenContainerItem(item: SearchListItem): item is GroupChildrenContainerItemType {
    return 'listItemType' in item && item.listItemType === GROUP_ITEM_TYPES.CHILDREN_CONTAINER;
}

type GroupChildrenContentProps = {
    item: GroupChildrenContainerItemType;
    groupBy?: SearchGroupBy;
    searchType?: SearchDataTypes;
    columns?: SearchColumnType[];
    canSelectMultiple: boolean;
    onSelectRow: (item: SearchListItem, shouldSetOptimisticPreviewData?: boolean, event?: ModifiedMouseEvent) => void;
    onCheckboxPress: (item: SearchListItem, itemTransactions?: TransactionListItemType[], shiftKey?: boolean) => void;
    onLongPressRow?: (item: SearchListItem, itemTransactions?: TransactionListItemType[]) => void;
    nonPersonalAndWorkspaceCards?: CardList;
    onUndelete?: (transaction: Transaction) => Promise<void>;
};

type UnreportedExpenseListItemType = Transaction & {
    isDisabled: boolean;
    keyForList: string;
};

export type {
    SearchListActionProps,
    ChatListItemProps,
    ExpenseReportListItemProps,
    TransactionReportGroupListItemType,
    ExpenseReportListItemType,
    SearchListItem,
    TaskListItemProps,
    TaskListItemType,
    TripListItemProps,
    TripListItemType,
    TransactionGroupListItemType,
    TransactionListItemType,
    TransactionCardGroupListItemType,
    TransactionMemberGroupListItemType,
    TransactionDayGroupListItemType,
    TransactionMonthGroupListItemType,
    TransactionCategoryGroupListItemType,
    TransactionMerchantGroupListItemType,
    TransactionTagGroupListItemType,
    TransactionWeekGroupListItemType,
    TransactionYearGroupListItemType,
    TransactionQuarterGroupListItemType,
    TransactionApproverGroupListItemType,
    TransactionViolationGroupListItemType,
    TransactionPaidByGroupListItemType,
    TransactionWorkflowStageGroupListItemType,
    TransactionHandledByGroupListItemType,
    TransactionWithdrawalIDGroupListItemType,
    TransactionGroupListItemProps,
    TransactionGroupListExpandedProps,
    TransactionListItemProps,
    ReportActionListItemType,
    UnreportedExpenseListItemType,
    GroupHeaderItemType,
    GroupChildrenContainerItemType,
    GroupChildrenContentProps,
};

export {GROUP_ITEM_TYPES, isGroupHeaderItem, isGroupChildrenContainerItem};
