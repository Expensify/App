import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider';
import type {ExpensifyIconName} from '@components/Icon/ExpensifyIconLoader';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {TextInputFilterContentProps} from '@components/Search/FilterComponents/AdvancedFilters/TextInputFilterContent';
import type {ListFilterContentProps} from '@components/Search/FilterComponents/ListFilterContent';
import type {MultiSelectItem} from '@components/Search/FilterComponents/MultiSelect';
import type {SingleSelectItem} from '@components/Search/FilterComponents/SingleSelect';
import type {
    ExpenseReportListItemType,
    GroupChildrenContainerItemType,
    GroupHeaderItemType,
    ReportActionListItemType,
    SearchListItem,
    TaskListItemType,
    TransactionApproverGroupListItemType,
    TransactionCardGroupListItemType,
    TransactionCategoryGroupListItemType,
    TransactionDayGroupListItemType,
    TransactionGroupListItemType,
    TransactionListItemType,
    TransactionMemberGroupListItemType,
    TransactionMerchantGroupListItemType,
    TransactionMonthGroupListItemType,
    TransactionQuarterGroupListItemType,
    TransactionReportGroupListItemType,
    TransactionTagGroupListItemType,
    TransactionViolationGroupListItemType,
    TransactionWeekGroupListItemType,
    TransactionPaidByGroupListItemType,
    TransactionWithdrawalIDGroupListItemType,
    TransactionWorkflowStageGroupListItemType,
    TransactionHandledByGroupListItemType,
    TransactionYearGroupListItemType,
    TripListItemType,
} from '@components/Search/SearchList/ListItem/types';
import {GROUP_ITEM_TYPES} from '@components/Search/SearchList/ListItem/types';
import type {
    ASTNode,
    GroupedItem,
    QueryFilterKey,
    QueryFilters,
    ReportFieldKey,
    ReportFieldTextKey,
    SearchAmountFilterKeys,
    SearchColumnType,
    SearchTableColumn,
    SearchTableRowSlot,
    SearchCustomColumnIds,
    SearchDateFilterKeys,
    SearchDatePreset,
    SearchFilterKey,
    SearchFooterCount,
    SearchFooterTotal,
    SearchGroupBy,
    SearchPaidStatus,
    SearchQueryJSON,
    SearchQueryString,
    SearchSortBy,
    SearchTextFilterKeys,
    SearchView,
    SearchWithdrawalStatus,
    SearchWithdrawalType,
    SelectedReports,
    SelectedTransactionInfo,
    SelectedTransactions,
    SingularSearchStatus,
    SortOrder,
    SyntaxFilterKey,
} from '@components/Search/types';
import type {ListItem} from '@components/SelectionList/types';
import type {RowChromeWidths} from '@components/Table/columnResize/getResizableColumnLayout';

import type {FeedKeysWithAssignedCards} from '@hooks/useFeedKeysWithAssignedCards';
import type {TodoCounts} from '@hooks/useTodoCounts';

import type {ThemeColors} from '@styles/theme/types';
import variables from '@styles/variables';

import CONST, {HAS_VALUE_TRANSLATION_KEYS} from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import FILTER_KEYS, {AMOUNT_FILTER_KEYS, DATE_FILTER_KEYS, TEXT_FILTER_KEYS} from '@src/types/form/SearchAdvancedFiltersForm';
import type {HasFilterValues, SearchAdvancedFiltersKey} from '@src/types/form/SearchAdvancedFiltersForm';
import type * as OnyxTypes from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';
import type {
    ListItemDataType,
    SearchDataTypes,
    SearchGroupBase,
    SearchDayGroup,
    SearchGroup,
    SearchHandledByGroup,
    SearchMonthGroup,
    SearchQuarterGroup,
    SearchReport,
    SearchResultDataType,
    SearchTagGroup,
    SearchTask,
    SearchTransaction,
    SearchTransactionAction,
    SearchWeekGroup,
    SearchWithdrawalIDGroup,
    SearchYearGroup,
} from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';
import ObjectUtils from '@src/types/utils/ObjectUtils';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {TextStyle, ViewStyle} from 'react-native';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

/* eslint-disable max-lines */
// TODO: Remove this disable once SearchUIUtils is refactored (see dedicated refactor issue)
import {savedSearchesPresenceSelector, shouldShowSavedSearchesSection} from '@selectors/SavedSearches';
import {addDays, format, getYear, parse, subDays} from 'date-fns';
import {Str} from 'expensify-common';
import {deepEqual} from 'fast-equals';

import type {TransactionPreviewData} from './actions/Search';
import type {CardFeedForDisplay} from './CardFeedUtils';
import type {ReportKey, SearchKey} from './SearchKeyUtils';
import type {SearchTypeMenuItem} from './SearchSuggestionUtils';

import {getExportedToDisplayName} from './AccountingUtils';
import {startMoneyRequest} from './actions/IOU/MoneyRequest';
import {createTransactionThreadReport} from './actions/Report';
import {getReportActionsFromSearchSnapshot, getReportFromSearchSnapshot, setOptimisticDataForTransactionThreadPreview} from './actions/Search';
import {convertAttendeesToArray} from './AttendeeUtils';
import {isBillReport, shouldHideBillReport} from './BillUtils';
import {getCardFeedsForDisplay} from './CardFeedUtils';
import {formatSearchFeedLabel, getCardDescriptionForSearchTable, getFeedNameForDisplay, isPersonalCard, isTravelCardTransaction} from './CardUtils';
import {getCategoryGLCode, getDecodedCategoryName} from './CategoryUtils';
import getCollator from './CollatorUtils';
import {isViolationEntry} from './CollectionUtils';
import {convertToBackendAmount} from './CurrencyUtils';
import DateUtils from './DateUtils';
import formatTagParentPath from './formatTagParentPath';
import getIOUPayerAndReceiver from './getIOUPayerAndReceiver';
import getSearchTimeGroupingDateKey from './getSearchTimeGroupingDateKey';
import getTransactionFromTransactionListItem from './getTransactionFromTransactionListItem';
import interceptAnonymousUser from './interceptAnonymousUser';
import isTransactionGroupListItemType from './isTransactionGroupListItemType';
import memoize from './memoize';
import isSearchTopmostFullScreenRoute from './Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from './Navigation/Navigation';
import {getObjectKeys, hasKey} from './ObjectUtils';
import Parser from './Parser';
import {getLoginByAccountID, temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {isMapOrGPSRequired} from './PolicyDistanceRatesUtils';
import {
    arePaymentsEnabled,
    arePolicyRulesEnabled,
    canSendInvoice,
    getCleanedTagName,
    getCommaSeparatedTagNameWithSanitizedColons,
    getPolicyList,
    isSubmittingToSelf,
    getTagGLCode,
    getValidConnectedIntegration,
    getVendorDisplayName,
    hasDynamicExternalWorkflow,
    isArchivedOrPendingDeletePolicy,
    isControlPolicy,
    hasApprovalFlow,
    isGroupPolicy,
    isPaidGroupPolicy,
    getPolicyRole,
    isPolicyAdmin,
    isPolicyApprover,
    isPolicyPayer,
    isPreferredExporter,
    isSubmitPolicy,
    isWorkspaceProvisionedForTravel,
} from './PolicyUtils';
import {
    getIOUActionForReportID,
    getIOUReportIDFromReportActionPreview,
    getOriginalMessage,
    isActionOfType,
    isCreatedAction,
    isDeletedAction,
    isExportedToIntegrationAction,
    isHoldAction,
    isMoneyRequestAction,
    isReportActionVisible,
    isResolvedActionableWhisper,
    isWhisperActionTargetedToOthers,
} from './ReportActionsUtils';
import {getReportName} from './ReportNameUtils';
import {isExportAction} from './ReportPrimaryActionUtils';
import {isChangeWorkspaceAction} from './ReportSecondaryActionUtils';
import {
    canApproveBill,
    canApproveIOU,
    canIOUBePaid,
    canSubmitReport,
    canDeleteMoneyRequestReport,
    canRejectReportAction,
    canUserPerformWriteAction,
    findSelfDMReportID,
    generateReportID,
    getIcons,
    getLastApprovalResetTime,
    getMoneyRequestSpendBreakdown,
    getPendingDeleteMemberAccountIDs,
    getPersonalDetailsForAccountID,
    getPolicyName,
    getReimbursableTotal,
    getReportCustomColumnValue,
    getReportOrDraftReport,
    getReportStatusTooltipTranslation,
    getReportStatusTranslation,
    getReportStatusSortRank,
    getTransactionDisplayAmount,
    getTransactionPolicyConvertedDisplayAmount,
    hasHeldExpenses,
    hasReportBeenRejectedToSubmitter,
    isAllowedToApproveExpenseReport as isAllowedToApproveExpenseReportUtils,
    isApproverAllowedToApprove,
    isArchivedReport,
    isBillPayer,
    isClosedReport,
    isExpenseReport as isExpenseReportUtil,
    isInvoiceReport,
    isIOUReport as isIOUReportReportUtil,
    isMoneyRequestReport,
    isMoneyRequestReportPendingDeletion,
    isOneTransactionReport,
    isOpenExpenseReport,
    isOpenReport,
    isPayOptional,
    isProcessingReport,
    isReportActionSaved,
    isSettled,
    isWorkspaceEligibleForReportChange,
    shouldReportShowSubscript,
} from './ReportUtils';
import {getAmountFilterDisplayValue} from './SearchAmountFilterUtils';
import {getCustomColumns, getSortByForColumn, groupByRequiredColumns, isColumnAvailableForViolationFilter} from './SearchColumnsUtils';
import {ACCOUNTING_WORKFLOWS_SEARCH_KEYS, EXPENSE_REPORT_TODO_SEARCH_KEYS, FLAT_NAV_ONLY_SEARCH_KEYS, isReportEntry, TODO_SEARCH_KEYS} from './SearchKeyUtils';
import {
    buildSearchQueryJSON,
    buildSearchQueryString,
    getAllMatchingReportQuery,
    getCurrentSearchQueryJSON,
    getDateFilterKeys,
    getDateRangeDisplayValueFromFormValue,
    getDateRangeForPreset,
    getFilterFromQuery,
    getPositiveHasFilterValues,
    getQueryHashes,
    getViolationDisplayName,
    hasValuesIncludeViolationFilter,
    isFilterSupported,
    isFilterNegated,
    isReportSearchType,
    isSearchDatePreset,
    removeNegation,
    serializeQueryJSONForBackend,
    sortOptionsWithEmptyValue,
    VIOLATION_FILTER_VALUES,
} from './SearchQueryUtils';
import {expenseStatusActionMapping, getSuggestedSearches, isEligibleForStatus, SEARCH_TYPE_MENU_ICON_NAMES} from './SearchSuggestionUtils';
import {getTravelPlatformDisplayName, getTravelTypeDisplayName} from './SearchTravelUtils';
import StringUtils from './StringUtils';
import tokenizedSearch from './tokenizedSearch';
import {
    getAmount,
    getAttendees,
    getCategory,
    getDescription,
    getExchangeRate,
    getExpenseTypeTranslationKey,
    getMCCForDisplay,
    getOriginalAmountForDisplay,
    getReceiptTypeTranslationKey,
    getReimbursable,
    getReportOwnerAccountIDAsAttendee,
    getReportOwnerAsAttendee,
    getTag,
    getTaxAmount,
    getTaxName,
    getCreated as getTransactionCreatedDate,
    getMerchant as getTransactionMerchant,
    getTransactionViolations,
    hasDisplayableMCC,
    isDeletedTransaction,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    isOnHold,
    isScanning,
    isUnreportedTransactionOwnedByCurrentUser,
    isViolationDismissed,
    shouldShowAttendees as shouldShowAttendeesUtils,
    shouldShowViolation,
} from './TransactionUtils';
import getFormattedPostedDate from './TransactionUtils/getFormattedPostedDate';
import shouldShowTransactionPostedYear from './TransactionUtils/shouldShowTransactionPostedYear';
import {canApproveAnyBooking, getTripApproverAccountID} from './TravelApprovalUtils';
import {isInvalidMerchantValue} from './ValidationUtils';

type ColumnSortMapping<T> = Partial<Record<SearchSortBy, Extract<keyof T, string> | null>>;
type ColumnVisibility = Partial<Record<SearchColumnType, boolean>>;
type PolicyCategoriesLookup = OnyxEntry<OnyxTypes.PolicyCategories> | OnyxCollection<OnyxTypes.PolicyCategories>;
type PolicyTagsLookup = OnyxEntry<OnyxTypes.PolicyTagLists> | OnyxCollection<OnyxTypes.PolicyTagLists>;

type SortSectionsOptions = {
    /** Whether a trip search returns trip rooms, which it only does with the TravelApproval beta */
    shouldReturnTripRooms?: boolean;
    policyCategories?: PolicyCategoriesLookup;
    policyTags?: PolicyTagsLookup;
    fallbackPolicyID?: string;
};
type GroupBySection = {
    sectionIndex: number;
    options: Array<SingleSelectItem<SearchGroupBy>>;
};

// List Item sorting
type TransactionSorting = ColumnSortMapping<TransactionListItemType>;
type TaskSorting = ColumnSortMapping<TaskListItemType>;
type ExpenseReportSorting = ColumnSortMapping<ExpenseReportListItemType>;
type TripSorting = ColumnSortMapping<TripListItemType>;

// Transaction Group sorting
type TransactionMemberGroupSorting = ColumnSortMapping<TransactionMemberGroupListItemType>;
type TransactionCardGroupSorting = ColumnSortMapping<TransactionCardGroupListItemType>;
type TransactionWithdrawalIDGroupSorting = ColumnSortMapping<TransactionWithdrawalIDGroupListItemType>;
type TransactionCategoryGroupSorting = ColumnSortMapping<TransactionCategoryGroupListItemType>;
type TransactionMerchantGroupSorting = ColumnSortMapping<TransactionMerchantGroupListItemType>;
type TransactionTagGroupSorting = ColumnSortMapping<TransactionTagGroupListItemType>;
type TransactionDayGroupSorting = ColumnSortMapping<TransactionDayGroupListItemType>;
type TransactionMonthGroupSorting = ColumnSortMapping<TransactionMonthGroupListItemType>;
type TransactionWeekGroupSorting = ColumnSortMapping<TransactionWeekGroupListItemType>;
type TransactionYearGroupSorting = ColumnSortMapping<TransactionYearGroupListItemType>;
type TransactionQuarterGroupSorting = ColumnSortMapping<TransactionQuarterGroupListItemType>;
type TransactionApproverGroupSorting = ColumnSortMapping<TransactionApproverGroupListItemType>;
type TransactionViolationGroupSorting = ColumnSortMapping<TransactionViolationGroupListItemType>;
type TransactionPaidByGroupSorting = ColumnSortMapping<TransactionPaidByGroupListItemType>;
type TransactionWorkflowStageGroupSorting = ColumnSortMapping<TransactionWorkflowStageGroupListItemType>;
type TransactionHandledByGroupSorting = ColumnSortMapping<TransactionHandledByGroupListItemType>;

type GetReportSectionsParams = {
    data: OnyxTypes.SearchResults['data'];
    currentSearch: SearchKey;
    currentAccountID: number;
    currentUserEmail: string;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    isActionLoadingSet: ReadonlySet<string> | undefined;
    isOffline: boolean | undefined;
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>;
    approvalRulesByPolicyID: OnyxEntry<OnyxTypes.ApprovalRulesByPolicyIDDerivedValue>;
    conciergeReportID: string | undefined;
    reportActions?: Record<string, OnyxTypes.ReportAction[]>;
    queryJSON?: SearchQueryJSON;
    onyxPersonalDetailsList?: OnyxTypes.PersonalDetailsList;
    accountIDToName?: Record<string, string>;
    /** Defaults to false, so bills stay hidden unless the caller has the newDotBillPay beta */
    isBillPayBetaEnabled?: boolean;
};

type GetTransactionSectionsParams = {
    data: OnyxTypes.SearchResults['data'];
    currentSearch: SearchKey;
    currentAccountID: number;
    currentUserEmail: string;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    translate: LocalizedTranslate;
    isActionLoadingSet: ReadonlySet<string> | undefined;
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>;
    approvalRulesByPolicyID: OnyxEntry<OnyxTypes.ApprovalRulesByPolicyIDDerivedValue>;
    reportActions?: Record<string, OnyxTypes.ReportAction[]>;
    queryJSON?: SearchQueryJSON;
    isAttendeesEnabledForMovingPolicy?: boolean;
    optimisticTransactionID?: string;
    cardList?: OnyxEntry<OnyxTypes.CardList>;
    cardFeeds?: OnyxCollection<OnyxTypes.CardFeeds>;
    onyxPersonalDetailsList?: OnyxTypes.PersonalDetailsList;
};

const transactionColumnNamesToSortingProperty: TransactionSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.TO]: 'formattedTo' as const,
    [CONST.SEARCH.TABLE_COLUMNS.FROM]: 'formattedFrom' as const,
    [CONST.SEARCH.TABLE_COLUMNS.DATE]: 'date' as const,
    [CONST.SEARCH.TABLE_COLUMNS.SUBMITTED]: 'submitted' as const,
    [CONST.SEARCH.TABLE_COLUMNS.APPROVED]: 'approved' as const,
    [CONST.SEARCH.TABLE_COLUMNS.PAID]: 'paid' as const,
    [CONST.SEARCH.TABLE_COLUMNS.POSTED]: 'posted' as const,
    [CONST.SEARCH.TABLE_COLUMNS.EXPORTED]: 'exported' as const,
    [CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED]: 'exportFailed' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TAG]: 'tag' as const,
    [CONST.SEARCH.TABLE_COLUMNS.MERCHANT]: 'formattedMerchant' as const,
    [CONST.SEARCH.TABLE_COLUMNS.VENDOR]: null,
    [CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]: 'formattedTotal' as const,
    [CONST.SEARCH.TABLE_COLUMNS.CATEGORY]: 'category' as const,
    [CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT]: 'originalAmount' as const,
    [CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE]: 'reimbursable' as const,
    [CONST.SEARCH.TABLE_COLUMNS.BILLABLE]: 'billable' as const,
    [CONST.SEARCH.TABLE_COLUMNS.HELD]: null,
    [CONST.SEARCH.TABLE_COLUMNS.DECLINED]: 'declined' as const,
    [CONST.SEARCH.TABLE_COLUMNS.MCC]: 'mcc' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE]: 'taxCode' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TYPE]: null,
    [CONST.SEARCH.TABLE_COLUMNS.ACTION]: 'action' as const,
    [CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]: 'comment' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT]: 'taxAmount' as const,
    [CONST.SEARCH.TABLE_COLUMNS.RECEIPT]: null,
    [CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID]: 'withdrawalID' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID]: 'transactionID' as const,
    [CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS]: 'formattedViolations' as const,
};

const taskColumnNamesToSortingProperty: TaskSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.DATE]: 'created' as const,
    [CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]: 'description' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TITLE]: 'reportName' as const,
    [CONST.SEARCH.TABLE_COLUMNS.FROM]: 'formattedCreatedBy' as const,
    [CONST.SEARCH.TABLE_COLUMNS.ASSIGNEE]: 'formattedAssignee' as const,
    [CONST.SEARCH.TABLE_COLUMNS.IN]: 'parentReportID' as const,
};

const tripColumnNamesToSortingProperty: TripSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.DATE]: 'startDate' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TITLE]: 'tripName' as const,
    [CONST.SEARCH.TABLE_COLUMNS.FROM]: 'formattedTraveler' as const,
    [CONST.SEARCH.TABLE_COLUMNS.STATUS]: 'status' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TOTAL]: 'total' as const,
};

const expenseReportColumnNamesToSortingProperty: ExpenseReportSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: null,
    [CONST.SEARCH.TABLE_COLUMNS.DATE]: 'created' as const,
    [CONST.SEARCH.TABLE_COLUMNS.SUBMITTED]: 'submitted' as const,
    [CONST.SEARCH.TABLE_COLUMNS.APPROVED]: 'approved' as const,
    [CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVER]: 'formattedFirstApprover' as const,
    [CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED]: 'firstApproved' as const,
    [CONST.SEARCH.TABLE_COLUMNS.PAID]: 'paid' as const,
    [CONST.SEARCH.TABLE_COLUMNS.PAID_BY]: 'formattedPaidBy' as const,
    [CONST.SEARCH.TABLE_COLUMNS.EXPORTED]: 'exported' as const,
    [CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED]: 'exportFailed' as const,
    [CONST.SEARCH.TABLE_COLUMNS.STATUS]: 'formattedStatus' as const,
    [CONST.SEARCH.TABLE_COLUMNS.PAID_STATUS]: 'formattedPaidStatus' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TITLE]: 'reportName' as const,
    [CONST.SEARCH.TABLE_COLUMNS.FROM]: 'formattedFrom' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TO]: 'formattedTo' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TOTAL]: 'total' as const,
    // Sorted as stored, so amounts in different currencies are ranked without conversion.
    [CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED]: 'debitedAmount' as const,
    [CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED]: 'creditedAmount' as const,
    // The IDs are in ascending order, so this ranks reports by their lowest withdrawal ID, matching the backend.
    [CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID]: 'withdrawalIDs' as const,
    [CONST.SEARCH.TABLE_COLUMNS.ACTION]: 'action' as const,
};

// Base sorting properties common to all transaction group types
const transactionGroupBaseSortingProperties = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES]: 'count' as const,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL]: 'total' as const,
};

const transactionMemberGroupColumnNamesToSortingProperty: TransactionMemberGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: null,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM]: 'formattedFrom' as const,
    [CONST.SEARCH.TABLE_COLUMNS.FROM]: 'formattedFrom' as const,
    [CONST.SEARCH.SORT_BY_COLUMNS.AVERAGE_TIME]: 'averageDuration' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionCardGroupColumnNamesToSortingProperty: TransactionCardGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: null,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_CARD]: 'formattedCardName' as const,
    [CONST.SEARCH.TABLE_COLUMNS.CARD]: 'formattedCardName' as const,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_FEED]: 'formattedFeedName' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionWithdrawalIDGroupColumnNamesToSortingProperty: TransactionWithdrawalIDGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: null,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_BANK_ACCOUNT]: 'bankName' as const,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN]: 'debitPosted' as const,
    [CONST.SEARCH.TABLE_COLUMNS.WITHDRAWN]: 'debitPosted' as const,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS]: 'settlementStatusRank' as const,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID]: 'formattedWithdrawalID' as const,
    // Both the backend page selection and this local sort rank the amounts as stored, without converting between
    // currencies, so a group can outrank one that is worth more in another currency.
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED]: 'debitedAmount' as const,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED]: 'creditedAmount' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionCategoryGroupColumnNamesToSortingProperty: TransactionCategoryGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY]: 'formattedCategory' as const,
    [CONST.SEARCH.TABLE_COLUMNS.CATEGORY]: 'formattedCategory' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionTagGroupColumnNamesToSortingProperty: TransactionTagGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG]: 'formattedTag' as const,
    [CONST.SEARCH.TABLE_COLUMNS.TAG]: 'formattedTag' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionMerchantGroupColumnNamesToSortingProperty: TransactionMerchantGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT]: 'formattedMerchant' as const,
    [CONST.SEARCH.TABLE_COLUMNS.MERCHANT]: 'formattedMerchant' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionDayGroupColumnNamesToSortingProperty: TransactionDayGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY]: 'day' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionMonthGroupColumnNamesToSortingProperty: TransactionMonthGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH]: 'sortKey' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionWeekGroupColumnNamesToSortingProperty: TransactionWeekGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK]: 'week' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionYearGroupColumnNamesToSortingProperty: TransactionYearGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_YEAR]: 'sortKey' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionQuarterGroupColumnNamesToSortingProperty: TransactionQuarterGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_QUARTER]: 'sortKey' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionApproverGroupColumnNamesToSortingProperty: TransactionApproverGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: null,
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER]: 'formattedApprover' as const,
    [CONST.SEARCH.SORT_BY_COLUMNS.AVERAGE_TIME]: 'averageDuration' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionPaidByGroupColumnNamesToSortingProperty: TransactionPaidByGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: null,
    [CONST.SEARCH.SORT_BY_COLUMNS.AVERAGE_TIME]: 'averageDuration' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionViolationGroupColumnNamesToSortingProperty: TransactionViolationGroupSorting = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION]: 'formattedViolation' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionWorkflowStageGroupColumnNamesToSortingProperty: TransactionWorkflowStageGroupSorting = {
    [CONST.SEARCH.SORT_BY_COLUMNS.AVERAGE_TIME]: 'averageDuration' as const,
    ...transactionGroupBaseSortingProperties,
};

const transactionHandledByGroupColumnNamesToSortingProperty: TransactionHandledByGroupSorting = {
    [CONST.SEARCH.SORT_BY_COLUMNS.AVERAGE_TIME]: 'averageDuration' as const,
    ...transactionGroupBaseSortingProperties,
};

type TaskStatusPredicate = (taskReport?: OnyxTypes.Report | SearchTask) => boolean;

const taskStatusActionMapping: Record<string, TaskStatusPredicate> = {
    [CONST.SEARCH.STATUS.TASK.OUTSTANDING]: (taskReport) => taskReport?.stateNum === CONST.REPORT.STATE_NUM.OPEN && taskReport.statusNum === CONST.REPORT.STATUS_NUM.OPEN,
    [CONST.SEARCH.STATUS.TASK.COMPLETED]: (taskReport) => taskReport?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && taskReport.statusNum === CONST.REPORT.STATUS_NUM.APPROVED,
};

const nonSortableColumns = new Set<SearchColumnType>([
    CONST.SEARCH.TABLE_COLUMNS.RECEIPT,
    CONST.SEARCH.TABLE_COLUMNS.TYPE,
    CONST.SEARCH.TABLE_COLUMNS.FEED,
    CONST.SEARCH.TABLE_COLUMNS.ACTION,
    CONST.SEARCH.TABLE_COLUMNS.IN,
    CONST.SEARCH.TABLE_COLUMNS.AVATAR,
    // The trip search sorts by start date, trip name and traveler, but not by end date
    CONST.SEARCH.TABLE_COLUMNS.END_DATE,
]);

function isValidTaskStatus(status: unknown): status is ValueOf<typeof CONST.SEARCH.STATUS.TASK> {
    return typeof status === 'string' && status in taskStatusActionMapping;
}

// Statuses a freshly created expense can never be in. The tracked optimistic item is kept visible
// before its server snapshot arrives, but it must not be force-shown under these terminal status
// filters (e.g. a brand-new "Draft" expense leaking into the "Deleted" tab).
const OPTIMISTIC_INCOMPATIBLE_EXPENSE_STATUSES = new Set<string>([
    CONST.SEARCH.STATUS.EXPENSE.DELETED,
    CONST.SEARCH.STATUS.EXPENSE.APPROVED,
    CONST.SEARCH.STATUS.EXPENSE.PAID,
    CONST.SEARCH.STATUS.EXPENSE.DONE,
]);

function formatBadgeText(count: number): string {
    if (count === 0) {
        return '';
    }
    return count > CONST.SEARCH.TODO_BADGE_MAX_COUNT ? `${CONST.SEARCH.TODO_BADGE_MAX_COUNT}+` : count.toString();
}

function getSectionBadgeText(sectionTranslationPath: TranslationPaths, reportCounts: Record<string, number>): string | undefined {
    if (
        sectionTranslationPath === 'search.tabs.expenseReports' &&
        (CONST.SEARCH.SEARCH_KEYS.SUBMIT in reportCounts || CONST.SEARCH.SEARCH_KEYS.APPROVE in reportCounts || CONST.SEARCH.SEARCH_KEYS.PAY in reportCounts)
    ) {
        return formatBadgeText(
            (reportCounts[CONST.SEARCH.SEARCH_KEYS.SUBMIT] ?? 0) + (reportCounts[CONST.SEARCH.SEARCH_KEYS.APPROVE] ?? 0) + (reportCounts[CONST.SEARCH.SEARCH_KEYS.PAY] ?? 0),
        );
    }

    if (sectionTranslationPath === 'workspace.common.bills' && (CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE in reportCounts || CONST.SEARCH.SEARCH_KEYS.BILLS_PAY in reportCounts)) {
        return formatBadgeText((reportCounts[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE] ?? 0) + (reportCounts[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY] ?? 0));
    }

    if (sectionTranslationPath === 'search.tabs.accounting' && CONST.SEARCH.SEARCH_KEYS.EXPORT in reportCounts) {
        return formatBadgeText(reportCounts[CONST.SEARCH.SEARCH_KEYS.EXPORT]);
    }

    return undefined;
}

function getItemBadgeText(itemKey: string, reportCounts: Record<string, number>): string | undefined {
    if (itemKey in reportCounts) {
        return formatBadgeText(reportCounts[itemKey]);
    }
    return undefined;
}

function getExpenseStatusOptions(translate: LocalizedTranslate): Array<MultiSelectItem<SingularSearchStatus>> {
    return [
        {text: translate('common.unreported'), value: CONST.SEARCH.STATUS.EXPENSE.UNREPORTED},
        {text: translate('common.draft'), value: CONST.SEARCH.STATUS.EXPENSE.DRAFTS},
        {text: translate('common.outstanding'), value: CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING},
        {text: translate('iou.approved'), value: CONST.SEARCH.STATUS.EXPENSE.APPROVED},
        {text: translate('iou.settledExpensify'), value: CONST.SEARCH.STATUS.EXPENSE.PAID},
        {text: translate('iou.done'), value: CONST.SEARCH.STATUS.EXPENSE.DONE},
        {text: translate('iou.deleted'), value: CONST.SEARCH.STATUS.EXPENSE.DELETED},
    ];
}

function getExpenseReportedStatusOptions(translate: LocalizedTranslate): Array<MultiSelectItem<SingularSearchStatus>> {
    return [
        {text: translate('common.draft'), value: CONST.SEARCH.STATUS.EXPENSE.DRAFTS},
        {text: translate('common.outstanding'), value: CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING},
        {text: translate('iou.approved'), value: CONST.SEARCH.STATUS.EXPENSE.APPROVED},
        {text: translate('iou.settledExpensify'), value: CONST.SEARCH.STATUS.EXPENSE.PAID},
        {text: translate('iou.done'), value: CONST.SEARCH.STATUS.EXPENSE.DONE},
    ];
}

function getInvoiceStatusOptions(translate: LocalizedTranslate): Array<MultiSelectItem<SingularSearchStatus>> {
    return [
        {text: translate('common.outstanding'), value: CONST.SEARCH.STATUS.INVOICE.OUTSTANDING},
        {text: translate('iou.settledExpensify'), value: CONST.SEARCH.STATUS.INVOICE.PAID},
    ];
}

function getTripStatusOptions(translate: LocalizedTranslate): Array<MultiSelectItem<SingularSearchStatus>> {
    return [
        {text: translate('search.filters.current'), value: CONST.SEARCH.STATUS.TRIP.CURRENT},
        {text: translate('search.filters.past'), value: CONST.SEARCH.STATUS.TRIP.PAST},
    ];
}

function getTripRoomStatusOptions(translate: LocalizedTranslate): Array<MultiSelectItem<SingularSearchStatus>> {
    return CONST.SEARCH.TRIP_FILTER_STATUSES.map((status) => ({text: translate(`search.trip.status.${status}`), value: status}));
}

const legacyTripStatusToTripRoomStatus: Record<string, string> = {
    [CONST.SEARCH.STATUS.TRIP.CURRENT]: CONST.SEARCH.TRIP_STATUS.UPCOMING,
    [CONST.SEARCH.STATUS.TRIP.PAST]: CONST.SEARCH.TRIP_STATUS.DONE,
};

/**
 * Maps the statuses trip searches used before trip rooms (current and past) to the ones trip rooms use (upcoming and done),
 * so saved searches keep their status selected.
 */
function normalizeTripStatuses(statuses: string[]): string[] {
    return [...new Set(statuses.map((status) => legacyTripStatusToTripRoomStatus[status] ?? status))];
}

/** Normalizes a trip rooms filters form's statuses, so the status chip of a saved status:current reads Upcoming */
function getFiltersFormWithTripRoomStatuses(form: Partial<SearchAdvancedFiltersForm>): Partial<SearchAdvancedFiltersForm> {
    const {[FILTER_KEYS.STATUS]: status, [FILTER_KEYS.STATUS_NOT]: statusNot} = form;
    return {
        ...form,
        ...(status && {[FILTER_KEYS.STATUS]: normalizeTripStatuses(status)}),
        ...(statusNot && {[FILTER_KEYS.STATUS_NOT]: normalizeTripStatuses(statusNot)}),
    };
}

function getTaskStatusOptions(translate: LocalizedTranslate): Array<MultiSelectItem<SingularSearchStatus>> {
    return [
        {text: translate('common.outstanding'), value: CONST.SEARCH.STATUS.TASK.OUTSTANDING},
        {text: translate('search.filters.completed'), value: CONST.SEARCH.STATUS.TASK.COMPLETED},
    ];
}

const emptyPersonalDetails = {
    accountID: CONST.REPORT.OWNER_ACCOUNT_ID_FAKE,
    avatar: '',
    displayName: undefined,
    login: undefined,
};

type TransactionKey = `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`;

type ReportActionKey = `${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}`;

type SearchGroupKey = `${typeof CONST.SEARCH.GROUP_PREFIX}${string}`;

/** Inclusive yyyy-MM-dd bounds */
type SearchDateRange = {start: string; end: string};

/** Scopes a query to one selected group by an exact match on a filter, e.g. `category:Travel` */
type SelectedGroupValueFilter = {kind: 'value'; key: QueryFilterKey; value: string | number};

/** Scopes a query to one selected time-based group, which has no exact-match filter and is matched by its dates instead */
type SelectedGroupDateRangeFilter = {kind: 'dateRange'; dateRange: SearchDateRange};

type SelectedGroupFilterEntry = SelectedGroupValueFilter | SelectedGroupDateRangeFilter;

type SearchTypeMenuSection = {
    translationPath: TranslationPaths;
    menuItems: SearchTypeMenuItem[];
};

type SearchDateModifier = ValueOf<typeof CONST.SEARCH.DATE_MODIFIERS>;

type SearchDateModifierLower = Lowercase<SearchDateModifier>;

/** Return shape of `getSections`: row array, total row count, and whether any transaction is deleted (wide action column). */
type GetSectionsResult = [
    (
        | ReportActionListItemType[]
        | TaskListItemType[]
        | TransactionListItemType[]
        | TransactionGroupListItemType[]
        | TransactionMemberGroupListItemType[]
        | TransactionCardGroupListItemType[]
        | TransactionWithdrawalIDGroupListItemType[]
        | TransactionCategoryGroupListItemType[]
        | TransactionMerchantGroupListItemType[]
        | TransactionTagGroupListItemType[]
        | TransactionMonthGroupListItemType[]
        | TransactionWeekGroupListItemType[]
        | TransactionYearGroupListItemType[]
        | TransactionQuarterGroupListItemType[]
        | TripListItemType[]
    ),
    number,
    boolean,
];

type GetSectionsParams = {
    type: SearchDataTypes;
    dateFnsLocale: DateFnsLocale | undefined;
    data: OnyxTypes.SearchResults['data'];
    currentAccountID: number;
    currentUserEmail: string;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    approvalRulesByPolicyID: OnyxEntry<OnyxTypes.ApprovalRulesByPolicyIDDerivedValue>;
    groupBy?: SearchGroupBy;
    reportActions?: Record<string, OnyxTypes.ReportAction[]>;
    currentSearch?: SearchKey;
    reportNameValuePairs?: OnyxCollection<OnyxTypes.ReportNameValuePairs>;
    queryJSON?: SearchQueryJSON;
    isActionLoadingSet?: ReadonlySet<string>;
    isOffline?: boolean;
    cardFeeds?: OnyxCollection<OnyxTypes.CardFeeds>;
    cardList?: OnyxEntry<OnyxTypes.CardList>;
    nonPersonalAndWorkspaceCardList?: OnyxEntry<OnyxTypes.CardList>;
    customCardNames?: Record<number, string>;
    visibleReportActionsData?: OnyxTypes.VisibleReportActions;
    conciergeReportID: string | undefined;
    onyxPersonalDetailsList?: OnyxTypes.PersonalDetailsList;
    isAttendeesEnabledForMovingPolicy?: boolean;
    optimisticTransactionID?: string;
    /**
     * Callers may pass `undefined` for non-CHAT/TASK search types as a perf optimization (see `useSearchSnapshot`).
     * Only `getReportActionsSections` (CHAT) and `getTaskSections` (TASK) read it — if you consume it in another
     * branch, remove that gating in the caller first, otherwise it will silently be `undefined`.
     */
    reportAttributes: OnyxTypes.ReportAttributesDerivedValue['reports'] | undefined;
    /** Whether a trip search returns trip rooms, which it only does with the TravelApproval beta */
    shouldReturnTripRooms?: boolean;
    /** Whether each group gets the query that opens its expenses, true by default. Charts turn it off, since they build that query only for the group the user selects. */
    shouldBuildGroupQueries?: boolean;
    /** Defaults to false, so bills stay hidden unless the caller has the newDotBillPay beta */
    isBillPayBetaEnabled?: boolean;
    accountIDToName?: Record<string, string>;
};

/**
 * Search keys whose menu items stay selected even when the user manually
 * changes the sort order.  Every other search key requires the current
 * sortBy/sortOrder to match the menu item's defaults for it to be active.
 */
const GENERIC_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([
    CONST.SEARCH.SEARCH_KEYS.EXPENSES,
    CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES,
    CONST.SEARCH.SEARCH_KEYS.REPORTS,
    CONST.SEARCH.SEARCH_KEYS.MY_REPORTS,
]);

const SKIPPED_SEARCH_FILTERS = new Set([
    FILTER_KEYS.GROUP_BY,
    FILTER_KEYS.GROUP_CURRENCY,
    FILTER_KEYS.LIMIT,
    FILTER_KEYS.TYPE,
    FILTER_KEYS.VIEW,
    FILTER_KEYS.PAYER,
    FILTER_KEYS.ACTION,
    FILTER_KEYS.COLUMNS,
    FILTER_KEYS.LEFT_PINNED_COLUMNS,
    FILTER_KEYS.RIGHT_PINNED_COLUMNS,
    FILTER_KEYS.KEYWORD,
    FILTER_KEYS.FOOTER_COUNT,
    FILTER_KEYS.FOOTER_TOTAL,
    FILTER_KEYS.FOOTER_CURRENCY,
    FILTER_KEYS.EXPORTER,
]);

function doesSearchItemMatchSort(key: SearchKey, itemSortBy: string | undefined, itemSortOrder: string | undefined, currentSortBy: string | undefined, currentSortOrder: string | undefined) {
    return GENERIC_SEARCH_KEYS.has(key) || (itemSortBy === currentSortBy && itemSortOrder === currentSortOrder);
}

const MONTHLY_ACCRUAL_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH, CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]);
const RECONCILIATION_SEARCH_KEYS: ReadonlySet<SearchKey> = new Set([CONST.SEARCH.SEARCH_KEYS.STATEMENTS, CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]);

/** Narrows a search key to a to-do search, so its live count can be read from TodoCounts. */
function isTodoSearchKey(searchKey: SearchKey): searchKey is keyof TodoCounts {
    return TODO_SEARCH_KEYS.has(searchKey);
}

/**
 * Determines if the current user is eligible for the approve suggestion on a given policy.
 */
function isEligibleForApproveSuggestion(approvalMode: string | undefined, isApprover: boolean, isSubmittedToTarget: boolean): boolean {
    const isApprovalEnabled = approvalMode ? approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL : false;
    return isApprovalEnabled && (isApprover || isSubmittedToTarget);
}

/** Whether the approval workflow of a workspace lists "Needs approval" for the user, whatever reports await them. */
function isPolicyEligibleForApproveSuggestion(policy: OnyxTypes.Policy, currentUserEmail: string | undefined): boolean {
    if (!currentUserEmail || !isGroupPolicy(policy)) {
        return false;
    }
    const isSubmittedTo = Object.values(policy.employeeList ?? {}).some((employee) => employee?.submitsTo === currentUserEmail || employee?.forwardsTo === currentUserEmail);
    return isEligibleForApproveSuggestion(policy.approvalMode, isPolicyApprover(policy, currentUserEmail), isSubmittedTo);
}

/**
 * Whether an approval workflow alone lists "Needs approval" for the user. The reports awaiting their approval then
 * cannot change whether the suggestion is shown.
 */
function isApproveSuggestedByPolicies(policies: OnyxCollection<OnyxTypes.Policy>, currentUserEmail: string | undefined): boolean {
    return Object.values(policies ?? {}).some((policy) => !!policy && isPolicyEligibleForApproveSuggestion(policy, currentUserEmail));
}

function isPolicyEligibleForSpendOverTime(policy: OnyxTypes.Policy, currentUserEmail: string | undefined): boolean {
    return (
        isGroupPolicy(policy) && (policy.role === CONST.POLICY.ROLE.ADMIN || policy.role === CONST.POLICY.ROLE.AUDITOR || (!!currentUserEmail && isPolicyApprover(policy, currentUserEmail)))
    );
}

/** Ranking members by spend needs at least two members to compare, and a role allowed to see what other people spend. */
function isPolicyEligibleForTopSpenders(policy: OnyxTypes.Policy, currentUserEmail: string | undefined): boolean {
    return isPolicyEligibleForSpendOverTime(policy, currentUserEmail) && Object.keys(policy.employeeList ?? {}).length >= 2;
}

function isPolicyEligibleForTopCategories(policy: OnyxTypes.Policy): boolean {
    return isGroupPolicy(policy) && policy.areCategoriesEnabled === true;
}

function isPolicyEligibleForTopTags(policy: OnyxTypes.Policy): boolean {
    return isGroupPolicy(policy) && policy.areTagsEnabled === true;
}

/**
 * `hasReportAwaitingApproval` seeds the approve suggestion so a user who is the manager of a report awaiting their
 * approval sees it even when they are not part of the policy's approval workflow (e.g. an approver chosen manually on
 * a single report). The workflow-config checks below only cover standing approvers, which is not enough on their own.
 *
 * @param policyCategories - Needed for migrated Control workspaces where `areRulesEnabled` is undefined; the Violations
 * by submitter insight then falls back to Classic category rules via `arePolicyRulesEnabled`.
 */
function getSuggestedSearchesVisibility(
    currentUserEmail: string | undefined,
    cardFeedsByPolicy: Record<string, CardFeedForDisplay[]>,
    policies: OnyxCollection<OnyxTypes.Policy>,
    defaultExpensifyCard: CardFeedForDisplay | undefined,
    hasReportAwaitingApproval = false,
    isTrackIntentUser = false,
    policyCategories?: OnyxCollection<OnyxTypes.PolicyCategories>,
    shouldShowRejectedSuggestion = false,
    shouldShowHeldSuggestion = false,
    billSearchVisibility: {hasBills?: boolean; hasBillReports?: boolean; hasBillAwaitingApproval?: boolean; hasStandaloneInvoice?: boolean} = {},
): {visibility: Record<ValueOf<typeof CONST.SEARCH.SEARCH_KEYS>, boolean>; hasEligibleGroupPolicies: boolean; shouldShowExpensifyCard: boolean} {
    const {hasBills = false, hasBillAwaitingApproval = false, hasStandaloneInvoice = false, hasBillReports = hasBills && !hasStandaloneInvoice} = billSearchVisibility;
    let shouldShowSubmitSuggestion = false;
    let shouldShowPaySuggestion = false;
    let shouldShowBillsApproveSuggestion = hasBillAwaitingApproval;
    let shouldShowBillsPaySuggestion = hasStandaloneInvoice;
    let shouldShowApproveSuggestion = hasReportAwaitingApproval;
    let shouldShowExportSuggestion = false;
    let shouldShowStatementsSuggestion = false;
    let shouldShowUnapprovedCashSuggestion = false;
    let shouldShowUnapprovedCardSuggestion = false;
    let shouldShowExpensifyCardSuggestion = false;
    let shouldShowReimbursementsSuggestion = false;
    let shouldShowTopSpendersSuggestion = false;
    let shouldShowTopCategoriesSuggestion = false;
    let shouldShowTopMerchantsSuggestion = false;
    let shouldShowViolationsBySubmitterSuggestion = false;
    let hasEligibleGroupPolicies = false;
    let shouldShowSpendOverTimeSuggestion = false;
    let shouldShowTripsSuggestion = false;
    let isSubmitter = false;
    let isApprover = false;

    const hasCardFeed = Object.values(cardFeedsByPolicy ?? {}).some((feeds) => feeds.length > 0);
    const hasAnyPolicyWithWorkflowsEnabled = Object.values(policies ?? {}).some((policy) => policy?.areWorkflowsEnabled);
    const isTrackIntentWithWorkflowsDisabled = isTrackIntentUser && !hasAnyPolicyWithWorkflowsEnabled;

    for (const policy of Object.values(policies ?? {})) {
        if (!policy) {
            continue;
        }

        const isPaidPolicy = isPaidGroupPolicy(policy);
        // Submit workspaces qualify for the same submitter/insights surface as paid group workspaces.
        const isGroupPolicyEligible = isGroupPolicy(policy);
        const isPayer = isPolicyPayer(policy, currentUserEmail);
        const isAdmin = policy.role === CONST.POLICY.ROLE.ADMIN;
        const isAuditor = policy.role === CONST.POLICY.ROLE.AUDITOR;
        const isPaymentsAdmin = policy.role === CONST.POLICY.ROLE.PAYMENTS_ADMIN;
        const isCardAdmin = policy.role === CONST.POLICY.ROLE.CARD_ADMIN;
        const isExporter = !!currentUserEmail && isPreferredExporter(policy, currentUserEmail);

        const isUserApprover = !!currentUserEmail && isPolicyApprover(policy, currentUserEmail);
        const isApprovalEnabled = policy.approvalMode ? policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL : false;

        const isPaymentEnabled = arePaymentsEnabled(policy);
        const hasVBBA = !!policy.achAccount?.bankAccountID && policy.achAccount.state === CONST.BANK_ACCOUNT.STATE.OPEN;
        const hasReimburser = !!policy.achAccount?.reimburser;
        const isECardEnabled = !!policy.areExpensifyCardsEnabled;

        const isEligibleForSubmitSuggestion = isGroupPolicyEligible;
        const isEligibleForPaySuggestion = isPaidPolicy && isPayer;
        const isEligibleForBillsPaySuggestion = hasBills && hasBillReports && isPaidPolicy && isPaymentEnabled && isBillPayer(policy, currentUserEmail ?? '');
        // A sync error does not stop the user exporting by hand, and the server still lists those reports
        const isEligibleForExportSuggestion = isExporter && !!getValidConnectedIntegration(policy);
        const isEligibleForStatementsSuggestion = isPaidPolicy && (hasCardFeed || !!defaultExpensifyCard);
        const isEligibleForUnapprovedCashSuggestion = isPaidPolicy && (isAdmin || isAuditor || isPaymentsAdmin) && isApprovalEnabled && isPaymentEnabled;
        const isEligibleForUnapprovedCardSuggestion = isPaidPolicy && (isAdmin || isAuditor || isCardAdmin) && isApprovalEnabled && (hasCardFeed || !!defaultExpensifyCard);
        const isEligibleForExpensifyCardSuggestion = isPaidPolicy && (isAdmin || isAuditor || isCardAdmin) && isECardEnabled;
        const isEligibleForReimbursementsSuggestion = isPaidPolicy && (isAdmin || isAuditor || isPaymentsAdmin) && isPaymentEnabled && hasVBBA && hasReimburser;
        const memberCount = Object.keys(policy.employeeList ?? {}).length;
        const isEligibleForTopSpendersSuggestion = isPolicyEligibleForTopSpenders(policy, currentUserEmail);
        const isEligibleForTopCategoriesSuggestion = isPolicyEligibleForTopCategories(policy);
        const isEligibleForTopMerchantsSuggestion = isGroupPolicyEligible;
        const isEligibleForViolationsBySubmitterSuggestion =
            isControlPolicy(policy) &&
            (isAdmin || isAuditor) &&
            arePolicyRulesEnabled(policy, policy.id ? policyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`] : undefined) &&
            memberCount >= 2;

        // Same rule as isSubmitterAndApprover, folded into this loop so the policies are not scanned a second time.
        // Both use hasApprovalFlow and a test keeps their results equal, so change them together.
        isSubmitter ||= isGroupPolicyEligible;
        isApprover ||= hasApprovalFlow(policy) && isUserApprover;
        shouldShowSubmitSuggestion ||= isEligibleForSubmitSuggestion;
        shouldShowPaySuggestion ||= isEligibleForPaySuggestion;
        shouldShowBillsPaySuggestion ||= isEligibleForBillsPaySuggestion;
        if (!shouldShowApproveSuggestion || (hasBills && hasBillReports && !shouldShowBillsApproveSuggestion)) {
            const isPolicyApproveEligible = isPolicyEligibleForApproveSuggestion(policy, currentUserEmail);
            shouldShowBillsApproveSuggestion ||= isPolicyApproveEligible;
            shouldShowApproveSuggestion ||= isPolicyApproveEligible;
        }
        shouldShowExportSuggestion ||= isEligibleForExportSuggestion;
        shouldShowStatementsSuggestion ||= isEligibleForStatementsSuggestion;
        shouldShowUnapprovedCashSuggestion ||= isEligibleForUnapprovedCashSuggestion;
        shouldShowUnapprovedCardSuggestion ||= isEligibleForUnapprovedCardSuggestion;
        shouldShowExpensifyCardSuggestion ||= isEligibleForExpensifyCardSuggestion;
        shouldShowReimbursementsSuggestion ||= isEligibleForReimbursementsSuggestion;
        shouldShowTopSpendersSuggestion ||= isEligibleForTopSpendersSuggestion;
        shouldShowTopCategoriesSuggestion ||= isEligibleForTopCategoriesSuggestion;
        shouldShowTopMerchantsSuggestion ||= isEligibleForTopMerchantsSuggestion;
        shouldShowViolationsBySubmitterSuggestion ||= isEligibleForViolationsBySubmitterSuggestion;
        hasEligibleGroupPolicies ||=
            isGroupPolicyEligible &&
            !policy.isJoinRequestPending &&
            (policy.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || Object.keys(policy.errors ?? {}).length > 0) &&
            !!policy.role;
        shouldShowSpendOverTimeSuggestion ||= isPolicyEligibleForSpendOverTime(policy, currentUserEmail);
        // Only workspaces set up in Spotnana count, isTravelEnabled is just the feature switch
        shouldShowTripsSuggestion ||= isWorkspaceProvisionedForTravel(policy.travelSettings);
    }

    return {
        visibility: {
            [CONST.SEARCH.SEARCH_KEYS.EXPENSES]: true,
            // The same users the saved search of this name was seeded for
            [CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]: isSubmitter && isApprover,
            [CONST.SEARCH.SEARCH_KEYS.REPORTS]: true,
            [CONST.SEARCH.SEARCH_KEYS.BILLS]: hasBills,
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]: hasBills && hasBillReports && shouldShowBillsApproveSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]: hasBills && ((hasBillReports && shouldShowBillsPaySuggestion) || hasStandaloneInvoice),
            [CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]: isSubmitter && isApprover,
            [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: shouldShowSubmitSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.PAY]: shouldShowPaySuggestion,
            [CONST.SEARCH.SEARCH_KEYS.APPROVE]: shouldShowApproveSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.REJECTED]: shouldShowRejectedSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.HELD]: shouldShowHeldSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.EXPORT]: shouldShowExportSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.STATEMENTS]: shouldShowStatementsSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]: shouldShowUnapprovedCashSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]: shouldShowUnapprovedCardSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]: shouldShowExpensifyCardSuggestion || shouldShowReimbursementsSuggestion,
            // createTypeMenuSections adds these only next to another Accounting search, so they have no rule of their own
            [CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]: true,
            [CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]: true,
            [CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]: true,
            [CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS]: shouldShowTopSpendersSuggestion && !isTrackIntentWithWorkflowsDisabled,
            [CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES]: shouldShowTopCategoriesSuggestion,
            // Home builds this chart from the dashboard's saved level, not a canned Search suggestion.
            [CONST.SEARCH.SEARCH_KEYS.TOP_TAGS]: false,
            [CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS]: shouldShowTopMerchantsSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]: shouldShowViolationsBySubmitterSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME]: shouldShowSpendOverTimeSuggestion,
            [CONST.SEARCH.SEARCH_KEYS.TRIPS]: shouldShowTripsSuggestion,
            // The Invoices search lists only invoices the current user sent, so a user who only receives them doesn't see it.
            [CONST.SEARCH.SEARCH_KEYS.INVOICES]: canSendInvoice(policies, currentUserEmail),
        },
        hasEligibleGroupPolicies,
        shouldShowExpensifyCard: shouldShowExpensifyCardSuggestion,
    };
}

/**
 * @private
 *
 * Returns a list of properties that are common to every Search ListItem
 */
function getTransactionItemCommonFormattedProperties(
    transactionItem: OnyxTypes.Transaction,
    from: OnyxTypes.PersonalDetails,
    to: OnyxTypes.PersonalDetails,
    policy: OnyxTypes.Policy,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    report: OnyxTypes.Report | undefined,
    translate: LocalizedTranslate,
): Pick<TransactionListItemType, 'formattedFrom' | 'formattedTo' | 'formattedTotal' | 'formattedMerchant' | 'date' | 'posted'> {
    const formattedFrom = temporaryGetDisplayNameOrDefault({passedPersonalDetails: from, translate, formatPhoneNumber});

    // Sometimes the search data personal detail for the 'to' account might not hold neither the display name nor the login
    // so for those cases we fallback to the display name of the personal detail data from onyx.
    let formattedTo = temporaryGetDisplayNameOrDefault({passedPersonalDetails: to, defaultValue: '', shouldFallbackToHidden: false, translate, formatPhoneNumber});
    if (!formattedTo && to?.accountID) {
        formattedTo = temporaryGetDisplayNameOrDefault({passedPersonalDetails: getPersonalDetailsForAccountID(to?.accountID), translate, formatPhoneNumber});
    }

    // formattedTotal is the Amount column's sort key and holds the same signed value the row displays.
    const formattedTotal = getTransactionDisplayAmount(transactionItem, report, policy);
    const date = transactionItem?.modifiedCreated ? transactionItem.modifiedCreated : transactionItem?.created;
    const merchant = getTransactionMerchant(transactionItem);
    const formattedMerchant = isInvalidMerchantValue(merchant) ? '' : merchant;

    const posted = getFormattedPostedDate(transactionItem?.posted);

    return {
        formattedFrom,
        formattedTo,
        date,
        posted,
        formattedTotal,
        formattedMerchant,
    };
}

/**
 * @private
 */
function isGroupEntry(key: string): key is SearchGroupKey {
    return key.startsWith(CONST.SEARCH.GROUP_PREFIX);
}

/**
 * @private
 */
function isReportActionEntry(key: string): key is ReportActionKey {
    return key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
}

function isTransactionEntry(key: string): key is TransactionKey {
    return key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION);
}

/**
 * Type guard that checks if something is a TransactionReportGroupListItemType
 */
function isTransactionReportGroupListItemType(item: ListItem): item is TransactionReportGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
}

function isTransactionMemberGroupListItemType(item: ListItem): item is TransactionMemberGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.FROM;
}

function isTransactionCardGroupListItemType(item: ListItem): item is TransactionCardGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.CARD;
}

/**
 * Type guard that checks if something is a TransactionWithdrawalIDGroupListItemType
 */
function isTransactionWithdrawalIDGroupListItemType(item: ListItem): item is TransactionWithdrawalIDGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID;
}

/**
 * Checks if a row is a cash back credit rather than a card settlement withdrawal
 */
function isCashBackWithdrawalGroup(item: ListItem): boolean {
    return isTransactionWithdrawalIDGroupListItemType(item) && !!item.isCashBack;
}

/**
 * Type guard that checks if something is a TransactionCategoryGroupListItemType
 */
function isTransactionCategoryGroupListItemType(item: ListItem): item is TransactionCategoryGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.CATEGORY;
}

/**
 * Type guard that checks if something is a TransactionMerchantGroupListItemType
 */
function isTransactionMerchantGroupListItemType(item: ListItem): item is TransactionMerchantGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.MERCHANT;
}

/**
 * Type guard that checks if something is a TransactionTagGroupListItemType
 */
function isTransactionTagGroupListItemType(item: ListItem): item is TransactionTagGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.TAG;
}

function isTransactionDayGroupListItemType(item: ListItem): item is TransactionDayGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.DAY;
}

/**
 * Type guard that checks if something is a TransactionMonthGroupListItemType
 */
function isTransactionMonthGroupListItemType(item: ListItem): item is TransactionMonthGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.MONTH;
}

function isTransactionWeekGroupListItemType(item: ListItem): item is TransactionWeekGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.WEEK;
}

function isTransactionYearGroupListItemType(item: ListItem): item is TransactionYearGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.YEAR;
}

function isTransactionQuarterGroupListItemType(item: ListItem): item is TransactionQuarterGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.QUARTER;
}

function isTransactionApproverGroupListItemType(item: ListItem): item is TransactionApproverGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.APPROVER;
}

function isTransactionViolationGroupListItemType(item: ListItem): item is TransactionViolationGroupListItemType {
    return isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === CONST.SEARCH.GROUP_BY.VIOLATION;
}

/**
 * Type guard that checks if a list of search items contains grouped transaction data.
 * When a search has a groupBy parameter, all items share the same shape, so checking the first element is sufficient.
 */
function isGroupedItemArray(data: ListItem[]): data is GroupedItem[] {
    const first = data.at(0);
    return data.length === 0 || (first !== undefined && isTransactionGroupListItemType(first) && 'groupedBy' in first);
}

/**
 * Type guard that checks if something is a TransactionListItemType
 */
function isTransactionListItemType(item: SearchListItem): item is TransactionListItemType {
    return 'transactionID' in item && item.transactionID !== undefined;
}

/**
 * Type guard that check if something is a TaskListItemType
 */
function isTaskListItemType(item: SearchListItem): item is TaskListItemType {
    return 'type' in item && item.type === CONST.REPORT.TYPE.TASK;
}

/**
 * Type guard that checks if something is a TripListItemType
 */
function isTripListItemType(item: SearchListItem): item is TripListItemType {
    return 'chatType' in item && item.chatType === CONST.REPORT.CHAT_TYPE.TRIP_ROOM && 'travelerAccountID' in item;
}

/**
 * Type guard that checks if something is a ReportActionListItemType
 */
function isReportActionListItemType(item: SearchListItem): item is ReportActionListItemType {
    return 'reportActionID' in item && item.reportActionID !== undefined;
}

function isAmountTooLong(amount: number, maxLength = 8): boolean {
    return Math.abs(amount).toString().length >= maxLength;
}

function isTransactionAmountTooLong(transactionItem: TransactionListItemType | OnyxTypes.Transaction) {
    const amount = Math.abs(Number(transactionItem.modifiedAmount) || transactionItem.amount);
    return isAmountTooLong(amount);
}

function isTransactionTaxAmountTooLong(transactionItem: TransactionListItemType | OnyxTypes.Transaction) {
    // it won't matter if pass true or false as second argument to getTaxAmount here because isAmountTooLong function uses Math.abs on the returned value of getTaxAmount
    const taxAmount = getTaxAmount(transactionItem, false);
    return isAmountTooLong(taxAmount);
}

function getWideAmountIndicators(data: TransactionListItemType[] | TransactionGroupListItemType[] | TaskListItemType[] | OnyxTypes.SearchResults['data']): {
    shouldShowAmountInWideColumn: boolean;
    shouldShowTaxAmountInWideColumn: boolean;
} {
    let isAmountWide = false;
    let isTaxAmountWide = false;

    const processTransaction = (transaction: TransactionListItemType | OnyxTypes.Transaction) => {
        isAmountWide ||= isTransactionAmountTooLong(transaction);
        isTaxAmountWide ||= isTransactionTaxAmountTooLong(transaction);
    };

    if (Array.isArray(data)) {
        data.some((item) => {
            if (isTransactionGroupListItemType(item)) {
                const transactions = item.transactions ?? [];
                for (const transaction of transactions) {
                    processTransaction(transaction);
                    if (isAmountWide && isTaxAmountWide) {
                        break;
                    }
                }
            } else if (isTransactionListItemType(item)) {
                processTransaction(item);
            }
            return isAmountWide && isTaxAmountWide;
        });
    } else {
        Object.keys(data).some((key) => {
            if (isTransactionEntry(key)) {
                const item = data[key];
                processTransaction(item);
            }
            return isAmountWide && isTaxAmountWide;
        });
    }

    return {
        shouldShowAmountInWideColumn: isAmountWide,
        shouldShowTaxAmountInWideColumn: isTaxAmountWide,
    };
}

function hasDeletedTransactionInData(data: TransactionListItemType[] | TransactionGroupListItemType[] | TaskListItemType[] | OnyxTypes.SearchResults['data']): boolean {
    if (Array.isArray(data)) {
        return data.some((item) => {
            if (isTransactionGroupListItemType(item)) {
                return item.transactions.some((transaction) => transaction.reportID === CONST.REPORT.TRASH_REPORT_ID);
            }
            if (isTransactionListItemType(item)) {
                return item.reportID === CONST.REPORT.TRASH_REPORT_ID;
            }
            return false;
        });
    }

    return Object.keys(data).some((key) => {
        if (isTransactionEntry(key)) {
            const item = data[key];
            return item?.reportID === CONST.REPORT.TRASH_REPORT_ID;
        }
        return false;
    });
}

type ShouldShowYearResult = {
    shouldShowYearCreated: boolean;
    shouldShowYearSubmitted: boolean;
    shouldShowYearApproved: boolean;
    shouldShowYearPosted: boolean;
    shouldShowYearExported: boolean;
    shouldShowYearPaid: boolean;
    shouldShowYearWithdrawn: boolean;
};

/**
 * @private
 * Returns the name of the destination an export action exported a report to, e.g. "NetSuite", "Xero" or the name of
 * the CSV template that was used. Exports that don't carry a label (OldDot CSV exports) fall back to the default CSV name.
 */
function getExportedToNameForAction(action: OnyxTypes.ReportAction): string {
    if (isExportedToIntegrationAction(action)) {
        return getOriginalMessage(action)?.label ?? '';
    }
    return CONST.REPORT.EXPORT_OPTION_LABELS.DEFAULT_CSV;
}

/**
 * @private
 * Builds the "Exported to" sort value of a report: every destination it was exported to, sorted alphabetically and
 * joined. The backend sorts this column by export name, so we sort on the names too instead of only on whether the
 * report was exported. Using every destination (not just the latest export) keeps reports that were exported to the
 * same set of destinations, and therefore show the same icons, next to each other.
 */
function getExportedToSortValue(exportedToNamesByReportID: Map<string, Set<string>>, reportID?: string): string {
    const names = reportID ? exportedToNamesByReportID.get(reportID) : undefined;
    if (!names) {
        return '';
    }
    return Array.from(names).sort().join(', ');
}

/**
 * @private
 * Builds a map of the last exported action by report ID for efficient lookups
 */
function buildLastExportedActionByReportIDMap(data: OnyxTypes.SearchResults['data']): Map<string, OnyxTypes.ReportAction> {
    const lastExportedActionByReportID = new Map<string, OnyxTypes.ReportAction>();
    for (const key of Object.keys(data)) {
        if (isReportActionEntry(key)) {
            const reportID = key.replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, '');
            const actions = data[key];
            const exportedActions = Object.values(actions).filter(
                (action): action is OnyxTypes.ReportAction =>
                    action.actionName === CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_CSV || action.actionName === CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
            );

            let exportedAction: OnyxTypes.ReportAction | undefined;
            let latestTime = -Infinity;

            for (const action of exportedActions) {
                const currentTime = new Date(action.created).getTime();
                if (currentTime > latestTime) {
                    latestTime = currentTime;
                    exportedAction = action;
                }
            }

            if (exportedAction) {
                lastExportedActionByReportID.set(reportID, exportedAction);
            }
        }
    }
    return lastExportedActionByReportID;
}

/**
 * Checks if the date of transactions or reports indicate the need to display the year because they are from a past year.
 * @param data - The search results data (array or object)
 * @param checkOnlyReports - When true and data is an object, only check report dates (skip transactions and report actions)
 * @returns An object indicating which date fields should display the full year
 */
function shouldShowYear(
    data: TransactionListItemType[] | TransactionGroupListItemType[] | TaskListItemType[] | OnyxTypes.SearchResults['data'],
    checkOnlyReports = false,
    precomputedLastExportedMap?: Map<string, OnyxTypes.ReportAction>,
    skipReportCreatedDate = false,
): ShouldShowYearResult {
    const result: ShouldShowYearResult = {
        shouldShowYearCreated: false,
        shouldShowYearSubmitted: false,
        shouldShowYearApproved: false,
        shouldShowYearPosted: false,
        shouldShowYearExported: false,
        shouldShowYearPaid: false,
        shouldShowYearWithdrawn: false,
    };

    const currentYear = new Date().getFullYear();

    if (Array.isArray(data)) {
        for (const item of data) {
            if (isTaskListItemType(item)) {
                const taskYear = new Date(item.created).getFullYear();
                if (taskYear !== currentYear) {
                    result.shouldShowYearCreated = true;
                }
            }
            if (isTransactionReportGroupListItemType(item)) {
                if (item.created && DateUtils.doesDateBelongToAPastYear(item.created)) {
                    result.shouldShowYearCreated = true;
                }
                if (item.submitted && DateUtils.doesDateBelongToAPastYear(item.submitted)) {
                    result.shouldShowYearSubmitted = true;
                }
                if (item.approved && DateUtils.doesDateBelongToAPastYear(item.approved)) {
                    result.shouldShowYearApproved = true;
                }
                if (item.paid && DateUtils.doesDateBelongToAPastYear(item.paid)) {
                    result.shouldShowYearPaid = true;
                }
            }
            if (isTransactionListItemType(item)) {
                const transactionCreated = getTransactionCreatedDate(item);
                if (transactionCreated && DateUtils.doesDateBelongToAPastYear(transactionCreated)) {
                    result.shouldShowYearCreated = true;
                }
                if (item.submitted && DateUtils.doesDateBelongToAPastYear(item.submitted)) {
                    result.shouldShowYearSubmitted = true;
                }
                if (item.approved && DateUtils.doesDateBelongToAPastYear(item.approved)) {
                    result.shouldShowYearApproved = true;
                }
                if (item.paid && DateUtils.doesDateBelongToAPastYear(item.paid)) {
                    result.shouldShowYearPaid = true;
                }

                // Latch once true so a later current-year date can't reset it (the row renderer latches the same way).
                if (!result.shouldShowYearPosted && shouldShowTransactionPostedYear(item)) {
                    result.shouldShowYearPosted = true;
                }
            }

            // Early exit if all flags are true
            if (result.shouldShowYearCreated && result.shouldShowYearSubmitted && result.shouldShowYearApproved && result.shouldShowYearPaid && result.shouldShowYearPosted) {
                return result;
            }
        }
        return result;
    }

    const lastExportedActionByReportID = precomputedLastExportedMap ?? buildLastExportedActionByReportIDMap(data);

    for (const key of Object.keys(data)) {
        if (!checkOnlyReports && isTransactionEntry(key)) {
            const item = data[key];
            const transactionCreated = getTransactionCreatedDate(item);
            if (transactionCreated && DateUtils.doesDateBelongToAPastYear(transactionCreated)) {
                result.shouldShowYearCreated = true;
            }
            const report = data[`${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`];
            if (report?.submitted && DateUtils.doesDateBelongToAPastYear(report.submitted)) {
                result.shouldShowYearSubmitted = true;
            }
            if (report?.approved && DateUtils.doesDateBelongToAPastYear(report.approved)) {
                result.shouldShowYearApproved = true;
            }
            if (report?.paid && DateUtils.doesDateBelongToAPastYear(report.paid)) {
                result.shouldShowYearPaid = true;
            }

            // Latch once true so a later current-year date can't reset it (the row renderer latches the same way).
            if (!result.shouldShowYearPosted && shouldShowTransactionPostedYear(item)) {
                result.shouldShowYearPosted = true;
            }

            const exportedAction = item.reportID ? lastExportedActionByReportID.get(item.reportID) : undefined;
            if (exportedAction?.created && DateUtils.doesDateBelongToAPastYear(exportedAction.created)) {
                result.shouldShowYearExported = true;
            }
        } else if (!checkOnlyReports && isReportActionEntry(key)) {
            const item = data[key];
            for (const action of Object.values(item)) {
                const date = action.created;
                if (DateUtils.doesDateBelongToAPastYear(date)) {
                    result.shouldShowYearCreated = true;
                }
            }
        } else if (isReportEntry(key)) {
            const item = data[key];

            if (!skipReportCreatedDate && item.created && DateUtils.doesDateBelongToAPastYear(item.created)) {
                result.shouldShowYearCreated = true;
            }
            if (item.submitted && DateUtils.doesDateBelongToAPastYear(item.submitted)) {
                result.shouldShowYearSubmitted = true;
            }
            if (item.approved && DateUtils.doesDateBelongToAPastYear(item.approved)) {
                result.shouldShowYearApproved = true;
            }

            const exportedAction = lastExportedActionByReportID.get(item.reportID);
            if (exportedAction?.created && DateUtils.doesDateBelongToAPastYear(exportedAction.created)) {
                result.shouldShowYearExported = true;
            }

            if (item.paid && DateUtils.doesDateBelongToAPastYear(item.paid)) {
                result.shouldShowYearPaid = true;
            }
        } else if (!result.shouldShowYearWithdrawn && isGroupEntry(key)) {
            const group = data[key];
            if ('debitPosted' in group && group.debitPosted && DateUtils.doesDateBelongToAPastYear(group.debitPosted)) {
                result.shouldShowYearWithdrawn = true;
            }
        }

        // Early exit if all flags are true
        if (
            result.shouldShowYearCreated &&
            result.shouldShowYearSubmitted &&
            result.shouldShowYearApproved &&
            result.shouldShowYearPosted &&
            result.shouldShowYearExported &&
            result.shouldShowYearPaid &&
            result.shouldShowYearWithdrawn
        ) {
            return result;
        }
    }

    return result;
}

/**
 * @private
 * Generates a display name for IOU reports considering the personal details of the payer and the transaction details.
 */
function getIOUReportName(
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    data: OnyxTypes.SearchResults['data'],
    reportItem: TransactionReportGroupListItemType,
) {
    const payerPersonalDetails = reportItem.managerID ? data.personalDetailsList?.[reportItem.managerID] : emptyPersonalDetails;
    // For cases where the data personal detail for manager ID do not exist in search data.personalDetailsList
    // we fallback to the display name of the personal detail data from onyx.
    const payerName =
        payerPersonalDetails?.displayName ??
        payerPersonalDetails?.login ??
        temporaryGetDisplayNameOrDefault({passedPersonalDetails: getPersonalDetailsForAccountID(reportItem.managerID), translate, formatPhoneNumber});
    const formattedAmount = convertToDisplayString(reportItem.total ?? 0, reportItem.currency ?? CONST.CURRENCY.USD);
    if (reportItem.action === CONST.SEARCH.ACTION_TYPES.PAID) {
        return translate('iou.payerPaidAmount', formattedAmount, payerName);
    }
    return translate('iou.payerOwesAmount', formattedAmount, payerName);
}

/**
 * @private
 * Creates optimized lookup maps:
 * - Lookup money request action by transaction ID
 * - Lookup hold action by transaction ID
 */
function createReportActionsLookupMaps(data: OnyxTypes.SearchResults['data']): {
    moneyRequestReportActionsByTransactionID: Map<string, OnyxTypes.ReportAction>;
    holdReportActionsByTransactionID: Map<string, OnyxTypes.ReportAction>;
} {
    const moneyRequestReportActionsByTransactionID = new Map<string, OnyxTypes.ReportAction>();
    const holdReportActionsByTransactionID = new Map<string, OnyxTypes.ReportAction>();

    // Helper to match report action entries ("HOLD" report action) with transaction entries
    const allHoldReportActions = new Map<string, OnyxTypes.ReportAction>();

    for (const key of Object.keys(data)) {
        if (isReportActionEntry(key)) {
            const actions = Object.values(data[key]);
            for (const action of actions) {
                if (isMoneyRequestAction(action)) {
                    const originalMessage = getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(action);
                    const transactionID = originalMessage?.IOUTransactionID;
                    if (transactionID) {
                        moneyRequestReportActionsByTransactionID.set(transactionID, action);
                    }
                } else if (isHoldAction(action)) {
                    allHoldReportActions.set(action.reportActionID, action);
                }
            }
        }
        // Optimization: We don't need to iterate over all the transactions.
        // We can stop as soon as all found "HOLD" report actions are matched with their transactions.
        // Note: This optimization is possible only because reportActions appear before transactions (alphabetical order) and this order is guaranteed.
        else if (isTransactionEntry(key) && allHoldReportActions.size > holdReportActionsByTransactionID.size) {
            const transaction = data[key];
            const holdReportActionID = transaction?.comment?.hold;
            if (holdReportActionID) {
                const action = allHoldReportActions.get(holdReportActionID);
                if (action) {
                    holdReportActionsByTransactionID.set(transaction.transactionID, action);
                }
            }
        }
    }

    return {
        moneyRequestReportActionsByTransactionID,
        holdReportActionsByTransactionID,
    };
}

/**
 * Calculates the "to" field value for a given transaction item based on the associated report and search data.
 */
function getToFieldValueForTransaction(
    transactionItem: OnyxTypes.Transaction,
    report: OnyxTypes.Report | undefined,
    personalDetailsList: OnyxTypes.PersonalDetailsList | undefined,
    reportAction: OnyxTypes.ReportAction | undefined,
): OnyxTypes.PersonalDetails {
    const shouldShowBlankTo = !report || isOpenExpenseReport(report);
    if (shouldShowBlankTo) {
        return emptyPersonalDetails;
    }

    if (reportAction) {
        const originalMessage = isMoneyRequestAction(reportAction) ? getOriginalMessage(reportAction) : undefined;
        if (originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY && report.ownerAccountID) {
            return personalDetailsList?.[report.ownerAccountID] ?? emptyPersonalDetails;
        }
    }

    if (report?.managerID) {
        const isIOUReport = report?.type === CONST.REPORT.TYPE.IOU;
        if (isIOUReport) {
            return (
                getIOUPayerAndReceiver(
                    report?.managerID ?? CONST.DEFAULT_NUMBER_ID,
                    report?.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID,
                    personalDetailsList,

                    Number(transactionItem.modifiedAmount) || transactionItem.amount,
                )?.to ?? emptyPersonalDetails
            );
        }
        return personalDetailsList?.[report?.managerID] ?? emptyPersonalDetails;
    }
    return emptyPersonalDetails;
}

function getTransactionPendingAction(transactionItem: OnyxTypes.Transaction): OnyxTypes.Transaction['pendingAction'] {
    return transactionItem.pendingAction ?? (transactionItem.pendingFields ? Object.values(transactionItem.pendingFields).find(Boolean) : undefined);
}

type PreprocessingContext = {
    transactionKeys: TransactionKey[];
    reportKeys: ReportKey[];
    violations: Record<string, OnyxTypes.TransactionViolation[] | undefined>;
    shouldShowMerchant: boolean;
    lastExportedActionByReportID: Map<string, OnyxTypes.ReportAction>;
    exportedToNamesByReportID: Map<string, Set<string>>;
    firstApprovedActionByReportID: Map<string, OnyxTypes.ReportAction>;
    lastReimbursedActionByReportID: Map<string, OnyxTypes.ReportAction>;
    moneyRequestReportActionsByTransactionID: Map<string, OnyxTypes.ReportAction>;
    holdReportActionsByTransactionID: Map<string, OnyxTypes.ReportAction>;
    allHoldReportActions: Map<string, OnyxTypes.ReportAction>;
    transactionsByReportID: Map<string, OnyxTypes.Transaction[]>;
    shouldShowYearCreated: boolean;
    shouldShowYearSubmitted: boolean;
    shouldShowYearApproved: boolean;
    shouldShowYearPosted: boolean;
    shouldShowYearExported: boolean;
    shouldShowYearCreatedReport: boolean;
    shouldShowYearSubmittedReport: boolean;
    shouldShowYearApprovedReport: boolean;
    shouldShowYearExportedReport: boolean;
    shouldShowYearPaid: boolean;
    shouldShowAmountInWideColumn: boolean;
    shouldShowTaxAmountInWideColumn: boolean;
    hasDeletedTransaction: boolean;
};

function createPreprocessingContext(): PreprocessingContext {
    return {
        transactionKeys: [],
        reportKeys: [],
        violations: {},
        shouldShowMerchant: false,
        lastExportedActionByReportID: new Map(),
        exportedToNamesByReportID: new Map(),
        firstApprovedActionByReportID: new Map(),
        lastReimbursedActionByReportID: new Map(),
        moneyRequestReportActionsByTransactionID: new Map(),
        holdReportActionsByTransactionID: new Map(),
        allHoldReportActions: new Map(),
        transactionsByReportID: new Map(),
        shouldShowYearCreated: false,
        shouldShowYearSubmitted: false,
        shouldShowYearApproved: false,
        shouldShowYearPosted: false,
        shouldShowYearExported: false,
        shouldShowYearCreatedReport: false,
        shouldShowYearSubmittedReport: false,
        shouldShowYearApprovedReport: false,
        shouldShowYearExportedReport: false,
        shouldShowYearPaid: false,
        shouldShowAmountInWideColumn: false,
        shouldShowTaxAmountInWideColumn: false,
        hasDeletedTransaction: false,
    };
}

/**
 * Indexes report actions by building the latest-export map, money-request lookup,
 * hold-action lookup, and year-created flag from action dates.
 */
function processReportActionEntry(ctx: PreprocessingContext, key: string, actions: Record<string, OnyxTypes.ReportAction>, data: OnyxTypes.SearchResults['data']): void {
    const reportID = key.replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, '');
    const report = data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

    const isReportPaid = report?.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED;

    let latestExportTime = -Infinity;
    let latestExportAction: OnyxTypes.ReportAction | undefined;

    // The first approver is the actor on the earliest APPROVED/FORWARDED action.
    let firstApprovalTime = Infinity;
    let firstApprovalAction: OnyxTypes.ReportAction | undefined;

    // The paid-by user is the actor on the latest payment action.
    let lastReimbursedTime = -Infinity;
    let lastReimbursedAction: OnyxTypes.ReportAction | undefined;

    for (const action of Object.values(actions)) {
        if (action.actionName === CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_CSV || action.actionName === CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION) {
            const currentTime = new Date(action.created).getTime();
            if (currentTime > latestExportTime) {
                latestExportTime = currentTime;
                latestExportAction = action;
            }

            const exportedToName = getExportedToNameForAction(action);
            if (exportedToName) {
                const exportedToNames = ctx.exportedToNamesByReportID.get(reportID) ?? new Set<string>();
                exportedToNames.add(exportedToName);
                ctx.exportedToNamesByReportID.set(reportID, exportedToNames);
            }
        }

        if (action.actionName === CONST.REPORT.ACTIONS.TYPE.APPROVED || action.actionName === CONST.REPORT.ACTIONS.TYPE.FORWARDED) {
            const currentTime = new Date(action.created).getTime();
            if (currentTime < firstApprovalTime) {
                firstApprovalTime = currentTime;
                firstApprovalAction = action;
            }
        }

        if (
            isReportPaid &&
            (action.actionName === CONST.REPORT.ACTIONS.TYPE.REIMBURSED ||
                action.actionName === CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED ||
                action.actionName === CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION)
        ) {
            const currentTime = new Date(action.created).getTime();
            if (currentTime > lastReimbursedTime) {
                lastReimbursedTime = currentTime;
                lastReimbursedAction = action;
            }
        }

        if (isMoneyRequestAction(action)) {
            const originalMessage = getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(action);
            const transactionID = originalMessage?.IOUTransactionID;
            if (transactionID) {
                ctx.moneyRequestReportActionsByTransactionID.set(transactionID, action);
            }
        } else if (isHoldAction(action)) {
            ctx.allHoldReportActions.set(action.reportActionID, action);
        }

        if (!ctx.shouldShowYearCreated && DateUtils.doesDateBelongToAPastYear(action.created)) {
            ctx.shouldShowYearCreated = true;
        }
    }

    if (latestExportAction) {
        ctx.lastExportedActionByReportID.set(reportID, latestExportAction);
    }

    if (firstApprovalAction) {
        ctx.firstApprovedActionByReportID.set(reportID, firstApprovalAction);
    }

    if (lastReimbursedAction) {
        ctx.lastReimbursedActionByReportID.set(reportID, lastReimbursedAction);
    }
}

/**
 * Accumulates report-level and shared year flags from report date fields.
 */
function processReportEntry(ctx: PreprocessingContext, report: OnyxTypes.Report): void {
    if (!ctx.shouldShowYearCreatedReport && report.created && DateUtils.doesDateBelongToAPastYear(report.created)) {
        ctx.shouldShowYearCreatedReport = true;
    }
    if (!ctx.shouldShowYearSubmittedReport && report.submitted && DateUtils.doesDateBelongToAPastYear(report.submitted)) {
        ctx.shouldShowYearSubmittedReport = true;
    }
    if (!ctx.shouldShowYearApprovedReport && report.approved && DateUtils.doesDateBelongToAPastYear(report.approved)) {
        ctx.shouldShowYearApprovedReport = true;
    }

    if (!ctx.shouldShowYearSubmitted && report.submitted && DateUtils.doesDateBelongToAPastYear(report.submitted)) {
        ctx.shouldShowYearSubmitted = true;
    }
    if (!ctx.shouldShowYearApproved && report.approved && DateUtils.doesDateBelongToAPastYear(report.approved)) {
        ctx.shouldShowYearApproved = true;
    }
    if (!ctx.shouldShowYearPaid && report.paid && DateUtils.doesDateBelongToAPastYear(report.paid)) {
        ctx.shouldShowYearPaid = true;
    }
}

/**
 * Accumulates merchant visibility, wide-amount indicators, year flags,
 * transaction-by-report grouping, and hold-action matching from a transaction.
 */
function processTransactionEntry(ctx: PreprocessingContext, transaction: OnyxTypes.Transaction, data: OnyxTypes.SearchResults['data']): void {
    if (!ctx.shouldShowMerchant) {
        const merchant = transaction.modifiedMerchant ? transaction.modifiedMerchant : (transaction.merchant ?? '');
        if (!isInvalidMerchantValue(merchant) || isScanning(transaction)) {
            ctx.shouldShowMerchant = true;
        }
    }

    if (!ctx.shouldShowAmountInWideColumn) {
        ctx.shouldShowAmountInWideColumn = isTransactionAmountTooLong(transaction);
    }
    if (!ctx.shouldShowTaxAmountInWideColumn) {
        ctx.shouldShowTaxAmountInWideColumn = isTransactionTaxAmountTooLong(transaction);
    }
    if (!ctx.hasDeletedTransaction) {
        ctx.hasDeletedTransaction = transaction.reportID === CONST.REPORT.TRASH_REPORT_ID;
    }

    if (!ctx.shouldShowYearCreated) {
        const transactionCreated = getTransactionCreatedDate(transaction);
        if (transactionCreated && DateUtils.doesDateBelongToAPastYear(transactionCreated)) {
            ctx.shouldShowYearCreated = true;
        }
    }

    const report = data[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`];
    if (!ctx.shouldShowYearSubmitted && report?.submitted && DateUtils.doesDateBelongToAPastYear(report.submitted)) {
        ctx.shouldShowYearSubmitted = true;
    }
    if (!ctx.shouldShowYearApproved && report?.approved && DateUtils.doesDateBelongToAPastYear(report.approved)) {
        ctx.shouldShowYearApproved = true;
    }

    if (!ctx.shouldShowYearPosted && shouldShowTransactionPostedYear(transaction)) {
        ctx.shouldShowYearPosted = true;
    }

    // Optimistic: works when report-action keys precede transaction keys (common case).
    // resolveExportedYearFlags() re-checks after the export map is fully built.
    if (!ctx.shouldShowYearExported) {
        const exportedAction = transaction.reportID ? ctx.lastExportedActionByReportID.get(transaction.reportID) : undefined;
        if (exportedAction?.created && DateUtils.doesDateBelongToAPastYear(exportedAction.created)) {
            ctx.shouldShowYearExported = true;
        }
    }

    if (transaction.reportID) {
        const existing = ctx.transactionsByReportID.get(transaction.reportID);
        if (existing) {
            existing.push(transaction);
        } else {
            ctx.transactionsByReportID.set(transaction.reportID, [transaction]);
        }
    }

    if (ctx.allHoldReportActions.size > ctx.holdReportActionsByTransactionID.size) {
        const holdReportActionID = transaction?.comment?.hold;
        if (holdReportActionID) {
            const action = ctx.allHoldReportActions.get(holdReportActionID);
            if (action) {
                ctx.holdReportActionsByTransactionID.set(transaction.transactionID, action);
            }
        }
    }
}

/**
 * The export-action map is built inline during processReportActionEntry, but report
 * and transaction entries may have been iterated before the map was complete.
 * This post-loop pass re-checks both against the now-complete map.
 */
function resolveExportedYearFlags(ctx: PreprocessingContext, data: OnyxTypes.SearchResults['data']): void {
    if (ctx.shouldShowYearExported && ctx.shouldShowYearExportedReport) {
        return;
    }

    for (const key of ctx.reportKeys) {
        if (ctx.shouldShowYearExported && ctx.shouldShowYearExportedReport) {
            return;
        }
        const item = data[key];
        const exportedAction = ctx.lastExportedActionByReportID.get(item.reportID);
        if (exportedAction?.created && DateUtils.doesDateBelongToAPastYear(exportedAction.created)) {
            ctx.shouldShowYearExported = true;
            ctx.shouldShowYearExportedReport = true;
        }
    }

    if (!ctx.shouldShowYearExported) {
        for (const key of ctx.transactionKeys) {
            const transaction = data[key];
            const exportedAction = transaction.reportID ? ctx.lastExportedActionByReportID.get(transaction.reportID) : undefined;
            if (exportedAction?.created && DateUtils.doesDateBelongToAPastYear(exportedAction.created)) {
                ctx.shouldShowYearExported = true;
                break;
            }
        }
    }
}

/**
 * Single-pass preprocessing over Object.keys(data) that builds all derived structures
 * (key classification, violations, export/action maps, year flags, column indicators)
 * needed by getTransactionsSections and getReportSections.
 */
function classifyAndPreprocess(data: OnyxTypes.SearchResults['data']): Omit<PreprocessingContext, 'allHoldReportActions'> {
    const ctx = createPreprocessingContext();

    for (const key of Object.keys(data)) {
        if (isReportActionEntry(key)) {
            processReportActionEntry(ctx, key, data[key], data);
        } else if (isReportEntry(key)) {
            ctx.reportKeys.push(key);
            processReportEntry(ctx, data[key]);
        } else if (isTransactionEntry(key)) {
            ctx.transactionKeys.push(key);
            processTransactionEntry(ctx, data[key], data);
        } else if (isViolationEntry(key)) {
            ctx.violations[key] = data[key];
        }
    }

    resolveExportedYearFlags(ctx, data);

    return ctx;
}

/**
 * Checks whether any non-dismissed, actionable violations are visible to the current user.
 * A violation is "visible" only when it is both actionable (type VIOLATION, or NOTICE/WARNING
 * with showInReview) AND passes shouldShowViolation for the user's role.
 */
function hasVisibleViolations(
    report: OnyxEntry<OnyxTypes.Report>,
    reportOwnerLogin: string | undefined,
    allViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>,
    currentUserEmail: string,
    currentUserAccountID: number,
    transactions: OnyxTypes.Transaction[],
    policy: OnyxEntry<OnyxTypes.Policy>,
): boolean {
    if (!report || !allViolations || !transactions) {
        return false;
    }

    let hasActionable = false;
    let hasUserVisible = false;

    for (const transaction of transactions) {
        if (!transaction) {
            continue;
        }

        const tvs = allViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
        if (!tvs) {
            continue;
        }

        for (const violation of tvs) {
            if (isViolationDismissed(transaction, violation, currentUserEmail, currentUserAccountID, report, reportOwnerLogin, policy)) {
                continue;
            }

            if (!hasActionable) {
                const type = violation.type;
                const showInReview = violation.showInReview ?? false;
                if (type === CONST.VIOLATION_TYPES.VIOLATION || ((type === CONST.VIOLATION_TYPES.NOTICE || type === CONST.VIOLATION_TYPES.WARNING) && showInReview)) {
                    hasActionable = true;
                }
            }

            if (!hasUserVisible && shouldShowViolation(report, policy, violation.name, currentUserEmail, currentUserAccountID, true, transaction)) {
                hasUserVisible = true;
            }

            if (hasActionable && hasUserVisible) {
                return true;
            }
        }
    }

    return hasActionable && hasUserVisible;
}

/**
 * Whether a task still belongs under the active `status:` filter, judged against the live report rather than the
 * search snapshot. Completing or reopening a task does not patch the snapshot, so without this a completed task
 * lingers under `status:outstanding` (and vice versa) until the next server fetch. Mirrors `isEligibleForStatus`.
 */
function isEligibleForTaskStatus(currentQueryJSON: SearchQueryJSON | undefined, report: OnyxEntry<OnyxTypes.Report> | SearchTask) {
    const status = getFilterFromQuery(currentQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS);
    if (!status.value) {
        return true;
    }

    if (status.isNegated) {
        return Object.keys(taskStatusActionMapping).some((taskStatus) => {
            const isExcluded = status.value?.includes(taskStatus);
            return !isExcluded && taskStatusActionMapping[taskStatus](report);
        });
    }

    // A status we don't model (e.g. a hand-typed `status:all`) must not silently empty the list, so leave the row visible.
    if (!status.value.every(isValidTaskStatus)) {
        return true;
    }

    return status.value.some((taskStatus) => taskStatusActionMapping[taskStatus](report));
}

/**
 * Whether the tracked optimistic (just-created) expense may be kept visible under the active status
 * filter. A newly created expense can plausibly belong to "all", "unreported", "draft" or
 * "outstanding", but never to a terminal status (deleted/approved/paid/done), so it must not be
 * force-shown there. Mirrors the negation handling in `isEligibleForStatus`.
 */
function canOptimisticExpenseMatchStatusFilter(currentQueryJSON: SearchQueryJSON | undefined): boolean {
    const status = getFilterFromQuery(currentQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS);
    if (!status.value) {
        return true;
    }

    if (status.isNegated) {
        // e.g. `status!:deleted` — compatible as long as at least one status a fresh expense can be in is not excluded.
        return Object.keys(expenseStatusActionMapping).some((expenseStatus) => !OPTIMISTIC_INCOMPATIBLE_EXPENSE_STATUSES.has(expenseStatus) && !status.value?.includes(expenseStatus));
    }

    return status.value.some((expenseStatus) => !OPTIMISTIC_INCOMPATIBLE_EXPENSE_STATUSES.has(expenseStatus));
}

/**
 * @private
 * Returns the report's actions from the live filtered collection when available, falling back to the snapshot's.
 */
function getLiveOrSnapshotReportActions(
    reportActions: Record<string, OnyxTypes.ReportAction[]>,
    data: OnyxTypes.SearchResults['data'],
    reportID: string | undefined,
): OnyxTypes.ReportAction[] {
    return reportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? Object.values(data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {});
}

/**
 * Merges the global personal details list with the search snapshot's one (snapshot entries win).
 * Memoized by input references: both lists are referentially stable across the getSections recomputes
 * of a single user action (e.g. PAY), so the expensive spread of two large objects runs once per
 * actual data change instead of once per recompute.
 */
const mergePersonalDetailsLists = memoize(
    (onyxList: OnyxTypes.PersonalDetailsList | undefined, dataList: OnyxTypes.PersonalDetailsList | undefined): OnyxTypes.PersonalDetailsList => ({...onyxList, ...dataList}),
    {maxSize: 1, equality: 'shallow', monitoringName: 'SearchUIUtils.mergePersonalDetailsLists'},
);

/**
 * @private
 * Organizes data into List Sections for display, for the TransactionListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getTransactionsSections({
    data,
    currentSearch,
    currentAccountID,
    currentUserEmail,
    formatPhoneNumber,
    translate,
    isActionLoadingSet,
    bankAccountList,
    approvalRulesByPolicyID,
    reportActions = {},
    queryJSON,
    isAttendeesEnabledForMovingPolicy,
    optimisticTransactionID,
    cardList,
    cardFeeds,
    onyxPersonalDetailsList,
}: GetTransactionSectionsParams): [TransactionListItemType[], number, boolean] {
    const {
        transactionKeys,
        violations: allViolations,
        shouldShowMerchant,
        lastExportedActionByReportID,
        exportedToNamesByReportID,
        lastReimbursedActionByReportID,
        moneyRequestReportActionsByTransactionID,
        holdReportActionsByTransactionID,
        shouldShowYearCreated,
        shouldShowYearSubmitted,
        shouldShowYearApproved,
        shouldShowYearPosted,
        shouldShowYearExported,
        shouldShowYearPaid,
        shouldShowAmountInWideColumn,
        shouldShowTaxAmountInWideColumn,
        hasDeletedTransaction,
    } = classifyAndPreprocess(data);

    const personalDetailsMap = new Map(Object.entries(data.personalDetailsList ?? {}));
    const mergedPersonalDetails = mergePersonalDetailsLists(onyxPersonalDetailsList, data.personalDetailsList);

    const transactionsSections: TransactionListItemType[] = [];

    const currentQueryJSON = queryJSON ?? getCurrentSearchQueryJSON();
    const violationHasValues = getPositiveHasFilterValues(currentQueryJSON);
    const shouldFormatViolations = hasValuesIncludeViolationFilter(violationHasValues);

    for (const key of transactionKeys) {
        const transactionItem = data[key];
        const report = getSearchRowReport(data, transactionItem.reportID);

        const isActionLoading = !!isActionLoadingSet?.has(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${transactionItem.reportID}`);
        // Keep the tracked optimistic item visible before the server snapshot arrives, but only under
        // status filters a brand-new expense can actually be in. Under a terminal status filter (e.g.
        // "deleted") it must still be filtered out, since a just-created expense is never
        // deleted/approved/paid/done. Scoped to the specific transaction ID to avoid leaking unrelated
        // pending items into wrong status tabs.
        const isTrackedOptimisticItem = !!optimisticTransactionID && transactionItem.transactionID === optimisticTransactionID;
        let shouldShow = true;

        if (!transactionItem.transactionID) {
            shouldShow = false;
        } else if (!isActionLoading && currentQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE) {
            const skipStatusFilterForOptimisticItem = isTrackedOptimisticItem && canOptimisticExpenseMatchStatusFilter(currentQueryJSON);
            if (!skipStatusFilterForOptimisticItem) {
                shouldShow = isEligibleForStatus(currentQueryJSON, report, transactionItem.reportID);
            }
        }

        if (shouldShow) {
            const reportAction = moneyRequestReportActionsByTransactionID.get(transactionItem.transactionID);
            const policy = data[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
            const shouldShowBlankTo = !report || isOpenExpenseReport(report);
            const reportOwnerLogin = getLoginByAccountID(report?.ownerAccountID, mergedPersonalDetails);
            const transactionViolations = getTransactionViolations(transactionItem, allViolations, currentUserEmail, currentAccountID, report, reportOwnerLogin, policy);
            // Use Map.get() for faster lookups with default values
            // The holder of the card an expense was charged to is its canonical owner, so check it first.
            // Fall back to the IOU action and report owner for expenses without a loaded card.
            const cardHolderAccountID = transactionItem.cardID ? cardList?.[transactionItem.cardID]?.accountID : undefined;
            const fromAccountID = cardHolderAccountID ?? reportAction?.actorAccountID ?? report?.ownerAccountID;
            const from = fromAccountID ? (personalDetailsMap.get(fromAccountID.toString()) ?? onyxPersonalDetailsList?.[fromAccountID] ?? emptyPersonalDetails) : emptyPersonalDetails;
            const to = getToFieldValueForTransaction(transactionItem, report, data.personalDetailsList, reportAction);
            const isIOUReport = report?.type === CONST.REPORT.TYPE.IOU;

            const {formattedFrom, formattedTo, formattedTotal, formattedMerchant, date, posted} = getTransactionItemCommonFormattedProperties(
                transactionItem,
                from,
                to,
                policy,
                formatPhoneNumber,
                report,
                translate,
            );
            const actions = getLiveOrSnapshotReportActions(reportActions, data, transactionItem.reportID);
            const submitted = report ? getSubmittedDate(report, actions) : undefined;
            const approved = report ? getApprovedDate(report, actions) : undefined;
            const paid = report ? getPaidDate(report, lastReimbursedActionByReportID.get(report.reportID), actions) : undefined;
            const reportMetadata = data[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionItem.reportID}`] ?? {};
            const allActions = getActions(data, allViolations, key, currentSearch, currentUserEmail, currentAccountID, bankAccountList, reportMetadata, approvalRulesByPolicyID, actions);
            const transactionPendingAction = getTransactionPendingAction(transactionItem);
            const reportOwnerAccountIDAsAttendee = getReportOwnerAccountIDAsAttendee(transactionItem, currentAccountID, report?.ownerAccountID, cardHolderAccountID);
            const reportOwnerAsAttendee = reportOwnerAccountIDAsAttendee
                ? getReportOwnerAsAttendee(personalDetailsMap.get(reportOwnerAccountIDAsAttendee.toString()) ?? onyxPersonalDetailsList?.[reportOwnerAccountIDAsAttendee] ?? undefined)
                : undefined;
            const transactionAttendees = getAttendees(transactionItem, reportOwnerAsAttendee);
            const isUnreported = transactionItem.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
            // For unreported transactions, attendee tracking is gated by the policy-for-moving-expenses.
            // The caller passes the precomputed boolean instead of the policy object so the screen-level
            // getSections memo does not recompute when unrelated fields of that policy change.
            const shouldShowAttendees = (isUnreported ? !!isAttendeesEnabledForMovingPolicy : shouldShowAttendeesUtils(CONST.IOU.TYPE.SUBMIT, policy)) && transactionAttendees.length > 0;

            const violationNames = shouldFormatViolations ? getViolationNamesForTransaction(transactionItem, violationHasValues) : undefined;

            const transactionSection: TransactionListItemType = {
                ...transactionItem,
                ...(transactionItem.feedLabel ? {feedLabel: getSearchFeedLabelWithLiveNickname(transactionItem.feedLabel, transactionItem.bank, cardFeeds)} : {}),
                ...(transactionPendingAction ? {pendingAction: transactionPendingAction} : {}),
                ...(transactionAttendees.length > 0
                    ? {
                          comment: {
                              ...transactionItem.comment,
                              attendees: shouldShowAttendees ? transactionAttendees : [],
                          },
                      }
                    : {}),
                keyForList: transactionItem.transactionID,
                action: getAction(allActions, getSubmitExclusion(report?.ownerAccountID, currentAccountID)),
                allActions,
                ...getRowCapabilities(allActions),
                report,
                policy,
                reportAction,
                holdReportAction: holdReportActionsByTransactionID.get(transactionItem.transactionID),
                from,
                to,
                reportManagerLogin: getLoginByAccountID(report?.managerID, mergedPersonalDetails),
                reportOwnerLogin,
                formattedFrom,
                formattedTo: shouldShowBlankTo ? '' : formattedTo,
                formattedTotal,
                formattedMerchant,
                ...(violationNames ? {formattedViolations: formatTransactionViolationNames(violationNames, translate), violationNames: [...violationNames]} : {}),
                date,
                submitted,
                approved,
                paid,
                posted,
                exported: transactionItem.reportID ? (lastExportedActionByReportID.get(transactionItem.reportID)?.created ?? '') : '',
                exportFailed: getExportFailedDate(data, transactionItem.reportID),
                exportedTo: getExportedToSortValue(exportedToNamesByReportID, transactionItem.reportID),
                shouldShowMerchant,
                shouldShowYear: shouldShowYearCreated,
                shouldShowYearSubmitted,
                shouldShowYearApproved,
                shouldShowYearPosted,
                shouldShowYearExported,
                shouldShowYearPaid,
                isAmountColumnWide: shouldShowAmountInWideColumn,
                isTaxAmountColumnWide: shouldShowTaxAmountInWideColumn,
                isActionColumnWide: hasDeletedTransaction,
                violations: transactionViolations,
                category: isIOUReport ? '' : transactionItem?.category,
                errors: undefined,
            };

            transactionsSections.push(transactionSection);
        }
    }
    return [transactionsSections, transactionsSections.length, hasDeletedTransaction];
}

/**
 * @private
 * Retrieves all transactions associated with a specific report ID from the search data.

 */
function getTransactionsForReport(data: OnyxTypes.SearchResults['data'], reportID: string): OnyxTypes.Transaction[] {
    const transactions: OnyxTypes.Transaction[] = [];

    for (const key in data) {
        if (isTransactionEntry(key)) {
            const transaction = data[key];
            if (transaction?.reportID === reportID) {
                transactions.push(transaction);
            }
        }
    }

    return transactions;
}

/**
 * Groups the snapshot's (or Onyx's) transactions by reportID in a single pass, so rows can look up their own
 * transactions instead of each calling `getTransactionsForReport` (a full snapshot scan).
 */
function getTransactionsByReportID(data: Partial<Record<TransactionKey, OnyxTypes.Transaction | undefined>>): Map<string, OnyxTypes.Transaction[]> {
    const transactionsByReportID = new Map<string, OnyxTypes.Transaction[]>();

    for (const key in data) {
        if (isTransactionEntry(key)) {
            const transaction = data[key];
            if (transaction?.reportID) {
                const existing = transactionsByReportID.get(transaction.reportID);
                if (existing) {
                    existing.push(transaction);
                } else {
                    transactionsByReportID.set(transaction.reportID, [transaction]);
                }
            }
        }
    }

    return transactionsByReportID;
}

/** Returns the chat that a report being bulk paid belongs to, from the search results if they have it and from Onyx if not */
function getChatReportForBulkPay(
    iouReport: OnyxTypes.Report,
    chatReportID: string | undefined,
    searchData: SearchResultDataType | undefined,
    allReports: OnyxCollection<OnyxTypes.Report> | undefined,
): OnyxEntry<OnyxTypes.Report> {
    const resolvedChatReportID = chatReportID ?? iouReport.chatReportID ?? iouReport.parentReportID;
    if (!resolvedChatReportID) {
        return undefined;
    }

    return getReportFromSearchSnapshot(resolvedChatReportID, searchData, allReports) ?? getReportOrDraftReport({reportID: resolvedChatReportID});
}

/**
 * @private
 * Retrieves a report from the search data based on the provided key.
 */
function getReportFromKey(data: OnyxTypes.SearchResults['data'], key: string): OnyxTypes.Report | undefined {
    if (isTransactionEntry(key)) {
        const transaction = data[key];
        return data[`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`];
    }
    if (isReportEntry(key)) {
        return data[key];
    }
    return undefined;
}

/**
 * Resolves the report used to build a Search row. The live Onyx report wins so optimistic and offline edits show,
 * but it is layered over the Search snapshot report so fields only Search returns (e.g. approved, submitted) are kept.
 */
function getSearchRowReport(data: OnyxTypes.SearchResults['data'], reportID: string | undefined): OnyxTypes.Report | undefined {
    // Every reportID here comes out of a search snapshot, so the server already knows the report and it cannot still
    // be a REPORT_DRAFT entry. If one ever were, the snapshot below is still returned, so the row keeps its report.
    const liveReport = getReportOrDraftReport({reportID, reportDraft: {}});
    const snapshotReport = data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (liveReport && snapshotReport) {
        return {...snapshotReport, ...liveReport};
    }
    return liveReport ?? snapshotReport;
}

/**
 * @private
 * Retrieves the chat report associated with a given report.
 */
function getChatReport(data: OnyxTypes.SearchResults['data'], report: OnyxTypes.Report) {
    return data[`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`] ?? {};
}

/**
 * @private
 * Retrieves the policy associated with a given report.
 */
function getPolicyFromKey(data: OnyxTypes.SearchResults['data'], report: OnyxTypes.Report) {
    return data[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`] ?? {};
}

/**
 * @private
 * Retrieves the report name-value pairs associated with a given report.
 */
function getReportNameValuePairsFromKey(data: OnyxTypes.SearchResults['data'], report: OnyxTypes.Report) {
    return data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`] ?? undefined;
}

/**
 * Returns the UTC time of the current failed export of the report in the database format, or an empty string.
 */
function getExportFailedDate(data: OnyxTypes.SearchResults['data'], reportID: string | undefined): string {
    if (!reportID) {
        return '';
    }
    const exportFailedTime = Number(data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]?.exportFailedTime);
    if (!exportFailedTime) {
        return '';
    }
    return DateUtils.getDBTime(exportFailedTime / CONST.MICROSECONDS_PER_MS);
}

/**
 * Computes the avatar props (primaryAvatar, secondaryAvatar, avatarType) for a search report row.
 * Encapsulates the getIcons + shouldReportShowSubscript combination used in expense-report search results.
 *
 * For IOU reports under a personal policy with two user avatars (both users sent expenses),
 * the diagonal MultipleAvatars layout is used to match IOUReportAvatar behaviour.
 * For workspace IOU/expense reports both user+workspace avatars are shown via subscript layout.
 * For reports under a personal policy that are not IOU reports, subscript is suppressed.
 */
function getSearchReportAvatarProps(
    report: OnyxTypes.Report,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    personalDetailsList: OnyxTypes.PersonalDetailsList,
    policy?: OnyxTypes.Policy,
    isReportArchived = false,
    conciergeReportID?: string,
) {
    const avatarIcons = getIcons({report, formatPhoneNumber, translate, personalDetails: personalDetailsList, policy, isReportArchived, conciergeReportID});
    const hasSecondAvatar = avatarIcons.length > 1 && !!avatarIcons.at(1)?.name;

    let avatarType: ValueOf<typeof CONST.REPORT_ACTION_AVATARS.TYPE>;

    if (isIOUReportReportUtil(report)) {
        const isPersonalPolicy = policy?.type === CONST.POLICY.TYPE.PERSONAL;
        const bothAreUserAvatars = avatarIcons.at(0)?.type === CONST.ICON_TYPE_AVATAR && avatarIcons.at(1)?.type === CONST.ICON_TYPE_AVATAR;
        if (isPersonalPolicy && bothAreUserAvatars && hasSecondAvatar) {
            // DM IOU where both users sent expenses — use diagonal MultipleAvatars to match IOUReportAvatar
            avatarType = CONST.REPORT_ACTION_AVATARS.TYPE.MULTIPLE_DIAGONAL;
        } else {
            avatarType = hasSecondAvatar ? CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT : CONST.REPORT_ACTION_AVATARS.TYPE.SINGLE;
        }
    } else if (policy?.type === CONST.POLICY.TYPE.PERSONAL) {
        avatarType = CONST.REPORT_ACTION_AVATARS.TYPE.SINGLE;
    } else {
        avatarType = shouldReportShowSubscript(report, isReportArchived) && hasSecondAvatar ? CONST.REPORT_ACTION_AVATARS.TYPE.SUBSCRIPT : CONST.REPORT_ACTION_AVATARS.TYPE.SINGLE;
    }

    return {
        primaryAvatar: avatarIcons.at(0),
        secondaryAvatar: avatarIcons.at(1),
        avatarType,
    };
}

/**
 * Extracts a typed transaction-violations collection from a Search snapshot's `data`.
 *
 * `SearchResults['data']` is an intersection whose violation keys hold `TransactionViolation[]`,
 * but the object as a whole is not assignable to `OnyxCollection<TransactionViolation[]>` (its other
 * keys hold reports/transactions/policies). Narrowing to violation keys via `isViolationEntry` yields a
 * collection `getActions` can consume without an `unknown` cast.
 */
function getViolationsFromSearchData(data: OnyxTypes.SearchResults['data']): Record<string, OnyxTypes.TransactionViolation[] | undefined> {
    const violations: Record<string, OnyxTypes.TransactionViolation[] | undefined> = {};
    for (const key of Object.keys(data)) {
        if (!isViolationEntry(key)) {
            continue;
        }
        violations[key] = data[key];
    }
    return violations;
}

/**
 * Whether a workspace admin can open Change approver for the report. The workflow still decides which approver changes the picker offers.
 * Reports with errors are excluded because their Search rows only offer View.
 */
function canPolicyAdminChangeApprover(report: OnyxEntry<OnyxTypes.Report>, policy: OnyxEntry<OnyxTypes.Policy>): boolean {
    const isApprovalEnabled = !!policy?.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    return (
        !!report &&
        !!policy &&
        !report.errors &&
        isPolicyAdmin(policy) &&
        isExpenseReportUtil(report) &&
        isProcessingReport(report) &&
        !isMoneyRequestReportPendingDeletion(report) &&
        isApprovalEnabled
    );
}

/**
 * Returns the action that can be taken on a given transaction or report
 *
 * Do not use directly, use only via `getSections()` facade.
 */
// eslint-disable-next-line @typescript-eslint/max-params
function getActions(
    data: OnyxTypes.SearchResults['data'],
    allViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>,
    key: string,
    currentSearch: SearchKey,
    currentUserLogin: string,
    currentUserAccountID: number,
    bankAccountList: OnyxEntry<OnyxTypes.BankAccountList>,
    reportMetadata: OnyxEntry<OnyxTypes.ReportMetadata>,
    approvalRulesByPolicyID: OnyxEntry<OnyxTypes.ApprovalRulesByPolicyIDDerivedValue>,
    reportActions: OnyxTypes.ReportAction[] = [],
    precomputedTransactionsForReport?: OnyxTypes.Transaction[],
): SearchTransactionAction[] {
    const isTransaction = isTransactionEntry(key);
    const report = getReportFromKey(data, key);

    if (currentSearch === CONST.SEARCH.SEARCH_KEYS.EXPORT) {
        return [CONST.SEARCH.ACTION_TYPES.EXPORT_TO_ACCOUNTING];
    }

    if (!isTransaction && !isReportEntry(key)) {
        return [CONST.SEARCH.ACTION_TYPES.VIEW];
    }

    const transaction = isTransaction ? data[key] : undefined;

    if (transaction && isDeletedTransaction(transaction)) {
        return [CONST.SEARCH.ACTION_TYPES.UNDELETE];
    }

    // Tracked and unreported expenses don't have a report, so we return early.
    if (!report) {
        return [CONST.SEARCH.ACTION_TYPES.VIEW];
    }

    const policy = getPolicyFromKey(data, report);
    const reportNVP = getReportNameValuePairsFromKey(data, report);
    let allReportTransactions: OnyxTypes.Transaction[];
    if (isReportEntry(key)) {
        allReportTransactions = precomputedTransactionsForReport ?? getTransactionsForReport(data, report.reportID);
    } else {
        allReportTransactions = transaction ? [transaction] : [];
    }
    const isExportAvailable = !isTransaction && isExportAction(report, currentUserLogin, policy, reportActions, {reportNameValuePairs: reportNVP, reportTransactions: allReportTransactions});

    if (isSettled(report) && !isExportAvailable) {
        return [CONST.SEARCH.ACTION_TYPES.PAID];
    }

    // Submit/Approve/Pay are report level actions, so expense rows only offer View.
    if (isTransaction && !isInvoiceReport(report)) {
        return [CONST.SEARCH.ACTION_TYPES.VIEW];
    }

    // We need to check both options for a falsy value since the transaction might not have an error but the report associated with it might. We return early if there are any errors for performance reasons, so we don't need to compute any other possible actions.

    if (transaction?.errors || report?.errors) {
        return [CONST.SEARCH.ACTION_TYPES.VIEW];
    }

    // We don't need to run the logic if this is not a transaction or iou/expense report, so let's shortcut the logic for performance reasons
    if (!isMoneyRequestReport(report) && !isInvoiceReport(report)) {
        return [CONST.SEARCH.ACTION_TYPES.VIEW];
    }

    const allActions: SearchTransactionAction[] = [];

    const isChatReportArchived = isArchivedReport(data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.chatReportID}`]);

    // Only invoice rows reach here. They get report actions only when the invoice has a single line.
    if (isTransaction && !isOneTransactionReport(report)) {
        return allActions.length > 0 ? allActions : [CONST.SEARCH.ACTION_TYPES.VIEW];
    }

    const invoiceReceiverPolicy: OnyxTypes.Policy | undefined =
        isInvoiceReport(report) && report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS
            ? data[`${ONYXKEYS.COLLECTION.POLICY}${report?.invoiceReceiver?.policyID}`]
            : undefined;

    const chatReport = getChatReport(data, report);
    const canBePaid = canIOUBePaid(
        report,
        chatReport,
        policy,
        bankAccountList,
        currentUserLogin,
        currentUserAccountID,
        allReportTransactions,
        false,
        isChatReportArchived,
        invoiceReceiverPolicy,
    );
    const canOnlyBePaidElsewhere = canIOUBePaid(
        report,
        chatReport,
        policy,
        bankAccountList,
        currentUserLogin,
        currentUserAccountID,
        allReportTransactions,
        true,
        isChatReportArchived,
        invoiceReceiverPolicy,
    );
    const shouldOnlyShowElsewhere = !canBePaid && canOnlyBePaidElsewhere;

    // We're not supporting pay partial amount on search page now.
    if ((canBePaid || shouldOnlyShowElsewhere) && !hasHeldExpenses(allReportTransactions)) {
        allActions.push(CONST.SEARCH.ACTION_TYPES.PAY);
    }

    if (isExportAvailable) {
        allActions.push(CONST.SEARCH.ACTION_TYPES.EXPORT_TO_ACCOUNTING);
    }
    if (isClosedReport(report) && !(canBePaid || shouldOnlyShowElsewhere)) {
        return allActions.length > 0 ? allActions : [CONST.SEARCH.ACTION_TYPES.DONE];
    }

    const ownerLogin = getLoginByAccountID(report.ownerAccountID, data.personalDetailsList);

    // canApproveIOU covers expense reports only, so bills use the bill check that the report header uses.
    const canApprove = isBillReport(report)
        ? canApproveBill(report, policy, reportMetadata, currentUserAccountID, allReportTransactions)
        : canApproveIOU(report, policy, reportMetadata, currentUserAccountID, allReportTransactions);
    const canSubmit =
        isGroupPolicy(policy) &&
        canSubmitReport(report, ownerLogin, policy, allReportTransactions, allViolations, isArchivedOrPendingDeletePolicy(policy), currentUserLogin, currentUserAccountID);

    // canApproveIOU only passes for the report's current approver, so check that the current user may approve their own report.
    // The submitter's submit-to route can't answer this: a workflow edit can leave the report with its submitter while the route still points elsewhere.
    if (canApprove && isAllowedToApproveExpenseReportUtils(report, currentUserAccountID, policy)) {
        allActions.push(CONST.SEARCH.ACTION_TYPES.APPROVE);
    }

    // Finding who the report submits to scans the workspace approval rules. Whether the owner submits to themselves only
    // changes the Submit check when the workspace prevents self approval, so skip the scan otherwise.
    const isSubmittedToOwner =
        canSubmit && !!policy?.preventSelfApproval && isSubmittingToSelf(policy, report, ownerLogin, report.policyID ? approvalRulesByPolicyID?.[report.policyID] : undefined);

    // We check submit eligibility separately from approve: on Submit workspaces the popover picks
    // the manager, so don't block Submit when the default submit-to route is the owner.
    if (canSubmit && isSubmitActionAllowedForSearch(report, policy, isSubmittedToOwner, currentUserAccountID)) {
        allActions.push(CONST.SEARCH.ACTION_TYPES.SUBMIT);
    }

    // On a dynamic external workflow, an admin's only approver change is bypassing the approvers, which needs permission to approve the report.
    if (canPolicyAdminChangeApprover(report, policy) && (!hasDynamicExternalWorkflow(policy) || isAllowedToApproveExpenseReportUtils(report, currentUserAccountID, policy))) {
        allActions.push(CONST.SEARCH.ACTION_TYPES.CHANGE_APPROVER);
    }

    if (reportNVP?.exportFailedTime) {
        return allActions.length > 0 ? allActions : [CONST.SEARCH.ACTION_TYPES.VIEW];
    }

    return allActions.length > 0 ? allActions : [CONST.SEARCH.ACTION_TYPES.VIEW];
}

/**
 * @private
 * Returns SUBMIT as an exclusion when the current user is not the report owner.
 */
function getSubmitExclusion(ownerAccountID: number | undefined, currentAccountID: number): SearchTransactionAction[] {
    return ownerAccountID !== currentAccountID ? [CONST.SEARCH.ACTION_TYPES.SUBMIT] : [];
}

/**
 * @private
 * Whether the Search row may offer Submit. Submit workspaces use the submit-to popover, so they
 * should not be blocked by `isSubmitterApproveBlockedOnSubmitWorkspace` on the default submit-to
 * route (that guard is for Approve). Non-submit workspaces keep the preventSelfApproval gate.
 */
function isSubmitActionAllowedForSearch(report: OnyxEntry<OnyxTypes.Report>, policy: OnyxEntry<OnyxTypes.Policy>, isSubmittedToOwner: boolean, currentUserAccountID: number): boolean {
    if (isSubmitPolicy(policy)) {
        const isReportSubmitter = report?.ownerAccountID === currentUserAccountID;
        if (isSubmittedToOwner && policy?.preventSelfApproval && !isReportSubmitter) {
            return false;
        }
        return true;
    }

    return isApproverAllowedToApprove(policy, isSubmittedToOwner);
}

/**
 * @private
 * Returns the primary action to show in the Action column for a given transaction or report
 */
function getAction(allActions: SearchTransactionAction[], primaryActionExclusions: SearchTransactionAction[] = []) {
    // Do not set CHANGE_APPROVER as the primary action as it is less frequently used than VIEW
    return allActions.find((action) => action !== CONST.SEARCH.ACTION_TYPES.CHANGE_APPROVER && !primaryActionExclusions.includes(action)) ?? CONST.SEARCH.ACTION_TYPES.VIEW;
}

/**
 * Computes the primary action for a row, applying the same primary-action exclusions as `getSections`
 * (SUBMIT hidden for non-owners; PAY hidden as the primary action for non-reimbursable-only reports).
 * Used by the row-level live recompute so the live Action button matches the snapshot.
 */
function getPrimaryAction(
    allActions: SearchTransactionAction[],
    data: OnyxTypes.SearchResults['data'],
    key: string,
    currentAccountID: number,
    precomputedTransactionsForReport?: OnyxTypes.Transaction[],
): SearchTransactionAction {
    const report = getReportFromKey(data, key);
    const submitExclusion = getSubmitExclusion(report?.ownerAccountID, currentAccountID);
    if (isReportEntry(key) && report) {
        const allReportTransactions = precomputedTransactionsForReport ?? getTransactionsForReport(data, report.reportID);
        const shouldHidePayAsPrimaryAction = isPayOptional(report, allReportTransactions);
        return getAction(allActions, [...(shouldHidePayAsPrimaryAction ? [CONST.SEARCH.ACTION_TYPES.PAY] : []), ...submitExclusion]);
    }
    return getAction(allActions, submitExclusion);
}

type RowCapabilities = {
    canPay: boolean;
    canApprove: boolean;
    canSubmit: boolean;
    canChangeApprover: boolean;
};

function getRowCapabilities(allActions: SearchTransactionAction[]): RowCapabilities {
    return {
        canPay: allActions.includes(CONST.SEARCH.ACTION_TYPES.PAY),
        canApprove: allActions.includes(CONST.SEARCH.ACTION_TYPES.APPROVE),
        canSubmit: allActions.includes(CONST.SEARCH.ACTION_TYPES.SUBMIT),
        canChangeApprover: allActions.includes(CONST.SEARCH.ACTION_TYPES.CHANGE_APPROVER),
    };
}

/**
 * Organizes trip rooms from a trip search into one row per trip.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getTripSections(
    data: OnyxTypes.SearchResults['data'],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    currentAccountID: number,
): [TripListItemType[], number] {
    const trips = Object.keys(data)
        .filter(isReportEntry)
        .map((key) => data[key])
        .filter((trip) => trip?.chatType === CONST.REPORT.CHAT_TYPE.TRIP_ROOM)
        .map((trip) => {
            // Trip rooms have no owner, so the traveler comes from travelerAccountID
            const traveler = data.personalDetailsList?.[trip.travelerAccountID ?? CONST.DEFAULT_NUMBER_ID] ?? emptyPersonalDetails;
            const tripData = data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${trip.reportID}`]?.tripData;
            // Opening the room overwrites the snapshot's report total with the room's own 0, so read the fare the backend computes it from
            const totalFare = tripData?.payload?.tripPaymentInfo?.totalFare;
            const approverAccountID = getTripApproverAccountID(tripData, currentAccountID);
            const approver = approverAccountID ? data.personalDetailsList?.[approverAccountID] : undefined;

            return {
                ...trip,
                total: totalFare ? convertToBackendAmount(totalFare.amount) : trip.total,
                currency: totalFare?.currencyCode ?? trip.currency,
                tripName: StringUtils.lineBreaksToSpaces(Parser.htmlToText(trip.reportName ?? '')),
                traveler,
                formattedTraveler: temporaryGetDisplayNameOrDefault({passedPersonalDetails: traveler, translate, formatPhoneNumber}),
                approver,
                formattedApprover: approver ? temporaryGetDisplayNameOrDefault({passedPersonalDetails: approver, translate, formatPhoneNumber}) : '',
                action: canApproveAnyBooking(tripData, currentAccountID) ? CONST.SEARCH.ACTION_TYPES.REVIEW : CONST.SEARCH.ACTION_TYPES.VIEW,
                keyForList: trip.reportID,
            };
        });

    return [trips, trips.length];
}

/**
 * @private
 * Organizes data into List Sections for display, for the TaskListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getTaskSections(
    data: OnyxTypes.SearchResults['data'],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    conciergeReportID: string | undefined,
    reportNameValuePairs?: OnyxCollection<OnyxTypes.ReportNameValuePairs>,
    reportAttributes?: OnyxTypes.ReportAttributesDerivedValue['reports'],
    queryJSON?: SearchQueryJSON,
    accountIDToName?: Record<string, string>,
): [TaskListItemType[], number] {
    const {shouldShowYearCreated} = shouldShowYear(data);
    const currentQueryJSON = queryJSON ?? getCurrentSearchQueryJSON();
    const tasks = Object.keys(data)
        .filter(isReportEntry)
        // Ensure that the reports that were passed are tasks, and not some other
        // type of report that was sent as the parent
        .filter((key) => data[key].type === CONST.REPORT.TYPE.TASK)
        .map((key) => {
            const taskItem = data[key];
            const personalDetails = data.personalDetailsList;
            // Task rows carry their creator's accountID, a field the report type does not declare
            const accountID = 'accountID' in taskItem && typeof taskItem.accountID === 'number' ? taskItem.accountID : CONST.DEFAULT_NUMBER_ID;
            const managerID = taskItem.managerID ?? CONST.DEFAULT_NUMBER_ID;

            const assignee = personalDetails?.[managerID] ?? emptyPersonalDetails;
            const createdBy = personalDetails?.[accountID] ?? emptyPersonalDetails;
            const formattedAssignee = temporaryGetDisplayNameOrDefault({passedPersonalDetails: assignee, translate, formatPhoneNumber});
            const formattedCreatedBy = temporaryGetDisplayNameOrDefault({passedPersonalDetails: createdBy, translate, formatPhoneNumber});

            const report = getReportOrDraftReport({reportID: taskItem.reportID}) ?? taskItem;
            const parentReport = getSearchRowReport(data, taskItem.parentReportID);

            const reportName = StringUtils.lineBreaksToSpaces(Parser.htmlToText(taskItem.reportName ?? '', {accountIDToName}));
            const description = StringUtils.lineBreaksToSpaces(Parser.htmlToText(taskItem.description ?? '', {accountIDToName}));

            const result: TaskListItemType = {
                ...taskItem,
                type: CONST.SEARCH.DATA_TYPES.TASK,
                accountID,
                managerID,
                created: taskItem.created ?? '',
                reportName,
                description,
                assignee,
                formattedAssignee,
                createdBy,
                formattedCreatedBy,
                keyForList: taskItem.reportID,
                shouldShowYear: shouldShowYearCreated,
                // The snapshot is not patched when a task is completed or reopened, so prefer the live report's status.
                // Otherwise the row keeps rendering the Complete button instead of the Completed badge until a refetch.
                statusNum: report.statusNum ?? taskItem.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN,
                stateNum: report.stateNum ?? taskItem.stateNum ?? CONST.REPORT.STATE_NUM.OPEN,
            };

            if (parentReport && personalDetails) {
                const policy = data[`${ONYXKEYS.COLLECTION.POLICY}${parentReport.policyID}`];
                const isParentReportArchived = isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${parentReport?.reportID}`]);
                const parentReportName = getReportName(parentReport, parentReport?.reportID ? reportAttributes?.[parentReport.reportID]?.reportName : undefined);
                // The search snapshot does not always carry the report metadata. Pass undefined rather than an empty array in that case,
                // otherwise getGroupChatName treats it as "nothing is pending delete" and skips its own Onyx fallback.
                const parentReportMetadata = data[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${parentReport.reportID}`];
                const parentReportPendingDeleteMemberAccountIDs = parentReportMetadata ? getPendingDeleteMemberAccountIDs(parentReportMetadata.pendingChatMembers) : undefined;
                const icons = getIcons({
                    report: parentReport,
                    formatPhoneNumber,
                    translate,
                    personalDetails,
                    policy,
                    isReportArchived: isParentReportArchived,
                    pendingDeleteMemberAccountIDs: parentReportPendingDeleteMemberAccountIDs,
                    conciergeReportID,
                });
                const parentReportIcon = icons?.at(0);

                result.parentReportName = parentReportName;
                result.parentReportIcon = parentReportIcon;
            }

            if (report) {
                result.report = report;
            }

            return result;
        })
        // Drop tasks whose live status no longer matches the active `status:` filter — the snapshot still lists a
        // just-completed task under `status:outstanding` because `completeTask` never writes to it.
        .filter((task) => isEligibleForTaskStatus(currentQueryJSON, task));
    return [tasks, tasks.length];
}

type CreateAndOpenSearchTransactionThreadParams = {
    item: TransactionListItemType;
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;

    /** The route to go back to after navigation */
    backTo: string;

    currentUserLogin: string;
    currentUserAccountID: number;

    conciergeChat: OnyxEntry<OnyxTypes.Report>;

    /** The personal details of the participants */
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;

    isSelfTourViewed: boolean | undefined;
    hasCompletedGuidedSetupFlow: boolean | undefined;

    delegateAccountID: number | undefined;

    /** Existing transaction thread report ID (childReportID), if any */
    IOUTransactionID?: string;

    /** Preview data used to set optimistic data for the transaction thread preview */
    transactionPreviewData?: TransactionPreviewData;

    /** Whether to navigate to the transaction thread after creating it */
    shouldNavigate?: boolean;

    /** Resolves decimal precision for a currency when formatting stored optimistic amounts */
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];

    /** The lastModified of each policy's cached full policy snapshot, keyed by policyID */
    fullPolicySnapshotLastModifiedByPolicyID?: Record<string, number>;

    /** The hash of the Search snapshot the row comes from, which can be an expanded group's rather than the current query's */
    snapshotHash?: number;
};

/** Creates transaction thread report and navigates to it from the search page */
function createAndOpenSearchTransactionThread({
    item,
    introSelected,
    backTo,
    currentUserLogin,
    currentUserAccountID,
    personalDetails,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    delegateAccountID,
    IOUTransactionID,
    transactionPreviewData,
    shouldNavigate = true,
    getCurrencyDecimals,
    conciergeChat,
    fullPolicySnapshotLastModifiedByPolicyID,
    snapshotHash,
}: CreateAndOpenSearchTransactionThreadParams): string | undefined {
    const isUnreportedTransaction = item.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const isDeleted = isDeletedTransaction(item);
    // An unreported expense lives in its owner's self DM, which is not the viewer's when an admin opens a member's expense
    const actionReportID = item.reportAction?.reportID ? String(item.reportAction.reportID) : undefined;
    const ownerSelfDMReportID = actionReportID !== CONST.REPORT.UNREPORTED_REPORT_ID ? actionReportID : undefined;
    const ownSelfDMAction = isUnreportedTransaction ? getIOUActionForReportID(findSelfDMReportID(), item.transactionID) : undefined;
    const ownerAction = ownSelfDMAction ?? item.reportAction;

    // A legacy unreported expense can have no IOU action at all. With no action and no report, `from` holds only the card holder.
    const isOwnExpense = ownerAction
        ? ownerAction.actorAccountID === currentUserAccountID
        : isUnreportedTransaction && isUnreportedTransactionOwnedByCurrentUser(item, item.from?.accountID === currentUserAccountID);
    const expenseSelfDMReportID = isOwnExpense ? (findSelfDMReportID() ?? ownerSelfDMReportID) : ownerSelfDMReportID;
    const selfDMReportID = isUnreportedTransaction ? expenseSelfDMReportID : undefined;
    const iouReportAction = getIOUActionForReportID(selfDMReportID ?? item.reportID, item.transactionID);

    // Another member's unreported expense opens in their self DM. A legacy one has no IOU action to find it, so the backend links it instead
    const isOtherMemberLegacyExpense = isUnreportedTransaction && !ownerAction && !isOwnExpense;
    if (isUnreportedTransaction && !selfDMReportID && !isOtherMemberLegacyExpense) {
        return;
    }

    const isFromSelfDM = isUnreportedTransaction;
    const moneyRequestReportActionID = item.reportAction?.reportActionID ?? undefined;
    const previewData = transactionPreviewData
        ? {...transactionPreviewData, hasTransactionThreadReport: true}
        : {hasTransaction: false, hasParentReport: false, hasParentReportAction: false, hasTransactionThreadReport: true};
    setOptimisticDataForTransactionThreadPreview(item, previewData, getCurrencyDecimals, delegateAccountID, IOUTransactionID);

    // Another member's legacy expense has no IOU action to hold its thread, so a thread opened for it earlier is on the row
    const existingTransactionThreadReportID = iouReportAction?.childReportID ?? (isOtherMemberLegacyExpense ? item.transactionThreadReportID : undefined);
    const hasActualTransactionThread = !!existingTransactionThreadReportID && existingTransactionThreadReportID !== CONST.FAKE_REPORT_ID;
    let transactionThreadReport;

    // The transaction thread can be created from the chat page and the snapshot data is stale
    if (hasActualTransactionThread) {
        // The child of an IOU action is that expense's transaction thread, which is never a draft.
        transactionThreadReport = getReportOrDraftReport({reportID: existingTransactionThreadReportID, reportDraft: {}});
    }

    // Only create a new thread when there's no existing childReportID.
    // When childReportID exists but the report isn't in Onyx (e.g. search snapshot didn't include it),
    // skip creation so the navigation below falls back to the real childReportID.
    if (!transactionThreadReport && !hasActualTransactionThread) {
        const reportActionID = moneyRequestReportActionID ?? iouReportAction?.reportActionID;
        const shouldPassTransactionData = !reportActionID || isFromSelfDM;
        const transaction = shouldPassTransactionData ? getTransactionFromTransactionListItem(item) : undefined;
        const transactionViolations = shouldPassTransactionData ? item.violations : undefined;
        const reportActionToPass = iouReportAction ?? item.reportAction;
        // A transaction list item's reportID is the expense report holding it, so there is no draft to resolve.
        const iouReport = getReportOrDraftReport({reportID: item.reportID, reportDraft: {}}) ?? item.report;
        transactionThreadReport = createTransactionThreadReport({
            introSelected,
            conciergeChat,
            currentUserLogin: currentUserLogin ?? '',
            currentUserAccountID,
            iouReport,
            iouReportAction: reportActionToPass,
            transaction,
            transactionViolations,
            personalDetails,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            fullPolicySnapshotLastModified: iouReport?.policyID ? fullPolicySnapshotLastModifiedByPolicyID?.[iouReport.policyID] : undefined,
            selfDMReportID,
            isOwnedByCurrentUser: isOwnExpense,
            snapshotHash,
        });
    }

    // Navigate to transaction thread if there are multiple transactions in the report, or to the parent report if it's the only transaction
    const isFromOneTransactionReport = isOneTransactionReport(item.report);
    const shouldNavigateToTransactionThread = (!isFromOneTransactionReport || isFromSelfDM || isDeleted) && transactionThreadReport?.reportID !== CONST.REPORT.UNREPORTED_REPORT_ID;
    // When we have an actual transaction thread (childReportID from Onyx) but the report isn't in Onyx yet
    // (e.g. Search didn't return the IOU action for deleted items), use childReportID directly so we don't navigate with undefined
    const targetReportID = shouldNavigateToTransactionThread
        ? (transactionThreadReport?.reportID ?? (hasActualTransactionThread ? existingTransactionThreadReportID : undefined))
        : item.reportID;

    if (shouldNavigate && targetReportID) {
        Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: targetReportID, backTo})));
    }

    return targetReportID;
}

/**
 * @private
 * Organizes data into List Sections for display, for the ReportActionListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getReportActionsSections(
    data: OnyxTypes.SearchResults['data'],
    reportAttributes: OnyxTypes.ReportAttributesDerivedValue['reports'] | undefined,
    currentUserAccountID: number,
    visibleReportActionsData?: OnyxTypes.VisibleReportActions,
): [ReportActionListItemType[], number] {
    const reportActionItems: ReportActionListItemType[] = [];

    let n = 0;

    for (const key in data) {
        if (isReportActionEntry(key)) {
            const reportIDFromKey = key.replace(ONYXKEYS.COLLECTION.REPORT_ACTIONS, '');
            const reportActionsCollection = data[key];
            const reportActions = Object.values(reportActionsCollection);
            n += reportActions.length;
            for (const reportAction of reportActions) {
                // Always use the container reportID so "In <chat name>" rows open the parent chat, not a child task/thread report.
                const reportID = reportIDFromKey;
                const from = reportAction.accountID ? (data.personalDetailsList?.[reportAction.accountID] ?? emptyPersonalDetails) : emptyPersonalDetails;
                const report =
                    getReportOrDraftReport({reportID}) ??
                    getReportOrDraftReport({reportID: reportAction.reportID}) ??
                    data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] ??
                    data[`${ONYXKEYS.COLLECTION.REPORT}${reportAction.reportID}`] ??
                    {};
                const originalMessage = isMoneyRequestAction(reportAction) ? getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(reportAction) : undefined;
                const isSendingMoney = isMoneyRequestAction(reportAction) && originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY && originalMessage?.IOUDetails;
                const isReportArchived = isArchivedReport(data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]);
                // The action type checks are cheap, so they run before the visibility check and the write access check it needs
                if (
                    !reportID ||
                    reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED ||
                    isCreatedAction(reportAction) ||
                    isDeletedAction(reportAction) ||
                    isResolvedActionableWhisper(reportAction) ||
                    isWhisperActionTargetedToOthers(reportAction, currentUserAccountID) ||
                    !isReportActionVisible(
                        reportAction,
                        reportID,
                        canUserPerformWriteAction(report, isReportArchived),
                        visibleReportActionsData,
                        currentUserAccountID,
                        reportActionsCollection,
                    ) ||
                    (isMoneyRequestAction(reportAction) && !!report?.isWaitingOnBankAccount && originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY && !isSendingMoney)
                ) {
                    continue;
                }

                // A report action's errors can be nested ErrorFields, while the list row type only allows flat Errors
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                reportActionItems.push({
                    ...reportAction,
                    reportID,
                    from,
                    reportName: getReportName(report, report?.reportID ? reportAttributes?.[report.reportID]?.reportName : undefined),
                    formattedFrom: from?.displayName ?? from?.login ?? '',
                    date: reportAction.created,
                    keyForList: reportAction.reportActionID,
                } as ReportActionListItemType);
            }
        }
    }
    return [reportActionItems, n];
}

/**
 * Scans `actions` for the earliest/latest action of the given types, seeded with an optional starting candidate.
 * Live actions can hold an action the snapshot lacks: snapshot merges only keep fields already present in the
 * snapshot shape, so a new optimistic action (e.g. approving a report offline) never reaches it.
 */
function findActionByCreated(
    actions: OnyxTypes.ReportAction[],
    actionNames: Array<OnyxTypes.ReportAction['actionName']>,
    sortBy: 'earliest' | 'latest',
    seed?: OnyxTypes.ReportAction,
): OnyxTypes.ReportAction | undefined {
    let result = seed;
    for (const action of actions) {
        if (!actionNames.includes(action.actionName)) {
            continue;
        }
        const comparison = result ? new Date(action.created).getTime() - new Date(result.created).getTime() : 0;
        if (!result || (sortBy === 'earliest' ? comparison < 0 : comparison > 0)) {
            result = action;
        }
    }
    return result;
}

/**
 * Returns the earliest APPROVED/FORWARDED action between the snapshot-derived one and the given report actions,
 * ignoring approvals that precede the latest approval reset — those belong to a reversed approval cycle.
 */
function getFirstApprovedAction(snapshotApprovedAction: OnyxTypes.ReportAction | undefined, actions: OnyxTypes.ReportAction[]): OnyxTypes.ReportAction | undefined {
    const lastResetTime = getLastApprovalResetTime(actions);
    const seed = snapshotApprovedAction && snapshotApprovedAction.created > lastResetTime ? snapshotApprovedAction : undefined;
    const candidates = actions.filter((action) => action.created > lastResetTime);
    return findActionByCreated(candidates, [CONST.REPORT.ACTIONS.TYPE.APPROVED, CONST.REPORT.ACTIONS.TYPE.FORWARDED], 'earliest', seed);
}

/**
 * Returns the earliest or latest payment action between the snapshot-derived one and the given report actions. Payment
 * actions at or before the latest reimbursement cancellation don't count, because that payment was reversed.
 * `shouldCountPayment` lets a caller leave out payments that don't answer its question.
 */
function getPaymentAction(
    snapshotPaidAction: OnyxTypes.ReportAction | undefined,
    actions: OnyxTypes.ReportAction[],
    sortBy: 'earliest' | 'latest',
    shouldCountPayment: (action: OnyxTypes.ReportAction) => boolean = () => true,
): OnyxTypes.ReportAction | undefined {
    const latestCancellation = findActionByCreated(
        actions,
        [
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
        ],
        'latest',
    );
    const isValidPaymentAction = (action: OnyxTypes.ReportAction | undefined): action is OnyxTypes.ReportAction => {
        if (!action) {
            return false;
        }
        if (isMoneyRequestAction(action) && getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(action)?.type !== CONST.IOU.REPORT_ACTION_TYPE.PAY) {
            return false;
        }
        if (latestCancellation && action.created <= latestCancellation.created) {
            return false;
        }
        return shouldCountPayment(action);
    };
    const seed = isValidPaymentAction(snapshotPaidAction) ? snapshotPaidAction : undefined;
    const candidates = actions.filter(isValidPaymentAction);
    return findActionByCreated(
        candidates,
        [CONST.REPORT.ACTIONS.TYPE.REIMBURSED, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED, CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION, CONST.REPORT.ACTIONS.TYPE.IOU],
        sortBy,
        seed,
    );
}

/**
 * Whether the action is the pay action the App records when the submitter marks the report as paid outside Expensify.
 */
function isReceivedPayAction(action: OnyxTypes.ReportAction): boolean {
    return isMoneyRequestAction(action) && !!getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(action)?.isSubmitterMarkedPaymentReceived;
}

/**
 * Whether the payment action is the submitter marking the report as paid outside Expensify ("payment received"),
 * mirroring the backend paid-by rules: the flagged pay action, or a payment action recorded by the report owner that
 * is paired with a MARKED_REDEEMED action. The flagged pay action pairs it too, because right after marking only it is
 * stored; MARKED_REDEEMED arrives when the report's actions are next loaded.
 */
function isPaymentMarkedAsReceived(action: OnyxTypes.ReportAction, actions: OnyxTypes.ReportAction[], ownerAccountID: number | undefined): boolean {
    if (isReceivedPayAction(action)) {
        return true;
    }
    if (action.actorAccountID !== ownerAccountID) {
        return false;
    }
    return actions.some(
        (pairedAction) =>
            (pairedAction.actionName === CONST.REPORT.ACTIONS.TYPE.MARKED_REDEEMED || isReceivedPayAction(pairedAction)) &&
            pairedAction.actorAccountID === action.actorAccountID &&
            pairedAction.created >= action.created,
    );
}

/**
 * Returns the latest payment action that identifies a payer. A payment marked as received is a self-attestation by
 * the submitter, which doesn't identify a payer.
 */
function getLastPaidAction(
    snapshotPaidAction: OnyxTypes.ReportAction | undefined,
    actions: OnyxTypes.ReportAction[],
    ownerAccountID: number | undefined,
): OnyxTypes.ReportAction | undefined {
    return getPaymentAction(snapshotPaidAction, actions, 'latest', (action) => !isPaymentMarkedAsReceived(action, actions, ownerAccountID));
}

/**
 * Returns the report's paid date or its payment actions' date, whichever is newer, or blank when the report is not
 * Paid. The Search response only includes payment actions when the Paid by column is requested, so the report's own
 * date is what fills the column on its own; an offline re-payment leaves that date stale, so a newer action wins.
 * Unlike the paid-by lookup, a payment the submitter marked as received counts: the report was still paid on that date.
 */
function getPaidDate(reportItem: OnyxTypes.Report, snapshotPaidAction: OnyxTypes.ReportAction | undefined, actions: OnyxTypes.ReportAction[]): string {
    if (reportItem.statusNum !== CONST.REPORT.STATUS_NUM.REIMBURSED) {
        return '';
    }
    const {paid: reportPaid = ''} = reportItem;
    // Marking a payment as received again keeps the date it was first marked, like the backend's paid date, while a real payment moves it to the latest one
    const isReceived = (action: OnyxTypes.ReportAction) => isPaymentMarkedAsReceived(action, actions, reportItem.ownerAccountID);
    const firstReceivedPaid = getPaymentAction(undefined, actions, 'earliest', isReceived)?.created ?? '';
    const lastPaymentPaid = getPaymentAction(snapshotPaidAction, actions, 'latest', (action) => !isReceived(action))?.created ?? '';
    const actionPaid = firstReceivedPaid >= lastPaymentPaid ? firstReceivedPaid : lastPaymentPaid;
    return reportPaid >= actionPaid ? reportPaid : actionPaid;
}

/**
 * Returns the report's approved date or the latest APPROVED action's created time, whichever is newer — an offline
 * re-approve leaves a stale `approved` on the report. A report back to Draft/Outstanding is not approved anymore
 * even when its `approved` date is still set, so those statuses return blank.
 */
function getApprovedDate(reportItem: OnyxTypes.Report, actions: OnyxTypes.ReportAction[]): string {
    if (reportItem.statusNum === CONST.REPORT.STATUS_NUM.OPEN || reportItem.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED) {
        return '';
    }
    const reportApproved = reportItem.approved ?? '';
    // Only a fully approved report can take a date from its actions, so an intermediate approval in a multi-level
    // workflow (report still Processing) doesn't get a premature date.
    const actionApproved = reportItem.statusNum === CONST.REPORT.STATUS_NUM.APPROVED ? (findActionByCreated(actions, [CONST.REPORT.ACTIONS.TYPE.APPROVED], 'latest')?.created ?? '') : '';
    return reportApproved >= actionApproved ? reportApproved : actionApproved;
}

type ApprovalActionName = typeof CONST.REPORT.ACTIONS.TYPE.APPROVED | typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED | typeof CONST.REPORT.ACTIONS.TYPE.CLOSED;

/**
 * Whether the action approved the report. Final approvals on workspaces where approving is optional are recorded as CLOSED.
 */
function isApprovalAction(action: OnyxTypes.ReportAction): action is OnyxTypes.ReportAction<ApprovalActionName> {
    return (
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.APPROVED) || isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.FORWARDED) || isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CLOSED)
    );
}

/**
 * Returns how a single approval counts: as automatic when no person made it, as self when the submitter made it, or as
 * independent when anyone else did.
 */
function getApprovalTypeOfAction(action: OnyxTypes.ReportAction<ApprovalActionName>, submitterAccountID: number | undefined): ValueOf<typeof CONST.SEARCH.APPROVAL_TYPE> {
    const {automaticAction, isAgentAction, agentZeroRequestID} = getOriginalMessage(action) ?? {};
    if (automaticAction) {
        return CONST.SEARCH.APPROVAL_TYPE.AUTOMATIC;
    }
    // An agent approves for the member it acts for, so only an agent acting for the submitter counts as the submitter.
    if (isAgentAction || agentZeroRequestID) {
        return (action.adminAccountID ?? action.actorAccountID) === submitterAccountID ? CONST.SEARCH.APPROVAL_TYPE.SELF : CONST.SEARCH.APPROVAL_TYPE.AUTOMATIC;
    }
    // A copilot or an admin acting in another member's account approves as that member, but is the person who approved.
    const approverAccountID = action.delegateAccountID ?? action.adminAccountID ?? action.actorAccountID;
    return approverAccountID === submitterAccountID ? CONST.SEARCH.APPROVAL_TYPE.SELF : CONST.SEARCH.APPROVAL_TYPE.INDEPENDENT;
}

/**
 * Returns the report's approval type, or null when it has no approvals since it was last submitted. The server's value is
 * only as recent as the last search, so newer approvals are added to it, and it no longer counts once the report was
 * submitted again or its approvals were reversed.
 */
function getApprovalType(
    reportItem: OnyxTypes.Report,
    snapshotApprovalType: SearchReport['approvalType'],
    snapshotApprovedAction: OnyxTypes.ReportAction | undefined,
    actions: OnyxTypes.ReportAction[],
): SearchReport['approvalType'] {
    if (reportItem.statusNum === CONST.REPORT.STATUS_NUM.OPEN) {
        return null;
    }
    const savedActions = actions.filter(isReportActionSaved);
    const submitted = reportItem.submitted ?? '';
    // The submitted date has no milliseconds, so actions are compared to it by the second.
    const getCreatedSecond = (action: OnyxTypes.ReportAction) => action.created.slice(0, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING.length);
    const latestReset = findActionByCreated(
        savedActions,
        [
            CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
            CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
            CONST.REPORT.ACTIONS.TYPE.REJECTED,
            CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER,
            CONST.REPORT.ACTIONS.TYPE.RETRACTED,
            CONST.REPORT.ACTIONS.TYPE.REOPENED,
        ],
        'latest',
    );
    const isResetAfterSubmitted = !!latestReset && getCreatedSecond(latestReset) > submitted;
    const approvalsStart = isResetAfterSubmitted ? latestReset.created : submitted;
    // The App may not have loaded an approval the server returned, and one newer than the reset means the search ran after it.
    const isServerValueCurrent = !isResetAfterSubmitted || (!!snapshotApprovedAction && snapshotApprovedAction.created > latestReset.created);

    const approvalTypes = new Set<SearchReport['approvalType']>(isServerValueCurrent ? [snapshotApprovalType] : []);
    for (const action of savedActions) {
        if (!isApprovalAction(action) || action.created < approvalsStart) {
            continue;
        }
        // Closing a draft submits it in the same second, so the submitter closing it then isn't an approval.
        if (action.actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED && action.actorAccountID === reportItem.ownerAccountID && getCreatedSecond(action) === submitted) {
            continue;
        }
        // Old copilot approvals only name the copilot's email, so their type is left to the server's value.
        if (getOriginalMessage(action)?.delegate && !action.delegateAccountID) {
            continue;
        }
        approvalTypes.add(getApprovalTypeOfAction(action, reportItem.ownerAccountID));
    }

    // One independent approval makes the whole report independent, and one by the submitter outweighs automatic ones.
    const {INDEPENDENT, SELF, AUTOMATIC} = CONST.SEARCH.APPROVAL_TYPE;
    return [INDEPENDENT, SELF, AUTOMATIC].find((approvalType) => approvalTypes.has(approvalType)) ?? null;
}

/**
 * Returns the report's approval changes, each listed once in the order it first happened. The server's list is only as
 * recent as the last search, so changes found in newer approver actions are added to it.
 */
function getApprovalChange(snapshotApprovalChange: SearchReport['approvalChange'], actions: OnyxTypes.ReportAction[]): SearchReport['approvalChange'] {
    const newApprovalChanges: Array<{created: string; value: ValueOf<typeof CONST.SEARCH.APPROVAL_CHANGE>}> = [];
    for (const action of actions) {
        if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL) && !isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REROUTE)) {
            continue;
        }
        const {automaticAction, isReassignment, isFinalApprover} = getOriginalMessage(action) ?? {};
        // Paying a report can take control of it automatically, which isn't a change someone made to the approver.
        // A change that failed stays in the report with its error until it's dismissed, but the approver didn't change.
        if (automaticAction || !isEmptyObject(action.errors)) {
            continue;
        }
        let value: ValueOf<typeof CONST.SEARCH.APPROVAL_CHANGE> = CONST.SEARCH.APPROVAL_CHANGE.ADD;
        if (isReassignment) {
            value = CONST.SEARCH.APPROVAL_CHANGE.REASSIGN;
        } else if (isFinalApprover) {
            value = CONST.SEARCH.APPROVAL_CHANGE.BYPASS;
        }
        if (!snapshotApprovalChange?.includes(value)) {
            newApprovalChanges.push({created: action.created, value});
        }
    }
    if (newApprovalChanges.length === 0) {
        return snapshotApprovalChange;
    }
    newApprovalChanges.sort((a, b) => new Date(a.created).getTime() - new Date(b.created).getTime());
    return [...new Set([...(snapshotApprovalChange ?? []), ...newApprovalChanges.map(({value}) => value)])];
}

/**
 * Returns the report's submitted date or the latest SUBMITTED action's created time, whichever is newer — an
 * offline retract + resubmit leaves a stale `submitted` on the report. The OPEN check comes before trusting
 * `reportItem.submitted` because the backend can stamp `submitted` on never-submitted reports.
 */
function getSubmittedDate(reportItem: OnyxTypes.Report, actions: OnyxTypes.ReportAction[]): string {
    if (reportItem.statusNum === CONST.REPORT.STATUS_NUM.OPEN) {
        return '';
    }
    const reportSubmitted = reportItem.submitted ?? '';
    const actionSubmitted = findActionByCreated(actions, [CONST.REPORT.ACTIONS.TYPE.SUBMITTED], 'latest')?.created ?? '';
    return reportSubmitted >= actionSubmitted ? reportSubmitted : actionSubmitted;
}

/**
 * @private
 * Organizes data into List Sections grouped by report for display, for the TransactionGroupListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getReportSections({
    data,
    currentSearch,
    currentAccountID,
    currentUserEmail,
    translate,
    isOffline,
    formatPhoneNumber,
    isActionLoadingSet,
    bankAccountList,
    approvalRulesByPolicyID,
    conciergeReportID,
    reportActions = {},
    queryJSON,
    onyxPersonalDetailsList,
    convertToDisplayString,
    accountIDToName,
    isBillPayBetaEnabled = false,
}: GetReportSectionsParams): [TransactionGroupListItemType[], number, boolean] {
    const {
        transactionKeys,
        reportKeys,
        violations: allViolations,
        shouldShowMerchant,
        lastExportedActionByReportID,
        exportedToNamesByReportID,
        firstApprovedActionByReportID,
        lastReimbursedActionByReportID,
        moneyRequestReportActionsByTransactionID,
        holdReportActionsByTransactionID,
        transactionsByReportID,
        shouldShowYearCreated,
        shouldShowYearSubmitted,
        shouldShowYearApproved,
        shouldShowYearPosted: shouldShowYearPostedTransaction,
        shouldShowYearExported,
        shouldShowYearCreatedReport,
        shouldShowYearSubmittedReport,
        shouldShowYearApprovedReport,
        shouldShowYearExportedReport,
        shouldShowYearPaid,
        shouldShowAmountInWideColumn,
        shouldShowTaxAmountInWideColumn,
        hasDeletedTransaction,
    } = classifyAndPreprocess(data);

    const currentQueryJSON = queryJSON ?? getCurrentSearchQueryJSON();
    const reportIDToTransactions: Record<string, TransactionReportGroupListItemType> = {};

    const orderedKeys: string[] = [...reportKeys, ...transactionKeys];
    const mergedPersonalDetails = mergePersonalDetailsLists(onyxPersonalDetailsList, data.personalDetailsList);

    for (const key of orderedKeys) {
        // The bill receiver pays the vendor's invoice through its linked bill, so that invoice gets no row and the bill shows once.
        if (
            isReportEntry(key) &&
            !data[key].isHiddenForBillReceiver &&
            !shouldHideBillReport(data[key].type, isBillPayBetaEnabled) &&
            (data[key].type === CONST.REPORT.TYPE.IOU ||
                data[key].type === CONST.REPORT.TYPE.EXPENSE ||
                data[key].type === CONST.REPORT.TYPE.INVOICE ||
                data[key].type === CONST.REPORT.TYPE.BILL)
        ) {
            const reportItem = {...data[key]} as OnyxTypes.Report;
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportItem.reportID}`;
            const transactions = reportIDToTransactions[reportKey]?.transactions ?? [];
            const isIOUReport = reportItem.type === CONST.REPORT.TYPE.IOU;
            const actions = getLiveOrSnapshotReportActions(reportActions, data, reportItem.reportID);

            const isActionLoading = !!isActionLoadingSet?.has(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportItem.reportID}`);
            const shouldShow = isActionLoading || isEligibleForStatus(currentQueryJSON, reportItem);

            if (shouldShow) {
                const reportPendingAction =
                    reportItem?.pendingAction ??
                    (reportItem?.pendingFields?.preview === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE
                        ? reportItem.pendingFields.preview
                        : (reportItem?.pendingFields?.total ?? reportItem?.pendingFields?.preview));
                const shouldShowBlankTo = !reportItem || isOpenExpenseReport(reportItem);
                const reportMetadata = data[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportItem.reportID}`] ?? {};
                const allReportTransactions = transactionsByReportID.get(reportItem.reportID) ?? [];
                const allActions = getActions(
                    data,
                    allViolations,
                    key,
                    currentSearch,
                    currentUserEmail,
                    currentAccountID,
                    bankAccountList,
                    reportMetadata,
                    approvalRulesByPolicyID,
                    actions,
                    allReportTransactions,
                );

                const fromAccountID = reportItem.billSenderAccountID ?? reportItem.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID;
                // getPersonalDetailsForAccountID returns {} or an optimistic stub without an accountID when it has no details. The default ID keeps such a row's From cell blank, since the cells treat a falsy accountID as no user
                const fromDetails = mergedPersonalDetails?.[fromAccountID] ?? {accountID: CONST.DEFAULT_NUMBER_ID, ...getPersonalDetailsForAccountID(fromAccountID)};
                const toDetails = !shouldShowBlankTo && reportItem.managerID ? mergedPersonalDetails?.[reportItem.managerID] : emptyPersonalDetails;

                // First approver/approved come from the earliest APPROVED/FORWARDED report action; blank when the report has no approval.
                const firstApprovedAction = getFirstApprovedAction(firstApprovedActionByReportID.get(reportItem.reportID), actions);
                const firstApproverAccountID = firstApprovedAction?.actorAccountID;
                const firstApproverDetails = firstApproverAccountID ? mergedPersonalDetails?.[firstApproverAccountID] : undefined;
                const firstApproved = firstApprovedAction?.created ?? '';
                const formattedFrom = temporaryGetDisplayNameOrDefault({passedPersonalDetails: fromDetails, translate, formatPhoneNumber});
                const formattedTo = !shouldShowBlankTo ? temporaryGetDisplayNameOrDefault({passedPersonalDetails: toDetails, translate, formatPhoneNumber}) : '';
                const formattedFirstApprover = firstApproverAccountID ? temporaryGetDisplayNameOrDefault({passedPersonalDetails: firstApproverDetails, translate, formatPhoneNumber}) : '';

                // The paid-by user is the actor on the latest payment action. It stays blank until the report is paid.
                const lastReimbursedAction =
                    reportItem.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED
                        ? getLastPaidAction(lastReimbursedActionByReportID.get(reportItem.reportID), actions, reportItem.ownerAccountID)
                        : undefined;
                const paidByAccountID = lastReimbursedAction?.actorAccountID;
                const paidByDetails = paidByAccountID ? mergedPersonalDetails?.[paidByAccountID] : undefined;
                const formattedPaidBy = paidByAccountID ? temporaryGetDisplayNameOrDefault({passedPersonalDetails: paidByDetails, translate, formatPhoneNumber}) : '';

                const formattedStatus = getReportStatusTranslation({stateNum: reportItem.stateNum, statusNum: reportItem.statusNum, translate});
                const formattedPaidStatus = getReportStatusTooltipTranslation({stateNum: reportItem.stateNum, statusNum: reportItem.statusNum, translate});
                const approvalChange = getApprovalChange(data[key].approvalChange, actions);
                const formattedApprovalChange = approvalChange?.map((change) => translate(`search.filters.approvalChange.${change}`)).join(', ') ?? '';
                const approvalType = getApprovalType(reportItem, data[key].approvalType, firstApprovedActionByReportID.get(reportItem.reportID), actions);
                const formattedApprovalType = approvalType ? translate(`search.filters.approvalType.${approvalType}`) : '';
                const policy = getPolicyFromKey(data, reportItem);

                const shouldShowStatusAsPending = !!isOffline && reportItem?.pendingFields?.nextStep === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;

                const hasVisibleViolationsForReport = hasVisibleViolations(
                    reportItem,
                    getLoginByAccountID(reportItem.ownerAccountID, mergedPersonalDetails),
                    allViolations,
                    currentUserEmail,
                    currentAccountID ?? CONST.DEFAULT_NUMBER_ID,
                    allReportTransactions,
                    policy,
                );

                const {totalDisplaySpend, nonReimbursableSpend, reimbursableSpend} = getMoneyRequestSpendBreakdown(reportItem);
                const reportIsArchived = isArchivedReport(getReportNameValuePairsFromKey(data, reportItem));
                const avatarProps = getSearchReportAvatarProps(reportItem, formatPhoneNumber, translate, mergedPersonalDetails, policy, reportIsArchived, conciergeReportID);

                const isRejectedReport = hasReportBeenRejectedToSubmitter(reportItem);
                const shouldHidePayAsPrimaryAction = isPayOptional(reportItem, allReportTransactions);
                const primaryActionExclusions: SearchTransactionAction[] = [
                    ...(shouldHidePayAsPrimaryAction ? [CONST.SEARCH.ACTION_TYPES.PAY] : []),
                    ...getSubmitExclusion(reportItem.ownerAccountID, currentAccountID),
                ];

                reportIDToTransactions[reportKey] = {
                    ...reportItem,
                    action: getAction(allActions, primaryActionExclusions),
                    allActions,
                    ...getRowCapabilities(allActions),
                    canReject: canRejectReportAction(reportItem, currentAccountID, policy),
                    keyForList: String(reportItem.reportID),
                    groupedBy: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    from: fromDetails,
                    to: (toDetails ?? emptyPersonalDetails) as OnyxTypes.PersonalDetails,
                    exported: lastExportedActionByReportID.get(reportItem.reportID)?.created ?? '',
                    exportFailed: getExportFailedDate(data, reportItem.reportID),
                    submitted: getSubmittedDate(reportItem, actions),
                    approved: getApprovedDate(reportItem, actions),
                    exportedTo: getExportedToSortValue(exportedToNamesByReportID, reportItem.reportID),
                    firstApproved,
                    paid: getPaidDate(reportItem, lastReimbursedActionByReportID.get(reportItem.reportID), actions),
                    firstApproverAvatar: firstApproverDetails?.avatar,
                    firstApproverAccountID,
                    formattedFirstApprover,
                    paidByAvatar: paidByDetails?.avatar,
                    paidByAccountID,
                    formattedPaidBy,
                    formattedFrom,
                    formattedTo,
                    formattedStatus,
                    formattedPaidStatus,
                    ...(approvalChange ? {approvalChange} : {}),
                    formattedApprovalChange,
                    approvalType,
                    formattedApprovalType,
                    transactions,
                    shouldShowStatusAsPending,
                    ...(reportPendingAction ? {pendingAction: reportPendingAction} : {}),
                    shouldShowYear: shouldShowYearCreatedReport,
                    shouldShowYearSubmitted: shouldShowYearSubmittedReport,
                    shouldShowYearApproved: shouldShowYearApprovedReport,
                    shouldShowYearExported: shouldShowYearExportedReport,
                    shouldShowYearPaid,
                    hasVisibleViolations: hasVisibleViolationsForReport,
                    isRejectedReport,
                    totalDisplaySpend,
                    nonReimbursableSpend,
                    reimbursableSpend,
                    isAmountColumnWide: shouldShowAmountInWideColumn,
                    isActionColumnWide: hasDeletedTransaction,
                    isAllScanning: false,
                    ...avatarProps,
                };

                if (isIOUReport) {
                    reportIDToTransactions[reportKey].reportName = getIOUReportName(formatPhoneNumber, translate, convertToDisplayString, data, reportIDToTransactions[reportKey]);
                }

                reportIDToTransactions[reportKey].reportName = StringUtils.lineBreaksToSpaces(Parser.htmlToText(reportIDToTransactions[reportKey].reportName ?? '', {accountIDToName}));
            }
        } else if (isTransactionEntry(key)) {
            const transactionItem = {...data[key]};
            const reportAction = moneyRequestReportActionsByTransactionID.get(transactionItem.transactionID);
            const reportKey: ReportKey = `${ONYXKEYS.COLLECTION.REPORT}${transactionItem.reportID}`;
            const report = getSearchRowReport(data, transactionItem.reportID);
            const policy = data[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
            const shouldShowBlankTo = !report || isOpenExpenseReport(report);
            const reportOwnerLogin = getLoginByAccountID(report?.ownerAccountID, mergedPersonalDetails);
            const transactionViolations = getTransactionViolations(transactionItem, allViolations, currentUserEmail, currentAccountID, report, reportOwnerLogin, policy);
            const actions = getLiveOrSnapshotReportActions(reportActions, data, transactionItem.reportID);
            const from = reportAction?.actorAccountID ? (mergedPersonalDetails?.[reportAction.actorAccountID] ?? emptyPersonalDetails) : emptyPersonalDetails;
            const to = getToFieldValueForTransaction(transactionItem, report, mergedPersonalDetails, reportAction);
            const isIOUReport = report?.type === CONST.REPORT.TYPE.IOU;

            const {formattedFrom, formattedTo, formattedTotal, formattedMerchant, date} = getTransactionItemCommonFormattedProperties(
                transactionItem,
                from,
                to,
                policy,
                formatPhoneNumber,
                report,
                translate,
            );

            const transactionReportMetadata = data[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionItem.reportID}`] ?? {};
            const allActions = getActions(
                data,
                allViolations,
                key,
                currentSearch,
                currentUserEmail,
                currentAccountID,
                bankAccountList,
                transactionReportMetadata,
                approvalRulesByPolicyID,
                actions,
            );
            const transactionPendingAction = getTransactionPendingAction(transactionItem);
            const transaction = {
                ...transactionItem,
                ...(transactionPendingAction ? {pendingAction: transactionPendingAction} : {}),
                action: getAction(allActions, getSubmitExclusion(report?.ownerAccountID, currentAccountID)),
                allActions,
                ...getRowCapabilities(allActions),
                report,
                reportAction,
                holdReportAction: holdReportActionsByTransactionID.get(transactionItem.transactionID),
                policy,
                from,
                to,
                reportManagerLogin: getLoginByAccountID(report?.managerID, mergedPersonalDetails),
                reportOwnerLogin,
                formattedFrom,
                formattedTo: shouldShowBlankTo ? '' : formattedTo,
                formattedTotal,
                formattedMerchant,
                date,
                submitted: report ? getSubmittedDate(report, actions) : undefined,
                approved: report ? getApprovedDate(report, actions) : undefined,
                paid: report ? getPaidDate(report, lastReimbursedActionByReportID.get(report.reportID), actions) : undefined,
                exported: transactionItem.reportID ? (lastExportedActionByReportID.get(transactionItem.reportID)?.created ?? '') : '',
                exportFailed: getExportFailedDate(data, transactionItem.reportID),
                exportedTo: getExportedToSortValue(exportedToNamesByReportID, transactionItem.reportID),
                shouldShowMerchant,
                shouldShowYear: shouldShowYearCreated || shouldShowYearCreatedReport,
                shouldShowYearSubmitted,
                shouldShowYearApproved,
                shouldShowYearPaid,
                shouldShowYearPosted: shouldShowYearPostedTransaction,
                shouldShowYearExported,
                keyForList: transactionItem.transactionID,
                violations: transactionViolations,
                isAmountColumnWide: shouldShowAmountInWideColumn,
                isTaxAmountColumnWide: shouldShowTaxAmountInWideColumn,
                isActionColumnWide: hasDeletedTransaction,
                category: isIOUReport ? '' : transactionItem?.category,
                errors: undefined,
            };
            if (reportIDToTransactions[reportKey]) {
                const reportSection = reportIDToTransactions[reportKey];
                const hadTransactions = reportSection.transactions.length > 0;
                reportSection.transactions.push(transaction);
                // A bill comes from its vendor, not from the policy that owns it, so From keeps the bill sender.
                const sectionReport = data?.[reportKey];
                const fromAccountID = sectionReport?.billSenderAccountID ?? sectionReport?.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID;
                reportSection.from = data?.personalDetailsList?.[fromAccountID] ?? emptyPersonalDetails;
                reportSection.isAllScanning = hadTransactions ? !!reportSection.isAllScanning && isScanning(transaction) : isScanning(transaction);
            }
        }
    }

    const reportIDToTransactionsValues = Object.values(reportIDToTransactions);
    return [reportIDToTransactionsValues, reportIDToTransactionsValues.length, hasDeletedTransaction];
}

function getDayGroupDateRange(group: SearchDayGroup): SearchDateRange | undefined {
    return group.day ? {start: group.day, end: group.day} : undefined;
}

function getWeekGroupDateRange(group: SearchWeekGroup): SearchDateRange | undefined {
    return group.week ? DateUtils.getWeekDateRange(group.week) : undefined;
}

function getMonthGroupDateRange(group: SearchMonthGroup): SearchDateRange | undefined {
    return DateUtils.getMonthDateRange(group.year, group.month);
}

function getQuarterGroupDateRange(group: SearchQuarterGroup): SearchDateRange | undefined {
    return DateUtils.getQuarterDateRange(group.year, group.quarter);
}

function getYearGroupDateRange(group: SearchYearGroup): SearchDateRange | undefined {
    return DateUtils.getYearDateRange(group.year);
}

/**
 * The inclusive yyyy-MM-dd range a time-based group covers, or undefined for any other grouping or a group missing its date fields.
 * Like `getSelectedGroupFilterEntry`, it reads the shape from the group's keys, so a month or quarter group read as YEAR still gets its year's range.
 * Section builders already know their group's type, so they call the per-type helpers directly.
 */
function getGroupDateRange(groupBy: SearchGroupBy, group: SearchGroup): SearchDateRange | undefined {
    switch (groupBy) {
        case CONST.SEARCH.GROUP_BY.DAY:
            return 'day' in group ? getDayGroupDateRange(group) : undefined;
        case CONST.SEARCH.GROUP_BY.WEEK:
            return 'week' in group ? getWeekGroupDateRange(group) : undefined;
        case CONST.SEARCH.GROUP_BY.MONTH:
            return 'month' in group ? getMonthGroupDateRange(group) : undefined;
        case CONST.SEARCH.GROUP_BY.QUARTER:
            return 'quarter' in group ? getQuarterGroupDateRange(group) : undefined;
        case CONST.SEARCH.GROUP_BY.YEAR:
            return 'year' in group ? getYearGroupDateRange(group) : undefined;
        default:
            return undefined;
    }
}

/** The transactions search a date group opens, built in one place so a group's cached snapshot matches the search that opens it */
function getDateGroupTransactionsQueryJSON(queryJSON: SearchQueryJSON | undefined, dateRange: SearchDateRange): SearchQueryJSON | undefined {
    return queryJSON ? buildDateRangeGroupQuery(queryJSON, dateRange) : undefined;
}

/** The group for expenses without a category comes back with an empty value, which the search syntax spells as `CATEGORY_EMPTY_VALUE` */
function getCategoryGroupFilterValue(category: string): string {
    return category || CONST.SEARCH.CATEGORY_EMPTY_VALUE;
}

/** The group for expenses without a merchant comes back with an empty value, which the search syntax spells as `MERCHANT_EMPTY_VALUE` */
function getMerchantGroupFilterValue(merchant: string): string {
    return merchant || CONST.SEARCH.MERCHANT_EMPTY_VALUE;
}

/** The group for untagged expenses can come back either empty or as `TAG_UNTAGGED_GROUP_VALUE` */
function isEmptyTagGroupValue(tag: string): boolean {
    return !tag || tag === CONST.SEARCH.TAG_UNTAGGED_GROUP_VALUE;
}

/** The search syntax spells the untagged group as `TAG_EMPTY_VALUE`, so its query matches the expenses in it */
function getTagGroupFilterValue(tag: string): string {
    return isEmptyTagGroupValue(tag) ? CONST.SEARCH.TAG_EMPTY_VALUE : tag;
}

/**
 * The filter that scopes a query to one selected group, or undefined when the grouping or the group's data can't be turned into one.
 *
 * A group doesn't record which grouping produced it, so the shape is told apart by its keys, not by `groupBy`. Some shapes can't be told apart at all:
 * member and approver groups have the same fields, a card group has every member field, and a month or quarter group has every year field.
 * Such a mismatched pair still returns a filter, which is fine because `groupBy` and the group always come from the same query.
 */
function getSelectedGroupFilterEntry(groupBy: SearchGroupBy, group: SearchGroup): SelectedGroupFilterEntry | undefined {
    switch (groupBy) {
        // A Handled by group's accountID is an agent's and optional, so it's left out. The backend reads an account ID that isn't positive as -1, so from:0 / approver:0 never match anything and a group of 0 (only from incomplete data) gets no filter
        case CONST.SEARCH.GROUP_BY.FROM:
            return 'accountID' in group && !('handledBy' in group) && group.accountID > 0 ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, value: group.accountID} : undefined;
        case CONST.SEARCH.GROUP_BY.APPROVER:
            return 'accountID' in group && !('handledBy' in group) && group.accountID > 0
                ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER, value: group.accountID}
                : undefined;
        case CONST.SEARCH.GROUP_BY.VIOLATION:
            return 'violation' in group ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, value: group.violation} : undefined;
        case CONST.SEARCH.GROUP_BY.CARD:
            return 'cardID' in group ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID, value: group.cardID} : undefined;
        case CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID:
            return 'entryID' in group ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID, value: group.entryID} : undefined;
        case CONST.SEARCH.GROUP_BY.CATEGORY:
            return 'category' in group ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, value: getCategoryGroupFilterValue(group.category)} : undefined;
        case CONST.SEARCH.GROUP_BY.MERCHANT:
            return 'merchant' in group ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, value: getMerchantGroupFilterValue(group.merchant)} : undefined;
        case CONST.SEARCH.GROUP_BY.TAG:
            return 'tag' in group ? {kind: 'value', key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, value: getTagGroupFilterValue(group.tag)} : undefined;
        case CONST.SEARCH.GROUP_BY.DAY:
        case CONST.SEARCH.GROUP_BY.WEEK:
        case CONST.SEARCH.GROUP_BY.MONTH:
        case CONST.SEARCH.GROUP_BY.QUARTER:
        case CONST.SEARCH.GROUP_BY.YEAR: {
            const dateRange = getGroupDateRange(groupBy, group);
            return dateRange ? {kind: 'dateRange', dateRange} : undefined;
        }
        default:
            return undefined;
    }
}

/** Leaves the deselected groups' dates out of a time-grouped query, through the `filters` AST. */
function addExcludedDateRangesFilter(queryJSON: SearchQueryJSON, dateRanges: SearchDateRange[]): SearchQueryJSON {
    const dateFilterKey = getSearchTimeGroupingDateKey(queryJSON);
    const filters = dateRanges.reduce<ASTNode | undefined>((left, range) => {
        const outsideRangeNode: ASTNode = {
            operator: CONST.SEARCH.SYNTAX_OPERATORS.OR,
            left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN, left: dateFilterKey, right: range.start},
            right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, left: dateFilterKey, right: range.end},
        };
        return left ? {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left, right: outsideRangeNode} : outsideRangeNode;
    }, queryJSON.filters);
    return filters ? {...queryJSON, filters} : queryJSON;
}

function getAllMatchingExportQueryAndExclusions(
    queryJSON: SearchQueryJSON,
    excludedTransactions: SelectedTransactions,
    searchData: SearchResultDataType | undefined,
): {queryJSON: SearchQueryJSON; excludedTransactionIDList: string[]} | undefined {
    const excludedTransactionIDList: string[] = [];
    const excludedGroupEntries: SelectedGroupValueFilter[] = [];
    const excludedDateRanges: SearchDateRange[] = [];

    for (const key of Object.keys(excludedTransactions)) {
        if (!isGroupEntry(key)) {
            excludedTransactionIDList.push(key);
            continue;
        }

        const group = searchData?.[key];
        const groupEntry = queryJSON.groupBy && group ? getSelectedGroupFilterEntry(queryJSON.groupBy, group) : undefined;
        if (!groupEntry) {
            return undefined;
        }
        if (groupEntry.kind === 'dateRange') {
            excludedDateRanges.push(groupEntry.dateRange);
        } else {
            excludedGroupEntries.push(groupEntry);
        }
    }

    // Excluding a date group needs an OR, which flatFilters can't express
    if (excludedDateRanges.length > 0) {
        return {queryJSON: addExcludedDateRangesFilter(queryJSON, excludedDateRanges), excludedTransactionIDList};
    }

    if (excludedGroupEntries.length === 0) {
        return {queryJSON, excludedTransactionIDList};
    }

    const flatFilters = [...queryJSON.flatFilters];
    for (const entry of excludedGroupEntries) {
        const exclusionFilter = {operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: entry.value};
        flatFilters.push({key: entry.key, filters: [exclusionFilter]});
    }

    const exportQueryJSON = buildSearchQueryJSON(buildSearchQueryString({...queryJSON, flatFilters}));
    return exportQueryJSON ? {queryJSON: exportQueryJSON, excludedTransactionIDList} : undefined;
}

/** Builds the query and the deselected expenses to send to the backend for a "Select all" bulk action on expenses. */
function getAllMatchingExpenseActionQuery(
    queryJSON: SearchQueryJSON | undefined,
    excludedTransactions: SelectedTransactions,
    searchData: SearchResultDataType | undefined,
    searchKey: SearchKey | undefined,
) {
    if (!queryJSON) {
        return undefined;
    }
    // A Reports search acts on every expense in each matching report, so a deselected expense leaves out its whole report.
    if (queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) {
        const reportQuery = getAllMatchingReportQuery(queryJSON, excludedTransactions);
        return reportQuery ? {jsonQuery: serializeQueryJSONForBackend({...reportQuery, searchKey}), excludedTransactionIDList: []} : undefined;
    }

    const expenseQuery = getAllMatchingExportQueryAndExclusions(queryJSON, excludedTransactions, searchData);
    return expenseQuery ? {jsonQuery: serializeQueryJSONForBackend({...expenseQuery.queryJSON, searchKey}), excludedTransactionIDList: expenseQuery.excludedTransactionIDList} : undefined;
}

/**
 * Narrows a query to the given values of one filter key. Only the key's included values are replaced: exclusions such as
 * `-violation:missingCategory` are kept, because groups can overlap (an expense can be in several violation groups) and
 * dropping the exclusion would bring back expenses the parent query hides.
 */
function replaceIncludedFilterValues(flatFilters: QueryFilters, filterKey: QueryFilterKey, filterValues: Array<string | number>): QueryFilters {
    const newFlatFilters = flatFilters.filter((filter) => filter.key !== filterKey || filter.filters.every((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO));
    newFlatFilters.push({key: filterKey, filters: filterValues.map((value) => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value}))});
    return newFlatFilters;
}

function buildSpecificGroupQuery(queryJSON: SearchQueryJSON, filterKey: QueryFilterKey, filterValue: string | number): SearchQueryJSON | undefined {
    const newFlatFilters = replaceIncludedFilterValues(queryJSON.flatFilters, filterKey, [filterValue]);
    // `limit` caps the number of groups on the parent query. Once `groupBy` is dropped it would cap the rows inside this
    // group instead, so it must not be carried over to the drill-down query.
    const newQueryJSON: SearchQueryJSON = {
        ...queryJSON,
        groupBy: undefined,
        limit: undefined,
        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        flatFilters: newFlatFilters,
    };
    return buildSearchQueryJSON(buildSearchQueryString(newQueryJSON));
}

/**
 * The transactions search a group opens, built in one place so a group's cached snapshot matches the search that opens it.
 * It uses the same filter as the group's export, so both select the same expenses, except for dependent tags: their search is also scoped
 * to the tag's level and parents, while their export only filters by tag name and so includes the same tag under every other parent.
 * Insights-only groupings like paid-by get no query, because Search can't group by them yet (see https://github.com/Expensify/App/issues/105303).
 */
function getGroupTransactionsQueryJSON(queryJSON: SearchQueryJSON | undefined, groupBy: SearchGroupBy, group: SearchGroup): SearchQueryJSON | undefined {
    if (!queryJSON) {
        return undefined;
    }
    // A dependent tag's name repeats under different parents, so its search is also scoped to the tag's level and parents
    if (groupBy === CONST.SEARCH.GROUP_BY.TAG && 'tag' in group && group.tagLevel !== undefined) {
        return buildSpecificGroupQuery({...queryJSON, tagLevel: group.tagLevel, tagParent: group.parentTagPath ?? ''}, CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, group.tag);
    }
    const entry = getSelectedGroupFilterEntry(groupBy, group);
    if (!entry) {
        return undefined;
    }
    return entry.kind === 'dateRange' ? getDateGroupTransactionsQueryJSON(queryJSON, entry.dateRange) : buildSpecificGroupQuery(queryJSON, entry.key, entry.value);
}

function getActiveGroupSearchHashes(data: OnyxTypes.SearchResults['data'] | undefined, queryJSON: Readonly<SearchQueryJSON> | undefined): number[] {
    if (!data || !queryJSON?.groupBy) {
        return [];
    }

    const searchHashes = new Set<number>();

    for (const key of Object.keys(data)) {
        if (!isGroupEntry(key)) {
            continue;
        }
        const group = data[key];
        if (!group) {
            continue;
        }

        const transactionsQueryJSON = getGroupTransactionsQueryJSON(queryJSON, queryJSON.groupBy, group);
        if (transactionsQueryJSON?.hash !== undefined && transactionsQueryJSON.hash >= 0) {
            searchHashes.add(transactionsQueryJSON.hash);
        }
    }

    return Array.from(searchHashes);
}

function buildDateRangeGroupQuery(queryJSON: SearchQueryJSON, dateRange: SearchDateRange): SearchQueryJSON | undefined {
    // Narrow the same date the backend buckets the groups by, so a group opens the expenses it counts
    const dateFilterKey = getSearchTimeGroupingDateKey(queryJSON);
    const dateFilters = queryJSON.flatFilters.filter((filter) => filter.key === dateFilterKey);
    const {start, end} = adjustTimeRangeToDateFilters(dateRange, dateFilters);
    const newFlatFilters = queryJSON.flatFilters.filter((filter) => filter.key !== dateFilterKey);
    newFlatFilters.push({
        key: dateFilterKey,
        filters: [
            {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, value: start},
            {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, value: end},
        ],
    });
    // See buildSpecificGroupQuery: `limit` bounds the group count, so it is dropped along with `groupBy`.
    const newQueryJSON: SearchQueryJSON = {
        ...queryJSON,
        groupBy: undefined,
        limit: undefined,
        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        flatFilters: newFlatFilters,
    };
    return buildSearchQueryJSON(buildSearchQueryString(newQueryJSON));
}

/**
 * @private
 * Organizes data into List Sections grouped by a person for display, for the TransactionGroupListItemType of Search Results:
 * the submitter when grouping by from, or the approver when grouping by approver.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getMemberSections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    onyxPersonalDetailsList?: OnyxTypes.PersonalDetailsList,
    groupBy: typeof CONST.SEARCH.GROUP_BY.FROM | typeof CONST.SEARCH.GROUP_BY.APPROVER | typeof CONST.SEARCH.GROUP_BY.PAID_BY = CONST.SEARCH.GROUP_BY.FROM,
): [Array<TransactionMemberGroupListItemType | TransactionApproverGroupListItemType | TransactionPaidByGroupListItemType>, number, boolean] {
    const memberSections: Record<string, TransactionMemberGroupListItemType | TransactionApproverGroupListItemType | TransactionPaidByGroupListItemType> = {};

    for (const key in data) {
        if (isGroupEntry(key)) {
            const memberGroup = data[key];
            // A Handled by group can carry an agent's accountID, but it isn't a member group
            if (!('accountID' in memberGroup) || 'handledBy' in memberGroup) {
                continue;
            }

            const personalDetails = data.personalDetailsList?.[memberGroup.accountID] ?? onyxPersonalDetailsList?.[memberGroup.accountID] ?? emptyPersonalDetails;
            const transactionsQueryJSON = getGroupTransactionsQueryJSON(queryJSON, groupBy, memberGroup);
            const formattedName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: personalDetails, translate, formatPhoneNumber});
            const section = {
                transactions: [],
                transactionsQueryJSON,
                ...personalDetails,
                ...memberGroup,
                keyForList: key,
            };

            if (groupBy === CONST.SEARCH.GROUP_BY.APPROVER) {
                memberSections[key] = {...section, groupedBy: CONST.SEARCH.GROUP_BY.APPROVER, formattedApprover: formattedName};
            } else if (groupBy === CONST.SEARCH.GROUP_BY.PAID_BY) {
                memberSections[key] = {...section, groupedBy: CONST.SEARCH.GROUP_BY.PAID_BY, formattedPaidBy: formattedName};
            } else {
                memberSections[key] = {...section, groupedBy: CONST.SEARCH.GROUP_BY.FROM, formattedFrom: formattedName};
            }
        }
    }

    const memberSectionsValues = Object.values(memberSections);
    return [memberSectionsValues, memberSectionsValues.length, hasDeletedTransactionInData(data)];
}

/** Builds Search list sections grouped by violation type; call only via `getSections()`. */
function getViolationSections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    translate: LocalizedTranslate,
): [TransactionViolationGroupListItemType[], number, boolean] {
    const violationSections: TransactionViolationGroupListItemType[] = [];

    for (const key in data) {
        if (!isGroupEntry(key)) {
            continue;
        }
        const violationGroup = data[key];
        if ('violation' in violationGroup) {
            violationSections.push({
                groupedBy: CONST.SEARCH.GROUP_BY.VIOLATION,
                transactions: [],
                transactionsQueryJSON: getGroupTransactionsQueryJSON(queryJSON, CONST.SEARCH.GROUP_BY.VIOLATION, violationGroup),
                ...violationGroup,
                formattedViolation: getViolationDisplayName(violationGroup.violation, translate),
                keyForList: key,
            });
        }
    }

    return [violationSections, violationSections.length, hasDeletedTransactionInData(data)];
}

/** Builds Search list sections grouped by workflow stage; call only via `getSections()`. */
function getWorkflowStageSections(data: OnyxTypes.SearchResults['data'], translate: LocalizedTranslate): [TransactionWorkflowStageGroupListItemType[], number, boolean] {
    const workflowStageSections: TransactionWorkflowStageGroupListItemType[] = [];

    for (const key in data) {
        if (!isGroupEntry(key)) {
            continue;
        }
        const workflowStageGroup = data[key];
        if ('workflowStage' in workflowStageGroup) {
            workflowStageSections.push({
                groupedBy: CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE,
                transactions: [],
                ...workflowStageGroup,
                formattedWorkflowStage: translate(`search.workflowStages.${workflowStageGroup.workflowStage}`),
                keyForList: key,
            });
        }
    }

    return [workflowStageSections, workflowStageSections.length, hasDeletedTransactionInData(data)];
}

/** Merges the AI agents' groups into one, weighting each agent's average time by its report count */
function mergeHandledByAgentGroups(agentGroups: SearchHandledByGroup[], totalReportCount: number): SearchHandledByGroup {
    let count = 0;
    let total = 0;
    let durationSum = 0;
    let timedCount = 0;
    for (const agentGroup of agentGroups) {
        count += agentGroup.count;
        total += agentGroup.total;
        if (agentGroup.averageDuration !== null) {
            durationSum += agentGroup.averageDuration * agentGroup.count;
            timedCount += agentGroup.count;
        }
    }
    return {
        handledBy: CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT,
        count,
        total,
        currency: agentGroups.at(0)?.currency ?? '',
        // Each agent's share arrives rounded, so adding them up can be off by a tenth of a point
        percentOfTotal: totalReportCount > 0 ? (count / totalReportCount) * 100 : 0,
        averageDuration: timedCount > 0 ? durationSum / timedCount : null,
    };
}

/** Builds Insights sections grouped by who finished a workflow stage; call only via `getSections()`. */
function getHandledBySections(data: OnyxTypes.SearchResults['data'], translate: LocalizedTranslate): [TransactionHandledByGroupListItemType[], number, boolean] {
    const handledBySections: TransactionHandledByGroupListItemType[] = [];
    const agentGroups: SearchHandledByGroup[] = [];
    let totalReportCount = 0;

    for (const key in data) {
        if (!isGroupEntry(key)) {
            continue;
        }
        const handledByGroup = data[key];
        if (!('handledBy' in handledByGroup)) {
            continue;
        }
        totalReportCount += handledByGroup.count;
        if (handledByGroup.handledBy === CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT) {
            agentGroups.push(handledByGroup);
            continue;
        }
        handledBySections.push({
            groupedBy: CONST.SEARCH.GROUP_BY.HANDLED_BY,
            transactions: [],
            ...handledByGroup,
            formattedHandledBy: translate(`insightsPage.handledBy.source.${handledByGroup.handledBy}`),
            keyForList: key,
        });
    }

    if (agentGroups.length > 0) {
        handledBySections.push({
            groupedBy: CONST.SEARCH.GROUP_BY.HANDLED_BY,
            transactions: [],
            ...mergeHandledByAgentGroups(agentGroups, totalReportCount),
            formattedHandledBy: translate(`insightsPage.handledBy.source.${CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT}`),
            keyForList: `${CONST.SEARCH.GROUP_PREFIX}${CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT}`,
        });
    }

    return [handledBySections, handledBySections.length, hasDeletedTransactionInData(data)];
}

function formattedCardNameWithDotAndLastFour(formattedCardName: string, lastFour: string): string {
    return `${formattedCardName} ${CONST.DOT_SEPARATOR} ${lastFour}`;
}

function getSearchFeedLabelWithLiveNickname(
    label: SearchTransaction['feedLabel'],
    bank: string | undefined,
    cardFeeds: OnyxCollection<OnyxTypes.CardFeeds> | undefined,
): SearchTransaction['feedLabel'] {
    if (!bank || (label?.type !== 'default' && label?.type !== 'literal') || !label.ownerAccountID) {
        return label;
    }

    const nicknames: Readonly<Record<string, string | undefined>> | undefined =
        cardFeeds?.[`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${label.ownerAccountID}`]?.settings?.companyCardNicknames;
    const nickname = nicknames?.[bank.toLowerCase()] || nicknames?.[bank];
    // Even when the nickname matches the default name, it should render without the "cards" suffix.
    return typeof nickname === 'string' && nickname && (label.type === 'default' || nickname !== label.name) ? {...label, type: 'literal', name: nickname} : label;
}

/**
 * Search sends "Expensify Card" as the group's card name when an Expensify Card has no title, so that value is not a title.
 */
function getSearchExpensifyCardTitle(searchCardName?: string): string | undefined {
    return searchCardName && searchCardName !== CONST.EXPENSIFY_CARD.BANK ? searchCardName : undefined;
}

/**
 * @private
 * Organizes data into List Sections grouped by card for display, for the TransactionGroupListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getCardSections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    translate: LocalizedTranslate,
    cardFeeds?: OnyxCollection<OnyxTypes.CardFeeds>,
    customCardNames?: Record<number, string>,
    cardList?: OnyxEntry<OnyxTypes.CardList>,
    nonPersonalAndWorkspaceCardList?: OnyxEntry<OnyxTypes.CardList>,
): [TransactionCardGroupListItemType[], number, boolean] {
    const cardSections: Record<string, TransactionCardGroupListItemType> = {};
    const cardDescriptionByCardID = new Map<number, string>();

    for (const key in data) {
        if (isGroupEntry(key)) {
            const cardGroup = data[key];
            if (!('cardID' in cardGroup) || !cardGroup.cardID) {
                continue;
            }
            const personalDetails = data.personalDetailsList?.[cardGroup.accountID] ?? emptyPersonalDetails;
            const transactionsQueryJSON = getGroupTransactionsQueryJSON(queryJSON, CONST.SEARCH.GROUP_BY.CARD, cardGroup);

            const card = cardList?.[cardGroup.cardID];
            // Travel cards are skipped because Search sends a fixed label for them instead of a title.
            let expensifyCardTitle: string | undefined;
            if (cardGroup.bank === CONST.EXPENSIFY_CARD.BANK && !isTravelCardTransaction(cardGroup.feedCountry, card)) {
                expensifyCardTitle = card?.nameValuePairs?.cardTitle ?? getSearchExpensifyCardTitle(cardGroup.cardName);
            }
            let formattedCardName = customCardNames?.[cardGroup.cardID] ?? expensifyCardTitle;
            if (formattedCardName === undefined) {
                const cached = cardDescriptionByCardID.get(cardGroup.cardID);
                if (cached !== undefined) {
                    formattedCardName = cached;
                } else {
                    formattedCardName = getCardDescriptionForSearchTable(
                        {
                            bank: cardGroup.bank,
                            cardName: cardGroup.cardName,
                            lastFourPAN: cardGroup.lastFourPAN,
                        },
                        translate,
                        personalDetails?.displayName,
                    );
                    cardDescriptionByCardID.set(cardGroup.cardID, formattedCardName);
                }
            } else if (cardGroup.lastFourPAN) {
                formattedCardName = formattedCardNameWithDotAndLastFour(formattedCardName, cardGroup.lastFourPAN);
            }

            let formattedFeedName: string;
            if (cardGroup.feedLabel !== undefined) {
                formattedFeedName = formatSearchFeedLabel(translate, getSearchFeedLabelWithLiveNickname(cardGroup.feedLabel, cardGroup.bank, cardFeeds));
            } else {
                const companyCardNicknames: Readonly<Record<string, string | undefined>> | undefined = card?.fundID
                    ? cardFeeds?.[`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${card.fundID}`]?.settings?.companyCardNicknames
                    : undefined;
                // Older snapshots need the non-personal card list because workspace cards can also lack a fundID.
                const isPersonal = !!card && isPersonalCard(card) && !nonPersonalAndWorkspaceCardList?.[cardGroup.cardID];
                formattedFeedName = isPersonal
                    ? translate('cardTransactions.personalCard')
                    : getFeedNameForDisplay(translate, cardGroup.bank, cardFeeds, companyCardNicknames?.[cardGroup.bank], true, cardGroup.feedCountry);
            }
            cardSections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.CARD,
                transactions: [],
                transactionsQueryJSON,
                ...personalDetails,
                ...cardGroup,
                formattedCardName,
                formattedFeedName,
                keyForList: key,
            };
        }
    }

    const cardSectionsValues = Object.values(cardSections);
    return [cardSectionsValues, cardSectionsValues.length, hasDeletedTransactionInData(data)];
}

// Cash back is not a settlement state, so it ranks past all of them instead of taking a slot between them.
const CASH_BACK_STATUS_SORT_RANK = Number.MAX_SAFE_INTEGER;

/**
 * @private
 * Organizes data into List Sections grouped by card for display, for the TransactionWithdrawalIDGroupListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getWithdrawalIDSections(data: OnyxTypes.SearchResults['data'], queryJSON: SearchQueryJSON | undefined): [TransactionWithdrawalIDGroupListItemType[], number, boolean] {
    const {shouldShowYearWithdrawn} = shouldShowYear(data);
    const withdrawalIDSections: Record<string, TransactionWithdrawalIDGroupListItemType> = {};

    for (const key in data) {
        if (isGroupEntry(key)) {
            const withdrawalIDGroup = data[key];
            if (!('accountNumber' in withdrawalIDGroup) || !withdrawalIDGroup.accountNumber) {
                continue;
            }
            const transactionsQueryJSON = getGroupTransactionsQueryJSON(queryJSON, CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID, withdrawalIDGroup);

            withdrawalIDSections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                transactions: [],
                transactionsQueryJSON,
                ...withdrawalIDGroup,
                shouldShowYearWithdrawn,
                formattedWithdrawalID: String(withdrawalIDGroup.entryID),
                settlementStatusRank: withdrawalIDGroup.isCashBack ? CASH_BACK_STATUS_SORT_RANK : withdrawalIDGroup.state,
                keyForList: key,
            };
        }
    }

    const withdrawalIDSectionsValues = Object.values(withdrawalIDSections);
    return [withdrawalIDSectionsValues, withdrawalIDSectionsValues.length, hasDeletedTransactionInData(data)];
}

/**
 * @private
 * Organizes data into List Sections grouped by category for display, for the TransactionGroupListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getCategorySections(data: OnyxTypes.SearchResults['data'], queryJSON: SearchQueryJSON | undefined): [TransactionCategoryGroupListItemType[], number, boolean] {
    const categorySections: Record<string, TransactionCategoryGroupListItemType> = {};

    for (const key in data) {
        if (isGroupEntry(key)) {
            const categoryGroup = data[key];
            if (!('category' in categoryGroup)) {
                continue;
            }

            const transactionsQueryJSON = getGroupTransactionsQueryJSON(queryJSON, CONST.SEARCH.GROUP_BY.CATEGORY, categoryGroup);

            // Format the category name - decode HTML entities for display, keep empty/none values as-is
            const rawCategory = categoryGroup.category;
            const formattedCategory = !rawCategory || rawCategory === CONST.SEARCH.CATEGORY_EMPTY_VALUE ? rawCategory : getDecodedCategoryName(rawCategory);

            categorySections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
                transactions: [],
                transactionsQueryJSON,
                ...categoryGroup,
                formattedCategory,
                keyForList: key,
            };
        }
    }

    const categorySectionsValues = Object.values(categorySections);
    return [categorySectionsValues, categorySectionsValues.length, hasDeletedTransactionInData(data)];
}

/**
 * @private
 * Organizes data into List Sections grouped by merchant for display, for the TransactionGroupListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getMerchantSections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    translate: LocalizedTranslate,
): [TransactionMerchantGroupListItemType[], number, boolean] {
    const merchantSections: Record<string, TransactionMerchantGroupListItemType> = {};

    for (const key in data) {
        if (isGroupEntry(key)) {
            const merchantGroup = data[key];
            if (!('merchant' in merchantGroup)) {
                continue;
            }

            const transactionsQueryJSON = getGroupTransactionsQueryJSON(queryJSON, CONST.SEARCH.GROUP_BY.MERCHANT, merchantGroup);

            // Format the merchant name - use translated "No merchant" for empty values so it sorts alphabetically
            // Handle all known empty merchant values:
            // - Empty string or falsy
            // - MERCHANT_EMPTY_VALUE ('none') - used in search queries
            // - DEFAULT_MERCHANT ('Expense') - system default for expenses without merchant
            // - PARTIAL_TRANSACTION_MERCHANT ('(none)') - used for partial/incomplete transactions
            // - UNKNOWN_MERCHANT ('Unknown Merchant') - used when merchant cannot be determined
            const rawMerchant = merchantGroup.merchant;
            const isEmptyMerchant =
                !rawMerchant || rawMerchant === CONST.SEARCH.MERCHANT_EMPTY_VALUE || rawMerchant === CONST.TRANSACTION.UNKNOWN_MERCHANT || isInvalidMerchantValue(rawMerchant);
            const formattedMerchant = isEmptyMerchant ? translate('search.noMerchant') : rawMerchant;

            merchantSections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT,
                transactions: [],
                transactionsQueryJSON,
                ...merchantGroup,
                formattedMerchant,
                keyForList: key,
            };
        }
    }

    const merchantSectionsValues = Object.values(merchantSections);
    return [merchantSectionsValues, merchantSectionsValues.length, hasDeletedTransactionInData(data)];
}

/** Returns a tag group's label, naming the parents of a dependent tag and using "No tag" for an empty tag with no level so it sorts alphabetically. */
function getTagGroupLabel({tag, tagLevel, parentTagPath}: Pick<SearchTagGroup, 'tag' | 'tagLevel' | 'parentTagPath'>, translate: LocalizedTranslate): string {
    if (tagLevel !== undefined) {
        const parentLabel = formatTagParentPath(parentTagPath);
        return `${Str.htmlDecode(tag)}${parentLabel ? ` (${parentLabel})` : ''}`;
    }
    const isEmptyTag = isEmptyTagGroupValue(tag) || tag === CONST.SEARCH.TAG_EMPTY_VALUE;
    return isEmptyTag ? translate('search.noTag') : getCommaSeparatedTagNameWithSanitizedColons(tag);
}

/**
 * @private
 * Organizes data into List Sections grouped by tag for display, for the TransactionGroupListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getTagSections(data: OnyxTypes.SearchResults['data'], queryJSON: SearchQueryJSON | undefined, translate: LocalizedTranslate): [TransactionTagGroupListItemType[], number, boolean] {
    const tagSections: Record<string, TransactionTagGroupListItemType> = {};

    for (const key in data) {
        if (isGroupEntry(key)) {
            const tagGroup = data[key];
            if (!('tag' in tagGroup)) {
                continue;
            }

            const transactionsQueryJSON = getGroupTransactionsQueryJSON(queryJSON, CONST.SEARCH.GROUP_BY.TAG, tagGroup);

            tagSections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.TAG,
                transactions: [],
                transactionsQueryJSON,
                ...tagGroup,
                formattedTag: getTagGroupLabel(tagGroup, translate),
                ...(tagGroup.tagLevel !== undefined && {formattedTagName: Str.htmlDecode(tagGroup.tag)}),
                keyForList: key,
            };
        }
    }

    const tagSectionsValues = Object.values(tagSections);
    return [tagSectionsValues, tagSectionsValues.length, hasDeletedTransactionInData(data)];
}

/** Whether the month or quarter groups fall in more than one year */
function doGroupsSpanMultipleYears(data: OnyxTypes.SearchResults['data']): boolean {
    const years = Object.keys(data)
        .filter(isGroupEntry)
        .map((key) => {
            const group = data[key];
            return 'year' in group ? group.year : undefined;
        })
        .filter((year) => year !== undefined);
    return new Set(years).size > 1;
}

/**
 * Organizes data into list sections grouped by day.
 */
function getDaySections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
): [TransactionDayGroupListItemType[], number, boolean] {
    const daySections: Record<string, TransactionDayGroupListItemType> = {};
    const days: Record<string, {dayGroup: SearchDayGroup; date: Date; dateRange: SearchDateRange}> = {};
    for (const key in data) {
        if (!isGroupEntry(key)) {
            continue;
        }

        const dayGroup = data[key];
        if (!('day' in dayGroup) || typeof dayGroup.day !== 'string') {
            continue;
        }

        // The day is also the label, so a group without one has nothing to show
        const dateRange = getDayGroupDateRange(dayGroup);
        if (!dateRange) {
            continue;
        }

        days[key] = {dayGroup, dateRange, date: parse(dayGroup.day, CONST.DATE.FNS_FORMAT_STRING, new Date())};
    }

    const shouldShowShortLabelYear = new Set(Object.values(days).map(({date}) => getYear(date))).size > 1;
    const currentYear = new Date().getFullYear();
    for (const [key, {dayGroup, date, dateRange}] of Object.entries(days)) {
        daySections[key] = {
            groupedBy: CONST.SEARCH.GROUP_BY.DAY,
            transactions: [],
            transactionsQueryJSON: getDateGroupTransactionsQueryJSON(queryJSON, dateRange),
            ...dayGroup,
            formattedDay: DateUtils.formatToLongDate(date, dateFnsLocale),
            shortFormattedDay: DateUtils.getShortFormattedDayForSearch(date, dateFnsLocale, shouldShowShortLabelYear),
            lineChartFormattedDay: DateUtils.getShortFormattedDayForSearch(date, dateFnsLocale, getYear(date) !== currentYear),
            keyForList: key,
        };
    }

    const daySectionsValues = Object.values(daySections);
    return [daySectionsValues, daySectionsValues.length, hasDeletedTransactionInData(data)];
}

/**
 * @private
 * Organizes data into List Sections grouped by month for display, for the TransactionGroupListItemType of Search Results.
 *
 * Do not use directly, use only via `getSections()` facade.
 */
function getMonthSections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
): [TransactionMonthGroupListItemType[], number, boolean] {
    const monthSections: Record<string, TransactionMonthGroupListItemType> = {};
    const shouldShowShortLabelYear = doGroupsSpanMultipleYears(data);
    for (const key in data) {
        if (isGroupEntry(key)) {
            const monthGroup = data[key];
            if (!('year' in monthGroup) || !('month' in monthGroup)) {
                continue;
            }

            // A month outside 1-12 would get a rolled-over label, like "January 2027" for month 13, on a group that opens nothing
            const dateRange = getMonthGroupDateRange(monthGroup);
            if (!dateRange) {
                continue;
            }
            const transactionsQueryJSON = getDateGroupTransactionsQueryJSON(queryJSON, dateRange);

            monthSections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.MONTH,
                transactions: [],
                transactionsQueryJSON,
                keyForList: key,
                ...monthGroup,
                formattedMonth: DateUtils.getFormattedMonthForSearch(monthGroup.year, monthGroup.month, dateFnsLocale),
                shortFormattedMonth: DateUtils.getShortFormattedMonthForSearch(monthGroup.year, monthGroup.month, dateFnsLocale, shouldShowShortLabelYear),
                sortKey: monthGroup.year * 100 + monthGroup.month,
            };
        }
    }

    const monthSectionsValues = Object.values(monthSections);
    return [monthSectionsValues, monthSectionsValues.length, hasDeletedTransactionInData(data)];
}

/**
 * Returns sections for week-grouped search results.
 * Do not use directly, use only via `getSections()` facade.
 *
 * Unlike the other builders it can't skip the group queries by leaving out `queryJSON`, since the labels need its date filter.
 */
function getWeekSections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
    shouldBuildGroupQueries: boolean,
): [TransactionWeekGroupListItemType[], number, boolean] {
    const weekSections: Record<string, TransactionWeekGroupListItemType> = {};
    const weeks: Record<string, {weekGroup: SearchWeekGroup; weekStart: Date; weekEnd: Date; dateRange: SearchDateRange}> = {};
    const dateFilterKey = queryJSON && getSearchTimeGroupingDateKey(queryJSON);
    const dateFilters = queryJSON?.flatFilters.filter((filter) => filter.key === dateFilterKey);
    for (const key in data) {
        if (isGroupEntry(key)) {
            const weekGroup = data[key];
            if (!('week' in weekGroup)) {
                continue;
            }
            // The week's dates are also its label, so a group without a week has nothing to show
            if (!weekGroup.week) {
                continue;
            }
            const rawStart = parse(weekGroup.week, CONST.DATE.FNS_FORMAT_STRING, new Date());
            const rawEnd = addDays(rawStart, 6);
            const rawRange = {start: weekGroup.week, end: format(rawEnd, CONST.DATE.FNS_FORMAT_STRING)};
            const dateRange = adjustTimeRangeToDateFilters(rawRange, dateFilters);

            // Parsing dates is slow on low-end phones, and only the weeks at the edges of the date filter are trimmed, so the others reuse the dates above
            weeks[key] = {
                weekGroup,
                weekStart: dateRange.start === rawRange.start ? rawStart : parse(dateRange.start, CONST.DATE.FNS_FORMAT_STRING, new Date()),
                weekEnd: dateRange.end === rawRange.end ? rawEnd : parse(dateRange.end, CONST.DATE.FNS_FORMAT_STRING, new Date()),
                dateRange,
            };
        }
    }

    // Years come from the week as trimmed to the date filter, so a filter starting Jan 1 doesn't count the days before it
    const shouldShowShortLabelYear = new Set(Object.values(weeks).flatMap(({weekStart, weekEnd}) => [getYear(weekStart), getYear(weekEnd)])).size > 1;
    const currentYear = new Date().getFullYear();
    for (const [key, {weekGroup, weekStart, weekEnd, dateRange}] of Object.entries(weeks)) {
        const formattedWeek = DateUtils.getFormattedDateRangeForSearch(weekStart, weekEnd, dateFnsLocale);
        const shortFormattedWeek = DateUtils.getShortFormattedDateRangeForSearch(weekStart, weekEnd, dateFnsLocale, shouldShowShortLabelYear);

        weekSections[key] = {
            groupedBy: CONST.SEARCH.GROUP_BY.WEEK,
            transactions: [],
            transactionsQueryJSON: shouldBuildGroupQueries ? getDateGroupTransactionsQueryJSON(queryJSON, dateRange) : undefined,
            ...weekGroup,
            formattedWeek,
            shortFormattedWeek,
            lineChartFormattedWeek: DateUtils.getShortFormattedDayForSearch(weekStart, dateFnsLocale, getYear(weekStart) !== currentYear),
            keyForList: key,
        };
    }

    const weekSectionsValues = Object.values(weekSections);
    return [weekSectionsValues, weekSectionsValues.length, hasDeletedTransactionInData(data)];
}

/**
 * Returns sections for year-grouped search results.
 * Do not use directly, use only via `getSections()` facade.
 */
function getYearSections(data: OnyxTypes.SearchResults['data'], queryJSON: SearchQueryJSON | undefined): [TransactionYearGroupListItemType[], number, boolean] {
    const yearSections: Record<string, TransactionYearGroupListItemType> = {};
    for (const key in data) {
        if (isGroupEntry(key)) {
            const yearGroup = data[key];
            if (!('year' in yearGroup) || typeof yearGroup.year !== 'number') {
                continue;
            }
            // The year is also the label, so a group whose year isn't a whole number has nothing to show
            const dateRange = getYearGroupDateRange(yearGroup);
            if (!dateRange) {
                continue;
            }
            const transactionsQueryJSON = getDateGroupTransactionsQueryJSON(queryJSON, dateRange);
            const formattedYear = String(yearGroup.year);

            yearSections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.YEAR,
                transactions: [],
                transactionsQueryJSON,
                ...yearGroup,
                formattedYear,
                sortKey: yearGroup.year,
                keyForList: key,
            };
        }
    }

    const yearSectionsValues = Object.values(yearSections);
    return [yearSectionsValues, yearSectionsValues.length, hasDeletedTransactionInData(data)];
}

function getQuarterSections(
    data: OnyxTypes.SearchResults['data'],
    queryJSON: SearchQueryJSON | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
): [TransactionQuarterGroupListItemType[], number, boolean] {
    const quarterSections: Record<string, TransactionQuarterGroupListItemType> = {};
    const shouldShowShortLabelYear = doGroupsSpanMultipleYears(data);
    for (const key in data) {
        if (isGroupEntry(key)) {
            const quarterGroup = data[key];
            if (!('year' in quarterGroup) || typeof quarterGroup.year !== 'number' || !('quarter' in quarterGroup) || typeof quarterGroup.quarter !== 'number') {
                continue;
            }
            // A quarter outside 1-4 would get a rolled-over label on a group that opens nothing
            const dateRange = getQuarterGroupDateRange(quarterGroup);
            if (!dateRange) {
                continue;
            }
            const transactionsQueryJSON = getDateGroupTransactionsQueryJSON(queryJSON, dateRange);
            const formattedQuarter = DateUtils.getFormattedQuarterForSearch(quarterGroup.year, quarterGroup.quarter, dateFnsLocale);
            const shortFormattedQuarter = DateUtils.getShortFormattedQuarterForSearch(quarterGroup.year, quarterGroup.quarter, dateFnsLocale, shouldShowShortLabelYear);

            quarterSections[key] = {
                groupedBy: CONST.SEARCH.GROUP_BY.QUARTER,
                transactions: [],
                transactionsQueryJSON,
                ...quarterGroup,
                formattedQuarter,
                shortFormattedQuarter,
                sortKey: quarterGroup.year * 10 + quarterGroup.quarter, // Sort by year*10 + quarter (e.g., 20241, 20242, etc.)
                keyForList: key,
            };
        }
    }

    const quarterSectionsValues = Object.values(quarterSections);
    return [quarterSectionsValues, quarterSectionsValues.length, hasDeletedTransactionInData(data)];
}

/**
 * Chat search returns the actions of every report the user can access, including bills and the vendor invoices linked
 * to them. Bills stay out of Search for every user until Search supports paying bills. The bill receiver must not see
 * the linked invoice either. So this removes the actions on those reports and the previews that link to them.
 *
 * The linked invoice is often only in the search snapshot, so the snapshot's isHiddenForBillReceiver flag decides here.
 * shouldReportActionBeVisible reads only Onyx reports and can't see that flag.
 */
function omitBillPayReportActionRows(rows: ReportActionListItemType[], data: OnyxTypes.SearchResults['data']): ReportActionListItemType[] {
    const isOmitted = (reportID: string | undefined) => {
        if (!reportID) {
            return false;
        }

        const report = data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        return report?.reportID === reportID && (isBillReport(report) || !!report.isHiddenForBillReceiver);
    };

    return rows.filter((row) => !isOmitted(row.reportID) && !isOmitted(getIOUReportIDFromReportActionPreview(row)));
}

/**
 * Organizes data into appropriate list sections for display based on the type of search results.
 */
function getSections({
    type,
    dateFnsLocale,
    data,
    currentAccountID,
    currentUserEmail,
    translate,
    formatPhoneNumber,
    bankAccountList,
    approvalRulesByPolicyID,
    groupBy,
    reportActions,
    currentSearch = CONST.SEARCH.SEARCH_KEYS.EXPENSES,
    reportNameValuePairs,
    queryJSON,
    isActionLoadingSet,
    isOffline,
    cardFeeds,
    cardList,
    nonPersonalAndWorkspaceCardList,
    customCardNames,
    visibleReportActionsData,
    conciergeReportID,
    onyxPersonalDetailsList,
    isAttendeesEnabledForMovingPolicy,
    convertToDisplayString,
    optimisticTransactionID,
    reportAttributes,
    shouldReturnTripRooms = false,
    shouldBuildGroupQueries = true,
    isBillPayBetaEnabled = false,
    accountIDToName,
}: GetSectionsParams): GetSectionsResult {
    if (type === CONST.SEARCH.DATA_TYPES.CHAT) {
        // The count keeps the omitted bill pay actions, because paging compares it with the server offset, which counts them.
        const [reportActionRows, reportActionCount] = getReportActionsSections(data, reportAttributes, currentAccountID, visibleReportActionsData);
        return [omitBillPayReportActionRows(reportActionRows, data), reportActionCount, false];
    }
    if (type === CONST.SEARCH.DATA_TYPES.TASK) {
        return [...getTaskSections(data, formatPhoneNumber, translate, conciergeReportID, reportNameValuePairs, reportAttributes, queryJSON, accountIDToName), false];
    }
    if (type === CONST.SEARCH.DATA_TYPES.TRIP && shouldReturnTripRooms) {
        return [...getTripSections(data, formatPhoneNumber, translate, currentAccountID), false];
    }

    if (isReportSearchType(type)) {
        return getReportSections({
            data,
            currentSearch,
            currentAccountID,
            currentUserEmail,
            translate,
            isOffline,
            formatPhoneNumber,
            isActionLoadingSet,
            bankAccountList,
            approvalRulesByPolicyID,
            conciergeReportID,
            reportActions,
            queryJSON,
            onyxPersonalDetailsList,
            convertToDisplayString,
            accountIDToName,
            isBillPayBetaEnabled,
        });
    }

    if (groupBy) {
        // The builders below only read the query to build each group's own, so leaving it out skips that work
        const groupQueryJSON = shouldBuildGroupQueries ? queryJSON : undefined;
        // Disabling the default-case lint rule here is actually safer as this forces us to make the switch cases exhaustive
        // eslint-disable-next-line default-case
        switch (groupBy) {
            case CONST.SEARCH.GROUP_BY.FROM:
                return getMemberSections(data, groupQueryJSON, formatPhoneNumber, translate, onyxPersonalDetailsList);
            case CONST.SEARCH.GROUP_BY.CARD:
                return getCardSections(data, groupQueryJSON, translate, cardFeeds, customCardNames, cardList, nonPersonalAndWorkspaceCardList);
            case CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID:
                return getWithdrawalIDSections(data, groupQueryJSON);
            case CONST.SEARCH.GROUP_BY.CATEGORY:
                return getCategorySections(data, groupQueryJSON);
            case CONST.SEARCH.GROUP_BY.MERCHANT:
                return getMerchantSections(data, groupQueryJSON, translate);
            case CONST.SEARCH.GROUP_BY.TAG:
                return getTagSections(data, groupQueryJSON, translate);
            case CONST.SEARCH.GROUP_BY.DAY:
                return getDaySections(data, groupQueryJSON, dateFnsLocale);
            case CONST.SEARCH.GROUP_BY.MONTH:
                return getMonthSections(data, groupQueryJSON, dateFnsLocale);
            case CONST.SEARCH.GROUP_BY.WEEK:
                return getWeekSections(data, queryJSON, dateFnsLocale, shouldBuildGroupQueries);
            case CONST.SEARCH.GROUP_BY.YEAR:
                return getYearSections(data, groupQueryJSON);
            case CONST.SEARCH.GROUP_BY.QUARTER:
                return getQuarterSections(data, groupQueryJSON, dateFnsLocale);
            case CONST.SEARCH.GROUP_BY.APPROVER:
                return getMemberSections(data, groupQueryJSON, formatPhoneNumber, translate, onyxPersonalDetailsList, CONST.SEARCH.GROUP_BY.APPROVER);
            case CONST.SEARCH.GROUP_BY.VIOLATION:
                return getViolationSections(data, groupQueryJSON, translate);
            case CONST.SEARCH.GROUP_BY.PAID_BY:
                return getMemberSections(data, groupQueryJSON, formatPhoneNumber, translate, onyxPersonalDetailsList, CONST.SEARCH.GROUP_BY.PAID_BY);
            case CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE:
                return getWorkflowStageSections(data, translate);
            case CONST.SEARCH.GROUP_BY.HANDLED_BY:
                return getHandledBySections(data, translate);
        }
    }

    return getTransactionsSections({
        data,
        currentSearch,
        currentAccountID,
        currentUserEmail,
        formatPhoneNumber,
        translate,
        isActionLoadingSet,
        bankAccountList,
        approvalRulesByPolicyID,
        reportActions,
        queryJSON,
        isAttendeesEnabledForMovingPolicy,
        optimisticTransactionID,
        cardList,
        cardFeeds,
        onyxPersonalDetailsList,
    });
}

type GroupBySortFunction = (data: SearchListItem[], localeCompare: LocaleContextProps['localeCompare'], sortBy?: SearchSortBy, sortOrder?: SortOrder) => void;

type GroupRow<G extends SearchGroupBy> = Extract<GroupedItem, {groupedBy: G}>;

function createGroupSortFunction<G extends SearchGroupBy>(
    groupedBy: G,
    columnMapping: ColumnSortMapping<GroupRow<G>>,
    defaultComparator: (a: GroupRow<G>, b: GroupRow<G>, localeCompare: LocaleContextProps['localeCompare']) => number,
): GroupBySortFunction {
    // The isTransaction...GroupListItemType guards use this check too: a row built for this grouping carries its groupedBy
    const isGroupRow = (item: ListItem): item is GroupRow<G> => isTransactionGroupListItemType(item) && 'groupedBy' in item && item.groupedBy === groupedBy;
    return (data, localeCompare, sortBy, sortOrder) => {
        if (!data.every(isGroupRow)) {
            return;
        }
        getSortedData(data, localeCompare, columnMapping, (a, b) => defaultComparator(a, b, localeCompare), sortBy, sortOrder);
    };
}

const groupBySortFunction: Record<SearchGroupBy, GroupBySortFunction> = {
    [CONST.SEARCH.GROUP_BY.FROM]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.FROM, transactionMemberGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedFrom ?? '', b.formattedFrom ?? ''),
    ),
    [CONST.SEARCH.GROUP_BY.CARD]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.CARD, transactionCardGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedCardName ?? '', b.formattedCardName ?? ''),
    ),
    [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID, transactionWithdrawalIDGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.debitPosted, b.debitPosted),
    ),
    [CONST.SEARCH.GROUP_BY.CATEGORY]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.CATEGORY, transactionCategoryGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedCategory ?? '', b.formattedCategory ?? ''),
    ),
    [CONST.SEARCH.GROUP_BY.MERCHANT]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.MERCHANT, transactionMerchantGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedMerchant ?? '', b.formattedMerchant ?? ''),
    ),
    [CONST.SEARCH.GROUP_BY.TAG]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.TAG, transactionTagGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedTag ?? '', b.formattedTag ?? ''),
    ),
    [CONST.SEARCH.GROUP_BY.DAY]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.DAY, transactionDayGroupColumnNamesToSortingProperty, (a, b, lc) => lc(a.day, b.day)),
    [CONST.SEARCH.GROUP_BY.MONTH]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.MONTH, transactionMonthGroupColumnNamesToSortingProperty, (a, b) => a.sortKey - b.sortKey),
    [CONST.SEARCH.GROUP_BY.WEEK]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.WEEK, transactionWeekGroupColumnNamesToSortingProperty, (a, b, lc) => lc(a.week, b.week)),
    [CONST.SEARCH.GROUP_BY.YEAR]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.YEAR, transactionYearGroupColumnNamesToSortingProperty, (a, b) => a.year - b.year),
    [CONST.SEARCH.GROUP_BY.QUARTER]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.QUARTER, transactionQuarterGroupColumnNamesToSortingProperty, (a, b) => a.sortKey - b.sortKey),
    [CONST.SEARCH.GROUP_BY.APPROVER]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.APPROVER, transactionApproverGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedApprover ?? '', b.formattedApprover ?? ''),
    ),
    [CONST.SEARCH.GROUP_BY.VIOLATION]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.VIOLATION, transactionViolationGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedViolation, b.formattedViolation),
    ),
    [CONST.SEARCH.GROUP_BY.PAID_BY]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.PAID_BY, transactionPaidByGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedPaidBy ?? '', b.formattedPaidBy ?? ''),
    ),
    [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE, transactionWorkflowStageGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedWorkflowStage, b.formattedWorkflowStage),
    ),
    [CONST.SEARCH.GROUP_BY.HANDLED_BY]: createGroupSortFunction(CONST.SEARCH.GROUP_BY.HANDLED_BY, transactionHandledByGroupColumnNamesToSortingProperty, (a, b, lc) =>
        lc(a.formattedHandledBy, b.formattedHandledBy),
    ),
};

/**
 * Sorts sections of data based on a specified column and sort order for displaying sorted results.
 */
function getSortedSections(
    type: SearchDataTypes,
    data: ListItemDataType<typeof type, typeof groupBy>,
    localeCompare: LocaleContextProps['localeCompare'],
    translate: LocaleContextProps['translate'],
    sortBy?: SearchSortBy,
    sortOrder?: SortOrder,
    groupBy?: SearchGroupBy,
    options?: SortSectionsOptions,
) {
    if (type === CONST.SEARCH.DATA_TYPES.CHAT) {
        return data.every(isReportActionListItemType) ? getSortedReportActionData(data, localeCompare) : data;
    }
    if (type === CONST.SEARCH.DATA_TYPES.TASK) {
        return getSortedTaskData(data, localeCompare, sortBy, sortOrder);
    }
    if (isReportSearchType(type)) {
        return data.every(isTransactionReportGroupListItemType) ? getSortedReportData(data, localeCompare, translate, sortBy, sortOrder) : data;
    }
    if (type === CONST.SEARCH.DATA_TYPES.TRIP && options?.shouldReturnTripRooms) {
        return getSortedTripData(data, localeCompare, sortBy, sortOrder);
    }

    if (groupBy) {
        // The expense-creation overlay sorts its flat expense rows with the search's grouping. They share only the From and
        // Merchant fields with the group rows, so the member and merchant sorts on those fields, or with no sort column, are
        // the only group sorts that order them. The grouping and column are checked first, so other sorts never scan the rows.
        const isFromSort =
            groupBy === CONST.SEARCH.GROUP_BY.FROM && (!sortBy || !sortOrder || sortBy === CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM || sortBy === CONST.SEARCH.TABLE_COLUMNS.FROM);
        const isMerchantSort =
            groupBy === CONST.SEARCH.GROUP_BY.MERCHANT && (!sortBy || !sortOrder || sortBy === CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT || sortBy === CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
        if ((isFromSort || isMerchantSort) && data.every(isTransactionListItemType)) {
            const flatSortingProperty = isFromSort ? 'formattedFrom' : 'formattedMerchant';
            if (!sortBy || !sortOrder) {
                return data.sort((a, b) => localeCompare(a[flatSortingProperty], b[flatSortingProperty]));
            }
            return data.sort((a, b) => compareValues(a[flatSortingProperty], b[flatSortingProperty], sortOrder, flatSortingProperty, localeCompare));
        }

        const sortFunction = groupBySortFunction[groupBy];
        if (sortFunction) {
            // The group sorters sort the rows in place; they skip rows that were not built for their grouping
            sortFunction(data, localeCompare, sortBy, sortOrder);
            return data;
        }
    }

    // Nothing gets sorted without a column and an order, so the rows are only checked when they will be sorted
    if (!sortBy || !sortOrder) {
        return data;
    }
    return data.every(isTransactionListItemType) ? getSortedTransactionData(data, localeCompare, translate, sortBy, sortOrder, options) : data;
}

/**
 * Compares two values based on a specified sorting order and column.
 * Handles both string and numeric comparisons.
 */
// A sort value counts as empty only when it is nullish or a blank string; 0 and false are meaningful values, not empty.
function isEmptyValue(value: unknown): boolean {
    return value === undefined || value === null || value === '';
}

/** Fixed-format dates: `YYYY-MM-DD`, optionally with ` HH:mm:ss` and `.SSS`. */
const FIXED_FORMAT_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2}:\d{2}(?:\.\d{3})?)?$/;

/** Integers without leading zeros, up to 19 digits (64-bit IDs). Hermes on iOS orders longer digit runs differently, so those go through the collator. */
const PLAIN_INTEGER_REGEX = /^(?:0|[1-9]\d{0,18})$/;

function comparePlainStrings(a: string, b: string): number {
    if (a === b) {
        return 0;
    }
    return a < b ? -1 : 1;
}

/** The collator's `numeric: true` orders integers by value, which for integers without leading zeros is by length and then digit by digit. */
function compareIntegerStrings(a: string, b: string): number {
    if (a.length !== b.length) {
        return a.length - b.length;
    }
    return comparePlainStrings(a, b);
}

/**
 * Returns the string comparison to sort one column with. When every non-empty string in the column is a fixed-format
 * date, or every one is an integer, plain comparison gives the collator's order, so the sort skips the collator.
 */
function getStringComparer<T>(rows: T[], localeCompare: LocaleContextProps['localeCompare'], getValue: (row: T) => unknown): LocaleContextProps['localeCompare'] {
    const isEveryStringMatching = (pattern: RegExp) =>
        rows.every((row) => {
            const value = getValue(row);
            return typeof value !== 'string' || value === '' || pattern.test(value);
        });
    if (isEveryStringMatching(FIXED_FORMAT_DATE_REGEX)) {
        return comparePlainStrings;
    }
    if (isEveryStringMatching(PLAIN_INTEGER_REGEX)) {
        return compareIntegerStrings;
    }
    return localeCompare;
}

function compareValues(a: unknown, b: unknown, sortOrder: SortOrder, sortBy: string, localeCompare: LocaleContextProps['localeCompare'], shouldCompareOriginalValue = false): number {
    const isAsc = sortOrder === CONST.SEARCH.SORT_ORDER.ASC;
    const aIsEmpty = isEmptyValue(a);
    const bIsEmpty = isEmptyValue(b);

    if (aIsEmpty && bIsEmpty) {
        return 0;
    }

    if (aIsEmpty) {
        return isAsc ? -1 : 1;
    }

    if (bIsEmpty) {
        return isAsc ? 1 : -1;
    }

    if (typeof a === 'string' && typeof b === 'string') {
        return isAsc ? localeCompare(a, b) : localeCompare(b, a);
    }

    if (typeof a === 'number' && typeof b === 'number') {
        const aValue =
            (sortBy === CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT || sortBy.toLowerCase() === CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT) && !shouldCompareOriginalValue ? Math.abs(a) : a;
        const bValue =
            (sortBy === CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT || sortBy.toLowerCase() === CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT) && !shouldCompareOriginalValue ? Math.abs(b) : b;
        return isAsc ? aValue - bValue : bValue - aValue;
    }

    return 0;
}

/**
 * @private
 * Gets the value to use for sorting a transaction by a given property.
 * Handles special cases like comments and boolean fields (reimbursable, billable, held, declined).
 */
function getTransactionSortValue(transaction: TransactionListItemType, sortingProperty: keyof TransactionListItemType | typeof CONST.SEARCH.TABLE_COLUMNS.HELD): unknown {
    if (sortingProperty === 'comment') {
        return transaction.comment?.comment;
    }

    if (sortingProperty === 'reimbursable' || sortingProperty === 'billable' || sortingProperty === 'declined') {
        return transaction[sortingProperty] ? CONST.SEARCH.BOOLEAN.YES : CONST.SEARCH.BOOLEAN.NO;
    }

    if (sortingProperty === CONST.SEARCH.TABLE_COLUMNS.HELD) {
        return isOnHold(transaction) ? CONST.SEARCH.BOOLEAN.YES : CONST.SEARCH.BOOLEAN.NO;
    }

    return transaction[sortingProperty];
}

function getTransactionPolicyID(
    transaction: Pick<TransactionListItemType, 'reportID'> & Partial<Pick<TransactionListItemType, 'report' | 'policy'>>,
    fallbackPolicyID?: string,
): string | undefined {
    const explicitPolicyID = [transaction.report?.policyID, transaction.policy?.id].find((policyID): policyID is string => !!policyID);
    if (explicitPolicyID) {
        return explicitPolicyID;
    }

    return transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? fallbackPolicyID : undefined;
}

function getTransactionCategoryGLCodeSortValue(transaction: TransactionListItemType, options?: SortSectionsOptions): string {
    const transactionPolicyID = getTransactionPolicyID(transaction, options?.fallbackPolicyID);
    const transactionPolicyCategories = getPolicyCategoriesForPolicyID(options?.policyCategories, transactionPolicyID);
    return getCategoryGLCode(transactionPolicyCategories, transaction.category);
}

function getTransactionTagGLCodeSortValue(transaction: TransactionListItemType, options?: SortSectionsOptions): string {
    const transactionPolicyID = getTransactionPolicyID(transaction, options?.fallbackPolicyID);
    const transactionPolicyTags = getPolicyTagsForPolicyID(options?.policyTags, transactionPolicyID);
    return getTagGLCode(transactionPolicyTags, getTag(transaction));
}

/**
 * @private
 * Sorts transaction sections based on a specified column and sort order.
 */
function getSortedTransactionData(
    data: TransactionListItemType[],
    localeCompare: LocaleContextProps['localeCompare'],
    translate: LocaleContextProps['translate'],
    sortBy?: SearchSortBy,
    sortOrder?: SortOrder,
    options?: SortSectionsOptions,
) {
    if (!sortBy || !sortOrder || data.length < 2) {
        return data;
    }

    // Computing display values inside the comparator repeats lookups and formatting as rows are compared again.
    const sortByDisplayValue = (getValue: (transaction: TransactionListItemType) => unknown, shouldCompareOriginalValue = false) => {
        const valuesByTransaction = new Map(data.map((transaction) => [transaction, getValue(transaction)]));
        return data.sort((a, b) => compareValues(valuesByTransaction.get(a), valuesByTransaction.get(b), sortOrder, sortBy, localeCompare, shouldCompareOriginalValue));
    };

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.REPORT_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID) {
        return data.sort((a, b) => {
            const aValue = a.reportID;
            const bValue = b.reportID;
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare, true);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO) {
        return data.sort((a, b) => {
            // Sort by the name of the export destination, matching the backend. compareValues keeps rows that were
            // never exported (empty value) at the top when ascending and at the bottom when descending.
            const aValue = a.exportedTo ?? '';
            const bValue = b.exportedTo ?? '';
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS) {
        return sortByDisplayValue((transaction) => getReportCustomColumnValue(sortBy, transaction.report));
    }

    const sortingProperty =
        sortBy === CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE || sortBy === CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE ? undefined : transactionColumnNamesToSortingProperty[sortBy];

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME) {
        const unavailableTranslation = translate('workspace.common.unavailable');
        return sortByDisplayValue((transaction) => {
            const {report, policy} = transaction;
            if (report?.type !== CONST.REPORT.TYPE.EXPENSE && report?.type !== CONST.REPORT.TYPE.INVOICE) {
                return '';
            }

            return getPolicyName({report, policy, unavailableTranslation});
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.TITLE) {
        return data.sort((a, b) => {
            const aValue = a.report?.reportName ?? '';
            const bValue = b.report?.reportName ?? '';
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.VENDOR) {
        return sortByDisplayValue((transaction) => getVendorDisplayName(transaction.policy, transaction.comment?.vendor));
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.CARD) {
        return data.sort((a, b) => {
            const aValue = a.cardName === CONST.EXPENSE.TYPE.CASH_CARD_NAME ? '' : (a.cardName ?? '');
            const bValue = b.cardName === CONST.EXPENSE.TYPE.CASH_CARD_NAME ? '' : (b.cardName ?? '');
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.STATUS) {
        return sortByDisplayValue((transaction) =>
            getReportStatusSortRank({stateNum: transaction.report?.stateNum, statusNum: transaction.report?.statusNum, isDeleted: isDeletedTransaction(transaction)}),
        );
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE) {
        return sortByDisplayValue(getExchangeRate, true);
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.TAX_RATE) {
        return sortByDisplayValue((transaction) => getTaxName(translate, transaction.policy, transaction));
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT) {
        return sortByDisplayValue((transaction) => getOriginalAmountForDisplay(transaction, transaction.report?.type === CONST.REPORT.TYPE.EXPENSE), true);
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT) {
        return sortByDisplayValue((transaction) => getTransactionPolicyConvertedDisplayAmount(transaction, transaction.report, transaction.policy), true);
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.MCC) {
        return sortByDisplayValue((transaction) => getMCCForDisplay(transaction.mcc));
    }

    if (sortBy === CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE) {
        return sortByDisplayValue((transaction) => getTransactionCategoryGLCodeSortValue(transaction, options));
    }

    if (sortBy === CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE) {
        return sortByDisplayValue((transaction) => getTransactionTagGLCodeSortValue(transaction, options));
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.ATTENDEES) {
        return sortByDisplayValue((transaction) => convertAttendeesToArray(transaction.comment?.attendees).length);
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE) {
        const getTotalPerAttendee = (t: TransactionListItemType) => {
            const attendeesCount = convertAttendeesToArray(t.comment?.attendees).length;
            if (!attendeesCount) {
                return 0;
            }
            const totalAmount = getAmount(t, t.report?.type === CONST.REPORT.TYPE.EXPENSE);
            return totalAmount / attendeesCount;
        };

        return sortByDisplayValue(getTotalPerAttendee);
    }

    // Held has no property of its own on the row, so getTransactionSortValue reads it from the hold on the transaction comment
    const sortKey = sortBy === CONST.SEARCH.TABLE_COLUMNS.HELD ? sortBy : sortingProperty;

    if (!sortKey) {
        return data;
    }

    // Each column is checked once here, so the comparisons below skip the collator for date and ID columns
    const compareSortValues = getStringComparer(data, localeCompare, (row) => getTransactionSortValue(row, sortKey));
    const compareInserted = getStringComparer(data, localeCompare, (row) => row.inserted);
    const compareTransactionIDs = getStringComparer(data, localeCompare, (row) => row.transactionID);

    return data.sort((a, b) => {
        const aValue = getTransactionSortValue(a, sortKey);
        const bValue = getTransactionSortValue(b, sortKey);

        const primaryComparison = compareValues(aValue, bValue, sortOrder, sortKey, compareSortValues);

        if (primaryComparison !== 0) {
            return primaryComparison;
        }

        // When both rows are empty for the sorted column, keep their existing order via the stable sort so that a column
        // with only empty values is a no-op and sorts identically for asc and desc.
        if (isEmptyValue(aValue) && isEmptyValue(bValue)) {
            return 0;
        }

        // Values are present but equal (e.g. the boolean Reimbursable/Billable columns), so we add tiebreakers on
        // inserted and transactionID as a last resort to make the sort deterministic.
        const insertedComparison = compareValues(a.inserted, b.inserted, sortOrder, 'inserted', compareInserted);

        if (insertedComparison !== 0) {
            return insertedComparison;
        }

        return compareValues(a.transactionID, b.transactionID, sortOrder, 'transactionID', compareTransactionIDs);
    });
}

function getSortedTaskData(data: SearchListItem[], localeCompare: LocaleContextProps['localeCompare'], sortBy?: SearchSortBy, sortOrder?: SortOrder) {
    if (!sortBy || !sortOrder) {
        return data;
    }

    const sortingProperty =
        sortBy === CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE || sortBy === CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE ? undefined : taskColumnNamesToSortingProperty[sortBy];

    if (!sortingProperty) {
        return data;
    }

    if (!data.every(isTaskListItemType)) {
        return data;
    }

    return data.sort((a, b) => {
        const aValue = a[sortingProperty];
        const bValue = b[sortingProperty];

        return compareValues(aValue, bValue, sortOrder, sortingProperty, localeCompare);
    });
}

/**
 * Sorts trip rows based on a specified column and sort order.
 */
function getSortedTripData(data: SearchListItem[], localeCompare: LocaleContextProps['localeCompare'], sortBy?: SearchSortBy, sortOrder?: SortOrder) {
    const trips = data.filter(isTripListItemType);
    if (!sortBy || !sortOrder) {
        return trips;
    }

    const sortingProperty =
        sortBy === CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE || sortBy === CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE ? undefined : tripColumnNamesToSortingProperty[sortBy];
    if (!sortingProperty) {
        return trips;
    }

    return trips.sort((a, b) => compareValues(a[sortingProperty], b[sortingProperty], sortOrder, sortingProperty, localeCompare));
}

/**
 * @private
 * Sorts report sections based on a specified column and sort order.
 */
function getSortedReportData(
    data: TransactionReportGroupListItemType[],
    localeCompare: LocaleContextProps['localeCompare'],
    translate: LocaleContextProps['translate'],
    sortBy?: SearchSortBy,
    sortOrder?: SortOrder,
) {
    for (const report of data) {
        report.transactions = getSortedTransactionData(report.transactions, localeCompare, translate, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.SORT_ORDER.DESC);
    }

    if (!sortBy || !sortOrder) {
        const compareCreated = getStringComparer(data, localeCompare, (report) => report.created);
        return data.sort((a, b) => {
            if (!a.created || !b.created) {
                return 0;
            }

            return compareCreated(b.created.toLowerCase(), a.created.toLowerCase());
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME) {
        return data.sort((a, b) => {
            const aValue = getPolicyName({report: a, unavailableTranslation: translate('workspace.common.unavailable')});
            const bValue = getPolicyName({report: b, unavailableTranslation: translate('workspace.common.unavailable')});
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL) {
        return data.sort((a, b) => {
            const aValue = getReimbursableTotal(a);
            const bValue = getReimbursableTotal(b);
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL) {
        return data.sort((a, b) => {
            const aNonReimbursableTotal = a.nonReimbursableTotal;
            const bNonReimbursableTotal = b.nonReimbursableTotal;
            return compareValues(aNonReimbursableTotal, bNonReimbursableTotal, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.REPORT_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID) {
        return data.sort((a, b) => {
            const aValue = a.reportID;
            const bValue = b.reportID;
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare, true);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO) {
        return data.sort((a, b) => {
            // Sort by the name of the export destination, matching the backend. compareValues keeps rows that were
            // never exported (empty value) at the top when ascending and at the bottom when descending.
            const aValue = a.exportedTo ?? '';
            const bValue = b.exportedTo ?? '';
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS) {
        return data.sort((a, b) => {
            const aValue = getReportCustomColumnValue(sortBy, a);
            const bValue = getReportCustomColumnValue(sortBy, b);
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE) {
        return data.sort((a, b) => {
            // Sort by the untranslated values to match the backend.
            const aValue = a.approvalChange?.join(',') ?? '';
            const bValue = b.approvalChange?.join(',') ?? '';
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.APPROVAL_TYPE) {
        return data.sort((a, b) => {
            // Sort by the untranslated values to match the backend.
            const aValue = a.approvalType ?? '';
            const bValue = b.approvalType ?? '';
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.DECLINED) {
        return data.sort((a, b) => {
            // Ranked as 'yes'/'no' to match the backend, with a report that never got the field ranked as not rejected.
            const aValue = a.declined ? CONST.SEARCH.BOOLEAN.YES : CONST.SEARCH.BOOLEAN.NO;
            const bValue = b.declined ? CONST.SEARCH.BOOLEAN.YES : CONST.SEARCH.BOOLEAN.NO;
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    if (sortBy === CONST.SEARCH.TABLE_COLUMNS.STATUS) {
        return data.sort((a, b) => {
            const aValue = getReportStatusSortRank({stateNum: a.stateNum, statusNum: a.statusNum});
            const bValue = getReportStatusSortRank({stateNum: b.stateNum, statusNum: b.statusNum});
            return compareValues(aValue, bValue, sortOrder, sortBy, localeCompare);
        });
    }

    const sortingProperty =
        sortBy === CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE || sortBy === CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE ? undefined : expenseReportColumnNamesToSortingProperty[sortBy];

    if (!sortingProperty) {
        return data;
    }

    return data.sort((a, b) => {
        let aValue = a[sortingProperty];
        let bValue = b[sortingProperty];

        // When sorting by total, apply the backend logic:
        // IOU reports have positive amounts, expense reports have negative amounts
        if (sortingProperty === 'total' && typeof aValue === 'number' && typeof bValue === 'number') {
            const aNum: number = aValue;
            const bNum: number = bValue;
            aValue = a.type === CONST.REPORT.TYPE.IOU ? aNum : -aNum;
            bValue = b.type === CONST.REPORT.TYPE.IOU ? bNum : -bNum;
        }

        return compareValues(aValue, bValue, sortOrder, sortingProperty, localeCompare);
    });
}

/**
 * @private
 * Generic sorting function with column mapping and default fallback comparator
 */
function getSortedData<T extends TransactionGroupListItemType>(
    data: T[],
    localeCompare: LocaleContextProps['localeCompare'],
    columnNamesToSortingProperty: ColumnSortMapping<T>,
    defaultComparator: (a: T, b: T) => number,
    sortBy?: SearchSortBy,
    sortOrder?: SortOrder,
) {
    if (!sortBy || !sortOrder) {
        return data.sort(defaultComparator);
    }

    const sortingProperty =
        sortBy === CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE || sortBy === CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE ? undefined : columnNamesToSortingProperty[sortBy];

    if (!sortingProperty) {
        return data;
    }

    return data.sort((a, b) => {
        const aValue = a[sortingProperty];
        const bValue = b[sortingProperty];

        return compareValues(aValue, bValue, sortOrder, sortingProperty, localeCompare);
    });
}

/**
 * @private
 * Sorts report actions sections based on a specified column and sort order.
 */
function getSortedReportActionData(data: ReportActionListItemType[], localeCompare: LocaleContextProps['localeCompare']) {
    return data.sort((a, b) => {
        const aValue = a?.created;
        const bValue = b?.created;

        if (aValue === undefined || bValue === undefined) {
            return 0;
        }

        return localeCompare(bValue.toLowerCase(), aValue.toLowerCase());
    });
}

/**
 * Checks if the search results contain any data, useful for determining if the search results are empty.
 */
function isSearchResultsEmpty(searchResults: SearchResults, groupBy?: SearchGroupBy) {
    if (groupBy) {
        return !Object.keys(searchResults?.data).some((key) => isGroupEntry(key));
    }

    if (isReportSearchType(searchResults?.search?.type)) {
        return !Object.keys(searchResults?.data).some((key) => isReportEntry(key) && searchResults?.data[key]?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    }

    return !Object.keys(searchResults?.data).some((key) => isTransactionEntry(key) && searchResults?.data[key]?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
}

/**
 * Inserts `columnId` immediately before the total-amount column, or appends it if that column is missing.
 */
function insertColumnBeforeTotalAmount<T extends SearchColumnType>(columns: T[], columnId: T) {
    if (columns.includes(columnId)) {
        return;
    }

    const totalAmountIndex = columns.findIndex((column) => column === CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
    if (totalAmountIndex === -1) {
        columns.push(columnId);
        return;
    }

    columns.splice(totalAmountIndex, 0, columnId);
}

function isReportDetailsCustomColumn(column: string): column is SearchCustomColumnIds {
    return Object.values(CONST.SEARCH.REPORT_DETAILS_CUSTOM_COLUMNS).some((customColumn) => customColumn === column);
}

/** Whether users can pick and reorder the columns of a search of this type. A trip search shows expenses unless it returns trip rooms, and only the rooms table has columns to pick. */
function canEditSearchColumns(type: SearchDataTypes, shouldReturnTripRooms: boolean): boolean {
    return (type !== CONST.SEARCH.DATA_TYPES.TRIP || shouldReturnTripRooms) && getCustomColumns(type).length > 0;
}

/** Columns users can't remove from a report's expense table. The total has to stay so at least one column flexes. */
function getRequiredReportDetailsColumns(): Set<SearchCustomColumnIds> {
    return new Set<SearchCustomColumnIds>([CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);
}

/** Which shown columns of a table users can hide from their menu, and the columns to save when they hide one. */
type ColumnHiding = {
    hidableColumns: Set<SearchColumnType>;
    getColumnsWithout: (column: SearchColumnType) => SearchCustomColumnIds[];
};

type ColumnHidingParams = {
    /** The columns the table shows, in order. */
    shownColumns: SearchCustomColumnIds[];

    /** The saved columns, which can also hold columns of another table saved in the same list, e.g. the expense columns a grouped search expands to. */
    savedColumns: SearchCustomColumnIds[];

    requiredColumns: ReadonlySet<SearchColumnType>;

    /** The columns to save in place of this table's columns while none of them are saved. */
    unsavedColumns?: SearchCustomColumnIds[];

    /** Whether a saved column belongs to this table rather than to another one saved in the same list. */
    isTableColumn?: (column: SearchCustomColumnIds) => boolean;
};

/**
 * Hiding starts from the saved columns, because a table drops some of them, e.g. a column no row has a value in, and
 * saving only the shown ones would lose those. The last column of the table can't be hidden.
 */
function getColumnHiding({shownColumns, savedColumns, requiredColumns, unsavedColumns = shownColumns, isTableColumn = () => true}: ColumnHidingParams): ColumnHiding {
    const savedTableColumns = savedColumns.filter(isTableColumn);
    const hasSavedTableColumns = savedTableColumns.length > 0;
    const columnsToSave = hasSavedTableColumns ? savedColumns : [...unsavedColumns, ...savedColumns];
    const canHideAnyColumn = (hasSavedTableColumns ? savedTableColumns : shownColumns).length > 1;

    return {
        hidableColumns: new Set(canHideAnyColumn ? shownColumns.filter((column) => !requiredColumns.has(column)) : []),
        getColumnsWithout: (column) => columnsToSave.filter((columnToSave) => columnToSave !== column),
    };
}

function getCustomColumnDefault(value?: SearchDataTypes | SearchGroupBy): SearchCustomColumnIds[] {
    switch (value) {
        case CONST.SEARCH.DATA_TYPES.EXPENSE:
            return CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE;
        case CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT:
        case CONST.SEARCH.DATA_TYPES.BILL:
            return CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE_REPORT;
        case CONST.SEARCH.DATA_TYPES.INVOICE:
            return CONST.SEARCH.TYPE_DEFAULT_COLUMNS.INVOICE;
        case CONST.SEARCH.DATA_TYPES.TASK:
            return CONST.SEARCH.TYPE_DEFAULT_COLUMNS.TASK;
        case CONST.SEARCH.DATA_TYPES.TRIP:
            return CONST.SEARCH.TYPE_DEFAULT_COLUMNS.TRIP;
        case CONST.SEARCH.DATA_TYPES.CHAT:
            return CONST.SEARCH.TYPE_DEFAULT_COLUMNS.CHAT;
        case CONST.SEARCH.GROUP_BY.CARD:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.CARD;
        case CONST.SEARCH.GROUP_BY.FROM:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.FROM;
        case CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WITHDRAWAL_ID;
        case CONST.SEARCH.GROUP_BY.CATEGORY:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.CATEGORY;
        case CONST.SEARCH.GROUP_BY.MERCHANT:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.MERCHANT;
        case CONST.SEARCH.GROUP_BY.TAG:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.TAG;
        case CONST.SEARCH.GROUP_BY.DAY:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.DAY;
        case CONST.SEARCH.GROUP_BY.MONTH:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.MONTH;
        case CONST.SEARCH.GROUP_BY.WEEK:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WEEK;
        case CONST.SEARCH.GROUP_BY.YEAR:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.YEAR;
        case CONST.SEARCH.GROUP_BY.QUARTER:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.QUARTER;
        case CONST.SEARCH.GROUP_BY.APPROVER:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.APPROVER;
        case CONST.SEARCH.GROUP_BY.VIOLATION:
            return CONST.SEARCH.GROUP_DEFAULT_COLUMNS.VIOLATION;
        default:
            return [];
    }
}

type ExportCurrencyColumn = {
    key: ValueOf<typeof CONST.SEARCH.EXPORT_CURRENCY_COLUMNS>;
    translationKey: TranslationPaths;
};

/**
 * Returns the export column that holds the currency code of the given amount column, or undefined when the column is not an amount.
 */
function getExportCurrencyColumn(column: SearchColumnType): ExportCurrencyColumn | undefined {
    switch (column) {
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.CURRENCY, translationKey: 'common.currency'};
        case CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.PURCHASE_CURRENCY, translationKey: 'search.filters.purchaseCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.CONVERTED_CURRENCY, translationKey: 'export.convertedCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.TAX_CURRENCY, translationKey: 'export.taxCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.TOTAL_PER_ATTENDEE_CURRENCY, translationKey: 'export.totalPerAttendeeCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.REPORT_CURRENCY, translationKey: 'export.reportCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.REIMBURSABLE_CURRENCY, translationKey: 'export.reimbursableCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.NON_REIMBURSABLE_CURRENCY, translationKey: 'export.nonReimbursableCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.DEBITED_CURRENCY, translationKey: 'export.debitedCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.REIMBURSED_CURRENCY, translationKey: 'export.reimbursedCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.GROUP_CURRENCY, translationKey: 'common.groupCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.GROUP_DEBITED_CURRENCY, translationKey: 'export.debitedCurrency'};
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED:
            return {key: CONST.SEARCH.EXPORT_CURRENCY_COLUMNS.GROUP_REIMBURSED_CURRENCY, translationKey: 'export.reimbursedCurrency'};
        default:
            return undefined;
    }
}

/** Expense reports, bills and tasks show a non-editable created timestamp in their date column, so it's labelled "Created"/"Created date" instead of "Date". */
function isCreatedDateType(type?: SearchDataTypes): boolean {
    return isReportSearchType(type) || type === CONST.SEARCH.DATA_TYPES.TASK;
}

function getSearchColumnTranslationKey(column: SearchSortBy, type?: SearchDataTypes, shouldReturnTripRooms = false): TranslationPaths {
    // Trip rows sort by date, title and from, which show as their start date, trip name and traveler
    if (type === CONST.SEARCH.DATA_TYPES.TRIP && shouldReturnTripRooms) {
        if (column === CONST.SEARCH.TABLE_COLUMNS.DATE) {
            return 'iou.startDate';
        }
        if (column === CONST.SEARCH.TABLE_COLUMNS.TITLE) {
            return 'search.trip.tripName';
        }
        if (column === CONST.SEARCH.TABLE_COLUMNS.FROM) {
            return 'search.trip.traveler';
        }
    }
    switch (column) {
        case CONST.SEARCH.TABLE_COLUMNS.AVATAR:
            return 'common.avatar';
        case CONST.SEARCH.TABLE_COLUMNS.DATE:
            // Only the table column header shows the short "Created"; every other label source (Sort by, Edit columns, saved search, CSV) uses the full "Created date".
            return isCreatedDateType(type) ? 'search.filters.createdDate' : 'common.date';
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTED:
            return 'common.submitted';
        case CONST.SEARCH.TABLE_COLUMNS.APPROVED:
            return 'search.filters.approved';
        case CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVER:
            return 'search.filters.firstApprover';
        case CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED:
            return 'search.filters.firstApproved';
        case CONST.SEARCH.TABLE_COLUMNS.PAID:
            return 'search.filters.paid';
        case CONST.SEARCH.TABLE_COLUMNS.PAID_BY:
            return 'search.filters.paidBy';
        case CONST.SEARCH.TABLE_COLUMNS.POSTED:
            return 'search.filters.posted';
        case CONST.SEARCH.TABLE_COLUMNS.EXPORTED:
            return 'search.filters.exported';
        case CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED:
            return 'search.filters.exportFailed';
        case CONST.SEARCH.TABLE_COLUMNS.MERCHANT:
            return 'common.merchant';
        case CONST.SEARCH.TABLE_COLUMNS.VENDOR:
            return 'common.vendor';
        case CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION:
            return 'common.description';
        case CONST.SEARCH.TABLE_COLUMNS.FROM:
            return 'common.from';
        case CONST.SEARCH.TABLE_COLUMNS.TO:
            return 'common.to';
        case CONST.SEARCH.TABLE_COLUMNS.CATEGORY:
            return 'common.category';
        case CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE:
            return 'common.categoryGLCode';
        case CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE:
            return 'common.tagGLCode';
        case CONST.SEARCH.TABLE_COLUMNS.ATTENDEES:
            return 'iou.attendees';
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE:
            return 'iou.totalPerAttendee';
        case CONST.SEARCH.TABLE_COLUMNS.RECEIPT:
            return 'common.receipt';
        case CONST.SEARCH.TABLE_COLUMNS.TYPE:
            return 'common.type';
        case CONST.SEARCH.TABLE_COLUMNS.TAG:
            return 'common.tag';
        case CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS:
            return 'common.violations';
        case CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT:
            return 'common.purchaseAmount';
        case CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT:
            return 'common.convertedAmount';
        case CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE:
            return 'common.reimbursable';
        case CONST.SEARCH.TABLE_COLUMNS.BILLABLE:
            return 'common.billable';
        case CONST.SEARCH.TABLE_COLUMNS.HELD:
            return 'search.filters.held';
        case CONST.SEARCH.TABLE_COLUMNS.DECLINED:
            return 'search.filters.rejected';
        case CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE:
            return 'search.filters.approvalChange.label';
        case CONST.SEARCH.TABLE_COLUMNS.APPROVAL_TYPE:
            return 'search.filters.approvalType.label';
        case CONST.SEARCH.TABLE_COLUMNS.MCC:
            return 'common.mcc';
        case CONST.SEARCH.TABLE_COLUMNS.TAX_CODE:
            return 'workspace.taxes.taxCode';
        case CONST.SEARCH.TABLE_COLUMNS.ACTION:
            return 'common.action';
        case CONST.SEARCH.TABLE_COLUMNS.IN:
            return 'common.sharedIn';
        case CONST.SEARCH.TABLE_COLUMNS.ASSIGNEE:
            return 'common.assignee';
        case CONST.SEARCH.TABLE_COLUMNS.COMMENTS:
            return 'common.comments';
        case CONST.SEARCH.TABLE_COLUMNS.TITLE:
            return 'common.title';
        case CONST.SEARCH.TABLE_COLUMNS.STATUS:
            return 'common.status';
        case CONST.SEARCH.TABLE_COLUMNS.PAID_STATUS:
            return 'common.paidStatus';
        case CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE:
            return 'common.exchangeRate';
        case CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME:
            return 'workspace.common.workspace';
        case CONST.SEARCH.TABLE_COLUMNS.CARD:
            return 'common.card';
        case CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL:
            return 'common.reimbursableTotal';
        case CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL:
            return 'common.nonReimbursableTotal';
        case CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT:
            return 'common.tax';
        case CONST.SEARCH.TABLE_COLUMNS.TAX_RATE:
            return 'iou.taxRate';
        case CONST.SEARCH.TABLE_COLUMNS.REPORT_ID:
            return 'common.longReportID';
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT:
            return 'iou.amount';
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL:
            return 'common.total';
        case CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID:
            return 'common.reportID';
        case CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID:
            return 'common.transactionID';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS:
            return 'common.withdrawalStatus';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_BANK_ACCOUNT:
            return 'common.bankAccount';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_CARD:
            return 'common.card';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM:
            return 'common.from';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES:
            return 'common.expenses';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL:
            return 'common.total';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED:
            return 'common.amountDebited';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED:
            return 'common.amountReimbursed';
        case CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID:
            return 'common.withdrawalID';
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID:
            return 'workspace.common.customField1';
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID:
            return 'workspace.common.customField2';
        case CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS:
            return 'common.internationalReimbursementIDs';
        case CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED:
            return 'common.amountDebited';
        case CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED:
            return 'common.amountReimbursed';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID:
            return 'common.withdrawalID';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY:
            return 'search.filters.groupBy.day';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH:
            return 'common.month';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK:
            return 'common.week';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_YEAR:
            return 'common.year';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_QUARTER:
            return 'common.quarter';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER:
            return 'search.filters.groupBy.approver';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION:
            return 'search.filters.groupBy.violation';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN:
            return 'search.filters.withdrawn';
        case CONST.SEARCH.TABLE_COLUMNS.FEED:
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_FEED:
            return CONST.SEARCH.FEED_COLUMN_TRANSLATION_KEY;
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY:
            return 'common.category';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT:
            return 'common.merchant';
        case CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG:
            return 'common.tag';
        case CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO:
            return 'search.exportedTo';
        case CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE:
            return 'common.categoryGLCode';
        case CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE:
            return 'common.tagGLCode';
        case CONST.SEARCH.TABLE_COLUMNS.START_DATE:
            return 'iou.startDate';
        case CONST.SEARCH.TABLE_COLUMNS.END_DATE:
            return 'iou.endDate';
        case CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME:
            return 'search.trip.tripName';
        case CONST.SEARCH.TABLE_COLUMNS.TRAVELER:
            return 'search.trip.traveler';
        case CONST.SEARCH.TABLE_COLUMNS.APPROVER:
            return 'common.approver';
        default:
            // This should never happen, but TypeScript requires a default case
            return 'common.expenses' as TranslationPaths;
    }
}

function isColumnSortable(column: SearchColumnType) {
    return !nonSortableColumns.has(column);
}

type OverflowMenuIconsType = Record<'Pencil' | 'Trashcan' | 'LinkCopy' | 'Checkmark', IconAsset>;

type ShareProps = {
    onShare: () => void;
    isCopied: boolean;
};

/**
 * Constructs and configures the overflow menu for search items, handling interactions such as sharing, renaming or deleting items.
 */
type SavedSearchKey = `${typeof CONST.SEARCH.SAVED_SEARCH_PREFIX}${string}`;

function isSavedSearchKey(key: SearchKey): key is SavedSearchKey {
    return key.startsWith(CONST.SEARCH.SAVED_SEARCH_PREFIX);
}

const SEARCH_TYPE_MENU_TAB_SENTRY_LABELS: Record<Exclude<SearchKey, SavedSearchKey>, SentryLabel> = {
    [CONST.SEARCH.SEARCH_KEYS.EXPENSES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.EXPENSES,
    [CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.MY_EXPENSES,
    [CONST.SEARCH.SEARCH_KEYS.REPORTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.REPORTS,
    [CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.MY_REPORTS,
    [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.SUBMIT,
    [CONST.SEARCH.SEARCH_KEYS.APPROVE]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.APPROVE,
    [CONST.SEARCH.SEARCH_KEYS.PAY]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.PAY,
    [CONST.SEARCH.SEARCH_KEYS.REJECTED]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.REJECTED,
    [CONST.SEARCH.SEARCH_KEYS.HELD]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.HELD,
    [CONST.SEARCH.SEARCH_KEYS.EXPORT]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.EXPORT,
    [CONST.SEARCH.SEARCH_KEYS.STATEMENTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.STATEMENTS,
    [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.UNAPPROVED_CASH,
    [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.UNAPPROVED_CARD,
    [CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.RECONCILIATION,
    [CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.MISSING_RECEIPT,
    [CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.MISSING_CODING,
    [CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.OUT_OF_POLICY,
    [CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.TOP_SPENDERS,
    [CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.TOP_CATEGORIES,
    [CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.TOP_MERCHANTS,
    [CONST.SEARCH.SEARCH_KEYS.TOP_TAGS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.TOP_TAGS,
    [CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.SPEND_OVER_TIME,
    [CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.VIOLATIONS_BY_SUBMITTER,
    [CONST.SEARCH.SEARCH_KEYS.TRIPS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.TRIPS,
    [CONST.SEARCH.SEARCH_KEYS.INVOICES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.INVOICES,
    [CONST.SEARCH.SEARCH_KEYS.BILLS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.BILLS,
    [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.BILLS_APPROVE,
    [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_TAB.BILLS_PAY,
};

/** Saved searches share one label, because their keys come from user data. */
function getSearchTypeMenuTabSentryLabel(key: SearchKey): SentryLabel {
    if (isSavedSearchKey(key)) {
        return CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_TAB;
    }
    return SEARCH_TYPE_MENU_TAB_SENTRY_LABELS[key];
}

const SEARCH_TYPE_MENU_ITEM_SENTRY_LABELS: Record<Exclude<SearchKey, SavedSearchKey>, SentryLabel> = {
    [CONST.SEARCH.SEARCH_KEYS.EXPENSES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.EXPENSES,
    [CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.MY_EXPENSES,
    [CONST.SEARCH.SEARCH_KEYS.REPORTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.REPORTS,
    [CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.MY_REPORTS,
    [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.SUBMIT,
    [CONST.SEARCH.SEARCH_KEYS.APPROVE]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.APPROVE,
    [CONST.SEARCH.SEARCH_KEYS.PAY]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.PAY,
    [CONST.SEARCH.SEARCH_KEYS.REJECTED]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.REJECTED,
    [CONST.SEARCH.SEARCH_KEYS.HELD]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.HELD,
    [CONST.SEARCH.SEARCH_KEYS.EXPORT]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.EXPORT,
    [CONST.SEARCH.SEARCH_KEYS.STATEMENTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.STATEMENTS,
    [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.UNAPPROVED_CASH,
    [CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.UNAPPROVED_CARD,
    [CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.RECONCILIATION,
    [CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.MISSING_RECEIPT,
    [CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.MISSING_CODING,
    [CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.OUT_OF_POLICY,
    [CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.TOP_SPENDERS,
    [CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.TOP_CATEGORIES,
    [CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.TOP_MERCHANTS,
    [CONST.SEARCH.SEARCH_KEYS.TOP_TAGS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.TOP_TAGS,
    [CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.SPEND_OVER_TIME,
    [CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.VIOLATIONS_BY_SUBMITTER,
    [CONST.SEARCH.SEARCH_KEYS.TRIPS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.TRIPS,
    [CONST.SEARCH.SEARCH_KEYS.INVOICES]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.INVOICES,
    [CONST.SEARCH.SEARCH_KEYS.BILLS]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.BILLS,
    [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.BILLS_APPROVE,
    [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]: CONST.SENTRY_LABEL.SEARCH.TYPE_MENU_ITEM.BILLS_PAY,
};

/** Saved searches share one label, because their keys come from user data. */
function getSearchTypeMenuItemSentryLabel(key: SearchKey): SentryLabel {
    if (isSavedSearchKey(key)) {
        return CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_MENU_ITEM;
    }
    return SEARCH_TYPE_MENU_ITEM_SENTRY_LABELS[key];
}

function getOverflowMenu(
    icons: OverflowMenuIconsType,
    savedSearchID: string,
    translate: LocalizedTranslate,
    showDeleteModal: (savedSearchID: string) => void,
    isMobileMenu?: boolean,
    closeMenu?: () => void,
    shareProps?: ShareProps,
) {
    // The mobile menu opens on long-press of a saved search tab, the other one from the saved search's three-dot button
    return [
        {
            text: translate('common.rename'),
            sentryLabel: isMobileMenu ? CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_TAB_MENU_RENAME : CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_THREE_DOT_MENU_RENAME,
            onSelected: () => {
                if (isMobileMenu && closeMenu) {
                    closeMenu();
                }
                Navigation.navigate(ROUTES.SEARCH_SAVED_SEARCH_RENAME.getRoute(savedSearchID));
            },
            icon: icons.Pencil,
            shouldShowRightIcon: false,
            shouldShowRightComponent: false,
            shouldCallAfterModalHide: true,
        },
        {
            text: shareProps?.isCopied ? translate('search.urlCopied') : translate('common.share'),
            sentryLabel: isMobileMenu ? CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_TAB_MENU_SHARE : CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_THREE_DOT_MENU_SHARE,
            onSelected: () => {
                shareProps?.onShare();
            },
            icon: shareProps?.isCopied ? icons.Checkmark : icons.LinkCopy,
            shouldShowRightIcon: false,
            shouldShowRightComponent: false,
            disabled: shareProps?.isCopied,
            shouldGreyOutWhenDisabled: false,
            shouldUseDefaultCursorWhenDisabled: true,
            shouldCloseModalOnSelect: false,
        },
        {
            text: translate('common.delete'),
            sentryLabel: isMobileMenu ? CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_TAB_MENU_DELETE : CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_THREE_DOT_MENU_DELETE,
            onSelected: () => {
                if (isMobileMenu && closeMenu) {
                    closeMenu();
                }
                showDeleteModal(savedSearchID);
            },
            icon: icons.Trashcan,
            shouldShowRightIcon: false,
            shouldShowRightComponent: false,
            shouldCallAfterModalHide: true,
            shouldCloseAllModals: true,
        },
    ];
}

/**
 * Returns the last query used for a search key.
 *
 * A filter can also be stored as a string, which is a legacy format, so it's treated as if there is no last query.
 */
function getLastSearchQuery(searchFilters: OnyxEntry<OnyxTypes.SearchFilters>, searchKey: keyof OnyxTypes.SearchFilters): string | undefined {
    const searchFilter = searchFilters?.[searchKey];
    return typeof searchFilter === 'object' ? searchFilter.query : undefined;
}

/**
 * Checks if the passed username is a correct standard username, and not a placeholder
 */
function isCorrectSearchUserName(displayName?: string) {
    return displayName && displayName.toUpperCase() !== CONST.REPORT.OWNER_EMAIL_FAKE;
}

function isTransactionSearchType(type: string | undefined): boolean {
    return type === CONST.SEARCH.DATA_TYPES.EXPENSE || type === CONST.SEARCH.DATA_TYPES.INVOICE;
}

/**
 * The breakdown a snapshot's total answers. A settled snapshot with no stamp predates it, when only the plain total was
 * asked for. One with neither is a response still landing, whose stamp follows, so it is unknown.
 */
function getSnapshotFooterTotal(search: OnyxEntry<OnyxTypes.SearchResults['search']>): SearchFooterTotal | undefined {
    if (search?.footerTotal) {
        return search.footerTotal;
    }
    return search?.state === CONST.SEARCH.SNAPSHOT_STATE.LOADED ? CONST.SEARCH.FOOTER_TOTAL.TOTAL : undefined;
}

/**
 * Whether an expense belongs in the total the Spend footer is showing. Reimbursable is the product default, so only
 * an explicit `false` makes an expense non-reimbursable — read through `getReimbursable`, the same helper the row's
 * own Reimbursable column renders. Billable works the other way round. Every consumer of a footer breakdown goes
 * through this, so a snapshot total, a live to-do total and a selection subtotal classify a row identically.
 */
function doesTransactionMatchFooterTotal(transaction: OnyxEntry<OnyxTypes.Transaction>, totalType: SearchFooterTotal | undefined): boolean {
    switch (totalType) {
        case CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE:
            return !!transaction && getReimbursable(transaction);
        case CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE:
            return !!transaction && !getReimbursable(transaction);
        case CONST.SEARCH.FOOTER_TOTAL.BILLABLE:
            return !!transaction && transaction.billable === true;
        case CONST.SEARCH.FOOTER_TOTAL.NON_BILLABLE:
            return !!transaction && transaction.billable !== true;
        default:
            return true;
    }
}

/**
 * The totals a group row carries, keyed by the breakdown that shows each one. A collapsed group stands for rows the
 * client never loaded, so these are the only figures a selected group can contribute to the footer's total.
 */
function getGroupTotalsByBreakdown(group: Partial<SearchGroupBase>): Partial<Record<SearchFooterTotal, number>> {
    return {
        [CONST.SEARCH.FOOTER_TOTAL.TOTAL]: group.total,
        [CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE]: group.reimbursableTotal,
        [CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE]: group.nonReimbursableTotal,
        [CONST.SEARCH.FOOTER_TOTAL.BILLABLE]: group.billableTotal,
        [CONST.SEARCH.FOOTER_TOTAL.NON_BILLABLE]: group.nonBillableTotal,
    };
}

/**
 * Whether a search reads live Onyx to-do data instead of its server snapshot.
 * Only expense report to-do searches replace their snapshot; bill to-do searches reconcile their server snapshot
 * against live report state in SearchResultsProvider so standalone received invoices remain listed.
 */
function isTodoSearch(recentSearchHash: number, suggestedSearches: Partial<Record<string, SearchTypeMenuItem>>) {
    const matchedSearchKey = Object.values(suggestedSearches).find((search) => search?.recentSearchHash === recentSearchHash)?.key;
    return !!matchedSearchKey && EXPENSE_REPORT_TODO_SEARCH_KEYS.has(matchedSearchKey);
}

const SPEND_INSIGHT_KEYS = [
    CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME,
    CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS,
    CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES,
    CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS,
] as const satisfies SearchKey[];

const insightsPageMenuKeys = new Set<SearchKey>([...SPEND_INSIGHT_KEYS, CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER]);

const travelApprovalMenuKeys = new Set<SearchKey>([CONST.SEARCH.SEARCH_KEYS.TRIPS]);

type TypeMenuSectionsParams = {
    currentUserEmail: string | undefined;
    currentUserAccountID: number | undefined;
    cardFeedsByPolicy: Record<string, CardFeedForDisplay[]>;
    defaultCardFeed: CardFeedForDisplay | undefined;
    policies: OnyxCollection<OnyxTypes.Policy>;
    savedSearches: OnyxEntry<OnyxTypes.SaveSearch>;
    isOffline: boolean;
    defaultExpensifyCard: CardFeedForDisplay | undefined;
    draftTransactionIDs: string[] | undefined;
    isTrackIntentUser: boolean;
    hasReportAwaitingApproval?: boolean;
    shouldShowRejectedSuggestion?: boolean;
    shouldShowHeldSuggestion?: boolean;
    hasBills?: boolean;
    hasBillReports?: boolean;
    hasBillAwaitingApproval?: boolean;
    hasStandaloneInvoice?: boolean;
    policyCategories?: OnyxCollection<OnyxTypes.PolicyCategories>;
    session: OnyxEntry<OnyxTypes.Session>;
};

function createTypeMenuSections(params: TypeMenuSectionsParams): SearchTypeMenuSection[] {
    const {
        currentUserEmail,
        currentUserAccountID,
        cardFeedsByPolicy,
        defaultCardFeed,
        policies,
        savedSearches,
        isOffline,
        defaultExpensifyCard,
        draftTransactionIDs,
        isTrackIntentUser,
        hasReportAwaitingApproval = false,
        shouldShowRejectedSuggestion = false,
        shouldShowHeldSuggestion = false,
        hasBills = false,
        hasBillReports,
        hasBillAwaitingApproval = false,
        hasStandaloneInvoice = false,
        policyCategories,
        session,
    } = params;
    const typeMenuSections: SearchTypeMenuSection[] = [];

    const {
        visibility: suggestedSearchesVisibility,
        hasEligibleGroupPolicies,
        shouldShowExpensifyCard,
    } = getSuggestedSearchesVisibility(
        currentUserEmail,
        cardFeedsByPolicy,
        policies,
        defaultExpensifyCard,
        hasReportAwaitingApproval,
        isTrackIntentUser,
        policyCategories,
        shouldShowRejectedSuggestion,
        shouldShowHeldSuggestion,
        {hasBills, hasBillReports, hasBillAwaitingApproval, hasStandaloneInvoice},
    );
    const suggestedSearches = getSuggestedSearches(currentUserAccountID, defaultCardFeed?.id, shouldShowExpensifyCard);
    const hasAnyPolicyWithWorkflowsEnabled = Object.values(policies ?? {}).some((policy) => policy?.areWorkflowsEnabled);
    const isTrackIntentWithWorkflowsDisabled = isTrackIntentUser && !hasAnyPolicyWithWorkflowsEnabled;

    // Expense reports section
    {
        const expenseReportsSection: SearchTypeMenuSection = {
            translationPath: 'search.tabs.expenseReports',
            menuItems: [],
        };

        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.EXPENSES]) {
            expenseReportsSection.menuItems.push(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPENSES]);
        }
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]) {
            expenseReportsSection.menuItems.push(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES]);
        }
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.REPORTS]) {
            expenseReportsSection.menuItems.push(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.REPORTS]);
        }
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]) {
            expenseReportsSection.menuItems.push(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MY_REPORTS]);
        }

        if (!isTrackIntentWithWorkflowsDisabled) {
            if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.SUBMIT]) {
                expenseReportsSection.menuItems.push({
                    ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SUBMIT],
                    emptyState: {
                        title: 'search.searchResults.emptySubmitResults.title',
                        subtitle: 'search.searchResults.emptySubmitResults.subtitle',
                        buttons: hasEligibleGroupPolicies
                            ? [
                                  {
                                      buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                                      buttonText: 'report.newReport.createExpense',
                                      sentryLabel: CONST.SENTRY_LABEL.SEARCH.SUBMIT_EMPTY_STATE_CREATE_EXPENSE,
                                      buttonAction: () => {
                                          interceptAnonymousUser(() => {
                                              startMoneyRequest(CONST.IOU.TYPE.CREATE, generateReportID(), draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN);
                                          }, session);
                                      },
                                  },
                              ]
                            : [],
                    },
                });
            }
            if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.APPROVE]) {
                expenseReportsSection.menuItems.push({
                    ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.APPROVE],
                    emptyState: {
                        title: 'search.searchResults.emptyApproveResults.title',
                        subtitle: 'search.searchResults.emptyApproveResults.subtitle',
                    },
                });
            }
            if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.PAY]) {
                expenseReportsSection.menuItems.push({
                    ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.PAY],
                    emptyState: {
                        title: 'search.searchResults.emptyPayResults.title',
                        subtitle: 'search.searchResults.emptyPayResults.subtitle',
                    },
                });
            }
        }

        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.REJECTED]) {
            expenseReportsSection.menuItems.push(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.REJECTED]);
        }
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.HELD]) {
            expenseReportsSection.menuItems.push(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.HELD]);
        }

        if (expenseReportsSection.menuItems.length > 0) {
            typeMenuSections.push(expenseReportsSection);
        }
    }

    if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.BILLS]) {
        const billMenuItems = [suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS]];

        // Needs approval shows only when the user is in an approval workflow or has a bill awaiting their approval
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]) {
            billMenuItems.push({
                ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE],
                emptyState: {
                    title: 'search.searchResults.emptyBillsApproveResults.title',
                    subtitle: 'search.searchResults.emptyBillsApproveResults.subtitle',
                    shouldMatchFilterValues: true,
                },
            });
        }

        // Ready to pay uses bill payer eligibility, which includes policy admins and payments admins when payments are turned on
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]) {
            billMenuItems.push({
                ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY],
                emptyState: {
                    title: 'search.searchResults.emptyBillsPayResults.title',
                    subtitle: 'search.searchResults.emptyPayResults.subtitle',
                    shouldMatchFilterValues: true,
                },
            });
        }
        typeMenuSections.push({
            translationPath: 'workspace.common.bills',
            menuItems: billMenuItems,
        });
    }

    // Only users who can send invoices get this section, since type:invoice returns only sent invoices
    if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.INVOICES]) {
        typeMenuSections.push({
            translationPath: 'search.tabs.invoices',
            menuItems: [suggestedSearches[CONST.SEARCH.SEARCH_KEYS.INVOICES]],
        });
    }

    // Travel section
    {
        const travelSection: SearchTypeMenuSection = {
            translationPath: 'search.tabs.travel',
            menuItems: [],
        };

        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.TRIPS]) {
            travelSection.menuItems.push(suggestedSearches[CONST.SEARCH.SEARCH_KEYS.TRIPS]);
        }

        if (travelSection.menuItems.length > 0) {
            typeMenuSections.push(travelSection);
        }
    }

    // Accounting section
    {
        const accountingSection: SearchTypeMenuSection = {
            translationPath: 'search.tabs.accounting',
            menuItems: [],
        };

        if (!isTrackIntentWithWorkflowsDisabled) {
            if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.EXPORT]) {
                accountingSection.menuItems.push({
                    ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.EXPORT],
                    emptyState: {
                        title: 'search.searchResults.emptyExportResults.title',
                        subtitle: 'search.searchResults.emptyExportResults.subtitle',
                    },
                });
            }
        }

        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH]) {
            accountingSection.menuItems.push({
                ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH],
                emptyState: {
                    title: 'search.searchResults.emptyUnapprovedResults.title',
                    subtitle: 'search.searchResults.emptyUnapprovedResults.subtitle',
                },
            });
        }
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD]) {
            accountingSection.menuItems.push({
                ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD],
                emptyState: {
                    title: 'search.searchResults.emptyUnapprovedResults.title',
                    subtitle: 'search.searchResults.emptyUnapprovedResults.subtitle',
                },
            });
        }

        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.STATEMENTS]) {
            accountingSection.menuItems.push({
                ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.STATEMENTS],
                emptyState: {
                    title: 'search.searchResults.emptyStatementsResults.title',
                    subtitle: 'search.searchResults.emptyStatementsResults.subtitle',
                },
            });
        }
        if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION]) {
            accountingSection.menuItems.push({
                ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.RECONCILIATION],
                emptyState: {
                    title: 'search.searchResults.emptyStatementsResults.title',
                    subtitle: 'search.searchResults.emptyStatementsResults.subtitle',
                },
            });
        }
        // Shown to everyone who sees another Accounting search, so they grant no access the section doesn't
        if (accountingSection.menuItems.length > 0) {
            if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]) {
                accountingSection.menuItems.push({
                    ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT],
                    emptyState: {
                        title: 'search.searchResults.emptyMissingReceiptResults.title',
                        subtitle: 'search.searchResults.emptyMissingReceiptResults.subtitle',
                        shouldMatchFilterValues: true,
                    },
                });
            }
            if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]) {
                accountingSection.menuItems.push({
                    ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.MISSING_CODING],
                    emptyState: {
                        title: 'search.searchResults.emptyMissingCodingResults.title',
                        subtitle: 'search.searchResults.emptyMissingCodingResults.subtitle',
                        shouldMatchFilterValues: true,
                    },
                });
            }
            if (suggestedSearchesVisibility[CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]) {
                accountingSection.menuItems.push({
                    ...suggestedSearches[CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY],
                    emptyState: {
                        title: 'search.searchResults.emptyOutOfPolicyResults.title',
                        subtitle: 'search.searchResults.emptyOutOfPolicyResults.subtitle',
                        shouldMatchFilterValues: true,
                    },
                });
            }
        }

        if (accountingSection.menuItems.length > 0) {
            typeMenuSections.push(accountingSection);
        }
    }

    // Saved section
    if (shouldShowSavedSearchesSection(savedSearchesPresenceSelector(savedSearches), isOffline)) {
        const savedSection: SearchTypeMenuSection = {
            translationPath: 'search.savedSearchesMenuItemTitle',
            menuItems: [],
        };

        typeMenuSections.push(savedSection);
    }

    // Insights section
    {
        const insightsSection: SearchTypeMenuSection = {
            translationPath: 'search.tabs.insights',
            menuItems: [],
        };

        const insightsSearchKeys = [...SPEND_INSIGHT_KEYS, CONST.SEARCH.SEARCH_KEYS.VIOLATIONS_BY_SUBMITTER];

        for (const key of insightsSearchKeys) {
            if (!suggestedSearchesVisibility[key]) {
                continue;
            }

            insightsSection.menuItems.push({
                ...suggestedSearches[key],
                emptyState: {
                    title: 'search.searchResults.emptyResults.title',
                    subtitle: 'search.searchResults.emptyResults.subtitle',
                    shouldShowResetFilters: true,
                },
            });
        }

        if (insightsSection.menuItems.length > 0) {
            typeMenuSections.push(insightsSection);
        }
    }

    return typeMenuSections;
}

function omitMenuItems(sections: SearchTypeMenuSection[], keysToOmit: ReadonlySet<SearchKey>): SearchTypeMenuSection[] {
    return sections.flatMap((section) => {
        const menuItems = section.menuItems.filter((item) => !keysToOmit.has(item.key));
        if (menuItems.length === section.menuItems.length) {
            return section;
        }
        return menuItems.length > 0 ? {...section, menuItems} : [];
    });
}

function omitInsightsPageMenuItems(sections: SearchTypeMenuSection[]): SearchTypeMenuSection[] {
    return omitMenuItems(sections, insightsPageMenuKeys);
}

/** Removes the Travel items for users without the TravelApproval beta */
function omitTravelApprovalMenuItems(sections: SearchTypeMenuSection[]): SearchTypeMenuSection[] {
    return omitMenuItems(sections, travelApprovalMenuKeys);
}

/** Removes the items that exist only for the flatNav beta */
function omitFlatNavOnlyMenuItems(sections: SearchTypeMenuSection[]): SearchTypeMenuSection[] {
    return omitMenuItems(sections, FLAT_NAV_ONLY_SEARCH_KEYS);
}

/**
 * Removes the suggested searches that exist only for a beta. The searches keep
 * their lazy getters, because only the top level is copied.
 */
function omitSuggestedSearches(suggestedSearches: Partial<Record<SearchKey, SearchTypeMenuItem>>, keysToOmit: ReadonlySet<SearchKey>): Partial<Record<SearchKey, SearchTypeMenuItem>> {
    const availableSearches: Partial<Record<SearchKey, SearchTypeMenuItem>> = {};
    for (const searchKey of ObjectUtils.typedKeys(suggestedSearches)) {
        if (!keysToOmit.has(searchKey)) {
            availableSearches[searchKey] = suggestedSearches[searchKey];
        }
    }
    return availableSearches;
}

/** Removes the items that exist only for the flatNav and accountingWorkflows betas */
function omitAccountingWorkflowsMenuItems(sections: SearchTypeMenuSection[]): SearchTypeMenuSection[] {
    return omitMenuItems(sections, ACCOUNTING_WORKFLOWS_SEARCH_KEYS);
}

/**
 * Icons used for each saved-search data type. Each asset already has the bookmark subscript baked in,
 * so it can be rendered directly with the standard Expensicons component.
 */
const SAVED_SEARCH_TYPE_TO_ICON_NAME = {
    [CONST.SEARCH.DATA_TYPES.EXPENSE]: 'ReceiptBookmark',
    [CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT]: 'DocumentBookmark',
    [CONST.SEARCH.DATA_TYPES.BILL]: 'InvoiceBookmark',
    [CONST.SEARCH.DATA_TYPES.CHAT]: 'CommentBubbleBookmark',
    [CONST.SEARCH.DATA_TYPES.INVOICE]: 'InvoiceBookmark',
    [CONST.SEARCH.DATA_TYPES.TRIP]: 'LuggageBookmark',
    [CONST.SEARCH.DATA_TYPES.TASK]: 'TaskBookmark',
} as const satisfies Record<SearchDataTypes, ExpensifyIconName>;

/** Icon shown for a saved search whose query can't be resolved to a known/supported data type. */
const SAVED_SEARCH_FALLBACK_ICON_NAME = 'Bookmark' satisfies ExpensifyIconName;

type SavedSearchIconName = (typeof SAVED_SEARCH_TYPE_TO_ICON_NAME)[SearchDataTypes] | typeof SAVED_SEARCH_FALLBACK_ICON_NAME;

/**
 * Every icon a saved search row can render - one per data type plus the fallback. Derived from the map
 * (and the fallback) above so callers load exactly the set `getSavedSearchIconName` can return, with no
 * hand-kept second list to drift out of sync.
 */
const SAVED_SEARCH_ICON_NAMES: readonly SavedSearchIconName[] = [...Object.values(SAVED_SEARCH_TYPE_TO_ICON_NAME), SAVED_SEARCH_FALLBACK_ICON_NAME];

/**
 * Resolves the icon name for a saved search from its query type, falling back to the generic bookmark
 * icon for queries that can't be parsed into a known data type - including queries whose type is present
 * but outside the supported set (e.g. a hand-edited `type:test` URL), which have no entry in the map.
 */
function getSavedSearchIconName(query: string | undefined): SavedSearchIconName {
    // This is the single place that decides what a missing/empty query means: it resolves to the generic
    // fallback for every caller, and avoids passing an empty/undefined query into buildSearchQueryJSON -
    // which would parse '' as the grammar default (type:expense) or throw on undefined and log a console error.
    if (!query) {
        return SAVED_SEARCH_FALLBACK_ICON_NAME;
    }
    const type = buildSearchQueryJSON(query)?.type;
    if (!type) {
        return SAVED_SEARCH_FALLBACK_ICON_NAME;
    }
    return SAVED_SEARCH_TYPE_TO_ICON_NAME[type] ?? SAVED_SEARCH_FALLBACK_ICON_NAME;
}

/**
 * Whether to show the empty state or not
 */
function shouldShowEmptyState(isDataLoaded: boolean, dataLength: number, type: SearchDataTypes | undefined) {
    return !isDataLoaded || dataLength === 0 || !type || !Object.values(CONST.SEARCH.DATA_TYPES).includes(type);
}

/**
 * Uses `search.state`, which tracks API requests, instead of `search.isLoading`, which also tracks temporary UI loading.
 */
function isSearchPending(searchResults: SearchResults | undefined) {
    return searchResults?.search?.state === CONST.SEARCH.SNAPSHOT_STATE.LOADING;
}

function isSearchDataLoaded(searchResults: SearchResults | undefined, queryJSON: Readonly<SearchQueryJSON> | undefined) {
    // Auth returns the requested negative hash for scoped Insights snapshots, so match it directly instead of recalculating it from the sort fields.
    const responseAdjustedQueryHash =
        queryJSON && searchResults?.search && queryJSON.hash >= 0
            ? getQueryHashes({
                  ...queryJSON,
                  sortBy: searchResults.search.sortBy,
                  sortOrder: searchResults.search.sortOrder,
              }).primaryHash
            : queryJSON?.hash;
    const state = searchResults?.search?.state;
    // A response can finish without writing data or errors, so `loaded` also counts as resolved.
    // The type and hash checks below keep results from an earlier query out.
    const isTerminal = state === CONST.SEARCH.SNAPSHOT_STATE.LOADED;
    const hasResolved = searchResults?.data != null || searchResults?.errors != null || isTerminal;
    const hasResponseSortMetadata = searchResults?.search?.sortBy !== undefined && searchResults.search.sortOrder !== undefined;
    const hasMatchingRequestedHash = searchResults?.search?.hash === queryJSON?.hash;
    // Search's finallyData and GetInsights' successData store the requested hash on response, so it remains authoritative even when cached data or old sort metadata remain.
    const canUseRequestedHash = isTerminal || !hasResponseSortMetadata;
    const hasMatchingHash = (canUseRequestedHash && hasMatchingRequestedHash) || searchResults?.search?.hash === responseAdjustedQueryHash;

    return hasResolved && searchResults?.search?.type === queryJSON?.type && hasMatchingHash;
}

/** Whether one expense can sit in several groups of this grouping, as an expense with two violations sits in both violation groups. */
function canGroupsShareExpenses(groupBy: string | undefined): boolean {
    return groupBy === CONST.SEARCH.GROUP_BY.VIOLATION;
}

function getStatusOptions(translate: LocalizedTranslate, type: SearchDataTypes, shouldReturnTripRooms = false) {
    switch (type) {
        case CONST.SEARCH.DATA_TYPES.INVOICE:
            return getInvoiceStatusOptions(translate);
        case CONST.SEARCH.DATA_TYPES.TRIP:
            return shouldReturnTripRooms ? getTripRoomStatusOptions(translate) : getTripStatusOptions(translate);
        case CONST.SEARCH.DATA_TYPES.TASK:
            return getTaskStatusOptions(translate);
        case CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT:
        case CONST.SEARCH.DATA_TYPES.BILL:
            return getExpenseReportedStatusOptions(translate);
        case CONST.SEARCH.DATA_TYPES.EXPENSE:
        default:
            return getExpenseStatusOptions(translate);
    }
}

type HasOptionAvailability = {
    shouldShowTag: boolean;
    shouldShowCategory: boolean;
    shouldShowViolations: boolean;
};

type GetHasOptionsConfig = {
    policies?: OnyxCollection<OnyxTypes.Policy>;
    /** Skip workspace feature filtering so already-selected values still resolve to labels. */
    shouldShowAllOptions?: boolean;
    /**
     * Keep these values in the picker even when their workspace feature is off.
     * Needed so a saved/query selection like has:tag is not cleared when toggling another option.
     */
    selectedValues?: readonly string[];
};

/**
 * Which expense `has:` options can apply for the current user, based on accessible workspaces.
 * Pass an empty collection when the user has no workspaces so Tag/Category/Submitted/Approved violation stay hidden.
 * Violations show for any group workspace because expenses get violations even when Rules is off.
 */
function getHasOptionAvailability(policies: OnyxCollection<OnyxTypes.Policy> | undefined): HasOptionAvailability {
    let shouldShowTag = false;
    let shouldShowCategory = false;
    let shouldShowViolations = false;

    for (const policy of Object.values(policies ?? {})) {
        if (!policy || policy.isJoinRequestPending || !isGroupPolicy(policy)) {
            continue;
        }

        shouldShowTag ||= policy.areTagsEnabled === true;
        shouldShowCategory ||= policy.areCategoriesEnabled === true;
        shouldShowViolations = true;

        if (shouldShowTag && shouldShowCategory) {
            break;
        }
    }

    return {shouldShowTag, shouldShowCategory, shouldShowViolations};
}

/**
 * Options for the `has:` filter / autocomplete. Tag and Category require the matching workspace feature to be enabled;
 * Submitted violation and Approved violation require an accessible group workspace. Pass `policies` from the picker and autocomplete.
 * Pass `shouldShowAllOptions` for display/validation so already-selected values still resolve to labels.
 * Pass `selectedValues` in the picker so query/saved selections stay selectable until the user clears them.
 */
function getHasOptions(translate: LocalizedTranslate, type: SearchDataTypes, config: GetHasOptionsConfig = {}) {
    const {policies, shouldShowAllOptions = false, selectedValues} = config;

    switch (type) {
        case CONST.SEARCH.DATA_TYPES.EXPENSE: {
            const availability = shouldShowAllOptions ? {shouldShowTag: true, shouldShowCategory: true, shouldShowViolations: true} : getHasOptionAvailability(policies);
            const shouldShowTag = availability.shouldShowTag || !!selectedValues?.includes(CONST.SEARCH.HAS_VALUES.TAG);
            const shouldShowCategory = availability.shouldShowCategory || !!selectedValues?.includes(CONST.SEARCH.HAS_VALUES.CATEGORY);
            const shouldShowSubmittedViolation = availability.shouldShowViolations || !!selectedValues?.includes(CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION);
            const shouldShowApprovedViolation = availability.shouldShowViolations || !!selectedValues?.includes(CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION);
            return [
                {text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.RECEIPT]), value: CONST.SEARCH.HAS_VALUES.RECEIPT},
                {text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.ATTACHMENT]), value: CONST.SEARCH.HAS_VALUES.ATTACHMENT},
                ...(shouldShowTag ? [{text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.TAG]), value: CONST.SEARCH.HAS_VALUES.TAG}] : []),
                ...(shouldShowCategory ? [{text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.CATEGORY]), value: CONST.SEARCH.HAS_VALUES.CATEGORY}] : []),
                ...(shouldShowSubmittedViolation
                    ? [{text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION]), value: CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION}]
                    : []),
                ...(shouldShowApprovedViolation
                    ? [{text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]), value: CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION}]
                    : []),
            ];
        }
        case CONST.SEARCH.DATA_TYPES.CHAT:
            return [
                {text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.LINK]), value: CONST.SEARCH.HAS_VALUES.LINK},
                {text: translate(HAS_VALUE_TRANSLATION_KEYS[CONST.SEARCH.HAS_VALUES.ATTACHMENT]), value: CONST.SEARCH.HAS_VALUES.ATTACHMENT},
            ];
        default:
            return [];
    }
}

function formatTransactionViolationNames(violationNames: Set<string>, translate?: LocalizedTranslate): string | undefined {
    if (violationNames.size === 0) {
        return undefined;
    }

    // Labels are de-duplicated and sorted so the cell reads the same as the key the backend sorts this column by.
    const labels = translate ? new Set(Array.from(violationNames, (name) => getViolationDisplayName(name, translate))) : violationNames;
    const collator = getCollator(IntlStore.getCurrentLocale());
    return Array.from(labels)
        .sort((first, second) => collator.compare(first, second))
        .join(', ');
}

/**
 * Returns the names of the violations to show for a transaction based on the current `has` filter.
 * Submitted and approved violations are merged in a Set so a search that includes both filters
 * does not list the same violation twice.
 */
function getViolationNamesForTransaction(transaction: Pick<SearchTransaction, 'submittedViolations' | 'approvedViolations'>, has: HasFilterValues | undefined): Set<string> {
    return new Set<string>([
        ...(has?.includes(CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION) ? (transaction.submittedViolations ?? []) : []),
        ...(has?.includes(CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION) ? (transaction.approvedViolations ?? []) : []),
    ]);
}

/** Returns the violations to show for a transaction based on the current `has` filter, as one sorted label. */
function getViolationsForTransaction(
    transaction: Pick<SearchTransaction, 'submittedViolations' | 'approvedViolations'>,
    has: HasFilterValues | undefined,
    translate?: LocalizedTranslate,
): string | undefined {
    return formatTransactionViolationNames(getViolationNamesForTransaction(transaction, has), translate);
}

/**
 * @param hasSentInvoiceReport - Keeps the invoice option for a user who sent invoices but can't send them anymore, so they
 * can still filter for the invoices they sent. Received invoices don't count, since a `type:invoice` search never returns them.
 * @param hasBills - Shows the bill option for a user with the newDotBillPay beta who has at least one bill.
 */
function getTypeOptions(translate: LocalizedTranslate, policies: OnyxCollection<OnyxTypes.Policy>, currentUserLogin?: string, hasSentInvoiceReport = false, hasBills = false) {
    const typeOptions: Array<SingleSelectItem<SearchDataTypes>> = [
        {text: translate('common.expense'), value: CONST.SEARCH.DATA_TYPES.EXPENSE},
        {text: translate('common.expenseReport'), value: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
        {text: translate('workspace.common.bill'), value: CONST.SEARCH.DATA_TYPES.BILL},
        {text: translate('common.chat'), value: CONST.SEARCH.DATA_TYPES.CHAT},
        {text: translate('common.invoice'), value: CONST.SEARCH.DATA_TYPES.INVOICE},
        {text: translate('common.trip'), value: CONST.SEARCH.DATA_TYPES.TRIP},
        {text: translate('common.task'), value: CONST.SEARCH.DATA_TYPES.TASK},
    ];
    const shouldHideInvoiceOption = !hasSentInvoiceReport && !canSendInvoice(policies, currentUserLogin);

    return typeOptions.filter((typeOption) => {
        if (shouldHideInvoiceOption && typeOption.value === CONST.SEARCH.DATA_TYPES.INVOICE) {
            return false;
        }
        if (!hasBills && typeOption.value === CONST.SEARCH.DATA_TYPES.BILL) {
            return false;
        }
        return true;
    });
}

function getSortByOptions(columns: SearchColumnType[], translate: LocalizedTranslate, type?: SearchDataTypes) {
    const sortableColumns: Array<SingleSelectItem<SearchSortBy>> = [];
    for (const column of columns) {
        if (isColumnSortable(column)) {
            sortableColumns.push({text: translate(getSearchColumnTranslationKey(column, type)), value: getSortByForColumn(column)});
        }
    }
    return sortableColumns;
}

function getSortOrderOptions(translate: LocalizedTranslate) {
    return Object.values(CONST.SEARCH.SORT_ORDER).map<SingleSelectItem<SortOrder>>((value) => ({text: translate(`search.filters.sortOrder.${value}`), value}));
}

/**
 * The group-by options, in sections. Violation shows when the user has an accessible group workspace,
 * because expenses can have violations even when Rules is off.
 */
function getGroupBySections(translate: LocalizedTranslate, shouldShowViolationGroupBy = false): GroupBySection[] {
    const getOption = (groupBy: SearchGroupBy): SingleSelectItem<SearchGroupBy> => ({
        text: translate(`search.filters.groupBy.${groupBy}`),
        value: groupBy,
    });

    const sections: Array<Omit<GroupBySection, 'sectionIndex'>> = [
        {
            options: [getOption(CONST.SEARCH.GROUP_BY.FROM), getOption(CONST.SEARCH.GROUP_BY.CARD), getOption(CONST.SEARCH.GROUP_BY.APPROVER)],
        },
        {
            options: [
                getOption(CONST.SEARCH.GROUP_BY.CATEGORY),
                getOption(CONST.SEARCH.GROUP_BY.MERCHANT),
                getOption(CONST.SEARCH.GROUP_BY.TAG),
                ...(shouldShowViolationGroupBy ? [getOption(CONST.SEARCH.GROUP_BY.VIOLATION)] : []),
            ],
        },
        {
            options: [
                getOption(CONST.SEARCH.GROUP_BY.DAY),
                getOption(CONST.SEARCH.GROUP_BY.MONTH),
                getOption(CONST.SEARCH.GROUP_BY.WEEK),
                getOption(CONST.SEARCH.GROUP_BY.YEAR),
                getOption(CONST.SEARCH.GROUP_BY.QUARTER),
            ],
        },
        {
            options: [getOption(CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID)],
        },
    ];

    return sections.map((section, sectionIndex) => ({
        ...section,
        sectionIndex,
    }));
}

function getViewOptions(translate: LocalizedTranslate) {
    return Object.values(CONST.SEARCH.VIEW).map<SingleSelectItem<SearchView>>((value) => ({text: translate(`search.view.${value}`), value}));
}

/** The options the Spend footer's count selector offers, in display order. */
function getFooterCountItems(translate: LocalizedTranslate) {
    return [
        {text: translate('common.expenses'), value: CONST.SEARCH.FOOTER_COUNT.EXPENSES},
        {text: translate('common.reports'), value: CONST.SEARCH.FOOTER_COUNT.REPORTS},
    ] satisfies Array<SingleSelectItem<SearchFooterCount>>;
}

/**
 * The options the Spend footer's total selector offers, in display order. `Total spend` is the default and always
 * applies. The four aggregates are computed by the backend, so picking one re-runs the search.
 */
function getFooterTotalItems(translate: LocalizedTranslate) {
    const labels: Record<SearchFooterTotal, string> = {
        [CONST.SEARCH.FOOTER_TOTAL.TOTAL]: translate('common.spend'),
        [CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE]: translate('common.reimbursable'),
        [CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE]: translate('common.nonReimbursable'),
        [CONST.SEARCH.FOOTER_TOTAL.BILLABLE]: translate('common.billable'),
        [CONST.SEARCH.FOOTER_TOTAL.NON_BILLABLE]: translate('common.nonBillable'),
    };

    return Object.values(CONST.SEARCH.FOOTER_TOTAL).map<SingleSelectItem<SearchFooterTotal>>((value) => ({text: labels[value], value}));
}

function getCurrencyOptions(currencyList: OnyxTypes.CurrencyList, getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol']) {
    return Object.keys(currencyList).reduce(
        (options, currencyCode) => {
            if (!currencyList?.[currencyCode]?.retired) {
                options.push({text: `${currencyCode} - ${getCurrencySymbol(currencyCode)}`, value: currencyCode, searchableText: currencyList[currencyCode]?.name});
            }

            return options;
        },
        [] as Array<SingleSelectItem<string>>,
    );
}

function getFeedOptions(
    allCardFeeds: OnyxCollection<OnyxTypes.CardFeeds>,
    allCards: OnyxTypes.CardList | undefined,
    translate: LocalizedTranslate,
    localeCompare: LocaleContextProps['localeCompare'],
    feedKeysWithCards?: FeedKeysWithAssignedCards,
    policies?: OnyxCollection<OnyxTypes.Policy>,
    domains?: OnyxCollection<OnyxTypes.Domain>,
    expensifyCardSettings?: OnyxCollection<OnyxTypes.ExpensifyCardSettings>,
    searchFeedIDs?: string[],
) {
    return Object.values(getCardFeedsForDisplay(allCardFeeds, allCards, translate, feedKeysWithCards, policies, domains, expensifyCardSettings, searchFeedIDs))
        .map<MultiSelectItem<string>>((cardFeed) => ({
            text: cardFeed.name,
            value: cardFeed.id,
            // Domain/workspace shown as a second line so same-type feeds can be told apart.
            alternateText: cardFeed.subtitle,
        }))
        .sort((a, b) => localeCompare(a.text, b.text));
}

function getDatePresets(filterKey: SearchDateFilterKeys, hasFeed: boolean): SearchDatePreset[] {
    const commonPresets = [
        CONST.SEARCH.DATE_PRESETS.THIS_WEEK,
        CONST.SEARCH.DATE_PRESETS.THIS_MONTH,
        CONST.SEARCH.DATE_PRESETS.THIS_QUARTER,
        CONST.SEARCH.DATE_PRESETS.THIS_YEAR,
        CONST.SEARCH.DATE_PRESETS.LAST_WEEK,
        CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
        CONST.SEARCH.DATE_PRESETS.LAST_QUARTER,
        CONST.SEARCH.DATE_PRESETS.LAST_YEAR,
        CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS,
        CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS,
        CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS,
        CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS,
    ];

    switch (filterKey) {
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE:
            return commonPresets;
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED:
            return [...commonPresets, CONST.SEARCH.DATE_PRESETS.NEVER, ...(hasFeed ? [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT] : [])];
        default:
            return [...commonPresets, CONST.SEARCH.DATE_PRESETS.NEVER];
    }
}

/**
 * Checks if a string value is a date preset
 */
function isDatePreset(value: string | number | undefined): value is SearchDatePreset {
    if (typeof value !== 'string') {
        return false;
    }
    return Object.values(CONST.SEARCH.DATE_PRESETS).some((datePreset) => datePreset === value);
}

/**
 * Adjusts a time range based on date filters, intersecting preset ranges with additional constraints.
 * When combining date presets (e.g., `date:on=last_month`) with constraints (e.g., `date:>=2025-04-01`),
 * takes the intersection to narrow the range rather than overwriting it.
 *
 * @param timeRange - The base time range to adjust (e.g., a year/month/quarter range)
 * @param flatFilters - Optional array of date filter objects from the search query
 * @returns Adjusted time range that respects all date filters (intersected, not overwritten)
 */
function adjustTimeRangeToDateFilters(timeRange: {start: string; end: string}, dateFilters: QueryFilters | undefined): {start: string; end: string} {
    if (!dateFilters || dateFilters.length === 0) {
        return timeRange;
    }

    const flattenFilters = dateFilters.flatMap((filter) => filter.filters || []);

    const {start: timeRangeStart, end: timeRangeEnd} = timeRange;
    const equalToFilter = flattenFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);

    let limitsStart: string | undefined;
    let limitsEnd: string | undefined;
    // Date presets come with the equals operator, so we need to check if the value is a date preset
    if (equalToFilter?.value) {
        const value = String(equalToFilter.value);
        if (isDatePreset(value)) {
            const presetRange = getDateRangeForPreset(value);
            limitsStart = presetRange.start || undefined;
            limitsEnd = presetRange.end || undefined;
        } else {
            limitsStart = value;
            limitsEnd = value;
        }
    }

    let startLimitFilter = flattenFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO);
    if (startLimitFilter?.value) {
        const constraintStart = String(startLimitFilter.value);
        if (limitsStart) {
            limitsStart = limitsStart > constraintStart ? limitsStart : constraintStart;
        } else {
            limitsStart = constraintStart;
        }
    }

    startLimitFilter = flattenFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN);
    if (startLimitFilter?.value) {
        const date = parse(String(startLimitFilter.value), 'yyyy-MM-dd', new Date());
        const constraintStart = format(addDays(date, 1), 'yyyy-MM-dd');
        if (limitsStart) {
            limitsStart = limitsStart > constraintStart ? limitsStart : constraintStart;
        } else {
            limitsStart = constraintStart;
        }
    }

    let endLimitFilter = flattenFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO);
    if (endLimitFilter?.value) {
        const constraintEnd = String(endLimitFilter.value);
        if (limitsEnd) {
            limitsEnd = limitsEnd < constraintEnd ? limitsEnd : constraintEnd;
        } else {
            limitsEnd = constraintEnd;
        }
    }

    endLimitFilter = flattenFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN);
    if (endLimitFilter?.value) {
        const date = parse(String(endLimitFilter.value), 'yyyy-MM-dd', new Date());
        const constraintEnd = format(subDays(date, 1), 'yyyy-MM-dd');
        if (limitsEnd) {
            limitsEnd = limitsEnd < constraintEnd ? limitsEnd : constraintEnd;
        } else {
            limitsEnd = constraintEnd;
        }
    }

    let adjustedStart = timeRangeStart;
    if (limitsStart && limitsStart > timeRangeStart) {
        adjustedStart = limitsStart;
    }

    let adjustedEnd = timeRangeEnd;
    if (limitsEnd && limitsEnd < timeRangeEnd) {
        adjustedEnd = limitsEnd;
    }

    return {
        start: adjustedStart,
        end: adjustedEnd,
    };
}

const FILTER_TO_SYNTAX_KEY = {
    [FILTER_KEYS.DATE_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
    [FILTER_KEYS.DATE_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
    [FILTER_KEYS.DATE_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
    [FILTER_KEYS.DATE_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,

    [FILTER_KEYS.SUBMITTED_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
    [FILTER_KEYS.SUBMITTED_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
    [FILTER_KEYS.SUBMITTED_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
    [FILTER_KEYS.SUBMITTED_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,

    [FILTER_KEYS.ANY_SUBMISSION_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,
    [FILTER_KEYS.ANY_SUBMISSION_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,
    [FILTER_KEYS.ANY_SUBMISSION_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,
    [FILTER_KEYS.ANY_SUBMISSION_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,

    [FILTER_KEYS.APPROVED_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
    [FILTER_KEYS.APPROVED_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
    [FILTER_KEYS.APPROVED_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
    [FILTER_KEYS.APPROVED_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,

    [FILTER_KEYS.ANY_APPROVAL_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
    [FILTER_KEYS.ANY_APPROVAL_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
    [FILTER_KEYS.ANY_APPROVAL_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
    [FILTER_KEYS.ANY_APPROVAL_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,

    [FILTER_KEYS.PAID_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,
    [FILTER_KEYS.PAID_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,
    [FILTER_KEYS.PAID_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,
    [FILTER_KEYS.PAID_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID,

    [FILTER_KEYS.EXPORTED_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED,
    [FILTER_KEYS.EXPORTED_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED,
    [FILTER_KEYS.EXPORTED_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED,
    [FILTER_KEYS.EXPORTED_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED,

    [FILTER_KEYS.EXPORT_FAILED_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,
    [FILTER_KEYS.EXPORT_FAILED_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,
    [FILTER_KEYS.EXPORT_FAILED_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,
    [FILTER_KEYS.EXPORT_FAILED_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,

    [FILTER_KEYS.POSTED_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED,
    [FILTER_KEYS.POSTED_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED,
    [FILTER_KEYS.POSTED_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED,
    [FILTER_KEYS.POSTED_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED,

    [FILTER_KEYS.WITHDRAWN_ON]: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
    [FILTER_KEYS.WITHDRAWN_AFTER]: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
    [FILTER_KEYS.WITHDRAWN_BEFORE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
    [FILTER_KEYS.WITHDRAWN_RANGE]: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,

    [FILTER_KEYS.AMOUNT_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
    [FILTER_KEYS.AMOUNT_LESS_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
    [FILTER_KEYS.AMOUNT_GREATER_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
    [FILTER_KEYS.AMOUNT_GREATER_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
    [FILTER_KEYS.AMOUNT_LESS_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,

    [FILTER_KEYS.TOTAL_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
    [FILTER_KEYS.TOTAL_LESS_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
    [FILTER_KEYS.TOTAL_GREATER_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
    [FILTER_KEYS.TOTAL_GREATER_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,
    [FILTER_KEYS.TOTAL_LESS_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL,

    [FILTER_KEYS.CONVERTED_AMOUNT_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
    [FILTER_KEYS.CONVERTED_AMOUNT_LESS_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
    [FILTER_KEYS.CONVERTED_AMOUNT_GREATER_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
    [FILTER_KEYS.CONVERTED_AMOUNT_GREATER_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,
    [FILTER_KEYS.CONVERTED_AMOUNT_LESS_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT,

    [FILTER_KEYS.PURCHASE_AMOUNT_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
    [FILTER_KEYS.PURCHASE_AMOUNT_LESS_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
    [FILTER_KEYS.PURCHASE_AMOUNT_GREATER_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
    [FILTER_KEYS.PURCHASE_AMOUNT_GREATER_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,
    [FILTER_KEYS.PURCHASE_AMOUNT_LESS_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT,

    [FILTER_KEYS.AMOUNT_DEBITED_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED,
    [FILTER_KEYS.AMOUNT_DEBITED_LESS_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED,
    [FILTER_KEYS.AMOUNT_DEBITED_GREATER_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED,
    [FILTER_KEYS.AMOUNT_DEBITED_GREATER_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED,
    [FILTER_KEYS.AMOUNT_DEBITED_LESS_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED,

    [FILTER_KEYS.AMOUNT_REIMBURSED_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED,
    [FILTER_KEYS.AMOUNT_REIMBURSED_LESS_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED,
    [FILTER_KEYS.AMOUNT_REIMBURSED_GREATER_THAN]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED,
    [FILTER_KEYS.AMOUNT_REIMBURSED_GREATER_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED,
    [FILTER_KEYS.AMOUNT_REIMBURSED_LESS_THAN_OR_EQUAL_TO]: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED,
};

function isGroupedFilterKey(key: SearchAdvancedFiltersKey): key is keyof typeof FILTER_TO_SYNTAX_KEY {
    return key in FILTER_TO_SYNTAX_KEY;
}

type FilterView = {
    labelKey: TranslationPaths;
    icon: ExpensifyIconName;

    /** Label of the filter's chip in the filters bar, shared by the filter and its negation */
    filterSentryLabel: ValueOf<typeof CONST.SENTRY_LABEL.SEARCH.FILTER>;

    advancedFilterSentryLabel: ValueOf<typeof CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER>;

    /** Label of the apply button that applies the filter from its popup in the filters bar */
    applySentryLabel: ValueOf<typeof CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY>;
};

const FILTER_VIEW_MAP = {
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE]: {
        labelKey: 'task.assignee',
        icon: 'UserCheck',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.ASSIGNEE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.ASSIGNEE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.ASSIGNEE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE]: {
        labelKey: 'iou.attendees',
        icon: 'Users',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.ATTENDEE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.ATTENDEE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.ATTENDEE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT]: {
        labelKey: 'common.bankAccount',
        icon: 'Bank',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.BANK_ACCOUNT,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.BANK_ACCOUNT,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.BANK_ACCOUNT,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE]: {
        labelKey: 'search.filters.billable',
        icon: 'Paycheck',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.BILLABLE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.BILLABLE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.BILLABLE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID]: {
        labelKey: 'common.card',
        icon: 'CreditCard',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.CARD_ID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.CARD_ID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.CARD_ID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY]: {
        labelKey: 'common.category',
        icon: 'Folder',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.CATEGORY,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.CATEGORY,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.CATEGORY,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY]: {
        labelKey: 'common.currency',
        icon: 'MoneyCircle',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.CURRENCY,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.CURRENCY,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.CURRENCY,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED]: {
        labelKey: 'search.filters.rejected',
        icon: 'ThumbsDown',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.DECLINED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.DECLINED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.DECLINED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION]: {
        labelKey: 'common.description',
        icon: 'Document',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.DESCRIPTION,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.DESCRIPTION,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.DESCRIPTION,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE]: {
        labelKey: 'search.expenseType',
        icon: 'ExpenseCopy',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.EXPENSE_TYPE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.EXPENSE_TYPE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.EXPENSE_TYPE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE]: {
        labelKey: 'search.receiptType',
        icon: 'Receipt',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.RECEIPT_TYPE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.RECEIPT_TYPE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.RECEIPT_TYPE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION]: {
        labelKey: 'search.violation',
        icon: 'Flag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.VIOLATION,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.VIOLATION,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.VIOLATION,
    },
    [CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS]: {
        labelKey: 'search.filters.excludedViolations',
        icon: 'Flag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.EXCLUDED_VIOLATIONS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.EXCLUDED_VIOLATIONS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.EXCLUDED_VIOLATIONS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE]: {
        labelKey: 'search.filters.travelType.label',
        icon: 'Plane',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TRAVEL_TYPE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TRAVEL_TYPE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TRAVEL_TYPE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM]: {
        labelKey: 'search.filters.travelPlatform.label',
        icon: 'Monitor',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TRAVEL_PLATFORM,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TRAVEL_PLATFORM,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TRAVEL_PLATFORM,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS]: {
        labelKey: 'search.filters.transactionStatus.label',
        icon: 'CreditCardHourglass',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TRANSACTION_STATUS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TRANSACTION_STATUS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TRANSACTION_STATUS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO]: {
        labelKey: 'search.exportedTo',
        icon: 'Export',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.EXPORTED_TO,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.EXPORTED_TO,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.EXPORTED_TO,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED]: {
        labelKey: 'search.filters.feed',
        icon: 'CreditCardMultiple',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.FEED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.FEED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.FEED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM]: {
        labelKey: 'common.from',
        icon: 'User',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.FROM,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.FROM,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.FROM,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER]: {
        labelKey: 'common.approver',
        icon: 'UserCheck',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.APPROVER,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.APPROVER,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.APPROVER,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS]: {
        labelKey: 'search.has',
        icon: 'Paperclip',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.HAS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.HAS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.HAS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD]: {
        labelKey: 'search.filters.held',
        icon: 'Stopwatch',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.HELD,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.HELD,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.HELD,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.IN]: {
        labelKey: 'common.in',
        icon: 'Inbox',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.IN,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.IN,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.IN,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.IS]: {
        labelKey: 'search.filters.is',
        icon: 'DotIndicatorUnfilled',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.IS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.IS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.IS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD]: {
        labelKey: 'search.filters.keyword',
        icon: 'Bookmark',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.KEYWORD,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.KEYWORD,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.KEYWORD,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT]: {
        labelKey: 'common.merchant',
        icon: 'Basket',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.MERCHANT,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.MERCHANT,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.MERCHANT,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY]: {
        labelKey: 'search.filters.paidBy',
        icon: 'MoneyBag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.PAID_BY,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.PAID_BY,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.PAID_BY,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID]: {
        labelKey: 'workspace.common.workspace',
        icon: 'Building',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.POLICY_ID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.POLICY_ID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.POLICY_ID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY]: {
        labelKey: 'search.filters.purchaseCurrency',
        icon: 'MoneyCircle',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.PURCHASE_CURRENCY,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.PURCHASE_CURRENCY,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.PURCHASE_CURRENCY,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE]: {
        labelKey: 'common.reimbursable',
        icon: 'Paycheck',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.REIMBURSABLE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.REIMBURSABLE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.REIMBURSABLE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID]: {
        labelKey: 'common.reportID',
        icon: 'Fingerprint',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.REPORT_ID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.REPORT_ID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.REPORT_ID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_ID]: {
        labelKey: 'common.transactionID',
        icon: 'Fingerprint',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TRANSACTION_ID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TRANSACTION_ID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TRANSACTION_ID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS]: {
        labelKey: 'common.status',
        icon: 'DotIndicator',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.STATUS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.STATUS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.STATUS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG]: {
        labelKey: 'common.tag',
        icon: 'Tag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TAG,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TAG,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TAG,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR]: {
        labelKey: 'common.vendor',
        icon: 'Building',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.VENDOR,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.VENDOR,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.VENDOR,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE]: {
        labelKey: 'workspace.taxes.taxRate',
        icon: 'Percent',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TAX_RATE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TAX_RATE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TAX_RATE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE]: {
        labelKey: 'common.type',
        icon: 'Cash',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TYPE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TYPE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TYPE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TO]: {
        labelKey: 'common.to',
        icon: 'UserArrowLeft',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TO,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TO,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TO,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE]: {
        labelKey: 'common.title',
        icon: 'Bookmark',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TITLE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TITLE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TITLE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_USER_ID]: {
        labelKey: 'workspace.common.customField1',
        icon: 'Pencil',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.SUBMITTER_USER_ID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.SUBMITTER_USER_ID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.SUBMITTER_USER_ID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_PAYROLL_ID]: {
        labelKey: 'workspace.common.customField2',
        icon: 'Pencil',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.SUBMITTER_PAYROLL_ID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.SUBMITTER_PAYROLL_ID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.SUBMITTER_PAYROLL_ID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.ORDER_DEAL_NUMBERS]: {
        labelKey: 'common.internationalReimbursementIDs',
        icon: 'Hashtag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.ORDER_DEAL_NUMBERS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.ORDER_DEAL_NUMBERS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.ORDER_DEAL_NUMBERS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID]: {
        labelKey: 'common.withdrawalID',
        icon: 'Fingerprint',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.WITHDRAWAL_ID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.WITHDRAWAL_ID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.WITHDRAWAL_ID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE]: {
        labelKey: 'search.withdrawalType',
        icon: 'Cash',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.WITHDRAWAL_TYPE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.WITHDRAWAL_TYPE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.WITHDRAWAL_TYPE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS]: {
        labelKey: 'common.withdrawalStatus',
        icon: 'DotIndicator',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.WITHDRAWAL_STATUS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.WITHDRAWAL_STATUS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.WITHDRAWAL_STATUS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS]: {
        labelKey: 'common.paidStatus',
        icon: 'MoneyBag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.PAID_STATUS,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.PAID_STATUS,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.PAID_STATUS,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE]: {
        labelKey: 'search.filters.approvalChange.label',
        icon: 'Workflows',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.APPROVAL_CHANGE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.APPROVAL_CHANGE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.APPROVAL_CHANGE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE]: {
        labelKey: 'search.filters.approvalType.label',
        icon: 'UserCheck',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.APPROVAL_TYPE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.APPROVAL_TYPE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.APPROVAL_TYPE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT]: {
        labelKey: 'iou.amount',
        icon: 'Coins',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.AMOUNT,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.AMOUNT,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.AMOUNT,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT]: {
        labelKey: 'common.convertedAmount',
        icon: 'Coins',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.CONVERTED_AMOUNT,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.CONVERTED_AMOUNT,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.CONVERTED_AMOUNT,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT]: {
        labelKey: 'common.purchaseAmount',
        icon: 'Coins',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.PURCHASE_AMOUNT,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.PURCHASE_AMOUNT,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.PURCHASE_AMOUNT,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED]: {
        labelKey: 'common.amountDebited',
        icon: 'Coins',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.AMOUNT_DEBITED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.AMOUNT_DEBITED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.AMOUNT_DEBITED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED]: {
        labelKey: 'common.amountReimbursed',
        icon: 'Coins',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.AMOUNT_REIMBURSED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.AMOUNT_REIMBURSED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.AMOUNT_REIMBURSED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL]: {
        labelKey: 'common.total',
        icon: 'Coins',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.TOTAL,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.TOTAL,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.TOTAL,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE]: {
        labelKey: 'common.date',
        icon: 'CalendarSolid',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.DATE,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.DATE,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.DATE,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED]: {
        labelKey: 'search.filters.approved',
        icon: 'ThumbsUp',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.APPROVED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.APPROVED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.APPROVED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL]: {
        labelKey: 'search.filters.anyApproval',
        icon: 'ThumbsUp',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.ANY_APPROVAL,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.ANY_APPROVAL,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.ANY_APPROVAL,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED]: {
        labelKey: 'search.filters.submitted',
        icon: 'Send',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.SUBMITTED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.SUBMITTED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.SUBMITTED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION]: {
        labelKey: 'search.filters.anySubmission',
        icon: 'Send',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.ANY_SUBMISSION,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.ANY_SUBMISSION,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.ANY_SUBMISSION,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID]: {
        labelKey: 'search.filters.paid',
        icon: 'MoneyBag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.PAID,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.PAID,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.PAID,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED]: {
        labelKey: 'search.filters.exported',
        icon: 'Export',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.EXPORTED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.EXPORTED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.EXPORTED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED]: {
        labelKey: 'search.filters.exportFailed',
        icon: 'Export',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.EXPORT_FAILED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.EXPORT_FAILED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.EXPORT_FAILED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED]: {
        labelKey: 'search.filters.posted',
        icon: 'Paycheck',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.POSTED,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.POSTED,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.POSTED,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN]: {
        labelKey: 'search.filters.withdrawn',
        icon: 'CalendarSolid',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.WITHDRAWN,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.WITHDRAWN,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.WITHDRAWN,
    },
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD]: {
        labelKey: 'workspace.common.reportField',
        icon: 'Tag',
        filterSentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER.REPORT_FIELD,
        advancedFilterSentryLabel: CONST.SENTRY_LABEL.SEARCH.ADVANCED_FILTER.REPORT_FIELD,
        applySentryLabel: CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.REPORT_FIELD,
    },
} satisfies Partial<Record<SyntaxFilterKey | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS, FilterView>>;

function getDateDisplayValue(syntaxKey: SearchDateFilterKeys, form: Partial<SearchAdvancedFiltersForm>, translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined): string {
    const key = getDateFilterKeys(syntaxKey);
    const on = form[key.dateOnKey];
    const after = form[key.dateAfterKey];
    const before = form[key.dateBeforeKey];
    const range = form[key.dateRangeKey];
    const parts: string[] = [];

    if (on) {
        if (isSearchDatePreset(on)) {
            parts.push(translate(`search.filters.date.presets.${on}`));
        } else {
            const formattedOn = DateUtils.formatToReadableString(on, dateFnsLocale);
            if (formattedOn) {
                parts.push(`${translate('common.on')} ${formattedOn}`);
            }
        }
    }

    if (after) {
        parts.push(`${translate('common.after')} ${DateUtils.formatToReadableString(after, dateFnsLocale)}`);
    }

    if (before) {
        parts.push(`${translate('common.before')} ${DateUtils.formatToReadableString(before, dateFnsLocale)}`);
    }

    if (range) {
        const rangeDisplay = getDateRangeDisplayValueFromFormValue(dateFnsLocale, range, undefined, undefined, true);
        if (rangeDisplay) {
            parts.push(rangeDisplay);
        }
    }

    return parts.join(', ');
}

function getAmountDisplayValue(
    syntaxKey: SearchAmountFilterKeys,
    form: Partial<SearchAdvancedFiltersForm>,
    translate: LocalizedTranslate,
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
): string | undefined {
    const lessThanOrEqualTo = form[`${syntaxKey}${CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO}`];
    const greaterThanOrEqualTo = form[`${syntaxKey}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO}`];
    const exclusiveLessThan = form[`${syntaxKey}${CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN}`];
    const exclusiveGreaterThan = form[`${syntaxKey}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN}`];
    const lessThan = exclusiveLessThan ?? lessThanOrEqualTo;
    const greaterThan = exclusiveGreaterThan ?? greaterThanOrEqualTo;
    const equalTo = form[`${syntaxKey}${CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO}`];

    const formatAmount = (val: string) => getAmountFilterDisplayValue(val, convertToDisplayStringWithoutCurrency);

    if (equalTo) {
        return translate('search.filters.amount.equalTo', formatAmount(equalTo));
    }
    if ((exclusiveLessThan && lessThanOrEqualTo) || (exclusiveGreaterThan && greaterThanOrEqualTo)) {
        const comparisons = [
            exclusiveGreaterThan && translate('search.filters.amount.greaterThan', formatAmount(exclusiveGreaterThan)),
            greaterThanOrEqualTo && translate('search.filters.amount.greaterThanOrEqualTo', formatAmount(greaterThanOrEqualTo)),
            exclusiveLessThan && translate('search.filters.amount.lessThan', formatAmount(exclusiveLessThan)),
            lessThanOrEqualTo && translate('search.filters.amount.lessThanOrEqualTo', formatAmount(lessThanOrEqualTo)),
        ];
        return comparisons.filter(Boolean).join(', ');
    }
    if (lessThan && greaterThan) {
        return translate('search.filters.amount.between', formatAmount(greaterThan), formatAmount(lessThan));
    }
    if (lessThan) {
        return translate(lessThanOrEqualTo ? 'search.filters.amount.lessThanOrEqualTo' : 'search.filters.amount.lessThan', formatAmount(lessThan));
    }
    if (greaterThan) {
        return translate(greaterThanOrEqualTo ? 'search.filters.amount.greaterThanOrEqualTo' : 'search.filters.amount.greaterThan', formatAmount(greaterThan));
    }
    return undefined;
}

function getReportFieldDisplayValue(form: Partial<SearchAdvancedFiltersForm>, translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined): string {
    const values: string[] = [];

    for (const [fieldKey, fieldValue] of Object.entries(form)) {
        if (fieldKey.startsWith(CONST.SEARCH.REPORT_FIELD.NOT_PREFIX) || typeof fieldValue !== 'string' || !fieldValue || !fieldKey.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX)) {
            continue;
        }

        const fieldName = fieldKey
            .replace(CONST.SEARCH.REPORT_FIELD.ON_PREFIX, '')
            .replace(CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX, '')
            .replace(CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX, '')
            .replace(CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX, '')
            .replace(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX, '')
            .split('-')
            .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
            .join(' ');

        if (fieldKey.startsWith(CONST.SEARCH.REPORT_FIELD.ON_PREFIX)) {
            const dateString = isSearchDatePreset(fieldValue) ? translate(`search.filters.date.presets.${fieldValue}`) : translate('search.filters.date.on', fieldValue);

            values.push(translate('search.filters.reportField', fieldName, dateString.toLowerCase()));
        }

        if (fieldKey.startsWith(CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX)) {
            const dateString = translate('search.filters.date.after', fieldValue).toLowerCase();
            values.push(translate('search.filters.reportField', fieldName, dateString.toLowerCase()));
        }

        if (fieldKey.startsWith(CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX)) {
            const dateString = translate('search.filters.date.before', fieldValue).toLowerCase();
            values.push(translate('search.filters.reportField', fieldName, dateString.toLowerCase()));
        }

        if (fieldKey.startsWith(CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX)) {
            const rangeDisplay = getDateRangeDisplayValueFromFormValue(dateFnsLocale, fieldValue, undefined, undefined, true);
            if (rangeDisplay) {
                values.push(translate('search.filters.reportField', fieldName, `${translate('common.range')}: ${rangeDisplay}`.toLowerCase()));
            }
        }

        if (fieldKey.startsWith(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX)) {
            const valueString = translate('search.filters.reportField', fieldName, fieldValue);
            values.push(valueString);
        }
    }

    return values.join(', ');
}

function getDisplayValue(
    key: SearchAdvancedFiltersKey,
    form: Partial<SearchAdvancedFiltersForm>,
    type: SearchDataTypes,
    translate: LocalizedTranslate,
    localeCompare: LocaleContextProps['localeCompare'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
) {
    if (key === FILTER_KEYS.TYPE) {
        const filterValue = form[key];
        if (filterValue === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) {
            return translate('common.expenseReport');
        }
        if (filterValue === CONST.SEARCH.DATA_TYPES.BILL) {
            return translate('workspace.common.bill');
        }
        return filterValue ? translate(`common.${filterValue}`) : undefined;
    }

    if (key === FILTER_KEYS.TAG || key === FILTER_KEYS.CATEGORY) {
        const mapFn =
            key === FILTER_KEYS.TAG
                ? (value: string) => (value === CONST.SEARCH.TAG_EMPTY_VALUE ? translate('search.noTag') : getCleanedTagName(value))
                : (value: string) => (value === CONST.SEARCH.CATEGORY_EMPTY_VALUE ? translate('search.noCategory') : value);

        return form[key]
            ?.sort((a, b) => sortOptionsWithEmptyValue(a, b, localeCompare))
            .map(mapFn)
            .join(', ');
    }

    if (key === FILTER_KEYS.VENDOR || key === FILTER_KEYS.VENDOR_NOT) {
        return form[key]
            ?.sort((a, b) => sortOptionsWithEmptyValue(a, b, localeCompare))
            .map((value) => (value === CONST.SEARCH.VENDOR_EMPTY_VALUE ? translate('search.noVendor') : value))
            .join(', ');
    }

    // Bare amounts are stored in hundredths, so they need formatting to read as the amount typed in the query
    if (isAmountFilterKey(removeNegation(key))) {
        return getAmountFilterDisplayValue(form[key]?.toString(), convertToDisplayStringWithoutCurrency);
    }

    if (key === FILTER_KEYS.CURRENCY || key === FILTER_KEYS.CURRENCY_NOT || key === FILTER_KEYS.PURCHASE_CURRENCY || key === FILTER_KEYS.PURCHASE_CURRENCY_NOT) {
        return form[key]?.sort(localeCompare).join(', ');
    }

    if (
        key === FILTER_KEYS.BILLABLE ||
        key === FILTER_KEYS.BILLABLE_NOT ||
        key === FILTER_KEYS.REIMBURSABLE ||
        key === FILTER_KEYS.REIMBURSABLE_NOT ||
        key === FILTER_KEYS.DECLINED ||
        key === FILTER_KEYS.DECLINED_NOT ||
        key === FILTER_KEYS.HELD ||
        key === FILTER_KEYS.HELD_NOT
    ) {
        const formValue = form[key];
        return formValue ? translate(`common.${formValue}`) : undefined;
    }

    if (key === FILTER_KEYS.WITHDRAWAL_TYPE) {
        const withdrawalType = form[key];
        return withdrawalType ? translate(`search.filters.withdrawalType.${withdrawalType}`) : undefined;
    }

    if (key === FILTER_KEYS.WITHDRAWAL_STATUS) {
        return getWithdrawalStatusDisplayText(form[key], translate);
    }

    if (key === FILTER_KEYS.PAID_STATUS) {
        return getPaidStatusDisplayText(form[key], translate);
    }

    if (key === FILTER_KEYS.APPROVAL_CHANGE || key === FILTER_KEYS.APPROVAL_CHANGE_NOT) {
        return getSelectedOptionsDisplayText(form[key], getApprovalChangeOptions(translate));
    }

    if (key === FILTER_KEYS.APPROVAL_TYPE || key === FILTER_KEYS.APPROVAL_TYPE_NOT) {
        return getSelectedOptionsDisplayText(form[key], getApprovalTypeOptions(translate));
    }

    if (key === FILTER_KEYS.STATUS || key === FILTER_KEYS.STATUS_NOT) {
        const status = form[key];
        if (!status?.length) {
            return;
        }
        // Trip rooms statuses only come from beta queries and current/past from the rest, so both sets are labelled
        const statusOptions = type === CONST.SEARCH.DATA_TYPES.TRIP ? [...getTripRoomStatusOptions(translate), ...getTripStatusOptions(translate)] : getStatusOptions(translate, type);
        return statusOptions
            .filter((option) => status.includes(option.value))
            .map((option) => option.text)
            .join(', ');
    }

    if (key === FILTER_KEYS.IS) {
        const formValue = form[key];
        return formValue?.map((option) => translate(`common.${option}`)).join(', ');
    }

    if (key === FILTER_KEYS.HAS || key === FILTER_KEYS.HAS_NOT) {
        const hasValues = form[key];
        if (!hasValues?.length) {
            return;
        }
        const hasOptions = getHasOptions(translate, type, {shouldShowAllOptions: true});
        return hasOptions
            .filter((option) => hasValues.includes(option.value))
            .map((option) => option.text)
            .join(', ');
    }

    if (
        key === FILTER_KEYS.FROM ||
        key === FILTER_KEYS.FROM_NOT ||
        key === FILTER_KEYS.APPROVER ||
        key === FILTER_KEYS.APPROVER_NOT ||
        key === FILTER_KEYS.TO ||
        key === FILTER_KEYS.TO_NOT ||
        key === FILTER_KEYS.ATTENDEE ||
        key === FILTER_KEYS.ASSIGNEE ||
        key === FILTER_KEYS.PAID_BY ||
        key === FILTER_KEYS.PAID_BY_NOT ||
        key === FILTER_KEYS.TAX_RATE ||
        key === FILTER_KEYS.IN ||
        key === FILTER_KEYS.BANK_ACCOUNT ||
        key === FILTER_KEYS.FEED ||
        key === FILTER_KEYS.POLICY_ID ||
        key === FILTER_KEYS.POLICY_ID_NOT
    ) {
        return form[key];
    }

    if (key === FILTER_KEYS.EXPENSE_TYPE) {
        return form[key]?.map((expenseType) => translate(getExpenseTypeTranslationKey(expenseType))).join(', ');
    }

    if (key === FILTER_KEYS.RECEIPT_TYPE) {
        return form[key]?.map((receiptType) => translate(getReceiptTypeTranslationKey(receiptType))).join(', ');
    }

    if (key === FILTER_KEYS.VIOLATION || key === FILTER_KEYS.VIOLATION_NOT || key === FILTER_KEYS.EXCLUDED_VIOLATIONS) {
        return form[key]?.map((violationName) => getViolationDisplayName(violationName, translate)).join(', ');
    }

    if (key === FILTER_KEYS.TRAVEL_TYPE || key === FILTER_KEYS.TRAVEL_TYPE_NOT) {
        return form[key]?.map((travelType) => getTravelTypeDisplayName(travelType, translate)).join(', ');
    }

    if (key === FILTER_KEYS.TRAVEL_PLATFORM || key === FILTER_KEYS.TRAVEL_PLATFORM_NOT) {
        return form[key]?.map((travelPlatform) => getTravelPlatformDisplayName(travelPlatform, translate)).join(', ');
    }

    if (key === FILTER_KEYS.MERCHANT) {
        const merchant = form[key];
        if (!merchant) {
            return;
        }

        const matchTypeKey = form[FILTER_KEYS.MERCHANT_OPERATOR] === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO ? 'search.filters.merchant.equalTo' : 'search.filters.merchant.contains';
        return translate(matchTypeKey, merchant);
    }

    if (key === FILTER_KEYS.TRANSACTION_STATUS) {
        const transactionStatus = form[key];
        return transactionStatus ? translate(`search.filters.transactionStatus.${transactionStatus}`) : undefined;
    }

    if (key === FILTER_KEYS.EXPORTED_TO || key === FILTER_KEYS.EXPORTED_TO_NOT) {
        return form[key]?.map(getExportedToDisplayName).join(', ');
    }

    const formValue = form[key];
    return Array.isArray(formValue) ? formValue.join(', ') : formValue;
}

function getFilterNegatableValue<K extends ListFilterContentProps['baseFilterKey'] | TextInputFilterContentProps['baseFilterKey']>(
    baseFilterKey: K,
    values: (Partial<SearchAdvancedFiltersForm> & Partial<Record<`${K}${typeof CONST.SEARCH.NOT_MODIFIER}`, SearchAdvancedFiltersForm[K]>>) | undefined,
): {
    isNegated: boolean;
    value: SearchAdvancedFiltersForm[K] | undefined;
} {
    const negatedFilterKey = `${baseFilterKey}${CONST.SEARCH.NOT_MODIFIER}` as const;
    const negatedValue = values?.[negatedFilterKey];
    return {isNegated: !!negatedValue, value: negatedValue ?? values?.[baseFilterKey]};
}

/** Whether the values the content of `baseFilterKey` reads differ between two versions of the form. */
function hasFilterContentValuesChanged(
    baseFilterKey: SearchFilter['key'],
    previousValues: Partial<SearchAdvancedFiltersForm> | undefined,
    values: Partial<SearchAdvancedFiltersForm> | undefined,
): boolean {
    if (previousValues === values) {
        return false;
    }

    if (isAmountFilterKey(baseFilterKey)) {
        const modifiers = Object.values(CONST.SEARCH.AMOUNT_MODIFIERS);
        return modifiers.some((modifier) => previousValues?.[`${baseFilterKey}${modifier}`] !== values?.[`${baseFilterKey}${modifier}`]);
    }

    if (isDateFilterKey(baseFilterKey)) {
        const modifiers = [CONST.SEARCH.DATE_MODIFIERS.ON, CONST.SEARCH.DATE_MODIFIERS.AFTER, CONST.SEARCH.DATE_MODIFIERS.BEFORE, CONST.SEARCH.DATE_MODIFIERS.RANGE];
        return (
            !!previousValues?.feed !== !!values?.feed || modifiers.some((modifier) => !deepEqual(previousValues?.[`${baseFilterKey}${modifier}`], values?.[`${baseFilterKey}${modifier}`]))
        );
    }

    // The report field content is handed the whole form, so anything in it counts.
    if (baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD) {
        return !deepEqual(previousValues, values);
    }

    if (!deepEqual(getFilterNegatableValue(baseFilterKey, previousValues), getFilterNegatableValue(baseFilterKey, values))) {
        return true;
    }

    // The Merchant content also reads its match type.
    if (baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT) {
        return previousValues?.[FILTER_KEYS.MERCHANT_OPERATOR] !== values?.[FILTER_KEYS.MERCHANT_OPERATOR];
    }

    if (isTextFilterKey(baseFilterKey)) {
        return false;
    }

    // A list content also reads the search type and the workspace filter, which decide the options it offers.
    const policyIDKey = CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID;
    return previousValues?.type !== values?.type || !deepEqual(getFilterNegatableValue(policyIDKey, previousValues), getFilterNegatableValue(policyIDKey, values));
}

function getLabelValue(key: SearchAdvancedFiltersKey, labelKey: TranslationPaths | undefined, translate: LocalizedTranslate) {
    if (!labelKey) {
        return undefined;
    }

    const prefix = isFilterNegated(key) ? CONST.SEARCH.NOT_PREFIX : '';
    return `${prefix}${translate(labelKey)}`;
}

function shouldShowFilter(skipFilters: Set<SearchAdvancedFiltersKey> | undefined, key: SearchAdvancedFiltersKey, value: ValueOf<SearchAdvancedFiltersForm>, type: SearchDataTypes) {
    return !skipFilters?.has(key) && isFilterSupported(key, type) && value && (!Array.isArray(value) || value.length > 0);
}

function isTextFilterKey(key: string): key is SearchTextFilterKeys {
    return (TEXT_FILTER_KEYS as Set<string>).has(key);
}

function isAmountFilterKey(key: string): key is SearchAmountFilterKeys {
    return AMOUNT_FILTER_KEYS.some((amountFilterKey) => amountFilterKey === key);
}

function isDateFilterKey(key: string): key is Exclude<SearchDateFilterKeys, ReportFieldTextKey> {
    return DATE_FILTER_KEYS.some((dateFilterKey) => dateFilterKey === key);
}

function isReportFieldKey(key: string): key is ReportFieldKey {
    return key.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX);
}

/**
 * Normalizes any report field key (`reportFieldOn-`, `reportFieldNot-`, ...) to the plain `reportField-<name>` form that
 * search query filters hold. Every prefix ends in a hyphen, and the field name itself may contain hyphens, so only the
 * first one is treated as the separator.
 */
function getReportFieldTextKey(key: ReportFieldKey): ReportFieldTextKey {
    const reportFieldName = key.slice(key.indexOf('-') + 1);
    return `${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}${reportFieldName}`;
}

type SearchFilter = {
    key: keyof typeof FILTER_VIEW_MAP;
    /** Unique per filter, unlike `key` which is shared by a filter and its negation (e.g. `status` and `statusNot`) */
    id: MappedFilterKey;
    label: string;
    value: string | string[];
};

type MappedFilterKey = SearchFilter['key'] | Extract<SearchAdvancedFiltersKey, `${SearchFilter['key']}${typeof CONST.SEARCH.NOT_MODIFIER}`>;

function isMappedFilterKey(key: string): key is MappedFilterKey {
    return hasKey(FILTER_VIEW_MAP, removeNegation(key));
}

function getFilterViewLabelKey(filterKey: keyof typeof FILTER_VIEW_MAP, type?: SearchDataTypes): TranslationPaths {
    if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE && (isCreatedDateType(type) || type === CONST.SEARCH.DATA_TYPES.INVOICE)) {
        return 'search.filters.createdDate';
    }
    return FILTER_VIEW_MAP[filterKey].labelKey;
}

function isLabelMatchingSearchValue(label: string, searchValue: string): boolean {
    return tokenizedSearch([label], searchValue, (item) => [item]).length > 0;
}

function isFilterMatchingSearchValue(filterKey: keyof typeof FILTER_VIEW_MAP, type: SearchDataTypes | undefined, searchValue: string, translate: LocalizedTranslate): boolean {
    return isLabelMatchingSearchValue(translate(getFilterViewLabelKey(filterKey, type)), searchValue);
}

/** Keeps the filters whose label contains every word of the search value, dropping the sections left empty. */
function getMatchingFilters(
    filters: Array<Array<SearchFilter['key']>>,
    type: SearchDataTypes | undefined,
    searchValue: string,
    translate: LocalizedTranslate,
): Array<Array<SearchFilter['key']>> {
    return filters.map((section) => section.filter((filterKey) => isFilterMatchingSearchValue(filterKey, type, searchValue, translate))).filter((section) => section.length > 0);
}

function mapFiltersFormToLabelValueList(
    searchAdvancedFiltersForm: Partial<SearchAdvancedFiltersForm>,
    defaultSearchQueryFilterKeys: Set<SearchFilterKey>,
    skipFilters: Set<SearchAdvancedFiltersKey> | undefined,
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    localeCompare: LocaleContextProps['localeCompare'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
): SearchFilter[];
function mapFiltersFormToLabelValueList<T extends Record<string, unknown>>(
    searchAdvancedFiltersForm: Partial<SearchAdvancedFiltersForm>,
    defaultSearchQueryFilterKeys: Set<SearchFilterKey>,
    skipFilters: Set<SearchAdvancedFiltersKey> | undefined,
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    localeCompare: LocaleContextProps['localeCompare'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
    mapper: (filterKey: MappedFilterKey, isDefault: boolean) => T,
): Array<SearchFilter & T>;
function mapFiltersFormToLabelValueList(
    searchAdvancedFiltersForm: Partial<SearchAdvancedFiltersForm>,
    defaultSearchQueryFilterKeys: Set<SearchFilterKey>,
    skipFilters: Set<SearchAdvancedFiltersKey> | undefined,
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    localeCompare: LocaleContextProps['localeCompare'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
    mapper?: (filterKey: MappedFilterKey, isDefault: boolean) => Record<string, unknown>,
): SearchFilter[] {
    const defaultFilters: SearchFilter[] = [];
    const nonDefaultFilters: SearchFilter[] = [];
    const addedGroups = new Set<SearchDateFilterKeys | SearchAmountFilterKeys | typeof CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX>();
    const type = searchAdvancedFiltersForm.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE;

    for (const key of getObjectKeys(searchAdvancedFiltersForm)) {
        // The form's own fields are not filters
        if (key === 'isLoading' || key === 'errors' || key === 'errorFields' || !shouldShowFilter(skipFilters, key, searchAdvancedFiltersForm[key], type)) {
            continue;
        }

        // Handle grouped filters (date, amount) - only add once per group
        if (isGroupedFilterKey(key)) {
            const syntax = FILTER_TO_SYNTAX_KEY[key];
            if (addedGroups.has(syntax)) {
                continue;
            }

            const displayValue = isAmountFilterKey(syntax)
                ? getAmountDisplayValue(syntax, searchAdvancedFiltersForm, translate, convertToDisplayStringWithoutCurrency)
                : getDateDisplayValue(syntax, searchAdvancedFiltersForm, translate, dateFnsLocale);
            const label = getFilterViewLabelKey(syntax, type);

            if (displayValue && label) {
                addedGroups.add(syntax);
                const isDefault = defaultSearchQueryFilterKeys.has(syntax);
                (isDefault ? defaultFilters : nonDefaultFilters).push({key: syntax, id: syntax, label: translate(label), value: displayValue, ...mapper?.(syntax, isDefault)});
            }
            continue;
        }

        // Handle report field filters - only add once
        if (isReportFieldKey(key)) {
            if (addedGroups.has(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX)) {
                continue;
            }

            const value = getReportFieldDisplayValue(searchAdvancedFiltersForm, translate, dateFnsLocale);
            if (value) {
                addedGroups.add(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX);
                const isDefault = defaultSearchQueryFilterKeys.has(getReportFieldTextKey(key));
                const extra = mapper?.(CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD, isDefault);
                (isDefault ? defaultFilters : nonDefaultFilters).push({
                    key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD,
                    id: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD,
                    label: translate('workspace.common.reportField'),
                    value,
                    ...extra,
                });
            }
            continue;
        }

        // Handle regular filters
        if (!isMappedFilterKey(key)) {
            continue;
        }

        const baseKey = removeNegation(key);
        const labelKey = FILTER_VIEW_MAP[baseKey].labelKey;
        const value = getDisplayValue(key, searchAdvancedFiltersForm, type, translate, localeCompare, convertToDisplayStringWithoutCurrency);
        const label = getLabelValue(key, labelKey, translate);

        if (label && value && !(Array.isArray(value) && value.length === 0)) {
            const isDefault = defaultSearchQueryFilterKeys.has(baseKey);
            (isDefault ? defaultFilters : nonDefaultFilters).push({key: baseKey, id: key, label, value, ...mapper?.(key, isDefault)});
        }
    }

    return [...defaultFilters, ...nonDefaultFilters];
}

function getSingleSelectFilterOptions(filterKey: SearchAdvancedFiltersKey, translate: LocalizedTranslate) {
    if (filterKey === FILTER_KEYS.BILLABLE || filterKey === FILTER_KEYS.REIMBURSABLE || filterKey === FILTER_KEYS.DECLINED || filterKey === FILTER_KEYS.HELD) {
        return Object.values(CONST.SEARCH.BOOLEAN).map((value) => ({value, text: translate(`common.${value}`)}));
    }

    if (filterKey === FILTER_KEYS.WITHDRAWAL_TYPE) {
        return getWithdrawalTypeOptions(translate);
    }

    if (filterKey === FILTER_KEYS.TRANSACTION_STATUS || filterKey === FILTER_KEYS.TRANSACTION_STATUS_NOT) {
        return Object.values(CONST.SEARCH.TRANSACTION_STATUS).map((transactionStatus) => ({
            text: translate(`search.filters.transactionStatus.${transactionStatus}`),
            value: transactionStatus,
        }));
    }

    return [];
}

/**
 * Options for the violation filter, sorted by translated label to match the autocomplete suggestions.
 * Selected values the filter doesn't offer are listed too, so applying the picker doesn't drop them, e.g. a violation type excluded from Insights Top violations.
 */
function getViolationFilterOptions(translate: LocalizedTranslate, localeCompare: LocaleContextProps['localeCompare'], selectedValues: readonly string[] = []) {
    const violationNames = [...new Set([...VIOLATION_FILTER_VALUES, ...selectedValues])];
    return violationNames
        .map((violationName) => ({text: getViolationDisplayName(violationName, translate), value: violationName}))
        .sort((first, second) => localeCompare(first.text, second.text));
}

function getMultiSelectFilterOptions(
    filterKey: SearchAdvancedFiltersKey,
    type: SearchDataTypes,
    translate: LocalizedTranslate,
    policies?: OnyxCollection<OnyxTypes.Policy>,
    shouldReturnTripRooms = false,
) {
    if (filterKey === FILTER_KEYS.HAS) {
        return getHasOptions(translate, type, {policies});
    }

    if (filterKey === FILTER_KEYS.IS) {
        return Object.values(CONST.SEARCH.IS_VALUES).map((value) => ({text: translate(`common.${value}`), value}));
    }

    if (filterKey === FILTER_KEYS.TRAVEL_TYPE) {
        return Object.values(CONST.SEARCH.TRAVEL_TYPE).map((travelType) => ({text: getTravelTypeDisplayName(travelType, translate), value: travelType}));
    }

    if (filterKey === FILTER_KEYS.TRAVEL_PLATFORM) {
        return Object.values(CONST.SEARCH.TRAVEL_PLATFORM).map((travelPlatform) => ({text: getTravelPlatformDisplayName(travelPlatform, translate), value: travelPlatform}));
    }

    if (filterKey === FILTER_KEYS.EXPENSE_TYPE) {
        return Object.values(CONST.SEARCH.TRANSACTION_TYPE).map((expenseType) => {
            const expenseTypeName = translate(getExpenseTypeTranslationKey(expenseType));
            return {text: expenseTypeName, value: expenseType};
        });
    }

    if (filterKey === FILTER_KEYS.RECEIPT_TYPE) {
        return CONST.SEARCH.SELECTABLE_RECEIPT_TYPES.map((receiptType) => {
            const receiptTypeName = translate(getReceiptTypeTranslationKey(receiptType));
            return {text: receiptTypeName, value: receiptType};
        });
    }

    if (filterKey === FILTER_KEYS.STATUS) {
        return type ? getStatusOptions(translate, type, shouldReturnTripRooms) : [];
    }

    if (filterKey === FILTER_KEYS.WITHDRAWAL_STATUS) {
        return getWithdrawalStatusOptions(translate);
    }

    if (filterKey === FILTER_KEYS.PAID_STATUS) {
        return getPaidStatusOptions(translate);
    }

    if (filterKey === FILTER_KEYS.APPROVAL_CHANGE) {
        return getApprovalChangeOptions(translate);
    }

    if (filterKey === FILTER_KEYS.APPROVAL_TYPE) {
        return getApprovalTypeOptions(translate);
    }

    return [];
}

function getWithdrawalTypeOptions(translate: LocaleContextProps['translate']) {
    return Object.values(CONST.SEARCH.WITHDRAWAL_TYPE).map<SingleSelectItem<SearchWithdrawalType>>((value) => ({text: translate(`search.filters.withdrawalType.${value}`), value}));
}

function getWithdrawalStatusOptions(translate: LocaleContextProps['translate']) {
    return Object.values(CONST.SEARCH.SETTLEMENT_STATUS).map((value) => ({text: translate(`settlement.status.${value}`), value}));
}

function getSelectedOptionsDisplayText<T extends string>(value: T[] | undefined, options: Array<{text: string; value: T}>): string | undefined {
    if (!value?.length) {
        return undefined;
    }
    return options
        .filter((option) => value.includes(option.value))
        .map((option) => option.text)
        .join(', ');
}

function getWithdrawalStatusDisplayText(value: SearchWithdrawalStatus | undefined, translate: LocaleContextProps['translate']): string | undefined {
    return getSelectedOptionsDisplayText(value, getWithdrawalStatusOptions(translate));
}

function getPaidStatusOptions(translate: LocaleContextProps['translate']) {
    return Object.values(CONST.SEARCH.PAID_STATUS).map((value) => ({text: translate(`paidStatus.${value}`), value}));
}

function getPaidStatusDisplayText(value: SearchPaidStatus | undefined, translate: LocaleContextProps['translate']): string | undefined {
    return getSelectedOptionsDisplayText(value, getPaidStatusOptions(translate));
}

function getApprovalChangeOptions(translate: LocaleContextProps['translate']) {
    return Object.values(CONST.SEARCH.APPROVAL_CHANGE).map((value) => ({text: translate(`search.filters.approvalChange.${value}`), value}));
}

function getApprovalTypeOptions(translate: LocaleContextProps['translate']) {
    return Object.values(CONST.SEARCH.APPROVAL_TYPE).map((value) => ({text: translate(`search.filters.approvalType.${value}`), value}));
}

/**
 * A `PolicyCategoriesLookup` can either be a single policy's categories or an Onyx collection of
 * many policies' categories keyed by `policy_categories_<policyID>`. A collection is the only
 * variant whose keys start with that prefix, so we use that to discriminate the union.
 */
function isPolicyCategoriesCollection(policyCategories: NonNullable<PolicyCategoriesLookup>): policyCategories is NonNullable<OnyxCollection<OnyxTypes.PolicyCategories>> {
    return Object.keys(policyCategories).some((key) => key.startsWith(ONYXKEYS.COLLECTION.POLICY_CATEGORIES));
}

function getPolicyCategoriesForPolicyID(policyCategories: PolicyCategoriesLookup | undefined, policyID?: string): OnyxEntry<OnyxTypes.PolicyCategories> {
    if (!policyCategories) {
        return undefined;
    }

    if (!isPolicyCategoriesCollection(policyCategories)) {
        return policyCategories;
    }

    const policyCategoriesKey = policyID ? `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}` : undefined;
    return policyCategoriesKey ? policyCategories[policyCategoriesKey] : undefined;
}

/**
 * `policyTags` can be a single policy's tag lists or an Onyx collection holding many policies'
 * tag lists keyed by `policyTags_<policyID>`. A collection is the only variant whose keys start
 * with that prefix, so we use that to discriminate the union.
 */
function isPolicyTagsCollection(policyTags: NonNullable<PolicyTagsLookup>): policyTags is NonNullable<OnyxCollection<OnyxTypes.PolicyTagLists>> {
    return Object.keys(policyTags).some((key) => key.startsWith(ONYXKEYS.COLLECTION.POLICY_TAGS));
}

function getPolicyTagsForPolicyID(policyTags: PolicyTagsLookup | undefined, policyID?: string): OnyxEntry<OnyxTypes.PolicyTagLists> {
    if (!policyTags) {
        return undefined;
    }

    if (!isPolicyTagsCollection(policyTags)) {
        return policyTags;
    }

    const policyTagsKey = policyID ? `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}` : undefined;
    return policyTagsKey ? policyTags[policyTagsKey] : undefined;
}

// Only settlements that converted currencies carry these amounts, so each column stays hidden until a group reports one.
const conversionAmountGroupColumns = {
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED]: {amount: 'debitedAmount', currency: 'debitedCurrency'},
    [CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED]: {amount: 'creditedAmount', currency: 'creditedCurrency'},
} as const satisfies Partial<Record<SearchColumnType, {amount: keyof SearchWithdrawalIDGroup; currency: keyof SearchWithdrawalIDGroup}>>;

function isConversionAmountGroupColumn(column: SearchColumnType): column is keyof typeof conversionAmountGroupColumns {
    return column in conversionAmountGroupColumns;
}

function hasGroupWithConversionAmount(column: keyof typeof conversionAmountGroupColumns, data: OnyxTypes.SearchResults['data']): boolean {
    const {amount, currency} = conversionAmountGroupColumns[column];
    return Object.keys(data).some((key) => {
        if (!isGroupEntry(key)) {
            return false;
        }

        const group: Partial<SearchWithdrawalIDGroup> = data[key];

        // getWithdrawalIDSections drops groups without an account number, so a column keyed off one would have no row to fill it.
        return !!group.accountNumber && !!group[amount] && !!group[currency];
    });
}

/**
 * Determines what columns to show based on available data
 * @param isExpenseReportView: true when we are inside an expense report view, false if we're in the Reports page.
 * @returns An ordered array of visible column IDs
 */
function getColumnsToShow({
    currentAccountID,
    data,
    report,
    visibleColumns = [],
    isExpenseReportView = false,
    type,
    groupBy,
    isExpenseReportViewFromIOUReport = false,
    shouldShowBillableColumn = false,
    shouldShowReimbursableColumn = false,
    shouldShowCommentsColumn = false,
    reportCurrency,
    shouldUseStrictDefaultExpenseColumns = false,
    isPolicyTaxEnabled = false,
    fallbackPolicyID,
    sortBy,
    shouldShowViolationsColumn = false,
    isVendorColumnAvailable = true,
    shouldReturnTripRooms = false,
}: {
    currentAccountID: number | undefined;
    data: OnyxTypes.SearchResults['data'] | OnyxTypes.Transaction[];
    report?: OnyxEntry<OnyxTypes.Report>;
    visibleColumns?: SearchCustomColumnIds[];
    isExpenseReportView?: boolean;
    type?: SearchDataTypes;
    groupBy?: SearchGroupBy;
    isExpenseReportViewFromIOUReport?: boolean;
    shouldShowBillableColumn?: boolean;
    shouldShowReimbursableColumn?: boolean;
    shouldShowCommentsColumn?: boolean;
    reportCurrency?: string;
    shouldUseStrictDefaultExpenseColumns?: boolean;
    isPolicyTaxEnabled?: boolean;
    fallbackPolicyID?: string;
    sortBy?: SearchSortBy;
    shouldShowViolationsColumn?: boolean;
    isVendorColumnAvailable?: boolean;
    shouldReturnTripRooms?: boolean;
}): SearchColumnType[] {
    const reportCustomColumns = new Set<SearchColumnType>([
        CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID,
        CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID,
        CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS,
        CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED,
        CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED,
    ]);

    const hasReportCustomColumnValue = (column: SearchColumnType, reportToCheck: OnyxEntry<OnyxTypes.Report>): boolean => {
        // The cell needs both the amount and the currency it moved in, so treat either one alone as no value.
        if (column === CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED) {
            return !!reportToCheck?.debitedAmount && !!reportToCheck?.debitedCurrency;
        }
        if (column === CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED) {
            return !!reportToCheck?.creditedAmount && !!reportToCheck?.creditedCurrency;
        }
        return !!getReportCustomColumnValue(column, reportToCheck);
    };

    if (isReportSearchType(type)) {
        const defaultReportColumns: SearchColumnType[] = [
            CONST.SEARCH.TABLE_COLUMNS.AVATAR,
            CONST.SEARCH.TABLE_COLUMNS.DATE,
            CONST.SEARCH.TABLE_COLUMNS.STATUS,
            CONST.SEARCH.TABLE_COLUMNS.TITLE,
            CONST.SEARCH.TABLE_COLUMNS.FROM,
            CONST.SEARCH.TABLE_COLUMNS.TO,
            CONST.SEARCH.TABLE_COLUMNS.TOTAL,
            CONST.SEARCH.TABLE_COLUMNS.ACTION,
        ];

        // If there are no visible columns, everything should be visible
        const filteredVisibleColumns = visibleColumns.filter((column) => {
            return Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE_REPORT).some((customColumn) => customColumn === column);
        });

        if (!filteredVisibleColumns.length) {
            return defaultReportColumns;
        }

        // If the user has set custom columns, use their order then add required columns
        const requiredColumns = new Set<SearchColumnType>([CONST.SEARCH.TABLE_COLUMNS.TOTAL]);
        const result: SearchColumnType[] = [];

        for (const col of requiredColumns) {
            if (!filteredVisibleColumns.some((visibleColumn) => visibleColumn === col)) {
                result.push(col);
            }
        }

        for (const col of filteredVisibleColumns) {
            result.push(col);
        }

        if (Array.isArray(data)) {
            return result;
        }

        return result.filter((column) => {
            if (!reportCustomColumns.has(column)) {
                return true;
            }

            // Keep the sorted column even when empty, otherwise the sort can't be changed.
            if (column === sortBy) {
                return true;
            }

            return Object.keys(data).some((key) => {
                if (!isReportEntry(key)) {
                    return false;
                }

                const reportToCheck = data[key];
                return reportToCheck?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && hasReportCustomColumnValue(column, reportToCheck);
            });
        });
    }

    if (type === CONST.SEARCH.DATA_TYPES.TRIP && shouldReturnTripRooms) {
        const tripCustomColumns = new Set<SearchColumnType>(Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.TRIP));
        const filteredVisibleColumns = visibleColumns.filter((column) => tripCustomColumns.has(column));
        if (!filteredVisibleColumns.length) {
            return [...CONST.SEARCH.TYPE_DEFAULT_COLUMNS.TRIP];
        }

        // Like expense reports, the total always shows so the table keeps a flexible column
        return filteredVisibleColumns.includes(CONST.SEARCH.TABLE_COLUMNS.TOTAL) ? filteredVisibleColumns : [CONST.SEARCH.TABLE_COLUMNS.TOTAL, ...filteredVisibleColumns];
    }

    if (type === CONST.SEARCH.DATA_TYPES.TASK) {
        return [
            CONST.SEARCH.TABLE_COLUMNS.DATE,
            CONST.SEARCH.TABLE_COLUMNS.TITLE,
            CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION,
            CONST.SEARCH.TABLE_COLUMNS.FROM,
            CONST.SEARCH.TABLE_COLUMNS.IN,
            CONST.SEARCH.TABLE_COLUMNS.ASSIGNEE,
            CONST.SEARCH.TABLE_COLUMNS.ACTION,
        ];
    }

    if (!isExpenseReportView && groupBy) {
        const customColumns = {
            [CONST.SEARCH.GROUP_BY.CARD]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.CARD,
            [CONST.SEARCH.GROUP_BY.FROM]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.FROM,
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.WITHDRAWAL_ID,
            [CONST.SEARCH.GROUP_BY.CATEGORY]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.CATEGORY,
            [CONST.SEARCH.GROUP_BY.MERCHANT]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.MERCHANT,
            [CONST.SEARCH.GROUP_BY.TAG]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.TAG,
            [CONST.SEARCH.GROUP_BY.DAY]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.DAY,
            [CONST.SEARCH.GROUP_BY.MONTH]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.MONTH,
            [CONST.SEARCH.GROUP_BY.WEEK]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.WEEK,
            [CONST.SEARCH.GROUP_BY.YEAR]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.YEAR,
            [CONST.SEARCH.GROUP_BY.QUARTER]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.QUARTER,
            [CONST.SEARCH.GROUP_BY.APPROVER]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.APPROVER,
            [CONST.SEARCH.GROUP_BY.VIOLATION]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.VIOLATION,
            [CONST.SEARCH.GROUP_BY.PAID_BY]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.PAID_BY,
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.WORKFLOW_STAGE,
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: CONST.SEARCH.GROUP_CUSTOM_COLUMNS.HANDLED_BY,
        }[groupBy];

        const defaultCustomColumns = {
            [CONST.SEARCH.GROUP_BY.CARD]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.CARD,
            [CONST.SEARCH.GROUP_BY.FROM]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.FROM,
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WITHDRAWAL_ID,
            [CONST.SEARCH.GROUP_BY.CATEGORY]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.CATEGORY,
            [CONST.SEARCH.GROUP_BY.MERCHANT]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.MERCHANT,
            [CONST.SEARCH.GROUP_BY.TAG]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.TAG,
            [CONST.SEARCH.GROUP_BY.DAY]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.DAY,
            [CONST.SEARCH.GROUP_BY.MONTH]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.MONTH,
            [CONST.SEARCH.GROUP_BY.WEEK]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WEEK,
            [CONST.SEARCH.GROUP_BY.YEAR]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.YEAR,
            [CONST.SEARCH.GROUP_BY.QUARTER]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.QUARTER,
            [CONST.SEARCH.GROUP_BY.APPROVER]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.APPROVER,
            [CONST.SEARCH.GROUP_BY.VIOLATION]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.VIOLATION,
            [CONST.SEARCH.GROUP_BY.PAID_BY]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.PAID_BY,
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.WORKFLOW_STAGE,
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: CONST.SEARCH.GROUP_DEFAULT_COLUMNS.HANDLED_BY,
        }[groupBy];

        const filteredVisibleColumns = customColumns ? visibleColumns.filter((column) => Object.values(customColumns).some((customColumn) => customColumn === column)) : [];
        const columnsToShow: SearchColumnType[] = filteredVisibleColumns.length ? filteredVisibleColumns : (defaultCustomColumns ?? []);

        const requiredCols = groupByRequiredColumns[groupBy];
        if (requiredCols) {
            const requiredColumnsSet = new Set<SearchColumnType>(requiredCols);
            const result: SearchColumnType[] = [];

            for (const col of requiredColumnsSet) {
                if (!columnsToShow.includes(col)) {
                    result.push(col);
                }
            }

            for (const col of columnsToShow ?? []) {
                result.push(col);
            }

            if (Array.isArray(data)) {
                return result;
            }

            // The column the results are sorted by has to stay, even with nothing to show in it. Both the header and the
            // Sort by option come from this list, so dropping it would leave the sort applied with no way to change it.
            return result.filter((column) => !isConversionAmountGroupColumn(column) || column === sortBy || hasGroupWithConversionAmount(column, data));
        }
    }

    const columns: ColumnVisibility = isExpenseReportView
        ? {
              [CONST.SEARCH.TABLE_COLUMNS.RECEIPT]: true,
              [CONST.SEARCH.TABLE_COLUMNS.TYPE]: true,
              [CONST.SEARCH.TABLE_COLUMNS.DATE]: true,
              [CONST.SEARCH.TABLE_COLUMNS.POSTED]: false,
              [CONST.SEARCH.TABLE_COLUMNS.MERCHANT]: false,
              [CONST.SEARCH.TABLE_COLUMNS.VENDOR]: false,
              [CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]: false,
              [CONST.SEARCH.TABLE_COLUMNS.CATEGORY]: false,
              [CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAG]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS]: false,
              [CONST.SEARCH.TABLE_COLUMNS.CARD]: false,
              [CONST.SEARCH.TABLE_COLUMNS.MCC]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAX_RATE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT]: false,
              [CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT]: false,
              [CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE]: shouldShowReimbursableColumn,
              [CONST.SEARCH.TABLE_COLUMNS.BILLABLE]: shouldShowBillableColumn,
              [CONST.SEARCH.TABLE_COLUMNS.HELD]: false,
              [CONST.SEARCH.TABLE_COLUMNS.COMMENTS]: shouldShowCommentsColumn,
              [CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]: true,
              [CONST.SEARCH.TABLE_COLUMNS.TOTAL]: false,
          }
        : {
              [CONST.SEARCH.TABLE_COLUMNS.RECEIPT]: true,
              [CONST.SEARCH.TABLE_COLUMNS.TYPE]: true,
              [CONST.SEARCH.TABLE_COLUMNS.DATE]: true,
              [CONST.SEARCH.TABLE_COLUMNS.STATUS]: true,
              [CONST.SEARCH.TABLE_COLUMNS.POSTED]: false,
              [CONST.SEARCH.TABLE_COLUMNS.EXPORTED]: false,
              [CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED]: false,
              [CONST.SEARCH.TABLE_COLUMNS.SUBMITTED]: false,
              [CONST.SEARCH.TABLE_COLUMNS.APPROVED]: false,
              [CONST.SEARCH.TABLE_COLUMNS.MERCHANT]: false,
              [CONST.SEARCH.TABLE_COLUMNS.VENDOR]: false,
              [CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION]: false,
              [CONST.SEARCH.TABLE_COLUMNS.FROM]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TO]: false,
              [CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME]: false,
              [CONST.SEARCH.TABLE_COLUMNS.CARD]: false,
              [CONST.SEARCH.TABLE_COLUMNS.CATEGORY]: false,
              [CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAG]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS]: false,
              [CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.BILLABLE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.HELD]: false,
              [CONST.SEARCH.TABLE_COLUMNS.DECLINED]: false,
              [CONST.SEARCH.TABLE_COLUMNS.MCC]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAX_CODE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAX_RATE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT]: false,
              [CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT]: false,
              [CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT]: false,
              [CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID]: false,
              [CONST.SEARCH.TABLE_COLUMNS.REPORT_ID]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TITLE]: false,
              [CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO]: false,
              [CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]: true,
              [CONST.SEARCH.TABLE_COLUMNS.ACTION]: false,
              [CONST.SEARCH.TABLE_COLUMNS.COMMENTS]: false,
          };

    // If the user has set custom columns for the search, we need to respect their preference and order
    const allowedColumns: string[] = isExpenseReportView ? Object.values(CONST.SEARCH.REPORT_DETAILS_CUSTOM_COLUMNS) : Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE);
    // The saved list outlives the vendor feature, so Vendor is dropped once no workspace has the feature anymore.
    const filteredVisibleColumns = visibleColumns.filter((column) => allowedColumns.includes(column) && (isVendorColumnAvailable || column !== CONST.SEARCH.TABLE_COLUMNS.VENDOR));

    // An explicit selection always wins, even when it happens to match the default set. Treating a
    // default-looking selection as "no selection" would hand control back to the data-driven fallback
    // below, which re-adds columns the user just turned off (e.g. Description on any expense that has one).
    const shouldUseCustomResult = filteredVisibleColumns.length > 0;

    let customResult: SearchColumnType[] | undefined;

    if (shouldUseCustomResult) {
        const result: SearchColumnType[] = [];
        const addedColumns = new Set<SearchColumnType>();

        for (const col of filteredVisibleColumns) {
            result.push(col);
            addedColumns.add(col);
        }

        // Keep Type in its default position so saving column visibility does not move it ahead of Receipt.
        if (!addedColumns.has(CONST.SEARCH.TABLE_COLUMNS.TYPE)) {
            const isReceiptFirst = result.at(0) === CONST.SEARCH.TABLE_COLUMNS.RECEIPT;
            if (isReceiptFirst) {
                result.splice(1, 0, CONST.SEARCH.TABLE_COLUMNS.TYPE);
            } else {
                result.unshift(CONST.SEARCH.TABLE_COLUMNS.TYPE);
            }
        }

        if (isExpenseReportView) {
            if (shouldShowCommentsColumn && !addedColumns.has(CONST.SEARCH.TABLE_COLUMNS.COMMENTS)) {
                const totalAmountIndex = result.indexOf(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT);
                if (totalAmountIndex === -1) {
                    result.push(CONST.SEARCH.TABLE_COLUMNS.COMMENTS);
                } else {
                    result.splice(totalAmountIndex, 0, CONST.SEARCH.TABLE_COLUMNS.COMMENTS);
                }
            }
        }

        // Don't return early — fall through to updateColumns to detect empty columns
        customResult = result;
    }

    const {moneyRequestReportActionsByTransactionID} = Array.isArray(data) ? {} : createReportActionsLookupMaps(data);
    const updateColumns = (transaction: SearchTransaction) => {
        const transactionWithSearchFields = transaction as OnyxTypes.Transaction & {policy?: OnyxTypes.Policy; report?: OnyxTypes.Report};
        const transactionReport = transactionWithSearchFields.report ?? (Array.isArray(data) ? undefined : data[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`]);
        const explicitTransactionPolicyID = [transactionReport?.policyID, transactionWithSearchFields.policy?.id].find(Boolean);
        let transactionPolicyID = explicitTransactionPolicyID;
        if (!transactionPolicyID && transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
            transactionPolicyID = fallbackPolicyID;
        }
        const merchant = transaction.modifiedMerchant ? transaction.modifiedMerchant : (transaction.merchant ?? '');
        if (!isInvalidMerchantValue(merchant) || isScanning(transaction)) {
            columns[CONST.SEARCH.TABLE_COLUMNS.MERCHANT] = true;
        }

        if (getDescription(transaction) !== '') {
            columns[CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION] = true;
        }

        const hasCategory = (() => {
            const category = getCategory(transaction);
            return category !== '' && category !== CONST.SEARCH.CATEGORY_EMPTY_VALUE;
        })();

        const hasTag = (() => {
            const tag = getTag(transaction);
            return tag !== '' && tag !== CONST.SEARCH.TAG_EMPTY_VALUE;
        })();

        // Category/tag: set for all paths (default search, custom search, report view).
        // Will be refined later for search page non-IOU check.
        if (hasCategory) {
            columns[CONST.SEARCH.TABLE_COLUMNS.CATEGORY] = !isExpenseReportViewFromIOUReport;
        }
        if (hasTag) {
            columns[CONST.SEARCH.TABLE_COLUMNS.TAG] = !isExpenseReportViewFromIOUReport;
        }

        // Only show violations column when the query explicitly filters for those violations.
        if (shouldShowViolationsColumn && !isExpenseReportView && !Array.isArray(data)) {
            if (transaction.submittedViolations?.length || transaction.approvedViolations?.length) {
                columns[CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS] = true;
            }
        }

        // Data-presence checks for columns that are hidden when empty.
        // Only update when we have custom columns to filter (customResult) or in expense report view,
        // so that the default search page path doesn't show extra columns.
        if (customResult || isExpenseReportView) {
            if (customResult) {
                const reportForCustomColumns = Array.isArray(data) ? report : getSearchRowReport(data, transaction.reportID);
                for (const column of reportCustomColumns) {
                    if (hasReportCustomColumnValue(column, reportForCustomColumns)) {
                        columns[column] = true;
                    }
                }
            }

            if (transaction.cardName && transaction.cardName !== CONST.EXPENSE.TYPE.CASH_CARD_NAME) {
                columns[CONST.SEARCH.TABLE_COLUMNS.CARD] = true;
            }

            if (isVendorColumnAvailable && transaction.comment?.vendor?.externalID) {
                columns[CONST.SEARCH.TABLE_COLUMNS.VENDOR] = true;
            }

            // Only show tax columns when the user explicitly chooses to display them.
            if (customResult) {
                // Show both TAX_RATE and TAX_AMOUNT when the transaction has a meaningful tax signal.
                // Use truthy checks so default/no-tax values (0, null, '', undefined) don't trigger
                // false positives — buildOptimisticTransaction seeds taxAmount: 0 on every new draft,
                // which would otherwise flash tax columns on for offline-pending transactions.
                // When the user explicitly selected the tax columns (customResult) and the workspace
                // has taxes enabled, keep them regardless of per-transaction values — older expenses
                // created before taxes were turned on still have null taxCode/taxAmount/taxValue.
                const hasAllTaxInfo = isPolicyTaxEnabled || !!transaction.taxCode || !!transaction.taxAmount || !!transaction.taxValue;
                if (hasAllTaxInfo) {
                    columns[CONST.SEARCH.TABLE_COLUMNS.TAX_RATE] = true;
                    columns[CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT] = true;
                }
                if (isPolicyTaxEnabled || !!transaction.taxCode) {
                    columns[CONST.SEARCH.TABLE_COLUMNS.TAX_CODE] = true;
                }
            }

            if (hasDisplayableMCC(transaction.mcc)) {
                columns[CONST.SEARCH.TABLE_COLUMNS.MCC] = true;
            }
            const hasExchangeRate = getExchangeRate(transaction, reportCurrency) !== '';
            if (hasExchangeRate) {
                columns[CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE] = true;
            }
            if (hasExchangeRate && isExpenseReportView) {
                columns[CONST.SEARCH.TABLE_COLUMNS.TOTAL] = true;
            }

            if (!Array.isArray(data)) {
                if (transactionReport?.submitted) {
                    columns[CONST.SEARCH.TABLE_COLUMNS.SUBMITTED] = true;
                }

                if (transactionReport?.policyID) {
                    columns[CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME] = true;
                }

                const reportAction = moneyRequestReportActionsByTransactionID?.get(transaction.transactionID);
                const toFieldValue = getToFieldValueForTransaction(transaction, transactionReport, data.personalDetailsList, reportAction);
                if (toFieldValue.accountID) {
                    columns[CONST.SEARCH.TABLE_COLUMNS.TO] = true;
                }
            }
        }

        if (isExpenseReportView) {
            if (hasCategory) {
                columns[CONST.SEARCH.TABLE_COLUMNS.CATEGORY] = !isExpenseReportViewFromIOUReport;
            }
            if (hasTag) {
                columns[CONST.SEARCH.TABLE_COLUMNS.TAG] = !isExpenseReportViewFromIOUReport;
            }
            return;
        }

        // The From/To columns display logic depends on the passed report/reportAction i.e. if data is SearchResults and not an array (Transaction[])
        if (!Array.isArray(data)) {
            const reportAction = moneyRequestReportActionsByTransactionID?.get(transaction.transactionID);

            // Handle From&To columns that are only shown in the Reports page
            // if From or To differ from current user in any transaction, show the columns
            const accountID = reportAction?.actorAccountID;
            if (accountID && accountID !== currentAccountID) {
                columns[CONST.SEARCH.TABLE_COLUMNS.FROM] = true;
            }

            // Show category/tag if any non-IOU transaction has them.
            // Only set to true, never reset — so a previous non-IOU match is preserved.
            if (hasCategory && !isIOUReportReportUtil(transactionReport)) {
                columns[CONST.SEARCH.TABLE_COLUMNS.CATEGORY] = true;
            }
            if (hasTag && !isIOUReportReportUtil(transactionReport)) {
                columns[CONST.SEARCH.TABLE_COLUMNS.TAG] = true;
            }

            const toFieldValue = getToFieldValueForTransaction(transaction, transactionReport, data.personalDetailsList, reportAction);
            if (!shouldUseStrictDefaultExpenseColumns && toFieldValue.accountID && toFieldValue.accountID !== currentAccountID && !columns[CONST.SEARCH.TABLE_COLUMNS.TO]) {
                columns[CONST.SEARCH.TABLE_COLUMNS.TO] = !!transactionReport && !isOpenReport(transactionReport);
            }
        }
    };

    if (Array.isArray(data)) {
        for (const item of data) {
            updateColumns(item);
        }
    } else {
        for (const key of Object.keys(data)) {
            if (!isTransactionEntry(key)) {
                continue;
            }
            updateColumns(data[key]);
        }
    }

    if (customResult) {
        const availableColumns = customResult.filter((column) => isColumnAvailableForViolationFilter(column, shouldShowViolationsColumn));
        if (shouldShowViolationsColumn && columns[CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS]) {
            insertColumnBeforeTotalAmount(availableColumns, CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
        }
        return availableColumns;
    }

    return getObjectKeys(columns).filter((col) => columns[col]);
}

/**
 * Maps numeric state value to settlement status
 * State mapping confirmed by backend team (@JS00001):
 * - 5, 6, 7: Failed
 * - 8: Cleared (succeeded and complete)
 * - 9: Cleared (settled, pending batch processing)
 * - All others: Pending (processing)
 */
const settlementStatusMap = new Map<number, ValueOf<typeof CONST.SEARCH.SETTLEMENT_STATUS>>([
    [5, CONST.SEARCH.SETTLEMENT_STATUS.FAILED],
    [6, CONST.SEARCH.SETTLEMENT_STATUS.FAILED],
    [7, CONST.SEARCH.SETTLEMENT_STATUS.FAILED],
    [8, CONST.SEARCH.SETTLEMENT_STATUS.CLEARED],
    [9, CONST.SEARCH.SETTLEMENT_STATUS.CLEARED],
]);

function getSettlementStatus(state: number | undefined): ValueOf<typeof CONST.SEARCH.SETTLEMENT_STATUS> | undefined {
    if (state === undefined) {
        return undefined;
    }

    return settlementStatusMap.get(state) ?? CONST.SEARCH.SETTLEMENT_STATUS.PENDING;
}

/**
 * Get badge properties for settlement status
 * Uses Report Status Badge styling as recommended by designer
 */
function getSettlementStatusBadgeProps(
    state: number | undefined,
    translate: LocaleContextProps['translate'],
    theme: ThemeColors,
    isCashBack = false,
): {
    text: string;
    badgeStyles: ViewStyle;
    textStyles: TextStyle;
} | null {
    if (isCashBack) {
        return {
            text: translate('settlement.status.cashBack'),
            badgeStyles: {backgroundColor: theme.reportStatusBadge.paid.backgroundColor},
            textStyles: {color: theme.reportStatusBadge.paid.textColor},
        };
    }

    const status = getSettlementStatus(state);
    if (!status) {
        return null;
    }

    switch (status) {
        case CONST.SEARCH.SETTLEMENT_STATUS.CLEARED:
            return {
                text: translate('settlement.status.cleared'),
                badgeStyles: {
                    backgroundColor: theme.reportStatusBadge.closed.backgroundColor,
                },
                textStyles: {
                    color: theme.reportStatusBadge.closed.textColor,
                },
            };
        case CONST.SEARCH.SETTLEMENT_STATUS.FAILED:
            return {
                text: translate('settlement.status.failed'),
                badgeStyles: {
                    backgroundColor: theme.reportStatusBadge.outstanding.backgroundColor,
                },
                textStyles: {
                    color: theme.reportStatusBadge.outstanding.textColor,
                },
            };
        case CONST.SEARCH.SETTLEMENT_STATUS.PENDING:
            return {
                text: translate('settlement.status.pending'),
                badgeStyles: {
                    backgroundColor: theme.reportStatusBadge.draft.backgroundColor,
                },
                textStyles: {
                    color: theme.reportStatusBadge.draft.textColor,
                },
            };
        default:
            return null;
    }
}

/**
 * Widths of the row children that are not data columns: the leading checkbox and the trailing arrow. They take part in
 * the row's sizing like any column: leave one out and it gets pushed past the edge instead of the table scrolling to
 * reach it.
 */
const SEARCH_TABLE_ROW_SLOT_WIDTHS: Record<SearchTableRowSlot, number> = {
    [CONST.SEARCH.TABLE_ROW_SLOTS.SELECTION]: variables.tableCheckboxColumnWidth,
    [CONST.SEARCH.TABLE_ROW_SLOTS.ARROW]: variables.iconSizeNormal,
};

/** Whether a table entry is the checkbox or the arrow rather than a data column. */
function isSearchTableRowSlot(column: SearchTableColumn): column is SearchTableRowSlot {
    return column in SEARCH_TABLE_ROW_SLOT_WIDTHS;
}

/** The data columns of a row, without its checkbox and arrow. */
function getSearchTableDataColumns(columns: SearchTableColumn[]): SearchColumnType[] {
    return columns.filter((column): column is SearchColumnType => !isSearchTableRowSlot(column));
}

/**
 * What a row spends around its columns: its margin, and a gap between every adjacent pair of them. The checkbox and the
 * arrow are columns of their own, so they are counted with the rest instead of here.
 *
 * The column sizing and the horizontal scroller both subtract this from the table, so they share one expression rather
 * than each keeping a copy: the two disagreeing is what makes a table scroll while it still has room, or reserve a band
 * of width at the end of the row that no column ever fills.
 */
function getSearchTableRowInsetWidth(columnCount: number, pinnedGroupTrailingInset = 0): number {
    const {totalGapWidth, rowMarginWidth} = getSearchTableRowChromeWidths(columnCount, pinnedGroupTrailingInset);

    return totalGapWidth + rowMarginWidth;
}

/**
 * Search row inset in the shape column resizing reads, so resizing works against the same room as the scroller. The
 * checkbox and the arrow are sized as columns of their own, so no selection width is reserved here.
 *
 * @param pinnedGroupTrailingInset Room the pinned group keeps after its last column, which the row spends like one more gap.
 */
function getSearchTableRowChromeWidths(columnCount: number, pinnedGroupTrailingInset = 0): RowChromeWidths {
    return {
        selectionColumnWidth: 0,
        totalGapWidth: Math.max(columnCount - 1, 0) * variables.searchTableColumnGap + pinnedGroupTrailingInset,
        rowMarginWidth: variables.searchTableRowChromeWidth,
        rowPaddingWidth: 0,
    };
}

function getTableMinWidth(
    columns: SearchTableColumn[],
    type?: SearchDataTypes,
    isActionColumnWide?: boolean,
    columnMinWidths?: Partial<Record<SearchTableColumn, number>>,
    shouldIncludeRowChrome = false,
    pinnedGroupTrailingInset = 0,
) {
    // The row lays out every entry of `columns`, its checkbox and arrow included, as flex children of one gapped row, so
    // it spends a gap between each adjacent pair: one fewer than there are entries. Those gaps and the row's own margin
    // are the width the table needs on top of the entries themselves.
    //
    // Off unless a caller asks for it, because it is worth well over 200px on a wide table and so decides whether the
    // table scrolls at all. Only a caller that also passes real column widths has the rest of the arithmetic right;
    // adding it on top of the estimates below, which already run several columns over, makes a table reserve room twice
    // and scroll while it still has space.
    let minWidth = shouldIncludeRowChrome ? getSearchTableRowInsetWidth(columns.length, pinnedGroupTrailingInset) : variables.tableCheckboxColumnWidth;

    for (const column of columns) {
        // The estimates below already allow for the checkbox and the arrow, so they only count once the row chrome does.
        if (isSearchTableRowSlot(column)) {
            minWidth += shouldIncludeRowChrome ? SEARCH_TABLE_ROW_SLOT_WIDTHS[column] : 0;
            continue;
        }

        // A caller that knows a column's real minimum passes it in, so use that over the estimate below. The estimates
        // are a second copy of widths that live in the column styles, and several of them are off by 70px or more, so
        // the table scrolls well before it has actually run out of room.
        const knownMinWidth = columnMinWidths?.[column];

        if (knownMinWidth !== undefined) {
            minWidth += knownMinWidth;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.COMMENTS) {
            minWidth += 36;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.RECEIPT) {
            minWidth += 28;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.AVATAR) {
            minWidth += 28;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.STATUS) {
            minWidth += 80;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.ACTION) {
            minWidth += (isActionColumnWide ?? type === CONST.SEARCH.DATA_TYPES.TASK) ? 80 : 68;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.DATE) {
            minWidth += isCreatedDateType(type) ? 80 : 62;
        } else if (
            column === CONST.SEARCH.TABLE_COLUMNS.SUBMITTED ||
            column === CONST.SEARCH.TABLE_COLUMNS.APPROVED ||
            column === CONST.SEARCH.TABLE_COLUMNS.PAID ||
            column === CONST.SEARCH.TABLE_COLUMNS.POSTED ||
            column === CONST.SEARCH.TABLE_COLUMNS.WITHDRAWN ||
            column === CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN ||
            column === CONST.SEARCH.TABLE_COLUMNS.START_DATE ||
            column === CONST.SEARCH.TABLE_COLUMNS.END_DATE
        ) {
            minWidth += 72;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.TYPE) {
            minWidth += 16;
        } else if (
            column === CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE ||
            column === CONST.SEARCH.TABLE_COLUMNS.BILLABLE ||
            column === CONST.SEARCH.TABLE_COLUMNS.HELD ||
            column === CONST.SEARCH.TABLE_COLUMNS.DECLINED ||
            column === CONST.SEARCH.TABLE_COLUMNS.MCC ||
            column === CONST.SEARCH.TABLE_COLUMNS.TAX_CODE
        ) {
            minWidth += 80;
        } else if (column === CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE || column === CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE) {
            minWidth += 130;
        } else {
            minWidth += 200;
        }
    }
    return minWidth;
}

type GroupColumnWidthFlags = {
    isAmountColumnWide: boolean;
    isTaxAmountColumnWide: boolean;
    shouldShowYear: boolean;
    shouldShowYearSubmitted: boolean;
    shouldShowYearApproved: boolean;
    shouldShowYearPaid: boolean;
    shouldShowYearPosted: boolean;
    shouldShowYearExported: boolean;
    isActionColumnWide: boolean;
};

/**
 * Whether any transaction in a group needs the wide variant of the amount, tax, action, or a date column (Date, Submitted,
 * Approved, Paid, Posted, Exported). A date column is wide when one of its dates is from a past year, which adds the year.
 *
 * A group's sticky column sub-header and its transaction rows compute these from the same transactions but in two
 * separate components. Sharing this function is what keeps them from silently drifting apart, the way GroupHeader's
 * `getColumnsToShow` call once did by missing a `fallbackPolicyID` the rows passed.
 */
function getGroupColumnWidthFlags(transactions: TransactionListItemType[]): GroupColumnWidthFlags {
    let isAmountColumnWide = false;
    let isTaxAmountColumnWide = false;
    let showYear = false;
    let shouldShowYearSubmitted = false;
    let shouldShowYearApproved = false;
    let shouldShowYearPaid = false;
    let shouldShowYearPosted = false;
    let shouldShowYearExported = false;
    let isActionColumnWide = false;
    for (const transaction of transactions) {
        if (transaction.isAmountColumnWide) {
            isAmountColumnWide = true;
        }
        if (transaction.isTaxAmountColumnWide) {
            isTaxAmountColumnWide = true;
        }
        if (transaction.shouldShowYear) {
            showYear = true;
        }
        if (transaction.shouldShowYearSubmitted) {
            shouldShowYearSubmitted = true;
        }
        if (transaction.shouldShowYearApproved) {
            shouldShowYearApproved = true;
        }
        if (transaction.shouldShowYearPaid) {
            shouldShowYearPaid = true;
        }
        if (transaction.shouldShowYearPosted) {
            shouldShowYearPosted = true;
        }
        if (transaction.shouldShowYearExported) {
            shouldShowYearExported = true;
        }
        if (transaction.isActionColumnWide || isDeletedTransaction(transaction)) {
            isActionColumnWide = true;
        }
        if (
            isAmountColumnWide &&
            isTaxAmountColumnWide &&
            showYear &&
            shouldShowYearSubmitted &&
            shouldShowYearApproved &&
            shouldShowYearPaid &&
            shouldShowYearPosted &&
            shouldShowYearExported &&
            isActionColumnWide
        ) {
            break;
        }
    }
    return {
        isAmountColumnWide,
        isTaxAmountColumnWide,
        shouldShowYear: showYear,
        shouldShowYearSubmitted,
        shouldShowYearApproved,
        shouldShowYearPaid,
        shouldShowYearPosted,
        shouldShowYearExported,
        isActionColumnWide,
    };
}

type GroupTableScrollLayout = {
    dataColumns: SearchColumnType[];
    minTableWidth: number;
    shouldScrollHorizontally: boolean;
};

/**
 * The width of each date column that is wide enough for the year. `getTableMinWidth` only has a narrow estimate for
 * these columns, so a group's table would otherwise stop scrolling before the wider dates fit.
 */
function getWideDateColumnWidths(widthFlags: GroupColumnWidthFlags): Partial<Record<SearchColumnType, number>> {
    const dateColumns: Array<[SearchColumnType, boolean]> = [
        [CONST.SEARCH.TABLE_COLUMNS.DATE, widthFlags.shouldShowYear],
        [CONST.SEARCH.TABLE_COLUMNS.SUBMITTED, widthFlags.shouldShowYearSubmitted],
        [CONST.SEARCH.TABLE_COLUMNS.APPROVED, widthFlags.shouldShowYearApproved],
        [CONST.SEARCH.TABLE_COLUMNS.PAID, widthFlags.shouldShowYearPaid],
        [CONST.SEARCH.TABLE_COLUMNS.POSTED, widthFlags.shouldShowYearPosted],
        [CONST.SEARCH.TABLE_COLUMNS.EXPORTED, widthFlags.shouldShowYearExported],
    ];
    return Object.fromEntries(dateColumns.filter(([, isWide]) => isWide).map(([column]) => [column, variables.w102]));
}

/**
 * The scroll layout a group's table needs: its data columns (the group columns stripped out), its minimum width, and
 * whether that makes it overflow the window.
 *
 * Shared by GroupHeader and TransactionGroupListExpanded for the same reason as `getGroupColumnWidthFlags`: they size
 * what is meant to be the same scrollable table, so computing it in one place is what keeps them from disagreeing.
 */
function getGroupTableScrollLayout(
    columns: SearchColumnType[],
    type: SearchDataTypes,
    widthFlags: GroupColumnWidthFlags,
    windowWidth: number,
    isLargeScreenWidth: boolean,
): GroupTableScrollLayout {
    const dataColumns = columns.filter((column) => !column.startsWith(CONST.SEARCH.GROUP_COLUMN_PREFIX));
    const minTableWidth = getTableMinWidth(dataColumns, type, widthFlags.isActionColumnWide, getWideDateColumnWidths(widthFlags));
    return {dataColumns, minTableWidth, shouldScrollHorizontally: isLargeScreenWidth && minTableWidth > windowWidth};
}

/**
 * Determine policyID based on selected transactions:
 * - If all selected transactions belong to the same policy, use that policy
 * - Otherwise, fall back to the user's active workspace policy
 */
function getSearchBulkEditPolicyID(
    selectedTransactionIDs: string[],
    activePolicyID: string | undefined,
    allTransactions: OnyxCollection<OnyxTypes.Transaction> | undefined,
    allReports: OnyxCollection<OnyxTypes.Report> | undefined,
): string | undefined {
    if (selectedTransactionIDs.length === 0) {
        return activePolicyID;
    }

    const policyIDs = selectedTransactionIDs.map((transactionID) => {
        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (!transaction?.reportID) {
            return undefined;
        }
        const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`];
        return report?.policyID;
    });

    const firstPolicyID = policyIDs.at(0);
    const allSamePolicy = policyIDs.every((policyID) => policyID === firstPolicyID);

    if (allSamePolicy && firstPolicyID) {
        return firstPolicyID;
    }

    return activePolicyID;
}

/**
 * Whether every selected expense belongs to the given member: it's on a report they submitted, or not on a report yet,
 * which only its owner can see. Bulk editing limits the category list to their categories only in that case.
 */
function isEverySearchBulkEditExpenseOwnedBy(
    selectedTransactionIDs: string[],
    accountID: number,
    allTransactions: OnyxCollection<OnyxTypes.Transaction> | undefined,
    allReports: OnyxCollection<OnyxTypes.Report> | undefined,
): boolean {
    return getSearchBulkEditExpenseOwnerAccountID(selectedTransactionIDs, accountID, allTransactions, allReports) === accountID;
}

/**
 * Returns the account that owns every selected expense, or undefined when there's no selection or the owners differ. An
 * unreported expense has no report to read the owner from, so it counts as the current user's, since only they can see it.
 */
function getSearchBulkEditExpenseOwnerAccountID(
    selectedTransactionIDs: string[],
    currentUserAccountID: number,
    allTransactions: OnyxCollection<OnyxTypes.Transaction> | undefined,
    allReports: OnyxCollection<OnyxTypes.Report> | undefined,
): number | undefined {
    let ownerAccountID: number | undefined;
    for (const transactionID of selectedTransactionIDs) {
        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        const isUnreported = !transaction?.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        const expenseOwnerAccountID = isUnreported ? currentUserAccountID : allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`]?.ownerAccountID;
        if (expenseOwnerAccountID === undefined || (ownerAccountID !== undefined && expenseOwnerAccountID !== ownerAccountID)) {
            return undefined;
        }
        ownerAccountID = expenseOwnerAccountID;
    }
    return ownerAccountID;
}

function filterValidHasValues(hasValues: HasFilterValues | undefined, type: SearchDataTypes | undefined, translate: LocalizedTranslate): HasFilterValues | undefined {
    if (!hasValues || !type) {
        return undefined;
    }

    const validHasOptions = getHasOptions(translate, type, {shouldShowAllOptions: true});
    const validHasValues = new Set(validHasOptions.map((option) => option.value));
    const filteredHasValues = hasValues.filter((hasValue) => validHasValues.has(hasValue));

    return filteredHasValues.length > 0 ? filteredHasValues : undefined;
}

function navigateToSearchRHP(route: {route: string; getRoute: (backTo?: string) => Route}, fallbackRoute?: Route) {
    if (isSearchTopmostFullScreenRoute()) {
        Navigation.navigate(route.getRoute(Navigation.getActiveRoute()));
    } else {
        Navigation.navigate(fallbackRoute ?? route.getRoute());
    }
}

/** Reloads the current search with a new set of columns. Only the columns change, so it's still the same search: the key carries over rather than being re-derived from the new query. */
function navigateToSearchWithColumns(query: SearchQueryString, searchKey: SearchKey | undefined) {
    Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query, searchKey}), {forceReplace: true});
}

type CanChangeWorkspaceOfSearchReportParams = {
    report: OnyxEntry<OnyxTypes.Report>;
    /** The report in Onyx, which an export after the search updates while the search results keep the old flag */
    liveReport: OnyxEntry<OnyxTypes.Report>;
    reportTransactions: OnyxTypes.Transaction[] | undefined;
    currentSearchResults: SearchResults['data'] | undefined;
    allReportActions: OnyxCollection<OnyxTypes.ReportActions>;
    policies: OnyxCollection<OnyxTypes.Policy>;
    currentUserLogin: string | undefined;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
};

/** Whether a report on Search can change workspace, by the same rules as Change workspace on the report itself. */
function canChangeWorkspaceOfSearchReport({
    report,
    liveReport,
    reportTransactions,
    currentSearchResults,
    allReportActions,
    policies,
    currentUserLogin,
    personalDetails,
}: CanChangeWorkspaceOfSearchReportParams): boolean {
    if (!report || !isExpenseReportUtil(report)) {
        return false;
    }
    const reportToCheck = liveReport?.isExportedToIntegration === undefined ? report : {...report, isExportedToIntegration: liveReport.isExportedToIntegration};
    // The export check falls back to the report's whole history, which the snapshot may only hold part of
    const reportActions = Object.values(getReportActionsFromSearchSnapshot(report.reportID, currentSearchResults, allReportActions, true) ?? {});
    const submitterLogin = getLoginByAccountID(report.ownerAccountID, personalDetails);
    return (
        isChangeWorkspaceAction(reportToCheck, policies, currentUserLogin ?? '', submitterLogin, reportActions) &&
        getPolicyList(policies).some((policy) => policy.id !== report.policyID && canBulkMoveReportToPolicy(report, reportTransactions, policy, submitterLogin, currentUserLogin))
    );
}

/** Whether a bulk workspace change can move the report to the workspace, which needs the submitter there already since it can't invite them. */
function canBulkMoveReportToPolicy(
    report: OnyxTypes.Report,
    reportTransactions: OnyxTypes.Transaction[] | undefined,
    policy: OnyxEntry<OnyxTypes.Policy>,
    submitterLogin: string | undefined,
    currentUserLogin: string | undefined,
): boolean {
    // The current user's own workspaces can come without an employee list, and their role already says they're on it
    const isSubmitterOnPolicy = submitterLogin === currentUserLogin ? !!policy?.role : !!getPolicyRole(policy, submitterLogin, false);
    // Manual and odometer distances have no route, which a workspace that needs map or GPS rejects
    const hasDistanceWithoutRoute = isMapOrGPSRequired(policy) && !!reportTransactions?.some((transaction) => isManualDistanceRequest(transaction) || isOdometerDistanceRequest(transaction));
    return (
        isSubmitterOnPolicy &&
        !hasDistanceWithoutRoute &&
        isWorkspaceEligibleForReportChange(submitterLogin, policy, report) &&
        (!isSettled(report) || isPolicyAdmin(policy, currentUserLogin))
    );
}

type DeleteOptionData = {
    currentSearchResults: SearchResults['data'] | undefined;
    currentUserAccountID: number;
    rules: OnyxCollection<OnyxTypes.Rule>;
    // The full list is needed because each report has its own owner.
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    cardList: OnyxEntry<OnyxTypes.CardList>;
    allReportActions: OnyxCollection<OnyxTypes.ReportActions>;
};

/** The actions of each report, kept for one pass over the selection because selected expenses often share a report. */
type ReportActionsCache = Map<string | undefined, {actionsByID: OnyxTypes.ReportActions; actions: OnyxTypes.ReportAction[]}>;

function canDeleteSearchReport(
    reportID: string | undefined,
    reportTransactions: OnyxTypes.Transaction[],
    {currentSearchResults, currentUserAccountID, rules, personalDetails, cardList, allReportActions}: DeleteOptionData,
) {
    const fullReport = currentSearchResults?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!fullReport) {
        return false;
    }
    // The delete check needs the report's whole history to see a forward since the last submit, which the snapshot alone may not carry
    const reportActionsArray = Object.values(getReportActionsFromSearchSnapshot(reportID, currentSearchResults, allReportActions, true) ?? {});
    const reportPolicy = currentSearchResults?.[`${ONYXKEYS.COLLECTION.POLICY}${fullReport.policyID}`];
    return canDeleteMoneyRequestReport({
        report: fullReport,
        reportTransactions,
        reportActions: reportActionsArray,
        currentUserAccountID,
        rules,
        reportOwnerLogin: getLoginByAccountID(fullReport.ownerAccountID, personalDetails),
        reportManagerLogin: getLoginByAccountID(fullReport.managerID, personalDetails),
        policy: reportPolicy,
        cardList,
        isReportLevelDelete: true,
        isReportArchived: isArchivedReport(currentSearchResults?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${fullReport.reportID}`]),
    });
}

function canDeleteSearchTransaction(
    transactionID: string,
    selectedTransaction: SelectedTransactionInfo | undefined,
    {currentSearchResults, currentUserAccountID, rules, personalDetails, cardList, allReportActions}: DeleteOptionData,
    reportActionsCache: ReportActionsCache,
) {
    const transaction = currentSearchResults?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] ?? selectedTransaction?.transaction;
    if (!transaction) {
        return false;
    }
    const parentReportID = transaction.reportID;
    const parentReport = currentSearchResults?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`] ?? selectedTransaction?.report;
    const rowReportAction = selectedTransaction?.reportAction;
    let cachedActions = reportActionsCache.get(parentReportID);
    if (!cachedActions) {
        const actionsByID = getReportActionsFromSearchSnapshot(parentReportID, currentSearchResults, allReportActions, true) ?? {};
        cachedActions = {actionsByID, actions: Object.values(actionsByID)};
        reportActionsCache.set(parentReportID, cachedActions);
    }
    // Grouped searches carry no report actions in the snapshot, so the row's own IOU action is kept for the ownership check
    const parentReportActions =
        rowReportAction && cachedActions.actionsByID[rowReportAction.reportActionID] !== rowReportAction
            ? Object.values({...cachedActions.actionsByID, [rowReportAction.reportActionID]: rowReportAction})
            : cachedActions.actions;

    const parentReportPolicy = currentSearchResults?.[`${ONYXKEYS.COLLECTION.POLICY}${parentReport?.policyID}`];
    return canDeleteMoneyRequestReport({
        report: parentReport,
        reportTransactions: [transaction],
        reportActions: parentReportActions,
        currentUserAccountID,
        rules,
        reportOwnerLogin: getLoginByAccountID(parentReport?.ownerAccountID, personalDetails),
        reportManagerLogin: getLoginByAccountID(parentReport?.managerID, personalDetails),
        policy: parentReportPolicy,
        cardList,
        isReportLevelDelete: false,
        isReportArchived: isArchivedReport(currentSearchResults?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${parentReportID}`]),
    });
}

function shouldShowDeleteOption(
    selectedTransactions: Record<string, SelectedTransactionInfo>,
    currentSearchResults: SearchResults['data'] | undefined,
    currentUserAccountID: number,
    rules: OnyxCollection<OnyxTypes.Rule>,
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>,
    cardList: OnyxEntry<OnyxTypes.CardList>,
    allReportActions: OnyxCollection<OnyxTypes.ReportActions>,
    selectedReports: SelectedReports[] = [],
    searchDataType?: SearchDataTypes,
) {
    const deleteOptionData = {currentSearchResults, currentUserAccountID, rules, personalDetails, cardList, allReportActions};
    if (selectedReports.length && searchDataType !== CONST.SEARCH.DATA_TYPES.EXPENSE) {
        const transactionsByReportID = getTransactionsByReportID(currentSearchResults ?? {});
        return selectedReports.every((selectedReport) =>
            canDeleteSearchReport(selectedReport.reportID, (selectedReport.reportID && transactionsByReportID.get(selectedReport.reportID)) || [], deleteOptionData),
        );
    }
    const reportActionsCache: ReportActionsCache = new Map();
    return Object.keys(selectedTransactions).every((id) => canDeleteSearchTransaction(id, selectedTransactions[id], deleteOptionData, reportActionsCache));
}

/** Whether a Select all delete has a loaded report or expense it can delete. The backend skips the rest. */
function canDeleteAnyLoadedItem(
    selectedTransactions: Record<string, SelectedTransactionInfo>,
    selectedReports: SelectedReports[],
    searchDataType: SearchDataTypes | undefined,
    transactionsByReportID: Map<string, OnyxTypes.Transaction[]>,
    deleteOptionData: DeleteOptionData,
) {
    if (selectedReports.length && searchDataType === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) {
        return selectedReports.some((report) => canDeleteSearchReport(report.reportID, (report.reportID && transactionsByReportID.get(report.reportID)) || [], deleteOptionData));
    }
    const reportActionsCache: ReportActionsCache = new Map();
    return Object.keys(selectedTransactions).some((id) => {
        const transaction = deleteOptionData.currentSearchResults?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`] ?? selectedTransactions[id]?.transaction;
        // The backend leaves split expenses out, deleting one has to update its split.
        return !transaction?.comment?.originalTransactionID && canDeleteSearchTransaction(id, selectedTransactions[id], deleteOptionData, reportActionsCache);
    });
}

const FLEX_COLUMNS = new Set<string>([
    CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
    CONST.SEARCH.TABLE_COLUMNS.VENDOR,
    CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION,
    CONST.SEARCH.TABLE_COLUMNS.CATEGORY,
    CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE,
    CONST.SEARCH.TABLE_COLUMNS.TAG,
    CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE,
    CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS,
    CONST.SEARCH.TABLE_COLUMNS.TAX_RATE,
    CONST.SEARCH.TABLE_COLUMNS.CARD,
    CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE,
]);

/**
 * Returns true when another flex column exists that can fill the remaining space,
 * making it safe to remove flex from total columns.
 */
function hasFlexColumn(columns?: SearchColumnType[]): boolean {
    return !!columns?.some((col) => FLEX_COLUMNS.has(col));
}

function splitGroupsIntoPairs(data: SearchListItem[]): {splitData: SearchListItem[]; stickyHeaderIndices: number[]} {
    const splitData: SearchListItem[] = [];
    const stickyHeaderIndices: number[] = [];

    for (const item of data) {
        if ('transactions' in item) {
            const key = item.keyForList ?? '';
            stickyHeaderIndices.push(splitData.length);
            const headerItem: GroupHeaderItemType = {...item, listItemType: GROUP_ITEM_TYPES.GROUP_HEADER, keyForList: `header_${key}`, groupKeyForList: key};
            const childrenItem: GroupChildrenContainerItemType = {...item, listItemType: GROUP_ITEM_TYPES.CHILDREN_CONTAINER, keyForList: `children_${key}`, groupKeyForList: key};
            splitData.push(headerItem, childrenItem);
        } else {
            splitData.push(item);
        }
    }

    return {splitData, stickyHeaderIndices};
}

/**
 * Checks whether a transaction belongs to the given group list item, based on the active groupBy.
 */
function isTransactionMatchWithGroupItem(transaction: OnyxTypes.Transaction, groupItem: SearchListItem, groupBy: SearchGroupBy | undefined): boolean {
    if (groupBy === CONST.SEARCH.GROUP_BY.CARD) {
        return transaction.cardID === ('cardID' in groupItem ? groupItem.cardID : undefined);
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.FROM) {
        return !!transaction.transactionID;
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.CATEGORY) {
        return (transaction.category ?? '') === (isTransactionCategoryGroupListItemType(groupItem) ? (groupItem.category ?? '') : '');
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.MERCHANT) {
        return (transaction.merchant ?? '') === (isTransactionMerchantGroupListItemType(groupItem) ? (groupItem.merchant ?? '') : '');
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.DAY) {
        const transactionDateString = getTransactionCreatedDate(transaction);
        return isTransactionDayGroupListItemType(groupItem) && transactionDateString.substring(0, 10) === groupItem.day;
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.MONTH) {
        if (!isTransactionMonthGroupListItemType(groupItem)) {
            return false;
        }
        const transactionDateString = transaction.modifiedCreated ?? transaction.created ?? '';
        return DateUtils.isDateStringInMonth(transactionDateString, groupItem.year, groupItem.month);
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.WEEK) {
        if (!isTransactionWeekGroupListItemType(groupItem)) {
            return false;
        }
        const transactionDateString = transaction.modifiedCreated ?? transaction.created ?? '';
        const datePart = transactionDateString.substring(0, 10);
        const {start: weekStart, end: weekEnd} = DateUtils.getWeekDateRange(groupItem.week);
        return datePart >= weekStart && datePart <= weekEnd;
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.YEAR) {
        const transactionDateString = transaction.modifiedCreated ?? transaction.created ?? '';
        const transactionYear = parseInt(transactionDateString.substring(0, 4), 10);
        return isTransactionYearGroupListItemType(groupItem) && transactionYear === groupItem.year;
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.QUARTER) {
        const transactionDateString = transaction.modifiedCreated ?? transaction.created ?? '';
        const transactionYear = parseInt(transactionDateString.substring(0, 4), 10);
        const transactionMonth = parseInt(transactionDateString.substring(5, 7), 10);
        // Calculate which quarter the transaction belongs to (1-4)
        const transactionQuarter = Math.floor((transactionMonth - 1) / 3) + 1;
        return isTransactionQuarterGroupListItemType(groupItem) && transactionYear === groupItem.year && transactionQuarter === groupItem.quarter;
    }
    if (groupBy === CONST.SEARCH.GROUP_BY.APPROVER) {
        return !!transaction.transactionID;
    }
    return false;
}

export {
    canGroupsShareExpenses,
    canPolicyAdminChangeApprover,
    getAllMatchingExpenseActionQuery,
    getAllMatchingExportQueryAndExclusions,
    replaceIncludedFilterValues,
    getTagGroupLabel,
    getSearchTypeMenuItemSentryLabel,
    getSearchTypeMenuTabSentryLabel,
    getTransactionPolicyID,
    canBulkMoveReportToPolicy,
    canChangeWorkspaceOfSearchReport,
    doesTransactionMatchFooterTotal,
    getGroupTotalsByBreakdown,
    getSnapshotFooterTotal,
    getSearchBulkEditPolicyID,
    isEverySearchBulkEditExpenseOwnedBy,
    getSearchBulkEditExpenseOwnerAccountID,
    getSuggestedSearches,
    getSections,
    getSuggestedSearchesVisibility,
    isApproveSuggestedByPolicies,
    getSortedSections,
    getSortedTransactionData,
    getViolationsFromSearchData,
    getTransactionsByReportID,
    getChatReportForBulkPay,
    isTransactionMatchWithGroupItem,
    isTransactionGroupListItemType,
    isTransactionReportGroupListItemType,
    isTransactionMemberGroupListItemType,
    isTransactionCardGroupListItemType,
    isTransactionWithdrawalIDGroupListItemType,
    isCashBackWithdrawalGroup,
    isTransactionCategoryGroupListItemType,
    isTransactionMerchantGroupListItemType,
    isTransactionTagGroupListItemType,
    isTransactionDayGroupListItemType,
    isTransactionMonthGroupListItemType,
    isTransactionWeekGroupListItemType,
    isTransactionYearGroupListItemType,
    isTransactionQuarterGroupListItemType,
    isTransactionApproverGroupListItemType,
    isTransactionViolationGroupListItemType,
    isGroupedItemArray,
    isGroupEntry,
    isTransactionEntry,
    isSearchResultsEmpty,
    isTransactionListItemType,
    isReportActionListItemType,
    shouldShowYear,
    getOverflowMenu,
    getLastSearchQuery,
    isCorrectSearchUserName,
    isReportActionEntry,
    isTaskListItemType,
    isTripListItemType,
    normalizeTripStatuses,
    getFiltersFormWithTripRoomStatuses,
    getActions,
    getPrimaryAction,
    createTypeMenuSections,
    omitInsightsPageMenuItems,
    omitTravelApprovalMenuItems,
    omitFlatNavOnlyMenuItems,
    omitSuggestedSearches,
    omitAccountingWorkflowsMenuItems,
    formatBadgeText,
    getSectionBadgeText,
    getItemBadgeText,
    getSavedSearchIconName,
    SAVED_SEARCH_FALLBACK_ICON_NAME,
    SAVED_SEARCH_ICON_NAMES,
    shouldShowEmptyState,
    compareValues,
    isSearchDataLoaded,
    isSearchPending,
    getTypeOptions,
    getSortByOptions,
    getSortOrderOptions,
    getGroupBySections,
    getViewOptions,
    getFooterCountItems,
    getFooterTotalItems,
    getCurrencyOptions,
    getFeedOptions,
    getWideAmountIndicators,
    isTransactionAmountTooLong,
    isTransactionTaxAmountTooLong,
    getDatePresets,
    createAndOpenSearchTransactionThread,
    getWithdrawalStatusOptions,
    getWithdrawalStatusDisplayText,
    getColumnsToShow,
    isReportDetailsCustomColumn,
    insertColumnBeforeTotalAmount,
    getHasOptions,
    getHasOptionAvailability,
    getViolationFilterOptions,
    getViolationNamesForTransaction,
    getViolationsForTransaction,
    getSettlementStatus,
    getSettlementStatusBadgeProps,
    getSearchColumnTranslationKey,
    getExportCurrencyColumn,
    getSearchTableRowInsetWidth,
    getSearchTableRowChromeWidths,
    getSearchTableDataColumns,
    isSearchTableRowSlot,
    SEARCH_TABLE_ROW_SLOT_WIDTHS,
    getTableMinWidth,
    getGroupColumnWidthFlags,
    getGroupTableScrollLayout,
    getCustomColumnDefault,
    canEditSearchColumns,
    getRequiredReportDetailsColumns,
    getColumnHiding,
    filterValidHasValues,
    navigateToSearchRHP,
    navigateToSearchWithColumns,
    shouldShowDeleteOption,
    canDeleteAnyLoadedItem,
    getToFieldValueForTransaction,
    getSearchReportAvatarProps,
    hasVisibleViolations,
    isTodoSearch,
    getActiveGroupSearchHashes,
    getSelectedGroupFilterEntry,
    adjustTimeRangeToDateFilters,
    getDateDisplayValue,
    getDisplayValue,
    getFilterNegatableValue,
    hasFilterContentValuesChanged,
    shouldShowFilter,
    mapFiltersFormToLabelValueList,
    isTextFilterKey,
    isAmountFilterKey,
    isDateFilterKey,
    isReportFieldKey,
    getSingleSelectFilterOptions,
    getMultiSelectFilterOptions,
    isTodoSearchKey,
    MONTHLY_ACCRUAL_SEARCH_KEYS,
    RECONCILIATION_SEARCH_KEYS,
    FILTER_VIEW_MAP,
    getFilterViewLabelKey,
    isLabelMatchingSearchValue,
    isFilterMatchingSearchValue,
    getMatchingFilters,
    isCreatedDateType,
    isReportSearchType,
    doesSearchItemMatchSort,
    isPolicyEligibleForSpendOverTime,
    isPolicyEligibleForTopSpenders,
    isPolicyEligibleForTopCategories,
    isPolicyEligibleForTopTags,
    hasFlexColumn,
    isTransactionSearchType,
    splitGroupsIntoPairs,
    SKIPPED_SEARCH_FILTERS,
    SEARCH_TYPE_MENU_ICON_NAMES,
};
export type {SearchTypeMenuSection, SearchTypeMenuItem, SearchDateModifier, SearchDateModifierLower, SearchGroupKey, GroupBySection, SearchFilter, SearchDateRange, SelectedGroupValueFilter};
