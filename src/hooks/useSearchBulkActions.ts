import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {PaymentMethodType} from '@components/KYCWall/types';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useAllReportsTransactionsAndViolations} from '@components/OnyxListItemProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {useOpenSearchReportSubmitToPopover} from '@components/ReportSubmitToPopoverAnchor';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import {getFullyDeletedGroupKeysByTransactionID, getGroupKeysSelectedViaGroup, getRowsCheckedInExcludedGroups, mergeRowsIntoPartlyLoadedGroups} from '@components/Search/selectionBuilders';
import type {ASTNode, BulkPaySelectionData, PaymentData, SearchColumnType, SearchGroupBy, SearchQueryJSON, SelectedReports, SelectedTransactions} from '@components/Search/types';

import {getAccountingIntegrationDisplayName, getExportLabelForConnection, isIntuitEnterpriseSuiteConnection} from '@libs/AccountingUtils';
import {getExpensifyCardStatementPDF} from '@libs/actions/CompanyCards';
import {exportReceiptsToZip, exportReportsToPDF} from '@libs/actions/Export';
import {followGlobalReimbursementsBulkPay} from '@libs/actions/GlobalReimbursementsBulkPay';
import {unholdRequest} from '@libs/actions/IOU/Hold';
import {getBankAccountToSetUpBeforePaying, payInvoice, payMoneyRequest} from '@libs/actions/IOU/PayMoneyRequest';
import type {PayMoneyRequestFunctionParams} from '@libs/actions/IOU/PayMoneyRequest';
import {approveMoneyRequest} from '@libs/actions/IOU/ReportWorkflow';
import {setupMergeTransactionDataAndNavigate} from '@libs/actions/MergeTransaction';
import {openPaymentMethods} from '@libs/actions/PaymentMethods';
import {deleteAppReport, exportReportToPDF, markAsManuallyExported, moveIOUReportToPolicy, moveIOUReportToPolicyAndInviteSubmitter} from '@libs/actions/Report';
import {
    exportSearchItemsToCSV,
    exportToIntegrationOnSearch,
    getExportTemplates,
    getLastPolicyBankAccountID,
    getLastPolicyPaymentMethod,
    getPayMoneyOnSearchInvoiceParams,
    getPayOption,
    getPolicyFromSearchSnapshot,
    getReportActionsFromSearchSnapshot,
    getReportFromSearchSnapshot,
    getReportType,
    setSearchMergeReportIDs,
    getChatReportWithFallback,
    getSearchApproveOnyxData,
    getSearchPayOnyxData,
    getTotalFormattedAmount,
    isCurrencySupportWalletBulkPay,
    queueBulkApproveReports,
    queueBulkDeleteExpenses,
    queueBulkDeleteReports,
    queueBulkMarkAsExported,
    queueBulkPayReports,
    queueBulkExpenseAction,
    queueBulkSubmitReports,
    queueExportSearchItemsToCSV,
    queueExportSearchWithTemplate,
    resolveSearchPayPaymentMethod,
    submitMoneyRequestOnSearch,
} from '@libs/actions/Search';
import initSplitExpense from '@libs/actions/SplitExpenses';
import {setNameValuePair} from '@libs/actions/User';
import {getWiseQuote} from '@libs/actions/Wise';
import {isClientTheLeader} from '@libs/ActiveClientManager';
import {getBankAccountIDForPayment, shouldConfirmWiseQuoteBeforePaying, shouldGetWiseQuote} from '@libs/BankAccountUtils';
import {isSelectedReportBankPayBlocked} from '@libs/BulkPaySkippedReportsUtils';
import {getConnectionCompanyID} from '@libs/CopyPolicySettingsUtils';
import deferModalPresentationAfterPopoverDismiss from '@libs/deferModalPresentationAfterPopoverDismiss';
import {getExpensifyCardSettlementsCSVParams, getExpensifyCardStatementParamsFromFeed, getExpensifyCardStatementSelection} from '@libs/ExpensifyCardStatementUtils';
import formatReportNamesAsBulletList from '@libs/formatReportNamesAsBulletList';
import getSearchTimeGroupingDateKey from '@libs/getSearchTimeGroupingDateKey';
import Log from '@libs/Log';
import {getTransactionsAndReportsFromSearch} from '@libs/MergeTransactionUtils';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getIsOffline} from '@libs/NetworkState';
import Parser from '@libs/Parser';
import {canPayOffline} from '@libs/PaymentUtils';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {canAccessPolicyBankAccount} from '@libs/PolicyPaymentUtils';
import {canPayViaABA, getConnectedIntegration, hasDynamicExternalWorkflow, isAdminOfCardEnabledPolicy, isSubmitPolicy} from '@libs/PolicyUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {getReportAccountingExportActions, isMergeActionForSelectedTransactions} from '@libs/ReportSecondaryActionUtils';
import {
    canEditMultipleTransactions,
    canIOUBePaid,
    canMergeReports,
    canReassignAsApprover,
    getAllPolicyExpenseChatReportActions,
    getIntegrationIcon,
    INTEGRATION_ICON_NAMES,
    getReportOrDraftReport,
    hasOnlyHeldExpenses,
    hasViolations as hasViolationsReportUtils,
    isAllowedToApproveExpenseReport,
    isArchivedReport,
    isBusinessInvoiceRoom,
    isCurrentUserSubmitter,
    isDM,
    isExpenseReport as isExpenseReportUtil,
    isIndividualInvoiceRoom,
    isInvoiceReport,
    isIOUReport as isIOUReportUtil,
    isMoneyRequestReportPendingDeletion,
    isProcessingReport,
    isSelfDM,
    shouldShowMarkAsDone,
} from '@libs/ReportUtils';
import {getExportableColumns} from '@libs/SearchColumnsUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {
    buildSearchQueryJSON,
    buildSearchQueryString,
    getAllMatchingReportQuery,
    getFilterFromQuery,
    isDefaultExpensesQuery,
    queryHasViolationFilter,
    serializeQueryJSONForBackend,
    getValidGroupBy,
} from '@libs/SearchQueryUtils';
import refreshSearchAfterReportAction from '@libs/SearchRefreshUtils';
import type {SearchDateRange, SelectedGroupValueFilter} from '@libs/SearchUIUtils';
import {
    canChangeWorkspaceOfSearchReport,
    canDeleteAnyLoadedItem,
    canPolicyAdminChangeApprover,
    getAllMatchingExpenseActionQuery,
    getAllMatchingExportQueryAndExclusions,
    getColumnsToShow,
    getSearchColumnTranslationKey,
    getSelectedGroupFilterEntry,
    getTransactionsByReportID,
    getViolationsFromSearchData,
    insertColumnBeforeTotalAmount,
    isGroupEntry,
    navigateToSearchRHP,
    replaceIncludedFilterValues,
    shouldShowDeleteOption,
} from '@libs/SearchUIUtils';
import showConfirmModalAfterMoreMenuDismiss from '@libs/showConfirmModalAfterMoreMenuDismiss';
import playSound, {SOUNDS} from '@libs/Sound';
import StringUtils from '@libs/StringUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {
    getDeleteConfirmationPrompt,
    getDeleteExpenseTitle,
    getOriginalTransactionWithSplitInfo,
    getTransactionViolations,
    hasCustomUnitOutOfPolicyViolation,
    hasOnlyPendingCardTransactions,
    hasReceipt as hasReceiptTransactionUtils,
    hasTransactionBeenRejected,
    isDeletedTransaction,
    isDistanceRequest,
    isManagedCardTransaction,
    isPending,
    isPerDiemRequest,
    isScanning,
} from '@libs/TransactionUtils';
import confirmApproveViolationsThenProceed from '@libs/Violations/confirmApproveViolationsThenProceed';
import confirmSubmitViolationsThenProceed from '@libs/Violations/confirmSubmitViolationsThenProceed';
import getReportApprovalWarningData from '@libs/Violations/getReportApprovalWarningData';
import getReportApproveViolationSummary from '@libs/Violations/getReportApproveViolationSummary';
import {getReportSubmitViolationSummary, mergeReportSubmitViolationSummaries} from '@libs/Violations/getReportSubmitViolationSummary';

import variables from '@styles/variables';

import {initBulkEditDraftTransaction} from '@userActions/IOU/BulkEdit';
import {dismissRejectUseExplanation} from '@userActions/IOU/RejectMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {columnsSelector} from '@src/selectors/AdvancedSearchFiltersForm';
import {doesPersonalDetailExistSelector} from '@src/selectors/PersonalDetails';
import type {BillingGraceEndPeriod, ExportTemplate, Policy, Report, ReportAction, ReportNameValuePairs, SearchResults, Transaction, TransactionViolations} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import type DeepValueOf from '@src/types/utils/DeepValueOf';
import {getEmptyObject, isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

/* eslint-disable react-hooks/refs -- Refs in this hook are used inside callbacks that capture stable references; the lint rule flags false positives for these patterns */
import {hasSeenTourSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import {policyExpenseChatSelector} from '@selectors/Report';
import {useCallback, useEffect, useMemo, useRef} from 'react';
import Onyx from 'react-native-onyx';

import type {RejectModalAction} from './useHoldRejectEducationalModal';

import useAllTransactions from './useAllTransactions';
import useBulkPayOptions from './useBulkPayOptions';
import useBulkUnapproveAction from './useBulkUnapproveAction';
import useCanMoveSelectedTransactions from './useCanMoveSelectedTransactions';
import useConfirmModal from './useConfirmModal';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDecisionModal from './useDecisionModal';
import useDefaultExpensePolicy from './useDefaultExpensePolicy';
import useDelegateAccountID from './useDelegateAccountID';
import useDeleteTransactions from './useDeleteTransactions';
import useDuplicateTransactionsAndViolations from './useDuplicateTransactionsAndViolations';
import useExpensifyCardStatementPDFDownloadModal from './useExpensifyCardStatementPDFDownloadModal';
import useHoldRejectEducationalModal from './useHoldRejectEducationalModal';
import useHoldSubmitterEducationalModal from './useHoldSubmitterEducationalModal';
import useIsVendorColumnAvailable from './useIsVendorColumnAvailable';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import {getParticipantsInvoiceReport} from './useParticipantsInvoiceReport';
import usePaymentContext from './usePaymentContext';
import usePayViaABA from './usePayViaABA';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import {useAllPersonalDetails} from './usePersonalDetails';
import usePersonalPolicy from './usePersonalPolicy';
import usePolicyForMovingExpenses from './usePolicyForMovingExpenses';
import useReportPDFDownloadModal from './useReportPDFDownloadModal';
import useRestrictedActionPolicyID from './useRestrictedActionPolicyID';
import useSearchBankPaySkippedReports from './useSearchBankPaySkippedReports';
import useSearchShouldCalculateTotals from './useSearchShouldCalculateTotals';
import useSelfDMReport from './useSelfDMReport';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';
import useSplitEffectivePolicy from './useSplitEffectivePolicy';
import useStrictPolicyRules from './useStrictPolicyRules';
import useTheme from './useTheme';
import useThemeStyles from './useThemeStyles';
import useUndeleteTransactions from './useUndeleteTransactions';
import useWiseQuoteConfirmModal from './useWiseQuoteConfirmModal';

type SearchHeaderOptionValue = DeepValueOf<typeof CONST.SEARCH.BULK_ACTION_TYPES> | undefined;

type UseSearchBulkActionsParams = {
    queryJSON: SearchQueryJSON | undefined;
};

function getReportsFromSearchData(searchData: SearchResults['data'] | undefined): Report[] {
    return searchData
        ? Object.keys(searchData)
              .filter((key) => key.startsWith(ONYXKEYS.COLLECTION.REPORT))
              .map((key) => searchData[key as keyof typeof searchData] as Report)
              .filter((report): report is Report => report != null && 'reportID' in report)
        : [];
}

function getRestrictedPolicyID(
    items: Array<{policyID?: string}>,
    billingGracePeriods: OnyxCollection<BillingGraceEndPeriod>,
    ownerBillingGracePeriodEnd: OnyxEntry<number>,
    amountOwed: OnyxEntry<number>,
    allPolicies: OnyxCollection<Policy>,
    currentUserAccountID: number,
): string | undefined {
    return items
        .map((item) => item.policyID)
        .find(
            (policyID): policyID is string =>
                !!policyID &&
                shouldRestrictUserBillableActions(
                    allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`],
                    ownerBillingGracePeriodEnd,
                    billingGracePeriods,
                    amountOwed,
                    currentUserAccountID,
                ),
        );
}

function isGroupSelection(key: string, transaction: SelectedTransactions[string]): boolean {
    // Where groups share expenses, a row can be checked through another group's header while stored under a group it was checked in on its own
    return key.startsWith(CONST.SEARCH.GROUP_PREFIX) || (!!transaction.isSelectedViaGroup && !!transaction.groupKey) || !!transaction.otherGroupChecks;
}

/**
 * How a selection on a grouped search has to be exported.
 *
 * Selecting a group stores its loaded children with isSelectedViaGroup. The group key is only stored when no children are loaded.
 * Use isGroupSelection rather than the key prefix so exports include every item matching the group filter.
 *
 * `transactionIDList` drops the rows covered by that filter and keeps the rows the user ticked individually
 * alongside them.
 */
function getGroupExportScope(queryJSON: SearchQueryJSON | undefined, selectedTransactions: SelectedTransactions): {isGroupExport: boolean; transactionIDList: string[]} {
    const selectedTransactionsKeys = Object.keys(selectedTransactions);
    const isGroupExport = !!queryJSON?.groupBy && Object.entries(selectedTransactions).some(([key, transaction]) => isGroupSelection(key, transaction));
    return {
        isGroupExport,
        transactionIDList: isGroupExport ? selectedTransactionsKeys.filter((key) => !isGroupSelection(key, selectedTransactions[key])) : selectedTransactionsKeys,
    };
}

/**
 * The violation names the search's own `violation:` filter allows.
 *
 * A violation group export replaces them with the selected groups' names, so they are sent on their own. The server
 * then exports an expense ticked alongside a selected group only under the violations the search shows.
 */
function getSearchViolationNames(queryJSON: SearchQueryJSON): string[] {
    return queryJSON.flatFilters
        .filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION)
        .flatMap((filter) => filter.filters.filter((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO).map((item) => String(item.value)));
}

/**
 * Scopes a time-grouped query to the selected groups' dates by ORing their ranges into the `filters` AST.
 * Only `filters` changes, so rebuilding the query from its text drops this scope.
 */
function addSelectedDateRangesFilter(queryJSON: SearchQueryJSON, dateRanges: SearchDateRange[]): SearchQueryJSON {
    const dateFilterKey = getSearchTimeGroupingDateKey(queryJSON);
    const [firstRangeNode, ...otherRangeNodes] = dateRanges.map((range): ASTNode => ({
        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
        left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, left: dateFilterKey, right: range.start},
        right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, left: dateFilterKey, right: range.end},
    }));
    if (!firstRangeNode) {
        return queryJSON;
    }

    const datesNode = otherRangeNodes.reduce((left, right): ASTNode => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.OR, left, right}), firstRangeNode);
    const filters: ASTNode = queryJSON.filters ? {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: queryJSON.filters, right: datesNode} : datesNode;
    return {...queryJSON, filters};
}

/**
 * Scopes a group export to the selected groups. Returns undefined unless every group can be scoped,
 * because their row IDs aren't sent, so an unscoped group would be exported wrongly or dropped.
 */
function addSelectedGroupsFilter(queryJSON: SearchQueryJSON, selectedTransactions: SelectedTransactions, searchData: SearchResultDataType | undefined): SearchQueryJSON | undefined {
    const {groupBy} = queryJSON;
    if (!groupBy || !searchData) {
        return undefined;
    }

    const groupKeys = getGroupKeysSelectedViaGroup(selectedTransactions);
    if (groupKeys.length === 0) {
        return undefined;
    }

    const filterEntries: SelectedGroupValueFilter[] = [];
    const dateRanges: SearchDateRange[] = [];
    for (const key of groupKeys) {
        const group = searchData[key];
        const entry = group ? getSelectedGroupFilterEntry(groupBy, group) : undefined;
        if (!entry) {
            Log.warn('[Export] Dropping group export: selected group cannot be turned into a filter', {groupBy, key, hasGroup: !!group});
            return undefined;
        }
        if (entry.kind === 'dateRange') {
            dateRanges.push(entry.dateRange);
        } else {
            filterEntries.push(entry);
        }
    }

    if (dateRanges.length > 0) {
        return addSelectedDateRangesFilter(queryJSON, dateRanges);
    }

    const filterKey = filterEntries.at(0)?.key;
    if (!filterKey) {
        return undefined;
    }
    const newFlatFilters = replaceIncludedFilterValues(
        queryJSON.flatFilters,
        filterKey,
        filterEntries.map((e) => e.value),
    );

    return buildSearchQueryJSON(buildSearchQueryString({...queryJSON, flatFilters: newFlatFilters}));
}

/**
 * Removes groupBy and limit from a query so a template export returns one row per expense.
 * ExportSearchWithTemplate has no isGroupExport flag, so with groupBy it would return one row per group.
 * Without groupBy, limit would cap the number of expenses, so we remove it as well.
 * For card groupings, re-attaches `isCardGroupedExport: true` so the backend keeps card-group eligibility.
 */
function getUngroupedTemplateExportQuery(queryJSON: SearchQueryJSON): (SearchQueryJSON & {isCardGroupedExport?: boolean}) | undefined {
    if (!queryJSON.groupBy) {
        return queryJSON;
    }

    const ungroupedQuery = buildSearchQueryJSON(
        buildSearchQueryString({
            ...queryJSON,
            groupBy: undefined,
            limit: undefined,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        }),
    );

    if (!ungroupedQuery || queryJSON.groupBy !== CONST.SEARCH.GROUP_BY.CARD) {
        return ungroupedQuery;
    }

    // Card-group eligibility can't be encoded in the search text, so add it as metadata on the parsed query.
    return {...ungroupedQuery, isCardGroupedExport: true};
}

/**
 * The groupings a template export can scope to the selected groups. Keep this in sync with the groupings `getSelectedGroupFilterEntry` returns a `kind: 'value'` entry for.
 * Time-based groupings are left out because the template export would drop their date scope.
 */
const TEMPLATE_EXPORTABLE_GROUP_BYS = new Set<SearchGroupBy>([
    CONST.SEARCH.GROUP_BY.FROM,
    CONST.SEARCH.GROUP_BY.APPROVER,
    CONST.SEARCH.GROUP_BY.CARD,
    CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
    CONST.SEARCH.GROUP_BY.CATEGORY,
    CONST.SEARCH.GROUP_BY.MERCHANT,
    CONST.SEARCH.GROUP_BY.TAG,
    CONST.SEARCH.GROUP_BY.VIOLATION,
]);

/**
 * The query a template export sends for a group selection.
 *
 * Returns undefined when the selected groups can't be turned into a filter, so the export never widens to the whole search.
 */
function getTemplateGroupExportQuery(queryJSON: SearchQueryJSON, selectedTransactions: SelectedTransactions, searchData: SearchResultDataType | undefined): SearchQueryJSON | undefined {
    // A date scope lives only in the `filters` AST, and the ungrouped query is rebuilt from text, which would drop it
    if (!queryJSON.groupBy || !TEMPLATE_EXPORTABLE_GROUP_BYS.has(queryJSON.groupBy)) {
        return undefined;
    }
    const groupFilteredQueryJSON = addSelectedGroupsFilter(queryJSON, selectedTransactions, searchData);
    return groupFilteredQueryJSON ? getUngroupedTemplateExportQuery(groupFilteredQueryJSON) : undefined;
}

type CSVExportQueryJSON = Omit<SearchQueryJSON, 'columns'> & {columns: SearchColumnType[]; searchKey: SearchKey | undefined};

/**
 * The query an action on whole reports, such as Pay or Mark as exported, sends under Select all, or undefined when the unchecked rows cannot be left out of it.
 * The Reports view leaves out the report of each unchecked expense. An expense search has no report to leave out for one unchecked expense, so it needs nothing unchecked.
 */
function getAllMatchingReportActionQuery(queryJSON: SearchQueryJSON, excludedTransactions: SelectedTransactions, isExpenseReportType: boolean): SearchQueryJSON | undefined {
    if (isExpenseReportType) {
        return getAllMatchingReportQuery(queryJSON, excludedTransactions);
    }
    return isEmptyObject(excludedTransactions) ? queryJSON : undefined;
}

type ShouldShowBulkDuplicateParams = {
    selectedTransactionsKeys: string[];
    selectedTransactions: Record<string, {reportID?: string; transaction?: Transaction}>;
    allTransactions: OnyxCollection<Transaction> | undefined;
    allReports: OnyxCollection<Report> | undefined;
    allTransactionViolations: OnyxCollection<TransactionViolations> | undefined;
    allReportNameValuePairs: OnyxCollection<ReportNameValuePairs> | undefined;
    defaultExpensePolicyID: string | undefined;
    activePolicyExpenseChat: Report | undefined;
    typeExpenseReport: boolean;
    searchData: Record<string, unknown> | undefined;
};

function areIncludedSubmitPolicyTransactions(selectedTransactions: SelectedTransactions, selectedReports: SelectedReports[], allPolicies: OnyxCollection<Policy>): boolean {
    return selectedReports.length > 0
        ? selectedReports.some((report) => isSubmitPolicy(allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`]))
        : Object.values(selectedTransactions).some((transaction) => isSubmitPolicy(allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${transaction.policyID}`]));
}

function getAllTransactionsForDuplicate({
    selectedTransactionsKeys,
    selectedTransactions,
    allTransactions,
}: Pick<ShouldShowBulkDuplicateParams, 'selectedTransactionsKeys' | 'selectedTransactions' | 'allTransactions'>): NonNullable<OnyxCollection<Transaction>> {
    let missingSelectedTransactions: NonNullable<OnyxCollection<Transaction>> | undefined;

    for (const id of selectedTransactionsKeys) {
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${id}`;
        if (allTransactions?.[transactionKey]) {
            continue;
        }

        const transaction = selectedTransactions[id]?.transaction;
        if (!transaction) {
            continue;
        }

        missingSelectedTransactions = missingSelectedTransactions ?? {};
        missingSelectedTransactions[transactionKey] = transaction;
    }

    if (!missingSelectedTransactions) {
        return allTransactions ?? {};
    }

    return {
        ...(allTransactions ?? {}),
        ...missingSelectedTransactions,
    };
}

/**
 * Determines whether the bulk duplicate option should be shown for the selected transactions.
 * Mirrors the single-duplicate guards from MoneyReportHeader/MoneyRequestHeader.
 */
function shouldShowBulkDuplicateOption({
    selectedTransactionsKeys,
    selectedTransactions,
    allTransactions,
    allReports,
    allTransactionViolations,
    allReportNameValuePairs,
    defaultExpensePolicyID,
    activePolicyExpenseChat,
    typeExpenseReport,
    searchData,
}: ShouldShowBulkDuplicateParams): boolean {
    if (typeExpenseReport || selectedTransactionsKeys.length === 0) {
        return false;
    }

    const searchReports = searchData
        ? Object.keys(searchData)
              .filter((key) => key.startsWith(ONYXKEYS.COLLECTION.REPORT))
              .map((key) => searchData[key] as Report)
              .filter((report): report is Report => report != null && 'reportID' in report)
        : [];

    const allTransactionsForDuplicate = getAllTransactionsForDuplicate({selectedTransactionsKeys, selectedTransactions, allTransactions});

    return selectedTransactionsKeys.every((id) => {
        const transaction = allTransactionsForDuplicate[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`];
        if (!transaction || isManagedCardTransaction(transaction) || isScanning(transaction)) {
            return false;
        }

        const dates = transaction?.comment?.customUnit?.attributes?.dates;
        if (isPerDiemRequest(transaction) && (!dates?.start || !dates?.end)) {
            return false;
        }

        const reportID = selectedTransactions[id]?.reportID;
        const submitterReport = reportID ? getReportOrDraftReport({reportID, searchReports, report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]}) : undefined;
        if (submitterReport && (submitterReport.type === CONST.REPORT.TYPE.BILL || !isCurrentUserSubmitter(submitterReport))) {
            return false;
        }

        const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`];
        if (hasCustomUnitOutOfPolicyViolation(transactionViolations)) {
            return false;
        }

        const report = reportID ? ((searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] as Report | undefined) ?? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]) : undefined;

        if (isPerDiemRequest(transaction)) {
            const policyID = report?.policyID;
            if (!policyID || defaultExpensePolicyID !== policyID) {
                return false;
            }
        }

        if (isDistanceRequest(transaction) && reportID) {
            if (reportID === CONST.REPORT.UNREPORTED_REPORT_ID && activePolicyExpenseChat) {
                return false;
            }
            const chatReportID = report?.chatReportID ?? report?.parentReportID;
            const chatReport = chatReportID
                ? ((searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] as Report | undefined) ?? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`])
                : undefined;
            const reportNVP = allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`];
            const chatReportNVP = chatReportID ? allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${chatReportID}`] : undefined;
            if (isArchivedReport(reportNVP) || isArchivedReport(chatReportNVP) || (activePolicyExpenseChat && chatReport && (isDM(chatReport) || isSelfDM(chatReport)))) {
                return false;
            }
        }

        return true;
    });
}

function getChatReportForBulkPay(
    iouReport: Report,
    chatReportID: string | undefined,
    searchData: SearchResultDataType | undefined,
    allReports: OnyxCollection<Report> | undefined,
): OnyxEntry<Report> {
    const resolvedChatReportID = chatReportID ?? iouReport.chatReportID ?? iouReport.parentReportID;
    if (!resolvedChatReportID) {
        return undefined;
    }

    return getReportFromSearchSnapshot(resolvedChatReportID, searchData, allReports) ?? getReportOrDraftReport({reportID: resolvedChatReportID});
}

/**
 * A single export option. It is typed as a dropdown option rather than a plain menu item because it is rendered at
 * either level of the bulk-action dropdown: nested inside the Export submenu, or directly at the top level when
 * Export is the only bulk action available.
 */
type ExportMenuItem = DropdownOption<SearchHeaderOptionValue> & Pick<PopoverMenuItem, 'accessibilityLabel' | 'shouldCallAfterModalHide'>;

function useSearchBulkActions({queryJSON}: UseSearchBulkActionsParams) {
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();
    const {translate, localeCompare, dateFnsLocale} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {isOffline} = useNetwork();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {selectedTransactions: loadedSelection, excludedTransactions = getEmptyObject<SelectedTransactions>(), selectedReports, areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {currentSearchResults} = useSearchResultsContext();
    // A group checked through its header that is still loading reaches the actions as one entry, as a group with no loaded rows does, so no action takes only its loaded rows.
    const selectedTransactions = useMemo(
        () => mergeRowsIntoPartlyLoadedGroups(loadedSelection, currentSearchResults?.data, areAllMatchingItemsSelected),
        [loadedSelection, currentSearchResults?.data, areAllMatchingItemsSelected],
    );
    const {currentSearchKey, currentSearchQueryJSON} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const {clearSelectedTransactions, selectAllMatchingItems} = useSearchSelectionActions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {accountID, email, login: currentUserLogin, localCurrencyCode} = currentUserPersonalDetails;
    const delegateAccountID = useDelegateAccountID();
    const {activePolicyID, activePolicy, defaultWorkspaceName, delegateEmail} = usePaymentContext();
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const allTransactions = useAllTransactions();
    const canMoveSelectedTransactions = useCanMoveSelectedTransactions(selectedTransactions, allTransactions);
    const allReportsTransactionsAndViolations = useAllReportsTransactionsAndViolations();
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const [allReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const selfDMReport = useSelfDMReport();
    const [lastPaymentMethods] = useOnyx(ONYXKEYS.NVP_LAST_PAYMENT_METHOD);
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [integrationsExportTemplates] = useOnyx(ONYXKEYS.NVP_INTEGRATION_SERVER_EXPORT_TEMPLATES);
    const [csvExportLayouts] = useOnyx(ONYXKEYS.NVP_CSV_EXPORT_LAYOUTS);
    const [transactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [visibleColumns] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: columnsSelector});
    const isVendorColumnAvailable = useIsVendorColumnAvailable();
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const {isBetaEnabled} = usePermissions();
    const [personalDetails] = useAllPersonalDetails();
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);

    const defaultExpensePolicy = useDefaultExpensePolicy();
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();
    const undeleteTransactions = useUndeleteTransactions();

    // Cache the last search results that had data, so the merge option remains available
    // while results are temporarily unset (e.g. during sorting/loading).
    const lastNonEmptySearchResultsRef = useRef<SearchResults | undefined>(undefined);
    useEffect(() => {
        if (!currentSearchResults?.data) {
            return;
        }
        lastNonEmptySearchResultsRef.current = currentSearchResults;
    }, [currentSearchResults]);
    const searchResults = currentSearchResults?.data ? currentSearchResults : lastNonEmptySearchResultsRef.current;

    const {showConfirmModal} = useConfirmModal();
    // Some matches haven't been loaded yet, so the client can't check whether they are movable or exported
    const hasUnloadedMatchingExpenses = !!currentSearchResults?.search?.hasMoreResults;
    const {canUnapproveSelectedReport, unapproveSelectedReports} = useBulkUnapproveAction({
        queryJSON,
        selectedReports,
        areAllMatchingItemsSelected,
        hasUnloadedMatchingReports: hasUnloadedMatchingExpenses,
        excludedTransactions,
        searchData: currentSearchResults?.data,
        currentSearchKey,
        allReports,
        allReportActions,
        policies,
    });
    const {showWiseQuoteCarouselModal} = useWiseQuoteConfirmModal();
    const {showDecisionModal} = useDecisionModal();

    const showOfflineModal = useCallback(() => {
        showDecisionModal({
            title: translate('common.youAppearToBeOffline'),
            prompt: translate('common.offlinePrompt'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    }, [showDecisionModal, translate]);

    const showDownloadErrorModal = useCallback(() => {
        showDecisionModal({
            title: translate('common.downloadFailedTitle'),
            prompt: translate('common.downloadFailedDescription'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    }, [showDecisionModal, translate]);

    const showEmptyReportsDownloadErrorModal = useCallback(
        (count: number) => {
            showDecisionModal({
                title: translate('common.downloadFailedTitle'),
                prompt: translate('common.downloadFailedEmptyReportDescription', {count}),
                secondOptionText: translate('common.buttonConfirm'),
            });
        },
        [showDecisionModal, translate],
    );

    const showExpensifyCardStatementMultiFeedAlert = useCallback(() => {
        showDecisionModal({
            title: translate('search.expensifyCardStatementPDF.title'),
            prompt: translate('search.expensifyCardStatementPDF.oneFeedAtATime'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    }, [showDecisionModal, translate]);

    const openSearchReportSubmitToPopover = useOpenSearchReportSubmitToPopover();
    const {showReportPDFDownloadModal} = useReportPDFDownloadModal();
    const {showExpensifyCardStatementPDFDownloadModal, closeExpensifyCardStatementPDFDownloadModal} = useExpensifyCardStatementPDFDownloadModal();

    const [dismissedRejectUseExplanation] = useOnyx(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION);
    const [dismissedHoldUseExplanation] = useOnyx(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const isExpenseReportType = queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'Download',
        'Export',
        'Table',
        'TablePencil',
        'DocumentMerge',
        'Send',
        'Trashcan',
        'ThumbsUp',
        'ThumbsDown',
        'CircularArrowBackwards',
        'ArrowRight',
        'ArrowCollapse',
        'Stopwatch',
        'Exclamation',
        'MoneyBag',
        'ArrowSplit',
        'ExpenseCopy',
        'ReportCopy',
        'RotateLeft',
        ...INTEGRATION_ICON_NAMES,
        'Pencil',
        'Workflows',
        'Document',
        'Buildings',
    ]);

    const {getCurrencyDecimals, getCurrencySymbol, convertToDisplayString} = useCurrencyListActions();

    const selectedTransactionReportIDs = useMemo(
        () => [
            ...new Set(
                Object.values(selectedTransactions)
                    .map((transaction) => transaction.reportID)
                    .filter((reportID): reportID is string => reportID !== undefined && reportID !== CONST.REPORT.UNREPORTED_REPORT_ID && reportID !== CONST.REPORT.TRASH_REPORT_ID),
            ),
        ],
        [selectedTransactions],
    );
    const selectedReportIDs = Object.values(selectedReports)
        .map((report) => report.reportID)
        .filter((reportID) => reportID !== undefined);

    // Reports with no expenses have nothing to export, so every export flow blocks them instead of producing an empty file.
    const emptyReports = useMemo(
        () =>
            selectedReports.filter((selectedReport) => {
                if (!selectedReport) {
                    return false;
                }
                const fullReport = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.reportID}`];
                return !!fullReport && (fullReport.transactionCount ?? 0) === 0;
            }),
        [selectedReports, currentSearchResults?.data],
    );
    const hasOnlyEmptyReports = selectedReports.length > 0 && emptyReports.length === selectedReports.length;

    const payableSelectedReports = useMemo(() => selectedReports.filter((report) => report.canPay), [selectedReports]);
    const payScopedReports = useMemo(() => (payableSelectedReports.length > 0 ? payableSelectedReports : selectedReports), [payableSelectedReports, selectedReports]);
    const payScopedReportIDs = useMemo(() => payScopedReports.map((report) => report.reportID).filter((reportID) => reportID !== undefined), [payScopedReports]);

    const isCurrencySupportedBulkWallet = isCurrencySupportWalletBulkPay(selectedReports, selectedTransactions);

    const doSelectedItemsBelongToSubmitPolicy = useMemo(() => {
        const selectedItems = selectedReports.length > 0 ? selectedReports : Object.values(selectedTransactions);
        if (selectedItems.length === 0) {
            return false;
        }

        return selectedItems.some((item) => {
            const policy = item.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${item.policyID}`] : undefined;
            return isSubmitPolicy(policy);
        });
    }, [selectedReports, selectedTransactions, policies]);

    const selectedPolicyIDs = useMemo(
        () => [...new Set([...Object.values(selectedTransactions).map((transaction) => transaction.policyID), ...selectedReports.map((report) => report.policyID)].filter(Boolean))],
        [selectedTransactions, selectedReports],
    );

    // The Pay menu resolves its payment methods from the first policy in this list, so it must not be led by a
    // workspace whose report is not being paid. Everything else (export, templates) still uses the full selection.
    const payScopedPolicyIDs = useMemo(
        () => [...new Set([...payScopedReports.map((report) => report.policyID), ...Object.values(selectedTransactions).map((transaction) => transaction.policyID)].filter(Boolean))],
        [selectedTransactions, payScopedReports],
    );

    // A bulk selection can span several workspaces, so the Canadian Multiple Tax Export template is only offered when every selected item belongs to a workspace that outputs in CAD.
    // Reports and transactions are both checked because a selection can mix whole reports with individual transactions from other reports, and the export request covers all of them.
    const doAllSelectedItemsBelongToCADPolicies = useMemo(() => {
        if (areAllMatchingItemsSelected) {
            const policyIDFilter = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
            if (!policyIDFilter.value?.length || policyIDFilter.isNegated) {
                return false;
            }

            return policyIDFilter.value.every((policyID) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.outputCurrency === CONST.CURRENCY.CAD);
        }

        const selectedItems = [...selectedReports, ...Object.values(selectedTransactions)];
        if (selectedItems.length === 0) {
            return false;
        }

        return selectedItems.every((item) => {
            // Expense rows don't have a policyID, as it's derived from the report they belong to, same as the other report-derived
            // fields on this selection entry. A selection entry built from a search row carries that row's report, which is the
            // only copy available when the report is in the search snapshot but not in live Onyx, so prefer it over the Onyx lookup.
            const report = ('report' in item ? item.report : undefined) ?? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`];
            const policyID = item.policyID ?? report?.policyID;
            if (!policyID) {
                return false;
            }

            // Archiving a workspace removes its policy from Onyx, so its output currency is no longer readable. An expense
            // report's currency is the workspace's output currency, so we can keep currency-specific templates available after archiving.
            return (policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.outputCurrency ?? report?.currency) === CONST.CURRENCY.CAD;
        });
    }, [areAllMatchingItemsSelected, allReports, queryJSON, selectedReports, selectedTransactions, policies]);

    // Reconciliation - All Expenses reports on card spend, so it is offered whenever the current user is a workspace admin or card
    // admin of a workspace with a card product enabled, regardless of which rows are selected.
    const hasCardEnabledAdminPolicy = useMemo(() => Object.values(policies ?? {}).some((policy) => isAdminOfCardEnabledPolicy(policy)), [policies]);

    const selectedBulkCurrency = payScopedReports.at(0)?.currency ?? Object.values(selectedTransactions).at(0)?.currency;
    const totalFormattedAmount = getTotalFormattedAmount(convertToDisplayString, payScopedReports, selectedTransactions, selectedBulkCurrency);

    const hasMultipleCurrencies = useMemo(() => {
        const selectedCurrencies =
            payScopedReports.length > 0
                ? payScopedReports.map((report) => report.currency).filter(Boolean)
                : Object.values(selectedTransactions)
                      .map((transaction) => transaction.currency)
                      .filter(Boolean);
        return new Set(selectedCurrencies).size > 1;
    }, [payScopedReports, selectedTransactions]);

    const onlyShowPayElsewhere = useMemo(() => {
        const firstPolicyID = payScopedPolicyIDs.at(0);
        const selectedPolicy = firstPolicyID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.POLICY}${firstPolicyID}`] : undefined;
        const transactionsByReportID = getTransactionsByReportID(currentSearchResults?.data ?? {});
        // Bulk pay pays whole reports, and a selection can hold reports, single expenses or both, so every report behind it has to agree on the payment type
        const reportIDsToCheck = [...new Set([...payScopedReportIDs, ...selectedTransactionReportIDs])];
        return reportIDsToCheck.some((reportID) => {
            const report = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
            const chatReportID = report?.chatReportID;
            const chatReport = chatReportID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] : undefined;
            const invoiceReceiverPolicyID = chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined;
            const invoiceReceiverPolicy = invoiceReceiverPolicyID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`] : undefined;
            const isChatReportArchived = isArchivedReport(chatReportID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${chatReportID}`] : undefined);
            // The snapshot can hold a row whose expenses never reached Onyx, where an empty list reads as a report that can't be paid, so prefer the snapshot and fall back to Onyx
            const reportTransactions = transactionsByReportID.get(reportID);
            return (
                report &&
                !canIOUBePaid(
                    report,
                    chatReport,
                    selectedPolicy,
                    bankAccountList,
                    currentUserPersonalDetails?.login ?? '',
                    currentUserPersonalDetails.accountID,
                    reportTransactions,
                    false,
                    isChatReportArchived,
                    invoiceReceiverPolicy,
                ) &&
                canIOUBePaid(
                    report,
                    chatReport,
                    selectedPolicy,
                    bankAccountList,
                    currentUserPersonalDetails?.login ?? '',
                    currentUserPersonalDetails.accountID,
                    reportTransactions,
                    true,
                    isChatReportArchived,
                    invoiceReceiverPolicy,
                ) &&
                // A bank payment leaves out a report with nothing owed instead of hiding the bank account for the whole selection
                !isSelectedReportBankPayBlocked(report, currentSearchResults?.data, policies, transactionsByReportID)
            );
        });
    }, [
        payScopedPolicyIDs,
        currentSearchResults?.data,
        selectedTransactionReportIDs,
        payScopedReportIDs,
        bankAccountList,
        currentUserPersonalDetails.login,
        currentUserPersonalDetails.accountID,
        policies,
    ]);

    const selectedBulkPayReportID = payScopedReportIDs.at(0) ?? selectedTransactionReportIDs.at(0);
    const selectedBulkPayReport = selectedBulkPayReportID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedBulkPayReportID}`] : undefined;
    const selectedBulkPayChatReportID = selectedBulkPayReport?.chatReportID;

    // Bulk pay pays every selected report, or the reports behind the selected expenses when no report is selected
    const bulkPaySelectedOptions = useMemo(() => (selectedReports.length ? selectedReports : Object.values(selectedTransactions)), [selectedReports, selectedTransactions]);

    const {isBankPayBlockedForSelection, getSkippedReportsForPayment} = useSearchBankPaySkippedReports({
        bulkPaySelectedOptions,
        areAllMatchingItemsSelected,
        policyID: payScopedPolicyIDs.at(0),
        searchData: searchResults?.data,
        allReports,
        policies,
        personalPolicyID,
        lastPaymentMethods,
        bankAccountList,
    });

    // Since ABA files pay from one workspace's withdrawal account, we only show it if all the reports are from one workspace.
    // Selecting all items is not supported for now, it will be added in the second release.
    const bulkPayPolicy = payScopedPolicyIDs.length === 1 ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${payScopedPolicyIDs.at(0)}`] : undefined;
    const shouldShowPayViaABAOption = !areAllMatchingItemsSelected && canPayViaABA(bulkPayPolicy, isBetaEnabled(CONST.BETAS.PAY_VIA_ABA));
    const hasSelectedBulkPayReport = !!selectedBulkPayReportID;
    const {payReportsViaABA} = usePayViaABA();

    // The bulk pay menus have no hook for when they open, so the payment methods are loaded when the selection is made instead
    useEffect(() => {
        if (!hasSelectedBulkPayReport) {
            return;
        }
        openPaymentMethods();
    }, [hasSelectedBulkPayReport]);

    const {bulkPayButtonOptions, businessBankAccountOptions} = useBulkPayOptions({
        selectedPolicyID: payScopedPolicyIDs.at(0),
        selectedReportID: selectedBulkPayReportID,
        selectedReport: selectedBulkPayReport,
        selectedChatReport: selectedBulkPayChatReportID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedBulkPayChatReportID}`] : undefined,
        isCurrencySupportedWallet: isCurrencySupportedBulkWallet,
        currency: selectedBulkCurrency,
        formattedAmount: totalFormattedAmount,
        // The backend can pay a "Select all" selection through a bank account only for expense reports
        onlyShowPayElsewhere: onlyShowPayElsewhere || (areAllMatchingItemsSelected && !isExpenseReportUtil(selectedBulkPayReport)),
        hasMultipleCurrencies,
        shouldShowPayViaABAOption,
    });

    const {hash} = queryJSON ?? {};
    const shouldCalculateTotalsOnRefresh = useSearchShouldCalculateTotals(currentSearchKey, true);
    const isExpenseType = queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE;
    const selectedTransactionsKeys = Object.keys(selectedTransactions ?? {});

    const dismissModalAndUpdateUseHold = useCallback(() => {
        setNameValuePair(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, true, false, !isOffline);
        if (hash && selectedTransactionsKeys.length > 0) {
            navigateToSearchRHP(ROUTES.TRANSACTION_HOLD_REASON_SEARCH, ROUTES.TRANSACTION_HOLD_REASON_RHP);
        }
    }, [hash, selectedTransactionsKeys.length, isOffline]);

    const dismissRejectModalBasedOnAction = useCallback(
        (rejectModalAction: RejectModalAction) => {
            if (rejectModalAction === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD) {
                dismissRejectUseExplanation();
                if (hash && selectedTransactionsKeys.length > 0) {
                    navigateToSearchRHP(ROUTES.TRANSACTION_HOLD_REASON_SEARCH, ROUTES.TRANSACTION_HOLD_REASON_RHP);
                }
            } else {
                dismissRejectUseExplanation();
                Navigation.navigate(ROUTES.SEARCH_REJECT_REASON_RHP);
            }
        },
        [hash, selectedTransactionsKeys.length],
    );

    const {showHoldOrRejectEducationalModal} = useHoldRejectEducationalModal();
    const {showHoldSubmitterEducationalModal} = useHoldSubmitterEducationalModal();

    // Use currentSearchResults, not the lastNonEmpty fallback: the export scope must reflect the query on screen now,
    // so an empty current result yields no selection rather than one derived from the previous query's settlements.
    const expensifyCardStatementSelection = useMemo(
        () => getExpensifyCardStatementSelection(queryJSON, selectedTransactions, currentSearchResults?.data),
        [queryJSON, currentSearchResults?.data, selectedTransactions],
    );

    // PopoverMenu snapshots its items, so onSelected can run detached from the current render. Read the
    // latest selection from a ref so the request reflects what is selected now, not what was when the menu
    // was built.
    const expensifyCardStatementSelectionRef = useRef(expensifyCardStatementSelection);
    expensifyCardStatementSelectionRef.current = expensifyCardStatementSelection;

    // Identifies the most recent statement export. A request's failure handler only acts while it is still
    // the latest, so an older export that the user has since replaced cannot close the newer one's modal.
    const expensifyCardStatementRequestIDRef = useRef(0);

    const exportExpensifyCardStatementPDF = useCallback(() => {
        if (isOffline) {
            showOfflineModal();
            return;
        }

        const selection = expensifyCardStatementSelectionRef.current;
        if (!selection) {
            return;
        }

        if (selection.hasMultipleFeeds) {
            showExpensifyCardStatementMultiFeedAlert();
            return;
        }

        const feed = selection.feeds.at(0);
        if (!feed) {
            return;
        }

        const statementParams = getExpensifyCardStatementParamsFromFeed(feed);
        const {entryIDs} = statementParams;
        const requestID = ++expensifyCardStatementRequestIDRef.current;

        // Only surface the failure while this is still the latest export, so a superseded request can't close a newer modal.
        const showStatementError = () => {
            if (requestID !== expensifyCardStatementRequestIDRef.current) {
                return;
            }
            closeExpensifyCardStatementPDFDownloadModal();
            showDownloadErrorModal();
        };

        showExpensifyCardStatementPDFDownloadModal({statementParams}).then(() => {
            // The modal is gone, so retire this request: a response that lands later must not reopen it, since a
            // show call with the same id after close pushes a new modal instead of updating the old one.
            if (requestID === expensifyCardStatementRequestIDRef.current) {
                expensifyCardStatementRequestIDRef.current++;
            }

            // The promise resolves once the modal has finished hiding, so the selection clears after the flow is
            // done, like the other bulk actions.
            clearSelectedTransactions();
        });
        getExpensifyCardStatementPDF(statementParams.policyID, statementParams.feedCountry, entryIDs)
            ?.then((response) => {
                const statementKey = response?.statementKey;
                if (typeof statementKey !== 'string' || statementKey.length === 0) {
                    // Without a statementKey the modal can never resolve to a downloadable file, so surface the error
                    // instead of leaving it stuck on the loading state.
                    showStatementError();
                    return;
                }

                // Sync the modal to the server's cache key, but only while this is still the latest export. The
                // entryIDs alone are not enough: a cancel + re-scope + re-export of the same settlement can produce
                // a stale earlier response with matching entryIDs but a different scope, so gate on the request id.
                if (requestID !== expensifyCardStatementRequestIDRef.current) {
                    return;
                }
                showExpensifyCardStatementPDFDownloadModal({statementParams: {...statementParams, statementKey}});
            })
            .catch(showStatementError);
    }, [
        isOffline,
        showOfflineModal,
        showExpensifyCardStatementMultiFeedAlert,
        showDownloadErrorModal,
        showExpensifyCardStatementPDFDownloadModal,
        closeExpensifyCardStatementPDFDownloadModal,
        clearSelectedTransactions,
    ]);

    const exportExpensifyCardSettlementsCSV = useCallback(async () => {
        if (isOffline) {
            showOfflineModal();
            return;
        }
        // The menu snapshots its items, so re-read the latest selection. A multi-feed selection has no single scope.
        const selection = expensifyCardStatementSelectionRef.current;
        if (selection?.hasMultipleFeeds) {
            showExpensifyCardStatementMultiFeedAlert();
            return;
        }
        const jsonQuery = queryJSON ? serializeQueryJSONForBackend({...queryJSON, searchKey: currentSearchKey}) : (JSON.stringify(queryJSON) ?? '');
        const parameters = getExpensifyCardSettlementsCSVParams(selection, areAllMatchingItemsSelected, jsonQuery, translate('export.expensifyCardSettlements'));
        if (!parameters) {
            return;
        }
        let didFail = false;
        await exportSearchItemsToCSV(
            parameters,
            () => {
                didFail = true;
                showDownloadErrorModal();
            },
            translate,
            allReportsTransactionsAndViolations,
        );
        if (!didFail) {
            clearSelectedTransactions(undefined, true);
        }
    }, [
        isOffline,
        showOfflineModal,
        showExpensifyCardStatementMultiFeedAlert,
        showDownloadErrorModal,
        translate,
        areAllMatchingItemsSelected,
        queryJSON,
        currentSearchKey,
        allReportsTransactionsAndViolations,
        clearSelectedTransactions,
    ]);
    const firstTransactionID = selectedTransactionsKeys.at(0);
    const firstTransaction =
        (firstTransactionID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransactionID}`] : undefined) ??
        (firstTransactionID ? allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransactionID}`] : undefined);
    const [firstTransactionFetchedReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${firstTransaction?.reportID}`);
    const isFirstTransactionUnreported = firstTransaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const firstTransactionReport = firstTransactionFetchedReport ?? (isFirstTransactionUnreported ? selfDMReport : undefined);
    const [firstTransactionPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${firstTransactionReport?.policyID}`);
    const splitEffectivePolicy = useSplitEffectivePolicy(firstTransactionReport, undefined, firstTransaction);
    const personalPolicy = usePersonalPolicy();
    const restrictedActionPolicyID = useRestrictedActionPolicyID(firstTransactionPolicy);

    // Use the split-aware delete hook for bulk transaction deletion so split children trigger
    // updateSplitTransactions (with reverse-split when only one sibling is left), instead of plain
    // deleteMoneyRequest which would just remove the child and break the split state.
    const flattenedReportActions = useMemo(() => {
        const fromOnyx = Object.values(allReportActions ?? {}).flatMap((reportActions) => Object.values(reportActions ?? {}));
        // Also include actions from the search snapshot. SearchBulkActionsButton is rendered
        // outside SearchScopeProvider so useOnyx does not redirect to the snapshot automatically.
        // Without this, IOU actions for unreported expenses (stored in the selfDM report) are
        // absent from the Onyx collection, causing deleteTransactions to silently skip all deletions.
        const searchData = currentSearchResults?.data;
        if (!searchData) {
            return fromOnyx;
        }
        const fromSnapshot = Object.keys(searchData)
            .filter((key): key is `${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}` => key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS))
            .flatMap((key) => Object.values(searchData[key] ?? {}));
        // Merge — real Onyx wins on conflict (real-time updates take precedence over snapshot)
        const merged = new Map<string, ReportAction>();
        for (const action of [...fromSnapshot, ...fromOnyx]) {
            if (action?.reportActionID) {
                merged.set(action.reportActionID, action);
            }
        }
        return Array.from(merged.values());
    }, [allReportActions, currentSearchResults?.data]);
    const {deleteTransactions: deleteTransactionsFromHook} = useDeleteTransactions({
        report: selfDMReport,
        reportActions: flattenedReportActions,
        policy: firstTransactionPolicy,
    });
    const {duplicateTransactions, duplicateTransactionViolations} = useDuplicateTransactionsAndViolations(selectedTransactionsKeys);

    const beginExportWithTemplate = useCallback(
        (templateName: string, templateType: string, policyID: string | undefined, exportName: string) => {
            if (hasOnlyEmptyReports) {
                showEmptyReportsDownloadErrorModal(emptyReports.length);
                return;
            }
            if (isOffline) {
                showOfflineModal();
                return;
            }
            if (areAllMatchingItemsSelected) {
                const allMatchingQueryJSON = queryJSON ? getUngroupedTemplateExportQuery(queryJSON) : undefined;
                if (queryJSON && !allMatchingQueryJSON) {
                    showDownloadErrorModal();
                    return;
                }
                queueExportSearchWithTemplate(
                    {
                        templateName,
                        templateType,
                        // searchKey changes what the backend query matches (e.g. reconciliation includes Expensify Card cash back),
                        // so the export must send it exactly as search() does or the exported set differs from the viewed set.
                        jsonQuery: allMatchingQueryJSON ? serializeQueryJSONForBackend({...allMatchingQueryJSON, searchKey: currentSearchKey}) : JSON.stringify(queryJSON),
                        reportIDList: [],
                        transactionIDList: [],
                        policyID,
                        exportName,
                    },
                    true,
                );
            } else {
                const {isGroupExport, transactionIDList} = getGroupExportScope(queryJSON, selectedTransactions);
                const groupExportQueryJSON = isGroupExport && queryJSON ? getTemplateGroupExportQuery(queryJSON, selectedTransactions, currentSearchResults?.data) : undefined;
                if (isGroupExport && !groupExportQueryJSON) {
                    showDownloadErrorModal();
                    return;
                }
                queueExportSearchWithTemplate(
                    {
                        templateName,
                        templateType,
                        // searchKey changes what the backend query matches (e.g. reconciliation includes Expensify Card cash back),
                        // so the export must send it exactly as search() does or the exported set differs from the viewed set.
                        jsonQuery: groupExportQueryJSON ? serializeQueryJSONForBackend({...groupExportQueryJSON, searchKey: currentSearchKey}) : '{}',
                        reportIDList: isGroupExport ? [] : selectedTransactionReportIDs,
                        transactionIDList,
                        policyID,
                        exportName,
                    },
                    true,
                );
            }

            // Clear the selection now that the export has started. The ExportDownloadStatusManager shows the modal.
            selectAllMatchingItems(false);
            clearSelectedTransactions(undefined, true);
        },
        [
            hasOnlyEmptyReports,
            emptyReports.length,
            selectedTransactions,
            isOffline,
            showOfflineModal,
            showDownloadErrorModal,
            showEmptyReportsDownloadErrorModal,
            areAllMatchingItemsSelected,
            currentSearchResults?.data,
            currentSearchKey,
            queryJSON,
            selectedTransactionReportIDs,
            selectAllMatchingItems,
            clearSelectedTransactions,
        ],
    );

    const policyIDsWithVBBA = useMemo(() => {
        const result = [];
        for (const policy of Object.values(policies ?? {})) {
            // Bulk pay funds from the workspace bank account when no account was picked in the menu, so a workspace only
            // counts here if the workspace account is actually shared with the current user. Anyone else has to open the
            // report and pick an account of their own. That includes a payer the account was never shared with.
            if (!policy || !canAccessPolicyBankAccount(policy, bankAccountList)) {
                continue;
            }

            result.push(policy.id);
        }

        return result;
    }, [policies, bankAccountList]);

    const exportSearchData = searchResults?.data;
    const exportSearchType = searchResults?.search?.type ?? queryJSON?.type;

    const getCSVExportParameters = useCallback(
        (isBasicExport: boolean, queryJSONToExport: SearchQueryJSON | undefined) => {
            const groupBy = getValidGroupBy(queryJSON?.groupBy);
            let columnsToExport: SearchColumnType[];
            let groupColumnsToExport: SearchColumnType[] = [];

            if (groupBy) {
                const expensePermittedColumns: string[] = Object.values(CONST.SEARCH.TYPE_CUSTOM_COLUMNS.EXPENSE);
                const expenseColumns: SearchColumnType[] = (visibleColumns ?? []).filter(
                    (column) => expensePermittedColumns.includes(column) && (isVendorColumnAvailable || column !== CONST.SEARCH.TABLE_COLUMNS.VENDOR),
                );

                columnsToExport = [CONST.SEARCH.TABLE_COLUMNS.TYPE, ...(expenseColumns.length > 0 ? expenseColumns : Object.values(CONST.SEARCH.TYPE_DEFAULT_COLUMNS.EXPENSE))];
                // The expense columns are picked by hand here, so inject Violations when the query asks for it
                // (e.g. Violations by submitter, which has groupBy but no saved columns).
                if (queryHasViolationFilter(queryJSON)) {
                    insertColumnBeforeTotalAmount(columnsToExport, CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS);
                }

                groupColumnsToExport = getColumnsToShow({
                    currentAccountID: accountID,
                    data: exportSearchData ?? {},
                    visibleColumns,
                    type: exportSearchType,
                    groupBy,
                });
            } else {
                columnsToExport = getColumnsToShow({
                    currentAccountID: accountID,
                    data: exportSearchData ?? {},
                    visibleColumns,
                    type: exportSearchType,
                    groupBy: getValidGroupBy(queryJSON?.groupBy),
                    shouldUseStrictDefaultExpenseColumns: currentSearchKey === CONST.SEARCH.SEARCH_KEYS.EXPENSES && !!queryJSON && isDefaultExpensesQuery(queryJSON),
                    fallbackPolicyID: policyForMovingExpensesID,
                    sortBy: queryJSON?.sortBy,
                    shouldShowViolationsColumn: queryHasViolationFilter(queryJSON),
                    isVendorColumnAvailable,
                });
            }

            const exportableColumns = getExportableColumns(columnsToExport);
            const exportableGroupColumns = getExportableColumns(groupColumnsToExport);

            const exportColumnLabels: Partial<Record<SearchColumnType, string>> = {};
            for (const column of [...exportableColumns, ...exportableGroupColumns]) {
                exportColumnLabels[column] = translate(getSearchColumnTranslationKey(column, exportSearchType));
            }

            // searchKey changes what the backend query matches (e.g. reconciliation includes Expensify Card cash back),
            // so the export must send it exactly as search() does or the exported set differs from the viewed set.
            const queryToExport: CSVExportQueryJSON | undefined = queryJSONToExport
                ? {
                      ...queryJSONToExport,
                      columns: exportableColumns,
                      // Only a grouped search has group rows, and the serializer leaves out an undefined key,
                      // so an ungrouped export sends the same payload it always did.
                      groupColumns: groupBy ? exportableGroupColumns : undefined,
                      searchKey: currentSearchKey,
                  }
                : undefined;
            const jsonQuery = queryToExport ? serializeQueryJSONForBackend(queryToExport) : (JSON.stringify(queryJSONToExport) ?? '');

            return {
                jsonQuery,
                isBasicExport,
                exportColumnLabels: JSON.stringify(exportColumnLabels),
            };
        },
        [accountID, currentSearchKey, exportSearchData, exportSearchType, isVendorColumnAvailable, policyForMovingExpensesID, queryJSON, translate, visibleColumns],
    );

    const handleCSVExport = useCallback(
        async (isBasicExport: boolean, isGroupsOnly = false) => {
            if (hasOnlyEmptyReports) {
                showEmptyReportsDownloadErrorModal(emptyReports.length);
                return;
            }
            if (isOffline) {
                showOfflineModal();
                return;
            }

            const fullExportNameKey = isBasicExport ? 'export.basicExport' : 'export.currentView';
            const exportName = translate(isGroupsOnly ? 'export.currentViewGroupsOnly' : fullExportNameKey);

            if (areAllMatchingItemsSelected) {
                const supportsAllMatchingExclusions = isExpenseType || isExpenseReportType;
                if ((!supportsAllMatchingExclusions && selectedTransactionsKeys.length === 0) || !hash) {
                    return;
                }
                const allMatchingExportData = isExpenseType && queryJSON ? getAllMatchingExportQueryAndExclusions(queryJSON, excludedTransactions, currentSearchResults?.data) : undefined;
                const allMatchingReportExportQuery = isExpenseReportType && queryJSON ? getAllMatchingReportQuery(queryJSON, excludedTransactions) : undefined;
                if ((isExpenseType && !allMatchingExportData) || (isExpenseReportType && !allMatchingReportExportQuery)) {
                    showDownloadErrorModal();
                    return;
                }
                const reportIDList = selectedReports?.map((report) => report?.reportID).filter((reportID) => reportID !== undefined) ?? [];
                const exportParameters = getCSVExportParameters(isBasicExport, allMatchingExportData?.queryJSON ?? allMatchingReportExportQuery ?? queryJSON);
                queueExportSearchItemsToCSV({
                    jsonQuery: exportParameters.jsonQuery,
                    reportIDList,
                    transactionIDList: selectedTransactionsKeys,
                    ...(isExpenseType ? {excludedTransactionIDList: allMatchingExportData?.excludedTransactionIDList} : {}),
                    isBasicExport: exportParameters.isBasicExport,
                    exportColumnLabels: exportParameters.exportColumnLabels,
                    exportName,
                    isGroupsOnly,
                });

                // Clear the selection now that the export has started. The ExportDownloadStatusManager shows the modal.
                selectAllMatchingItems(false);
                clearSelectedTransactions(undefined, true);
                return;
            }

            const {isGroupExport, transactionIDList} = getGroupExportScope(queryJSON, selectedTransactions);
            let didFail = false;
            const reportIDList = selectedReports.length > 0 ? selectedReportIDs : selectedTransactionReportIDs;
            const queryJSONToExport = isGroupExport && queryJSON ? addSelectedGroupsFilter(queryJSON, selectedTransactions, currentSearchResults?.data) : queryJSON;
            if (isGroupExport && !queryJSONToExport) {
                showDownloadErrorModal();
                return;
            }
            const exportParameters = getCSVExportParameters(isBasicExport, queryJSONToExport);
            const searchViolationNameList = isGroupExport && transactionIDList.length > 0 && queryJSON?.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION ? getSearchViolationNames(queryJSON) : [];
            await exportSearchItemsToCSV(
                {
                    jsonQuery: exportParameters.jsonQuery,
                    reportIDList: isGroupExport ? [] : reportIDList,
                    transactionIDList,
                    isBasicExport: exportParameters.isBasicExport,
                    exportColumnLabels: exportParameters.exportColumnLabels,
                    exportName,
                    isGroupExport,
                    isGroupsOnly,
                    searchViolationNameList,
                },
                () => {
                    didFail = true;
                    showDownloadErrorModal();
                },
                translate,
                allReportsTransactionsAndViolations,
            );
            if (!didFail) {
                clearSelectedTransactions(undefined, true);
            }
        },
        [
            hasOnlyEmptyReports,
            emptyReports.length,
            isOffline,
            showOfflineModal,
            showDownloadErrorModal,
            showEmptyReportsDownloadErrorModal,
            areAllMatchingItemsSelected,
            queryJSON,
            selectedReports,
            selectedReportIDs,
            selectedTransactionReportIDs,
            selectedTransactions,
            selectedTransactionsKeys,
            isExpenseType,
            isExpenseReportType,
            excludedTransactions,
            translate,
            clearSelectedTransactions,
            selectAllMatchingItems,
            hash,
            currentSearchResults?.data,
            getCSVExportParameters,
            allReportsTransactionsAndViolations,
        ],
    );

    const handleBasicExport = useCallback(() => handleCSVExport(true), [handleCSVExport]);
    const handleExportCurrentView = useCallback((isGroupsOnly = false) => handleCSVExport(false, isGroupsOnly), [handleCSVExport]);

    const handleApproveWithDEWCheck = useCallback(async () => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }

        if (isOffline) {
            showOfflineModal();
            return;
        }

        if (!hash) {
            return;
        }

        const selectedItems = selectedReports.length ? selectedReports : Object.values(selectedTransactions);

        const restrictedPolicyID = getRestrictedPolicyID(selectedItems, userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed, policies, accountID);
        if (restrictedPolicyID) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(restrictedPolicyID));
            return;
        }

        const reportIDList = !selectedReports.length ? Object.values(selectedTransactions).map((transaction) => transaction.reportID) : selectedReports.map((report) => report.reportID);
        const uniqueReportIDs = [...new Set(reportIDList.filter((reportID): reportID is string => reportID !== undefined))];
        const searchData = searchResults?.data;
        const snapshotTransactionsByReportID = getTransactionsByReportID(searchData ?? {});
        const snapshotViolations = getViolationsFromSearchData(searchData ?? {});
        const perReportSummaries = uniqueReportIDs.map((reportID) => {
            const expenseReport = getReportFromSearchSnapshot(reportID, searchData, allReports);
            const reportPolicy = getPolicyFromSearchSnapshot(expenseReport?.policyID, searchData, policies);
            const liveTransactions = Object.values(allReportsTransactionsAndViolations?.[reportID]?.transactions ?? {});
            const warningData = getReportApprovalWarningData(reportID, snapshotTransactionsByReportID.get(reportID), liveTransactions, snapshotViolations, allTransactionViolations);
            return getReportApproveViolationSummary(warningData.transactions, warningData.violations, expenseReport, reportPolicy, email ?? '', accountID);
        });
        const summary = mergeReportSubmitViolationSummaries(perReportSummaries);

        // As with submit, warnings use local violations; reports not loaded by Select all cannot contribute bullets.
        confirmApproveViolationsThenProceed({
            summary,
            showConfirmModal,
            translate,
            dateFnsLocale,
            convertToDisplayString,
            onProceed: () => {
                // "Select all" can cover more reports than are loaded, so hand the search query to the backend to approve every match.
                if (areAllMatchingItemsSelected) {
                    if (!queryJSON) {
                        Log.info('[BulkApprove] Dropping bulk approve: no search query');
                        return;
                    }
                    const allMatchingQuery = getAllMatchingReportQuery(queryJSON, excludedTransactions);
                    if (!allMatchingQuery) {
                        Log.info('[BulkApprove] Dropping bulk approve: report exclusion has no reportID');
                        return;
                    }
                    queueBulkApproveReports(serializeQueryJSONForBackend(allMatchingQuery));
                    playSound(SOUNDS.SUCCESS);
                    clearSelectedTransactions();
                    return;
                }

                const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

                let approvedReportCount = 0;
                for (const reportID of uniqueReportIDs) {
                    const expenseReport = getReportFromSearchSnapshot(reportID, searchData, allReports);
                    if (!expenseReport) {
                        Log.info('[BulkApprove] Skipping report: expense report not found in the search snapshot or Onyx', false, {reportID});
                        continue;
                    }

                    const reportPolicy = getPolicyFromSearchSnapshot(expenseReport.policyID, searchData, policies);
                    const hasViolations = hasViolationsReportUtils(reportID, allTransactionViolations, accountID, email ?? '');
                    const policyToUpgrade = reportPolicy;
                    const wouldNavigateToUpgrade = isSubmitPolicy(policyToUpgrade) && !!policyToUpgrade?.id;
                    const wouldNavigateToRestricted =
                        !!expenseReport.policyID && shouldRestrictUserBillableActions(reportPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID);

                    approveMoneyRequest({
                        personalDetailsByLogins: getPersonalDetailsByLogin(),
                        getCurrencyDecimals,
                        expenseReport,
                        expenseReportTransactions: Object.values(allReportsTransactionsAndViolations?.[reportID]?.transactions ?? {}),
                        expenseReportPolicy: reportPolicy,
                        rules,
                        currentUserAccountIDParam: accountID,
                        currentUserEmailParam: email ?? '',
                        hasViolations,
                        isASAPSubmitBetaEnabled,
                        userBillingGracePeriodEnds,
                        amountOwed,
                        ownerBillingGracePeriodEnd,
                        ownerLogin: getLoginByAccountID(expenseReport.ownerAccountID, personalDetails),
                        delegateEmail,
                        delegateAccountID,
                        full: true,
                        additionalOnyxData: getSearchApproveOnyxData(hash, reportID, currentSearchKey),
                        shouldPlaySuccessSound: false,
                        isTrackIntentUser,
                        allTransactionViolations,
                        isChatReportArchived: isArchivedReport(allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.chatReportID}`]),
                    });

                    if (!wouldNavigateToUpgrade && !wouldNavigateToRestricted) {
                        approvedReportCount += 1;
                    }
                }

                if (approvedReportCount > 0) {
                    playSound(SOUNDS.SUCCESS);
                    TransitionTracker.runAfterTransitions({
                        callback: () => {
                            clearSelectedTransactions();
                        },
                    });
                }
            },
        });
    }, [
        isOffline,
        showOfflineModal,
        isDelegateAccessRestricted,
        showDelegateNoAccessModal,
        isAccountLocked,
        showLockedAccountModal,
        selectedReports,
        selectedTransactions,
        hash,
        areAllMatchingItemsSelected,
        queryJSON,
        excludedTransactions,
        clearSelectedTransactions,
        userBillingGracePeriodEnds,
        ownerBillingGracePeriodEnd,
        amountOwed,
        policies,
        accountID,
        email,
        searchResults?.data,
        allReports,
        allReportNameValuePairs,
        allTransactionViolations,
        isBetaEnabled,
        delegateEmail,
        currentSearchKey,
        isTrackIntentUser,
        personalDetails,
        getPersonalDetailsByLogin,
        delegateAccountID,
        getCurrencyDecimals,
        rules,
        allReportsTransactionsAndViolations,
        showConfirmModal,
        translate,
        dateFnsLocale,
        convertToDisplayString,
    ]);

    const {expenseCount, uniqueReportCount} = useMemo(() => {
        let expenses = 0;
        const reportIDs = new Set<string>();

        for (const key of Object.keys(selectedTransactions)) {
            const selectedItem = selectedTransactions[key];
            if (!selectedItem?.reportID) {
                continue;
            }
            if (selectedItem.action === CONST.SEARCH.ACTION_TYPES.VIEW && key === selectedItem.reportID) {
                reportIDs.add(selectedItem.reportID);
            } else {
                expenses += 1;
                reportIDs.add(selectedItem.reportID);
            }
        }

        return {expenseCount: expenses, uniqueReportCount: reportIDs.size};
    }, [selectedTransactions]);

    const isDeletingOnlyExpenses = queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE && expenseCount > 0;
    const deleteCount = isDeletingOnlyExpenses ? expenseCount : uniqueReportCount;
    const hasSomePendingExpenses =
        (expenseCount > 1 || areAllMatchingItemsSelected) &&
        selectedTransactionsKeys.some((id) => {
            const tx = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`] ?? allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`];
            return isPending(tx);
        });
    let deleteModalTitle = isDeletingOnlyExpenses
        ? getDeleteExpenseTitle(translate, expenseCount === 1 ? firstTransaction : undefined, expenseCount)
        : translate('iou.deleteReport', {count: deleteCount});
    let deleteModalPrompt = translate('iou.deleteReportConfirmation', {count: deleteCount});
    if (isDeletingOnlyExpenses) {
        deleteModalPrompt = getDeleteConfirmationPrompt(translate, expenseCount === 1 ? firstTransaction : undefined, expenseCount, hasSomePendingExpenses);
    } else if (isExpenseReportType && deleteCount === 1) {
        deleteModalPrompt = translate('iou.deleteExpenseReportConfirmation');
    }
    // "Select all" covers results that aren't loaded, so the loaded rows left checked can't word the confirmation.
    if (areAllMatchingItemsSelected) {
        const selectAllExpensesPrompt = hasSomePendingExpenses ? 'iou.deleteAllSelectedExpensesSomePendingConfirmation' : 'iou.deleteAllSelectedExpensesConfirmation';
        deleteModalTitle = translate(isExpenseReportType ? 'iou.deleteReport' : 'iou.deleteExpense', {count: CONST.SEARCH.RESULTS_PAGE_SIZE});
        deleteModalPrompt = translate(isExpenseReportType ? 'iou.deleteAllSelectedReportsConfirmation' : selectAllExpensesPrompt);
    }

    const handleDeleteSelectedTransactions = useCallback(async () => {
        if (!hash) {
            return;
        }

        const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
            title: deleteModalTitle,
            prompt: deleteModalPrompt,
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        // "Select all" can cover more than is loaded, so hand the search query to the backend to delete every match.
        if (areAllMatchingItemsSelected) {
            // The user can go offline while the confirmation is open.
            if (getIsOffline()) {
                showOfflineModal();
                return;
            }
            const allMatchingQuery = getAllMatchingExpenseActionQuery(queryJSON, excludedTransactions, currentSearchResults?.data, currentSearchKey);
            if (!allMatchingQuery) {
                Log.info('[BulkDelete] Dropping bulk delete: an excluded row could not be resolved');
                return;
            }
            if (isExpenseReportType) {
                queueBulkDeleteReports(allMatchingQuery.jsonQuery);
            } else {
                queueBulkDeleteExpenses(allMatchingQuery.jsonQuery, allMatchingQuery.excludedTransactionIDList);
            }
            clearSelectedTransactions();
            return;
        }

        const validTransactions = Object.fromEntries(Object.entries(allTransactions ?? {}).filter((entry): entry is [string, Transaction] => entry[1] !== undefined));
        const searchData = searchResults?.data;
        if (isExpenseReportType) {
            for (const reportID of selectedReportIDs) {
                const report = getReportFromSearchSnapshot(reportID, searchData, allReports);
                const reportActions = getReportActionsFromSearchSnapshot(reportID, searchData, allReportActions);
                const parentReportActions = getReportActionsFromSearchSnapshot(report?.parentReportID, searchData, allReportActions);
                deleteAppReport({
                    report,
                    reportActions,
                    parentReportAction: report?.parentReportActionID ? parentReportActions?.[report.parentReportActionID] : undefined,
                    selfDMReport,
                    currentUserEmailParam: email ?? '',
                    currentUserAccountIDParam: accountID,
                    reportTransactions: validTransactions,
                    allTransactionViolations,
                    bankAccountList,
                    delegateAccountID,
                    hash,
                    isChatReportArchived: isArchivedReport(allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.parentReportID}`]),
                });
            }
        } else {
            const transactionsViolations = allTransactionViolations
                ? Object.fromEntries(Object.entries(allTransactionViolations).filter((entry): entry is [string, TransactionViolations] => !!entry[1]))
                : {};
            // Partition selection into whole-report deletions and individual transactions.
            // The selection key equals the reportID for whole-report rows.
            const wholeReportIDs: string[] = [];
            const transactionIDsToDelete: string[] = [];
            for (const key of Object.keys(selectedTransactions)) {
                const selectedItem = selectedTransactions[key];
                if (selectedItem.action === CONST.SEARCH.ACTION_TYPES.VIEW && key === selectedItem.reportID) {
                    wholeReportIDs.push(selectedItem.reportID);
                }
            }
            const wholeReportIDSet = new Set(wholeReportIDs);
            for (const key of Object.keys(selectedTransactions)) {
                const selectedItem = selectedTransactions[key];
                if (selectedItem.action === CONST.SEARCH.ACTION_TYPES.VIEW && key === selectedItem.reportID) {
                    continue;
                }
                if (!selectedItem.reportID || !wholeReportIDSet.has(selectedItem.reportID)) {
                    transactionIDsToDelete.push(key);
                }
            }

            // A group row's snapshot entry outlives its child transactions, so the row would read as "not deleted"
            // again between the children being cleared and the next Search response dropping the group. Only groups
            // whose selected children cover the group's full count are flagged, so a `limit:` that left rows unloaded
            // does not hide a group that still has expenses.
            const fullyDeletedGroupKeys = queryJSON?.groupBy ? getFullyDeletedGroupKeysByTransactionID(selectedTransactions, searchResults?.data) : {};
            // Route individual transactions through the split-aware hook so that deleting a
            // split child triggers updateSplitTransactions (e.g. reverse-split) instead of a
            // bare deleteMoneyRequest.
            if (transactionIDsToDelete.length > 0) {
                deleteTransactionsFromHook(transactionIDsToDelete, duplicateTransactions, duplicateTransactionViolations, hash, undefined, fullyDeletedGroupKeys);
            }

            // Whole-report deletions keep their existing path.
            for (const reportID of wholeReportIDs) {
                const report = getReportFromSearchSnapshot(reportID, searchData, allReports);
                const reportActions = getReportActionsFromSearchSnapshot(reportID, searchData, allReportActions);
                const parentReportActions = getReportActionsFromSearchSnapshot(report?.parentReportID, searchData, allReportActions);
                deleteAppReport({
                    report,
                    reportActions,
                    parentReportAction: report?.parentReportActionID ? parentReportActions?.[report.parentReportActionID] : undefined,
                    selfDMReport,
                    currentUserEmailParam: email ?? '',
                    currentUserAccountIDParam: accountID,
                    reportTransactions: validTransactions,
                    allTransactionViolations: transactionsViolations,
                    bankAccountList,
                    delegateAccountID,
                    hash,
                    isChatReportArchived: isArchivedReport(allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.parentReportID}`]),
                });
            }
        }
        clearSelectedTransactions();
    }, [
        hash,
        showConfirmModal,
        deleteModalTitle,
        deleteModalPrompt,
        areAllMatchingItemsSelected,
        showOfflineModal,
        queryJSON,
        excludedTransactions,
        currentSearchResults?.data,
        currentSearchKey,
        translate,
        allTransactions,
        allTransactionViolations,
        allReportActions,
        accountID,
        selectedTransactions,
        bankAccountList,
        clearSelectedTransactions,
        allReports,
        searchResults?.data,
        selfDMReport,
        email,
        isExpenseReportType,
        selectedReportIDs,
        deleteTransactionsFromHook,
        duplicateTransactions,
        duplicateTransactionViolations,
        delegateAccountID,
        allReportNameValuePairs,
    ]);

    const onBulkPaySelected = useCallback(
        async (paymentMethod?: PaymentMethodType, additionalData?: BulkPaySelectionData) => {
            if (!hash) {
                Log.info('[BulkPay] Dropping bulk pay: no search hash');
                return;
            }
            if (isOffline && !canPayOffline(paymentMethod, areAllMatchingItemsSelected)) {
                // On iOS, presenting the offline modal while the payment popover is still dismissing freezes the app,
                // so defer it until the popover transition completes (matching the delegate/locked-account guards).
                deferModalPresentationAfterPopoverDismiss(() => showOfflineModal());
                return;
            }

            if (isDelegateAccessRestricted) {
                showDelegateNoAccessModal();
                return;
            }

            const expenseReportBankAccountID = additionalData?.bankAccountID;

            // Only Select all can include reports that can't be paid, and those aren't paid.
            const restrictedPolicyID = getRestrictedPolicyID(
                selectedReports.length ? payableSelectedReports : Object.values(selectedTransactions),
                userBillingGracePeriodEnds,
                ownerBillingGracePeriodEnd,
                amountOwed,
                policies,
                accountID,
            );
            if (restrictedPolicyID) {
                Log.info('[BulkPay] Blocking bulk pay: billable actions are restricted', false, {policyID: restrictedPolicyID});
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(restrictedPolicyID));
                return;
            }

            if (areAllMatchingItemsSelected) {
                const allMatchingQuery = queryJSON ? getAllMatchingReportActionQuery(queryJSON, excludedTransactions, isExpenseReportType) : undefined;
                if (!allMatchingQuery) {
                    Log.info('[BulkPay] Dropping bulk pay: the unchecked expenses cannot be left out of the matching reports');
                    return;
                }
                queueBulkPayReports(
                    serializeQueryJSONForBackend(allMatchingQuery),
                    paymentMethod === CONST.IOU.PAYMENT_TYPE.VBBA ? {paymentType: paymentMethod, bankAccountID: expenseReportBankAccountID} : undefined,
                );
                playSound(SOUNDS.SUCCESS);
                clearSelectedTransactions();
                return;
            }

            // A report with nothing owed can only be marked as paid, so a bank payment leaves it out and lists it for the user once the rest are paid
            const isABAPayment = additionalData?.paymentMethod === CONST.PAYMENT_METHODS.ABA;
            const bankPaySkippedReports = getSkippedReportsForPayment({paymentMethod, isABAPayment, bankAccountID: expenseReportBankAccountID});
            const bankPaySkippedReportsByID = bankPaySkippedReports.skippedReportsByID;
            if (bankPaySkippedReports.isEveryReportSkipped) {
                Log.info('[BulkPay] Dropping bulk pay: every selected report is non-reimbursable or totals $0 or less');
                bankPaySkippedReports.showAllReportsSkipped();
                return;
            }

            const [conciergeReportID, introSelected, onboarding, reportAttributes] = await Onyx.multiGet([
                ONYXKEYS.CONCIERGE_REPORT_ID,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.NVP_ONBOARDING,
                ONYXKEYS.DERIVED.REPORT_ATTRIBUTES,
            ]);
            const showBankPaySkippedReports = () => bankPaySkippedReports.showSkippedReports(reportAttributes);
            const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
            const isSelfTourViewed = hasSeenTourSelector(onboarding);
            const activeRoute = Navigation.getActiveRoute();
            const searchData = searchResults?.data;
            const policyExpenseChatReportActions = getAllPolicyExpenseChatReportActions(allReports, allReportActions);
            // Group once so each selected item doesn't scan every transaction in Onyx.
            const onyxTransactionsByReportID = getTransactionsByReportID(allTransactions ?? {});
            for (const item of bulkPaySelectedOptions) {
                const itemPolicyID = item.policyID;
                const itemReportID = item.reportID;
                if (!itemReportID) {
                    Log.info('[BulkPay] Dropping bulk pay: selected item has no reportID');
                    return;
                }
                if (bankPaySkippedReportsByID.has(itemReportID)) {
                    continue;
                }
                const itemReport = getReportFromSearchSnapshot(itemReportID, searchData, allReports);
                const isExpenseReport = isExpenseReportUtil(itemReportID);
                const isIOUReport = isIOUReportUtil(itemReportID);
                const reportType = getReportType(itemReport);
                const lastPolicyPaymentMethod = paymentMethod ?? getLastPolicyPaymentMethod(itemPolicyID, personalPolicyID, lastPaymentMethods, reportType, isIOUReport);

                if (!lastPolicyPaymentMethod) {
                    Log.info('[BulkPay] Aborting bulk pay: no last payment method for policy, redirecting to the report', false, {policyID: itemPolicyID, reportID: itemReportID});
                    Navigation.navigate(
                        ROUTES.SEARCH_REPORT.getRoute({
                            reportID: itemReportID,
                            backTo: activeRoute,
                        }),
                    );
                    return;
                }

                const reportTransactions = onyxTransactionsByReportID.get(itemReportID) ?? [];

                const hasPolicyVBBA = itemPolicyID ? policyIDsWithVBBA.includes(itemPolicyID) : false;
                // Allow bulk pay when user selected a business bank account, even if that account is not linked to the report's policy
                const hasSelectedBusinessBankAccount = expenseReportBankAccountID != null;

                if (isExpenseReport && lastPolicyPaymentMethod !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE && !hasPolicyVBBA && !hasSelectedBusinessBankAccount) {
                    Log.info('[BulkPay] Aborting bulk pay: policy has no VBBA and no bank account was selected, redirecting to the report', false, {
                        policyID: itemPolicyID,
                        reportID: itemReportID,
                    });
                    Navigation.navigate(
                        ROUTES.SEARCH_REPORT.getRoute({
                            reportID: item.reportID,
                            backTo: activeRoute,
                        }),
                    );
                    return;
                }
                const isPolicyPaymentMethod = !Object.values(CONST.IOU.PAYMENT_TYPE).includes(lastPolicyPaymentMethod as ValueOf<typeof CONST.IOU.PAYMENT_TYPE>);
                if (isPolicyPaymentMethod && isIOUReport) {
                    const adminPolicy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${lastPolicyPaymentMethod}`];
                    if (!adminPolicy) {
                        Log.info('[BulkPay] Aborting bulk pay: last payment method points to an unknown policy, redirecting to the report', false, {reportID: item.reportID});
                        Navigation.navigate(
                            ROUTES.SEARCH_REPORT.getRoute({
                                reportID: item.reportID,
                                backTo: activeRoute,
                            }),
                        );
                        return;
                    }
                    const reportPreviewAction = itemReport?.parentReportActionID
                        ? allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${itemReport?.chatReportID}`]?.[itemReport?.parentReportActionID]
                        : undefined;
                    const invite = moveIOUReportToPolicyAndInviteSubmitter(
                        itemReport,
                        adminPolicy,
                        policyExpenseChatReportActions,
                        reportPreviewAction,
                        accountID,
                        getLoginByAccountID(itemReport?.ownerAccountID, personalDetails),
                        doesPersonalDetailExistSelector(itemReport?.ownerAccountID)(personalDetails),
                        getCurrencyDecimals,
                        rules,
                        reportTransactions,
                    );
                    if (!invite?.policyExpenseChatReportID) {
                        moveIOUReportToPolicy(itemReport, adminPolicy, reportPreviewAction, getCurrencyDecimals, rules, false, reportTransactions);
                    }
                }
            }
            const itemsToPay = (
                selectedReports.length > 0
                    ? selectedReports.map((report) => ({
                          reportID: report.reportID,
                          amount: report.total,
                          policyID: report.policyID,
                          chatReportID: report.chatReportID,
                      }))
                    : Object.values(selectedTransactions).map((transaction) => {
                          const transactionReport = getReportFromSearchSnapshot(transaction.reportID, searchData, allReports) ?? transaction.report;
                          return {
                              reportID: transaction.reportID,
                              amount: transaction.amount,
                              policyID: transaction.policyID,
                              chatReportID: transactionReport?.chatReportID ?? transactionReport?.parentReportID,
                          };
                      })
            ).filter((item) => !item.reportID || !bankPaySkippedReportsByID.has(item.reportID));
            if (bankPaySkippedReportsByID.size > 0) {
                Log.info('[BulkPay] Skipping reports with nothing owed, which can only be marked as paid', false, {reportIDs: [...bankPaySkippedReportsByID.keys()]});
            }

            if (isABAPayment) {
                // Paying several expenses from one report only needs the report in the file once
                const reportIDs = [...new Set(itemsToPay.map((item) => item.reportID).filter((reportID): reportID is string => !!reportID))];
                payReportsViaABA(
                    reportIDs.map((reportID) => ({reportID, ownerAccountID: getReportFromSearchSnapshot(reportID, searchData, allReports)?.ownerAccountID})),
                    bulkPayPolicy,
                    bankPaySkippedReportsByID.size > 0 ? {onPaid: showBankPaySkippedReports} : undefined,
                );
                clearSelectedTransactions();
                return;
            }

            let paidReportCount = 0;
            const expensePayments: PayMoneyRequestFunctionParams[] = [];
            // Bulk pay pays every expense report from one bank account: the one the user picked, or else the first one a report resolves to
            let bulkPayBankAccountID = expenseReportBankAccountID;
            // Reports skipped because the bank account needs global reimbursements, keyed by reportID because selecting several expenses of one report yields one item per expense
            const reportNamesNeedingGlobalReimbursements = new Map<string, string>();
            for (const item of itemsToPay) {
                if (!item.reportID) {
                    Log.info('[BulkPay] Skipping report: item has no reportID');
                    continue;
                }

                const iouReport = getReportFromSearchSnapshot(item.reportID, searchData, allReports);
                if (!iouReport) {
                    Log.info('[BulkPay] Skipping report: expense report not found in the search snapshot or Onyx', false, {reportID: item.reportID});
                    continue;
                }

                const isItemInvoice = isInvoiceReport(iouReport);
                const iouReportTransactions = Object.values(allReportsTransactionsAndViolations?.[item.reportID]?.transactions ?? {});
                const fallbackChatReportID = item.chatReportID ?? iouReport.chatReportID ?? iouReport.parentReportID;
                const fallbackPolicyID = iouReport.policyID ?? item.policyID;
                const {chatReport, isFallbackChatReport} = getChatReportWithFallback(
                    getChatReportForBulkPay(iouReport, item.chatReportID, searchData, allReports),
                    fallbackChatReportID,
                    fallbackPolicyID,
                );
                // The fallback covers money requests only. Invoices genuinely need the invoice room data such as
                // receiver type and pay-as-business, so skip them when the chat isn't loaded.
                if (!chatReport || (isItemInvoice && isFallbackChatReport)) {
                    Log.info('[BulkPay] Skipping report: chat report not found in the search snapshot or Onyx', false, {
                        reportID: item.reportID,
                        chatReportID: fallbackChatReportID,
                        isItemInvoice,
                    });
                    continue;
                }

                const rawPaymentMethod = paymentMethod ?? getLastPolicyPaymentMethod(item.policyID, personalPolicyID, lastPaymentMethods, undefined, isIOUReportUtil(item.reportID));
                const resolvedPayment = resolveSearchPayPaymentMethod(rawPaymentMethod, searchData, policies);
                if (!resolvedPayment) {
                    Log.info('[BulkPay] Skipping report: could not resolve a payment method', false, {reportID: item.reportID, policyID: item.policyID, rawPaymentMethod});
                    continue;
                }

                const {paymentType: resolvedPaymentType, paymentPolicyID, payPolicy: workspacePayPolicy, methodID: workspaceMethodID} = resolvedPayment;
                const paymentItem = {
                    reportID: item.reportID,
                    amount: item.amount,
                    paymentType: resolvedPaymentType,
                    ...(isItemInvoice
                        ? getPayMoneyOnSearchInvoiceParams(
                              item.policyID,
                              additionalData?.payAsBusiness ?? isBusinessInvoiceRoom(item.chatReportID),
                              additionalData?.bankAccountID ?? getLastPolicyBankAccountID(item.policyID, lastPaymentMethods),
                              CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
                          )
                        : {}),
                    ...(isExpenseReportUtil(item.reportID) && resolvedPaymentType === CONST.IOU.PAYMENT_TYPE.VBBA && expenseReportBankAccountID != null
                        ? {bankAccountID: expenseReportBankAccountID}
                        : {}),
                } as PaymentData;

                const chatReportPolicy = getPolicyFromSearchSnapshot(chatReport.policyID, searchData, policies);
                const reportPolicy = workspacePayPolicy ?? getPolicyFromSearchSnapshot(item.policyID, searchData, policies);
                const additionalOnyxData = getSearchPayOnyxData(hash, item.reportID, currentSearchKey);
                const isChatReportArchived = isArchivedReport(allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${chatReport.reportID}`]);

                if (isItemInvoice) {
                    const invoiceReceiverPolicyID = chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined;
                    const existingB2BInvoiceReport = getParticipantsInvoiceReport(
                        allReports,
                        allReportNameValuePairs,
                        activePolicyID,
                        CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                        invoiceReceiverPolicyID ?? chatReport.policyID,
                    );

                    const shouldUseB2BInvoiceReport = !!paymentItem.payAsBusiness && !!existingB2BInvoiceReport && isIndividualInvoiceRoom(chatReport);
                    const payChatReportID = shouldUseB2BInvoiceReport ? existingB2BInvoiceReport.reportID : chatReport.reportID;

                    payInvoice({
                        bankAccountList,
                        isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                        getCurrencyDecimals,
                        paymentMethodType: paymentItem.paymentType as PaymentMethodType,
                        chatReport,
                        invoiceReport: iouReport,
                        invoiceReportTransactions: iouReportTransactions,
                        introSelected,
                        currentUserAccountIDParam: accountID,
                        currentUserEmailParam: email ?? '',
                        currentUserLocalCurrency: localCurrencyCode ?? CONST.CURRENCY.USD,
                        payAsBusiness: paymentItem.payAsBusiness,
                        existingB2BInvoiceReport,
                        methodID: paymentItem.bankAccountID ?? paymentItem.fundID,
                        paymentMethod: paymentItem.fundID ? CONST.PAYMENT_METHODS.DEBIT_CARD : CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
                        activePolicy,
                        conciergeChat,
                        isSelfTourViewed,
                        defaultWorkspaceName,
                        additionalOnyxData,
                        shouldPlaySuccessSound: false,
                        chatReportActions: allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${payChatReportID}`],
                        delegateAccountID,
                        isTrackIntentUser,
                        rules,
                        isChatIOUReportArchived: isChatReportArchived,
                    });
                    paidReportCount += 1;
                    continue;
                }

                if (paymentItem.paymentType === CONST.IOU.PAYMENT_TYPE.VBBA) {
                    bulkPayBankAccountID ??= workspaceMethodID ?? reportPolicy?.achAccount?.bankAccountID;
                }
                const methodID = paymentItem.paymentType === CONST.IOU.PAYMENT_TYPE.VBBA ? bulkPayBankAccountID : undefined;

                // The backend rejects this payment until the account is set up for global reimbursements, so keep the report unpaid and list it in the modal after the loop
                const bankAccountToSetUp = getBankAccountToSetUpBeforePaying({
                    paymentType: paymentItem.paymentType,
                    iouReport,
                    policy: reportPolicy,
                    methodID,
                    bankAccountList,
                    isWiseReimbursementsBetaEnabled: isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS),
                });

                if (methodID && bankAccountToSetUp) {
                    reportNamesNeedingGlobalReimbursements.set(item.reportID, getReportName(iouReport) || translate('common.report'));
                    continue;
                }

                const payMoneyRequestParams: PayMoneyRequestFunctionParams = {
                    bankAccountList,
                    isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                    getCurrencyDecimals,
                    paymentType: paymentItem.paymentType as PaymentMethodType,
                    chatReport,
                    iouReport,
                    iouReportTransactions,
                    introSelected,
                    currentUserAccountID: accountID,
                    currentUserLogin: currentUserLogin ?? '',
                    activePolicy,
                    policy: reportPolicy,
                    chatReportPolicy,
                    isSelfTourViewed,
                    userBillingGracePeriodEnds,
                    amountOwed,
                    ownerBillingGracePeriodEnd,
                    paymentPolicyID,
                    methodID,
                    isWiseReimbursementsBetaEnabled: isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS),
                    additionalOnyxData,
                    shouldPlaySuccessSound: false,
                    chatReportActions: allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`],
                    delegateAccountID,
                    isTrackIntentUser,
                    conciergeChat,
                    isFallbackChatReport,
                    rules,
                    isChatIOUReportArchived: isChatReportArchived,
                };

                expensePayments.push(payMoneyRequestParams);
            }

            const hasPaidInvoices = paidReportCount > 0;
            const bankAccountFollowedForGlobalReimbursements = bulkPayBankAccountID && isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS) ? bankAccountList?.[bulkPayBankAccountID] : undefined;
            const payExpenseReports = (wiseQuoteIDsByReportID: Record<string, string> = {}) => {
                if (bulkPayBankAccountID && bankAccountFollowedForGlobalReimbursements) {
                    // One modal lists every skipped report and the ones the backend rejects once every payment has a response, which only the leader tab gets
                    const shouldWaitForResponses = isClientTheLeader();
                    const pendingReportNames = new Map<string, string>();
                    if (shouldWaitForResponses) {
                        for (const {iouReport} of expensePayments) {
                            if (iouReport?.reportID) {
                                pendingReportNames.set(iouReport.reportID, getReportName(iouReport) || translate('common.report'));
                            }
                        }
                    }
                    followGlobalReimbursementsBulkPay({
                        bankAccount: {
                            bankAccountID: bulkPayBankAccountID,
                            bankCountry: bankAccountFollowedForGlobalReimbursements.bankCountry,
                            bankCurrency: bankAccountFollowedForGlobalReimbursements.bankCurrency,
                            accountNumber: bankAccountFollowedForGlobalReimbursements.accountData?.accountNumber,
                        },
                        pendingReportNames,
                        skippedReportNames: [...reportNamesNeedingGlobalReimbursements.values()],
                        nothingOwedReportNames: bankPaySkippedReports.getSkippedReportNames(reportAttributes),
                        hasPaidReports: hasPaidInvoices || (!shouldWaitForResponses && expensePayments.length > 0),
                    });
                }

                for (const params of expensePayments) {
                    const reportID = params.iouReport?.reportID;
                    payMoneyRequest({...params, wiseQuoteID: reportID ? wiseQuoteIDsByReportID[reportID] : undefined});
                }
            };

            // One report with an expense in another currency than the bank account is enough to show every report with its quote before paying
            const shouldConfirmWiseQuotes = expensePayments.some((params) => shouldConfirmWiseQuoteBeforePaying(params));
            if (!shouldConfirmWiseQuotes) {
                payExpenseReports();
                paidReportCount += expensePayments.length;
            }

            if (paidReportCount + (shouldConfirmWiseQuotes ? expensePayments.length : 0) < itemsToPay.length) {
                Log.info('[BulkPay] Bulk pay finished with skipped reports', false, {paidReportCount, selectedCount: itemsToPay.length});
            }

            if (paidReportCount > 0) {
                playSound(SOUNDS.SUCCESS);
                clearSelectedTransactions();
            }

            // With a Wise quote to confirm, the skipped reports are listed once the expense reports are paid
            if (!shouldConfirmWiseQuotes) {
                // Unless the global reimbursements flow lists them next to its own reports, they're listed here once any other report was paid or needs global reimbursements
                if (!bankAccountFollowedForGlobalReimbursements && bankPaySkippedReportsByID.size > 0 && (paidReportCount > 0 || reportNamesNeedingGlobalReimbursements.size > 0)) {
                    showBankPaySkippedReports();
                }
                return;
            }

            const reports = expensePayments.flatMap((params) => (params.iouReport?.reportID ? [params.iouReport] : []));
            const quotedPayments = expensePayments.flatMap((params) => {
                const bankAccountID = getBankAccountIDForPayment(params);
                return params.iouReport?.reportID && bankAccountID && shouldGetWiseQuote(params)
                    ? [{report: params.iouReport, bankAccountID, isFXCostPaidByCompany: params.policy?.globalReimbursementFXPreferCompany}]
                    : [];
            });
            const getQuotes = () => {
                for (const {report, bankAccountID, isFXCostPaidByCompany} of quotedPayments) {
                    // Search results don't hold the quote, which the server merges into the report in Onyx
                    getWiseQuote({...report, ...allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]}, true, bankAccountID, isFXCostPaidByCompany);
                }
            };
            getQuotes();
            const quotedReportIDs = quotedPayments.map(({report}) => report.reportID);
            // Bulk pay runs while the pay popover is still dismissing, and iOS can't present a modal until it's gone
            deferModalPresentationAfterPopoverDismiss(() => {
                showWiseQuoteCarouselModal({
                    reports,
                    quotedReportIDs,
                    getNewQuotes: getQuotes,
                    onConfirm: (wiseQuoteIDsByReportID) => {
                        payExpenseReports(wiseQuoteIDsByReportID);
                        playSound(SOUNDS.SUCCESS);
                        clearSelectedTransactions();
                        if (!bankAccountFollowedForGlobalReimbursements && bankPaySkippedReportsByID.size > 0) {
                            showBankPaySkippedReports();
                        }
                    },
                });
            });
        },
        [
            hash,
            showWiseQuoteCarouselModal,
            getSkippedReportsForPayment,
            bulkPaySelectedOptions,
            showOfflineModal,
            areAllMatchingItemsSelected,
            queryJSON,
            excludedTransactions,
            isExpenseReportType,
            isOffline,
            isBetaEnabled,
            isDelegateAccessRestricted,
            selectedReports,
            payableSelectedReports,
            selectedTransactions,
            userBillingGracePeriodEnds,
            ownerBillingGracePeriodEnd,
            amountOwed,
            policies,
            bulkPayPolicy,
            showDelegateNoAccessModal,
            allReports,
            allReportActions,
            personalPolicyID,
            lastPaymentMethods,
            allTransactions,
            allReportsTransactionsAndViolations,
            policyIDsWithVBBA,
            clearSelectedTransactions,
            bankAccountList,
            accountID,
            email,
            currentUserLogin,
            localCurrencyCode,
            defaultWorkspaceName,
            personalDetails,
            activePolicy,
            activePolicyID,
            allReportNameValuePairs,
            currentSearchKey,
            searchResults?.data,
            delegateAccountID,
            isTrackIntentUser,
            getCurrencyDecimals,
            rules,
            translate,
            payReportsViaABA,
        ],
    );

    const onBulkPaySelectedRef = useRef(onBulkPaySelected);
    useEffect(() => {
        onBulkPaySelectedRef.current = onBulkPaySelected;
    });
    const stableOnBulkPaySelected = useCallback((paymentMethod?: PaymentMethodType, additionalData?: BulkPaySelectionData) => {
        onBulkPaySelectedRef.current?.(paymentMethod, additionalData);
    }, []);

    const areAllTransactionsFromSubmitter = useMemo(() => {
        if (!currentUserPersonalDetails?.accountID) {
            return false;
        }

        const reports = getReportsFromSearchData(currentSearchResults?.data);

        return (
            selectedTransactionReportIDs.length > 0 &&
            selectedTransactionReportIDs.every((id) => {
                return isCurrentUserSubmitter(getReportOrDraftReport({reportID: id, searchReports: reports, report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${id}`]}));
            })
        );
    }, [selectedTransactionReportIDs, currentUserPersonalDetails?.accountID, currentSearchResults?.data, allReports]);

    const areAllTransactionsFromDMReports = useMemo(() => {
        const reports = getReportsFromSearchData(currentSearchResults?.data);

        return (
            selectedTransactionReportIDs.length > 0 &&
            selectedTransactionReportIDs.every((id) => {
                const iouReport = getReportOrDraftReport({reportID: id, searchReports: reports, report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${id}`]});
                if (!iouReport?.chatReportID) {
                    return false;
                }
                const chatReport = getReportFromSearchSnapshot(iouReport.chatReportID, currentSearchResults?.data, allReports);
                return isDM(chatReport);
            })
        );
    }, [selectedTransactionReportIDs, currentSearchResults?.data, allReports]);

    const duplicateHandlerRef = useRef<() => void | Promise<void>>(() => {});
    const setDuplicateHandler = useCallback((handler: () => void | Promise<void>) => {
        duplicateHandlerRef.current = handler;
    }, []);
    const invokeDuplicateHandler = useCallback(() => {
        duplicateHandlerRef.current();
    }, []);

    const activePolicyExpenseChatSelector = useMemo(
        () => policyExpenseChatSelector(currentUserPersonalDetails.accountID, defaultExpensePolicy?.id),
        [currentUserPersonalDetails.accountID, defaultExpensePolicy?.id],
    );
    const [activePolicyExpenseChat] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: activePolicyExpenseChatSelector});

    const allTransactionsForDuplicate = useMemo(
        () =>
            getAllTransactionsForDuplicate({
                selectedTransactionsKeys,
                selectedTransactions,
                allTransactions,
            }),
        [selectedTransactionsKeys, selectedTransactions, allTransactions],
    );

    const isDuplicateOptionVisible = useMemo(
        () =>
            shouldShowBulkDuplicateOption({
                selectedTransactionsKeys,
                selectedTransactions,
                allTransactions: allTransactionsForDuplicate,
                allReports,
                allTransactionViolations,
                allReportNameValuePairs,
                defaultExpensePolicyID: defaultExpensePolicy?.id,
                activePolicyExpenseChat,
                typeExpenseReport: isExpenseReportType,
                searchData: currentSearchResults?.data,
            }),
        [
            selectedTransactionsKeys,
            selectedTransactions,
            allTransactionsForDuplicate,
            allReports,
            allTransactionViolations,
            allReportNameValuePairs,
            defaultExpensePolicy?.id,
            activePolicyExpenseChat,
            isExpenseReportType,
            currentSearchResults?.data,
        ],
    );

    const duplicateReportHandlerRef = useRef<() => void | Promise<void>>(() => {});
    const setDuplicateReportHandler = useCallback((handler: () => void | Promise<void>) => {
        duplicateReportHandlerRef.current = handler;
    }, []);
    const invokeDuplicateReportHandler = useCallback(() => {
        duplicateReportHandlerRef.current();
    }, []);

    const isDuplicateReportOptionVisible = useMemo(() => {
        if (!isExpenseReportType || !defaultExpensePolicy || selectedReports.length === 0) {
            return false;
        }

        return selectedReports.every((report) => {
            if (!report.reportID) {
                return false;
            }
            return report.ownerAccountID === accountID && report.type === CONST.REPORT.TYPE.EXPENSE;
        });
    }, [isExpenseReportType, defaultExpensePolicy, selectedReports, accountID]);

    const allReportsShouldMarkAsDone = useMemo(() => {
        if (selectedReports.length > 0) {
            return selectedReports.every((report) => {
                const fullReport = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`];

                return shouldShowMarkAsDone({
                    isTrackIntentUser,
                    report: fullReport,
                    policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
                    rules,
                });
            });
        }

        return Object.values(selectedTransactions).every((transaction) => {
            const reportID = transaction.reportID;
            const fullReport = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

            return shouldShowMarkAsDone({
                isTrackIntentUser,
                report: fullReport,
                policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${transaction.policyID}`],
                rules,
            });
        });
    }, [selectedReports, currentSearchResults?.data, isTrackIntentUser, policies, selectedTransactions, rules]);

    const noReportsShouldMarkAsDone = useMemo(() => {
        if (selectedReports.length > 0) {
            return selectedReports.every((report) => {
                const fullReport = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`];

                return !shouldShowMarkAsDone({
                    isTrackIntentUser,
                    report: fullReport,
                    policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
                    rules,
                });
            });
        }

        return Object.values(selectedTransactions).every((transaction) => {
            const reportID = transaction.reportID;
            const fullReport = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

            return !shouldShowMarkAsDone({
                isTrackIntentUser,
                report: fullReport,
                policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${transaction.policyID}`],
                rules,
            });
        });
    }, [selectedReports, currentSearchResults?.data, isTrackIntentUser, policies, selectedTransactions, rules]);

    const isUnreportedOnlyQuery = useMemo(() => {
        const statusFilter = queryJSON ? getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS) : undefined;
        return !statusFilter?.isNegated && !!statusFilter?.value?.length && statusFilter.value.every((status) => status === CONST.SEARCH.STATUS.EXPENSE.UNREPORTED);
    }, [queryJSON]);

    const {headerButtonsOptions, dropdownButtonsOptions} = useMemo(() => {
        if ((selectedTransactionsKeys.length === 0 && !((isExpenseType || isExpenseReportType) && areAllMatchingItemsSelected)) || !hash) {
            const noOptions = CONST.EMPTY_ARRAY as unknown as Array<DropdownOption<SearchHeaderOptionValue>>;
            return {headerButtonsOptions: noOptions, dropdownButtonsOptions: noOptions};
        }

        const allSelectedAreDeleted = selectedTransactionsKeys.length > 0 && selectedTransactionsKeys.every((id) => isDeletedTransaction(selectedTransactions[id] ?? {}));

        const options: Array<DropdownOption<SearchHeaderOptionValue>> = [];
        // Keeps undefined IDs so a transaction without a report still matches a selected report without an ID, as the per-report scans did.
        const selectedReportIDSet = new Set(selectedReports.map((report) => report.reportID));
        const isAnyTransactionOnHold = Object.values(selectedTransactions).some((transaction) => transaction.isHeld);
        const allMatchingReportActionQuery = areAllMatchingItemsSelected && queryJSON ? getAllMatchingReportActionQuery(queryJSON, excludedTransactions, isExpenseReportType) : undefined;

        const getExportOptions = () => {
            const areFullReportsSelected = selectedTransactionReportIDs.length === selectedReportIDs.length && selectedTransactionReportIDs.every((id) => selectedReportIDSet.has(id));
            const typeInvoice = queryJSON?.type === CONST.REPORT.TYPE.INVOICE;
            const typeExpense = queryJSON?.type === CONST.REPORT.TYPE.EXPENSE;
            const isAllOneTransactionReport = Object.values(selectedTransactions).every((transaction) => transaction.isFromOneTransactionReport);

            const includeReportLevelExport = ((isExpenseReportType || typeInvoice) && areFullReportsSelected) || (typeExpense && !isExpenseReportType && isAllOneTransactionReport);

            const groupBy = getValidGroupBy(queryJSON?.groupBy);
            const isGroupedSearch = !!groupBy;

            const policy = selectedPolicyIDs.length === 1 ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedPolicyIDs.at(0)}`] : undefined;
            // The export templates available to the user, pre-grouped and sorted alphabetically. The basic export is part of the default group so it's sorted alongside
            // the other default templates. It's excluded on a grouped search, where it carries fewer columns than "Current view" does.
            const {customTemplates, defaultTemplates} = getExportTemplates(
                integrationsExportTemplates ?? [],
                csvExportLayouts ?? {},
                translate,
                localeCompare,
                policy,
                includeReportLevelExport,
                !isGroupedSearch,
                doAllSelectedItemsBelongToCADPolicies,
                hasCardEnabledAdminPolicy,
            );
            const shouldHideTemplateExports = (isExpenseType || isExpenseReportType) && areAllMatchingItemsSelected && Object.keys(excludedTransactions).length > 0;
            const availableCustomTemplates = shouldHideTemplateExports
                ? customTemplates.filter((template) => template.templateName === CONST.REPORT.EXPORT_OPTIONS.DOWNLOAD_CSV)
                : customTemplates;
            const availableDefaultTemplates = shouldHideTemplateExports
                ? defaultTemplates.filter((template) => template.templateName === CONST.REPORT.EXPORT_OPTIONS.DOWNLOAD_CSV)
                : defaultTemplates;

            const exportOptions: ExportMenuItem[] = [];

            const isReportsTab = isExpenseReportType;
            const includesGroupExport = isGroupedSearch && Object.entries(selectedTransactions).some(([key, selectedTransaction]) => isGroupSelection(key, selectedTransaction));
            // A template export sends a group selection as a filter on the ungrouped query (see `getTemplateGroupExportQuery`), alongside any individually picked expenses.
            // That export rebuilds the query from its text, which drops the time-based groupings' date scope, so they keep only "Current view".
            const canExportGroupWithTemplates = !includesGroupExport || (!!groupBy && TEMPLATE_EXPORTABLE_GROUP_BYS.has(groupBy));

            const canReportBeExported = (report: (typeof selectedReports)[0], exportOption: ValueOf<typeof CONST.REPORT.EXPORT_OPTIONS>) => {
                if (!report.reportID) {
                    return false;
                }

                const reportPolicy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
                const snapshotReport = getReportFromSearchSnapshot(report.reportID, currentSearchResults?.data, allReports);

                if (!snapshotReport) {
                    return false;
                }

                const reportExportOptions = getReportAccountingExportActions(accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserLogin ?? '', snapshotReport, bankAccountList, reportPolicy);

                return reportExportOptions.includes(exportOption);
            };

            // Group the selected reports by their connected accounting integration / product. A single-workspace
            // selection collapses to one group (unchanged behavior), while a multi-workspace selection
            // surfaces one export + one "Mark as exported" option per integration, each scoped to the
            // reports that belong to it (e.g. QBO and IES workspaces form distinct groups).
            const reportsByIntegration = new Map<
                string,
                {
                    integration: NonNullable<ReturnType<typeof getConnectedIntegration>>;
                    integrationPolicy: OnyxEntry<Policy>;
                    reports: typeof selectedReports;
                }
            >();
            if (isReportsTab && selectedReportIDs.length > 0 && includeReportLevelExport) {
                for (const report of selectedReports) {
                    const reportPolicy = report.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`] : undefined;
                    const reportIntegration = getConnectedIntegration(reportPolicy);
                    if (!reportIntegration) {
                        continue;
                    }
                    const exportLabel = getExportLabelForConnection(reportIntegration, reportPolicy);
                    const group = reportsByIntegration.get(exportLabel) ?? {
                        integration: reportIntegration,
                        integrationPolicy: reportPolicy ?? policy,
                        reports: [],
                    };
                    group.reports.push(report);
                    reportsByIntegration.set(exportLabel, group);
                }
            }

            // A partial export happens when the chosen integration's reports are only a subset of the full
            // selection — the rest belong to other integrations (or to no integration) and are skipped.
            const totalSelectedReportsCount = selectedReportIDs.length;

            // Shared confirmation flow used by BOTH "Export to <integration>" and "Mark as exported" so the
            // two actions behave identically. When applicable, the partial-export modal is shown first and,
            // only after it resolves, the existing "export again" modal — the two are never combined.
            // `isRealIntegrationExport` distinguishes the real integration export (which pushes data into a
            // single external company) from manual marking, and gates the two confirmations that only make
            // sense for a real export: the different-companies guard and the "export again" warning.
            const buildIntegrationHandleExportAction =
                (
                    integrationReportIDs: string[],
                    integration: NonNullable<ReturnType<typeof getConnectedIntegration>>,
                    integrationGroupSize: number,
                    isRealIntegrationExport: boolean,
                    connectionNameFriendly: string,
                ) =>
                (exportAction: () => void | Promise<void>) => {
                    const runExport = () => {
                        if (!hash) {
                            return;
                        }
                        clearSelectedTransactions();
                        exportAction();
                    };

                    // Every report exported in one action lands in a single external accounting company, so all
                    // reports here must resolve to the same companyID for this integration. When the selection spans
                    // workspaces connected to DIFFERENT companyIDs (e.g. two QBO workspaces on different QBO
                    // companies), the export can't be fulfilled — inform the user and exit without exporting.
                    // An unresolved (undefined) companyID is kept as its own distinct value so a selection mixing a
                    // known company with an unidentifiable one is still treated as spanning different companies.
                    // This guard is skipped for "Mark as exported": the MarkAsExported backend command logs a
                    // per-report exported action independently and never pushes into an external company, so marking
                    // reports across different companies in one call is fine.
                    if (isRealIntegrationExport) {
                        const companyIDs = new Set<string | undefined>();
                        for (const reportID of integrationReportIDs) {
                            const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] ?? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                            const reportPolicy = report?.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`] : undefined;
                            const companyID = getConnectionCompanyID(reportPolicy, integration);
                            companyIDs.add(companyID);
                        }
                        if (companyIDs.size > 1) {
                            showConfirmModal({
                                title: translate('workspace.exportDifferentCompaniesModal.title'),
                                prompt: translate('workspace.exportDifferentCompaniesModal.description', integration, connectionNameFriendly),
                                confirmText: translate('workspace.exportDifferentCompaniesModal.confirmText'),
                                shouldShowCancelButton: false,
                            });
                            return;
                        }
                    }

                    const exportableReportNames: string[] = [];
                    const exportedReportNames: string[] = [];
                    let areAnyReportsExported = false;
                    for (const reportID of integrationReportIDs) {
                        const liveReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                        const snapshotReport = currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                        // The live Onyx report can be an incomplete optimistic record (e.g. exported offline before
                        // it was ever loaded) that lacks `reportName`, so fall back to the Search snapshot for the name.
                        const reportName = liveReport?.reportName ?? snapshotReport?.reportName;
                        if (reportName) {
                            exportableReportNames.push(reportName);
                        }

                        // Align already-exported detection with the backend response, which sets
                        // `pendingFields.export`/`isExportedToIntegration` on the report itself.
                        const report = liveReport ?? snapshotReport;
                        if (!report?.pendingFields?.export && !report?.isExportedToIntegration) {
                            continue;
                        }

                        areAnyReportsExported = true;
                        if (reportName) {
                            exportedReportNames.push(reportName);
                        }
                    }

                    // Ask about the already-exported reports (if any) and then run the export.
                    const confirmExportAgainThenRun = () => {
                        // The "export again" warning is skipped for "Mark as exported" for the same reason as the
                        // different-companies guard above: MarkAsExported only logs a per-report exported action and
                        // never pushes data into the external company. Warning that reports "will be exported again"
                        // to e.g. QuickBooks Online is wrong there and blocks users from re-marking their reports.
                        if (!areAnyReportsExported || !isRealIntegrationExport) {
                            runExport();
                            return;
                        }

                        showConfirmModal({
                            title: translate('workspace.exportAgainModal.title'),
                            // Reuse the existing description for the fixed subtitle, passing an empty report list so
                            // only the "already exported, export again?" text remains; the report names go in the
                            // scrollable prompt below.
                            subtitle: translate('workspace.exportAgainModal.description', {
                                connectionName: integration,
                                connectionNameFriendly,
                                reportName: '',
                            }).trim(),
                            prompt: formatReportNamesAsBulletList(exportedReportNames),
                            confirmText: translate('workspace.exportAgainModal.confirmText'),
                            cancelText: translate('workspace.exportAgainModal.cancelText'),
                            shouldEnablePromptScroll: true,
                        }).then((result) => {
                            if (result.action !== ModalActions.CONFIRM) {
                                return;
                            }
                            runExport();
                        });
                    };

                    // For a partial export, confirm the partial scope first. Cancelling aborts; confirming moves
                    // on to the export-again check. The modals are presented sequentially so they don't overlap.
                    const isPartialExport = integrationReportIDs.length < totalSelectedReportsCount;
                    if (!isPartialExport) {
                        confirmExportAgainThenRun();
                        return;
                    }

                    showConfirmModal({
                        title: translate('workspace.exportPartialModal.title', integrationReportIDs.length, totalSelectedReportsCount, integration, connectionNameFriendly),
                        // Fixed subtitle describes the partial scope; the scrollable prompt lists the report names
                        // that will actually be exported for the chosen integration. A partial export can happen for
                        // two independent reasons: part of the selection belongs to other integrations, and/or some
                        // reports in this integration are not eligible to export.
                        subtitle: translate(
                            'workspace.exportPartialModal.description',
                            integration,
                            integrationGroupSize < totalSelectedReportsCount,
                            integrationReportIDs.length < integrationGroupSize,
                            connectionNameFriendly,
                        ),
                        prompt: formatReportNamesAsBulletList(exportableReportNames),
                        confirmText: translate('workspace.exportPartialModal.confirmText', {count: integrationReportIDs.length}),
                        cancelText: translate('workspace.exportPartialModal.cancelText'),
                        shouldEnablePromptScroll: true,
                    }).then((result) => {
                        if (result.action !== ModalActions.CONFIRM) {
                            return;
                        }
                        confirmExportAgainThenRun();
                    });
                };

            // Group each integration's actions together, listing its "Export to <integration>" option
            // immediately followed by its "Mark as exported" option, before moving on to the next integration.
            for (const [, {integration, integrationPolicy, reports: reportsForIntegration}] of reportsByIntegration) {
                const integrationGroupSize = reportsForIntegration.length;
                const connectionNameFriendly = getAccountingIntegrationDisplayName(integrationPolicy, integration, translate);
                const integrationIcon = getIntegrationIcon(integration, expensifyIcons, integrationPolicy);

                // Show the option when AT LEAST ONE report in the group is eligible, and act only on the eligible
                // subset. Mixing eligible + ineligible reports naturally triggers the partial-export confirmation.
                const exportableReportIDs = reportsForIntegration
                    .filter((report) => canReportBeExported(report, CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION))
                    .map((report) => report.reportID)
                    .filter((reportID): reportID is string => reportID !== undefined);
                if (exportableReportIDs.length > 0) {
                    const handleExportAction = buildIntegrationHandleExportAction(exportableReportIDs, integration, integrationGroupSize, true, connectionNameFriendly);
                    exportOptions.push({
                        text: connectionNameFriendly,
                        value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
                        sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.EXPORT_TO_INTEGRATION,
                        icon: integrationIcon,
                        onSelected: () => handleExportAction(() => exportToIntegrationOnSearch(hash, exportableReportIDs, integration, integrationPolicy, currentSearchKey)),
                        shouldCloseModalOnSelect: true,
                        shouldCallAfterModalHide: true,
                        displayInDefaultIconColor: true,
                        additionalIconStyles: styles.integrationIcon,
                    });
                }

                const reportIDsToMark = reportsForIntegration
                    .filter((report) => canReportBeExported(report, CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED))
                    .map((report) => report.reportID)
                    .filter((reportID): reportID is string => reportID !== undefined);
                if (reportIDsToMark.length > 0 && (!areAllMatchingItemsSelected || allMatchingReportActionQuery)) {
                    // Under "select all matching", the loaded page can only ever hold a subset of the full matching
                    // set, so the partial-export and export-again modals below (built from page-scoped counts) do
                    // not apply. Send the query instead of the loaded IDs, the same way bulk pay does, so the
                    // backend resolves and marks every matching report on this connection, not just this page.
                    const handleMarkAllMatchingAction = () => {
                        if (!hash || !allMatchingReportActionQuery) {
                            return;
                        }
                        if (isOffline) {
                            showOfflineModal();
                            return;
                        }
                        clearSelectedTransactions();
                        const qboIntegrationAlias =
                            integration === CONST.POLICY.CONNECTIONS.NAME.QBO && isIntuitEnterpriseSuiteConnection(integrationPolicy)
                                ? CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE
                                : undefined;
                        queueBulkMarkAsExported(serializeQueryJSONForBackend(allMatchingReportActionQuery), integration, qboIntegrationAlias);
                        playSound(SOUNDS.SUCCESS);
                    };
                    const handleMarkAction = areAllMatchingItemsSelected
                        ? handleMarkAllMatchingAction
                        : () =>
                              buildIntegrationHandleExportAction(
                                  reportIDsToMark,
                                  integration,
                                  integrationGroupSize,
                                  false,
                                  connectionNameFriendly,
                              )(async () => {
                                  // `allReports` can come from a Search snapshot, so read the live export state the failure data restores
                                  // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces the module-level Onyx.connect markAsManuallyExported used for its rollback, which always read live data
                                  const liveReports = await Onyx.get(ONYXKEYS.COLLECTION.REPORT);
                                  markAsManuallyExported(
                                      reportIDsToMark.map((reportID) => ({
                                          reportID,
                                          isExportedToIntegration: liveReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.isExportedToIntegration,
                                      })),
                                      integration,
                                      integrationPolicy,
                                  );
                              });
                    exportOptions.push({
                        text: translate('workspace.common.markAsExported'),
                        value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
                        sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.MARK_AS_EXPORTED,
                        // Every integration's "Mark as exported" option shares the same visible text and differs only by icon,
                        // which screen readers can't announce. Append the integration name so assistive tech can distinguish them.
                        accessibilityLabel: `${translate('workspace.common.markAsExported')}, ${connectionNameFriendly}`,
                        icon: integrationIcon,
                        onSelected: handleMarkAction,
                        shouldCloseModalOnSelect: true,
                        shouldCallAfterModalHide: true,
                        displayInDefaultIconColor: true,
                        additionalIconStyles: styles.integrationIcon,
                    });
                }
            }

            // "Current view" is pinned directly under the accounting actions.
            exportOptions.push({
                text: translate('export.currentView'),
                value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.CURRENT_VIEW,
                icon: expensifyIcons.Table,
                onSelected: () => {
                    handleExportCurrentView();
                },
                shouldCloseModalOnSelect: true,
                shouldCallAfterModalHide: true,
                // Divider between the accounting actions group and the current view group (suppressed when this is the first item)
                addSeparatorBefore: true,
            });

            // The settlement CSV is a strict whole-settlement export, offered only for an explicit selection of eligible settlements.
            if (expensifyCardStatementSelection && !areAllMatchingItemsSelected) {
                exportOptions.push({
                    text: translate('export.expensifyCardSettlements'),
                    value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.EXPENSIFY_CARD_SETTLEMENTS,
                    icon: expensifyIcons.Table,
                    onSelected: () => {
                        exportExpensifyCardSettlementsCSV();
                    },
                    shouldCloseModalOnSelect: true,
                    shouldCallAfterModalHide: true,
                });
            }

            if (isGroupedSearch) {
                exportOptions.push({
                    text: translate('export.currentViewGroupsOnly'),
                    value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.CURRENT_VIEW_GROUPS_ONLY,
                    icon: expensifyIcons.Table,
                    onSelected: () => {
                        handleExportCurrentView(true);
                    },
                    shouldCloseModalOnSelect: true,
                    shouldCallAfterModalHide: true,
                });
            }

            if (!allSelectedAreDeleted && canExportGroupWithTemplates) {
                // Builds a single export sub-menu item for a template. `isDefaultTemplate` picks the icon and `addSeparatorBefore` draws the divider at the top of each group.
                const buildExportOption = (template: ExportTemplate, isDefaultTemplate: boolean, addSeparatorBefore: boolean): ExportMenuItem => {
                    // The basic export is a plain CSV download, so it uses its own handler rather than the template export flow
                    const isBasicExport = template.templateName === CONST.REPORT.EXPORT_OPTIONS.DOWNLOAD_CSV;
                    return {
                        text: template.name,
                        value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
                        // Basic export does the same work as the fallback row below, so it shares its label
                        sentryLabel: isBasicExport ? CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.BASIC_EXPORT : CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.TEMPLATE,
                        icon: isDefaultTemplate ? expensifyIcons.Table : expensifyIcons.TablePencil,
                        description: template.description,
                        onSelected: () => {
                            if (isBasicExport) {
                                handleBasicExport();
                                return;
                            }
                            beginExportWithTemplate(template.templateName, template.type, template.policyID, template.name);
                        },
                        shouldCloseModalOnSelect: true,
                        shouldCallAfterModalHide: true,
                        addSeparatorBefore,
                    };
                };

                // Add each group's templates separately so the icon and the group-boundary divider come from the group itself, not from an index into a combined list.
                for (const [index, template] of availableCustomTemplates.entries()) {
                    exportOptions.push(buildExportOption(template, false, index === 0));
                }
                for (const [index, template] of availableDefaultTemplates.entries()) {
                    exportOptions.push(buildExportOption(template, true, index === 0));
                }
            } else if (!isGroupedSearch) {
                // The templates aren't available for this selection, but the basic export (a plain CSV download) still is
                exportOptions.push({
                    text: translate('export.basicExport'),
                    value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_EXPORT_MENU.BASIC_EXPORT,
                    icon: expensifyIcons.Table,
                    onSelected: () => {
                        handleBasicExport();
                    },
                    shouldCloseModalOnSelect: true,
                    shouldCallAfterModalHide: true,
                    // Divider between the current view group and the default templates group
                    addSeparatorBefore: true,
                });
            }

            return exportOptions;
        };

        const subMenuItems = getExportOptions();

        // Always open the Export submenu, even when there is only one option, so the user keeps the context that
        // they are entering an export flow instead of being navigated straight into the single option.
        const exportButtonOption: DropdownOption<SearchHeaderOptionValue> & Pick<PopoverMenuItem, 'rightIcon'> = {
            icon: expensifyIcons.Export,
            rightIcon: expensifyIcons.ArrowRight,
            text: translate('common.export'),
            backButtonText: translate('common.export'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.EXPORT,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_EXPORT,
            shouldCloseModalOnSelect: true,
            subMenuItems,
        };

        /**
         * Export is sometimes the only bulk action available (most commonly under "select all"). The dropdown has no
         * main menu to go back to then, so it opens directly onto the export options rather than nesting them behind
         * an "Export" row whose submenu would render a back arrow leading nowhere. The "Export" label is not lost:
         * `bulkActionsMenuHeaderText` below puts it back as a plain (non-interactive) header above the options.
         *
         * This only suits the dropdown. The bulk action bar renders each action as its own button, so flattening
         * there would spread the export options across the bar under a heading instead of keeping them under one
         * "Export" button. It takes the nested options, where "Export" opens its menu directly and has no back arrow.
         */
        const openExportOptionsDirectlyIfSoleAction = (builtOptions: Array<DropdownOption<SearchHeaderOptionValue>>): Array<DropdownOption<SearchHeaderOptionValue>> => {
            const isExportTheOnlyAction = builtOptions.length === 1 && builtOptions.at(0)?.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT;
            return isExportTheOnlyAction && subMenuItems.length > 0 ? subMenuItems : builtOptions;
        };

        const buildResult = (builtOptions: Array<DropdownOption<SearchHeaderOptionValue>>) => ({
            headerButtonsOptions: builtOptions,
            dropdownButtonsOptions: openExportOptionsDirectlyIfSoleAction(builtOptions),
        });

        const canMoveExpenses = canMoveSelectedTransactions && !isExpenseReportType;

        const moveExpensesOption: DropdownOption<SearchHeaderOptionValue> = {
            text: translate('iou.moveExpenses'),
            icon: expensifyIcons.DocumentMerge,
            value: CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_REPORT,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_MOVE_EXPENSES,
            shouldCloseModalOnSelect: true,
            onSelected: () => {
                // A queued all-matching move would send a stale query, so ask the user to reconnect like export does
                if (areAllMatchingItemsSelected && isOffline) {
                    showOfflineModal();
                    return;
                }
                Navigation.navigate(ROUTES.MOVE_TRANSACTIONS_SEARCH_RHP.getRoute());
            },
        };

        const {shouldEnableBulkPayOption} = getPayOption(selectedReports, selectedTransactions, lastPaymentMethods, selectedReportIDs, personalPolicyID);
        const hasLoadedPayableReport = payableSelectedReports.length > 0 || selectedReports.length === 0;
        // Select all can cover reports that aren't loaded, so the server picks which matching reports it can pay.
        const shouldShowPayOption = areAllMatchingItemsSelected
            ? hasLoadedPayableReport && !!bulkPayButtonOptions?.length && !!allMatchingReportActionQuery
            : !isAnyTransactionOnHold && shouldEnableBulkPayOption && !!bulkPayButtonOptions?.length;
        const payButtonOption: DropdownOption<SearchHeaderOptionValue> & Pick<PopoverMenuItem, 'rightIcon'> = {
            icon: expensifyIcons.MoneyBag,
            text: translate('search.bulkActions.pay'),
            backButtonText: translate('search.bulkActions.pay'),
            rightIcon: expensifyIcons.ArrowRight,
            value: CONST.SEARCH.BULK_ACTION_TYPES.PAY,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_PAY,
            shouldCloseModalOnSelect: true,
            subMenuItems: bulkPayButtonOptions,
            onSelected: () => onBulkPaySelected(undefined),
        };

        const approveButtonOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.ThumbsUp,
            text: translate('search.bulkActions.approve'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_APPROVE,
            shouldCloseModalOnSelect: true,
            onSelected: () => {
                handleApproveWithDEWCheck();
            },
        };

        const unapproveButtonOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.CircularArrowBackwards,
            text: translate('search.bulkActions.unapprove'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.UNAPPROVE,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_UNAPPROVE,
            shouldCloseModalOnSelect: true,
            onSelected: () => {
                unapproveSelectedReports();
            },
        };

        const submitButtonOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.Send,
            text: allReportsShouldMarkAsDone ? translate('common.markAsDone') : translate('common.submit'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_SUBMIT,
            shouldCloseModalOnSelect: true,
            onSelected: () => {
                if (isOffline) {
                    showOfflineModal();
                    return;
                }

                const itemList = !selectedReports.length ? Object.values(selectedTransactions).map((transaction) => transaction) : (selectedReports?.filter((report) => !!report) ?? []);

                const restrictedPolicyID = getRestrictedPolicyID(itemList, userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed, policies, accountID);
                if (restrictedPolicyID) {
                    Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(restrictedPolicyID));
                    return;
                }

                if (areAllMatchingItemsSelected) {
                    if (!queryJSON) {
                        Log.info('[BulkSubmit] Dropping bulk submit: no search query');
                        return;
                    }
                    const allMatchingQuery = getAllMatchingReportQuery(queryJSON, excludedTransactions);
                    if (!allMatchingQuery) {
                        Log.info('[BulkSubmit] Dropping bulk submit: report exclusion has no reportID');
                        return;
                    }
                    queueBulkSubmitReports(serializeQueryJSONForBackend(allMatchingQuery));
                    clearSelectedTransactions();
                    return;
                }

                const allSelectedTransactionsList = selectedReports.length
                    ? Object.values(allTransactions ?? {}).filter((t): t is NonNullable<typeof t> => !!t && selectedReportIDSet.has(t.reportID))
                    : selectedTransactionsKeys
                          .map((id) => selectedTransactions[id]?.transaction ?? allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`])
                          .filter((t): t is NonNullable<typeof t> => !!t);

                // The blocked-report checks are per report, so group the selected transactions by report.
                const transactionsByReportID = new Map<string, Transaction[]>();
                for (const transaction of allSelectedTransactionsList) {
                    if (!transaction.reportID) {
                        continue;
                    }
                    const reportTransactions = transactionsByReportID.get(transaction.reportID);
                    if (reportTransactions) {
                        reportTransactions.push(transaction);
                    } else {
                        transactionsByReportID.set(transaction.reportID, [transaction]);
                    }
                }

                const blockedReportIDs = new Set<string>();
                for (const [reportID, reportTransactions] of transactionsByReportID) {
                    if (hasOnlyPendingCardTransactions(reportTransactions) || hasOnlyHeldExpenses(reportTransactions)) {
                        blockedReportIDs.add(reportID);
                    }
                }
                const areAllSelectedReportsBlocked = blockedReportIDs.size > 0 && blockedReportIDs.size === transactionsByReportID.size;

                const buildReportSubmitViolationSummary = (report: OnyxEntry<Report>, reportID: string | undefined, policyOverride?: OnyxEntry<Policy>) => {
                    const policy = policyOverride ?? (report?.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`] : undefined);
                    const reportOwnerLogin = getLoginByAccountID(report?.ownerAccountID, personalDetails);
                    const reportTransactions = reportID ? (transactionsByReportID.get(reportID) ?? []) : [];
                    const violationsCollection: OnyxCollection<TransactionViolations> = {};
                    for (const transaction of reportTransactions) {
                        const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`;
                        violationsCollection[violationsKey] = getTransactionViolations(transaction, allTransactionViolations, email ?? '', accountID, report, reportOwnerLogin, policy) ?? [];
                    }
                    return getReportSubmitViolationSummary(reportTransactions, violationsCollection, report, policy, email ?? '', accountID);
                };

                const selectedReportForSubmit = selectedReports.at(0);
                const reportIDForSubmit = selectedReportForSubmit?.reportID ?? selectedTransactionsKeys.map((id) => selectedTransactions[id]?.reportID).find((id): id is string => !!id);
                const policyIDForSubmit = selectedReportForSubmit?.policyID ?? selectedTransactionsKeys.map((id) => selectedTransactions[id]?.policyID).find((id): id is string => !!id);
                const policyForSubmit = policyIDForSubmit ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyIDForSubmit}`] : undefined;

                // A blocked report skips the submit-to popover and falls through to the modal below.
                if (!areAllSelectedReportsBlocked && policyForSubmit && isSubmitPolicy(policyForSubmit) && reportIDForSubmit && hash) {
                    const snapshotReport = getReportOrDraftReport({
                        reportID: reportIDForSubmit,
                        fallbackReport: searchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDForSubmit}`] ?? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDForSubmit}`],
                    });

                    if (snapshotReport) {
                        const summaryForSubmit = buildReportSubmitViolationSummary(snapshotReport, reportIDForSubmit, policyForSubmit);

                        const openPopoverForSubmit = (shouldResolveViolations?: boolean) => {
                            openSearchReportSubmitToPopover(reportIDForSubmit, {
                                shouldResolveAcknowledgedViolations: shouldResolveViolations,
                                onSubmitWithManagerEmail: (managerEmail, managerAccountID, shouldResolveManagerEmailViolations) => {
                                    submitMoneyRequestOnSearch({
                                        hash,
                                        reportList: [snapshotReport],
                                        policy: [policyForSubmit],
                                        submitterLogin: getLoginByAccountID(snapshotReport.ownerAccountID, personalDetails),
                                        getCurrencyDecimals,
                                        rules,
                                        personalDetailsByLogins: getPersonalDetailsByLogin(),
                                        currentSearchKey,
                                        managerEmail,
                                        managerAccountID,
                                        shouldResolveAcknowledgedViolations: shouldResolveManagerEmailViolations,
                                    });
                                    refreshSearchAfterReportAction({
                                        currentSearchQueryJSON,
                                        currentSearchKey,
                                        shouldCalculateTotals: shouldCalculateTotalsOnRefresh,
                                        isOffline,
                                        isLoading: !!currentSearchResults?.search?.isLoading,
                                        shouldReturnTripRooms,
                                    });
                                    clearSelectedTransactions();
                                },
                            });
                        };

                        confirmSubmitViolationsThenProceed({
                            summary: summaryForSubmit,
                            showConfirmModal,
                            translate,
                            dateFnsLocale,
                            convertToDisplayString,
                            shouldShowMarkAsDoneCopy: allReportsShouldMarkAsDone,
                            onProceed: openPopoverForSubmit,
                        });
                    }
                    return;
                }

                const itemsToSubmit = itemList.filter((item) => !(item.reportID && blockedReportIDs.has(item.reportID)));
                const reportIDsToSubmit = new Set(itemsToSubmit.map((item) => item.reportID).filter((id): id is string => !!id));

                // One summary per report, each with that report's own report/policy so getReportSubmitViolationSummary
                // can apply its usual shouldShowViolation filtering and whole-report-rejection check itself, merged
                // afterwards into a single summary for one modal covering every report being submitted.
                const perReportSummaries = [...reportIDsToSubmit].map((reportID) =>
                    buildReportSubmitViolationSummary(getReportFromSearchSnapshot(reportID, searchResults?.data, allReports), reportID),
                );
                const summary = mergeReportSubmitViolationSummaries(perReportSummaries);

                const runSubmit = (shouldResolveViolations?: boolean) => {
                    for (const item of itemsToSubmit) {
                        const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${item.policyID}`];
                        if (policy) {
                            submitMoneyRequestOnSearch({
                                hash,
                                reportList: [item as Report],
                                policy: [policy],
                                submitterLogin: getLoginByAccountID(item.ownerAccountID, personalDetails),
                                getCurrencyDecimals,
                                rules,
                                personalDetailsByLogins: getPersonalDetailsByLogin(),
                                shouldResolveAcknowledgedViolations: shouldResolveViolations,
                            });
                        } else {
                            Log.info('[BulkSubmit] Skipping report: policy not found in Onyx', false, {reportID: item?.reportID, policyID: item?.policyID});
                        }
                    }

                    // List the skipped reports by the name the Search rows display.
                    if (blockedReportIDs.size > 0) {
                        const blockedReportNames: string[] = [];
                        for (const reportID of blockedReportIDs) {
                            const reportName = searchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.reportName;
                            if (reportName) {
                                blockedReportNames.push(StringUtils.lineBreaksToSpaces(Parser.htmlToText(reportName)));
                            }
                        }
                        showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                            title: translate(allReportsShouldMarkAsDone ? 'iou.error.reportsNotMarkedAsDoneTitle' : 'iou.error.reportsNotSubmittedTitle'),
                            subtitle: translate(allReportsShouldMarkAsDone ? 'iou.error.reportsNotMarkedAsDoneDescription' : 'iou.error.reportsNotSubmittedDescription'),
                            prompt: formatReportNamesAsBulletList(blockedReportNames),
                            confirmText: translate('common.buttonConfirm'),
                            shouldShowCancelButton: false,
                            shouldEnablePromptScroll: true,
                        });

                        if (areAllSelectedReportsBlocked) {
                            return;
                        }
                    }

                    // Submitting only changes the report, so the rows keep serving the snapshot's pre-submit report
                    // context (which still offers Submit) until the snapshot is refetched, the same way approving and
                    // paying from Search already do.
                    refreshSearchAfterReportAction({
                        currentSearchQueryJSON,
                        currentSearchKey,
                        shouldCalculateTotals: shouldCalculateTotalsOnRefresh,
                        isOffline,
                        isLoading: !!currentSearchResults?.search?.isLoading,
                        shouldReturnTripRooms,
                    });
                    clearSelectedTransactions();
                };

                confirmSubmitViolationsThenProceed({
                    summary,
                    showConfirmModal,
                    translate,
                    dateFnsLocale,
                    convertToDisplayString,
                    shouldShowMarkAsDoneCopy: allReportsShouldMarkAsDone,
                    onProceed: runSubmit,
                });
            },
        };

        const rejectOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.ThumbsDown,
            text: translate('search.bulkActions.reject'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.REJECT,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_REJECT,
            shouldCloseModalOnSelect: true,
            onSelected: () => {
                if (isOffline) {
                    showOfflineModal();
                    return;
                }

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                if (dismissedRejectUseExplanation) {
                    Navigation.navigate(ROUTES.SEARCH_REJECT_REASON_RHP);
                } else {
                    showHoldOrRejectEducationalModal().finally(() => dismissRejectModalBasedOnAction(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT));
                }
            },
        };

        const deleteOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.Trashcan,
            text: translate('search.bulkActions.delete'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.DELETE,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DELETE,
            shouldCloseModalOnSelect: true,
            onSelected: handleDeleteSelectedTransactions,
        };

        const holdOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.Stopwatch,
            text: translate('search.bulkActions.hold'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.HOLD,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_HOLD,
            shouldCloseModalOnSelect: true,
            onSelected: () => {
                if (isOffline) {
                    showOfflineModal();
                    return;
                }

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                const shouldShowHoldEducationalModal = areAllTransactionsFromSubmitter || areAllTransactionsFromDMReports;
                const isDismissed = shouldShowHoldEducationalModal ? dismissedHoldUseExplanation : dismissedRejectUseExplanation;

                if (isDismissed) {
                    navigateToSearchRHP(ROUTES.TRANSACTION_HOLD_REASON_SEARCH, ROUTES.TRANSACTION_HOLD_REASON_RHP);
                } else if (shouldShowHoldEducationalModal) {
                    showHoldSubmitterEducationalModal({isDM: areAllTransactionsFromDMReports}).finally(dismissModalAndUpdateUseHold);
                } else {
                    showHoldOrRejectEducationalModal().finally(() => dismissRejectModalBasedOnAction(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD));
                }
            },
        };

        const unholdOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.Stopwatch,
            text: translate('search.bulkActions.unhold'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_UNHOLD,
            shouldCloseModalOnSelect: true,
            onSelected: () => {
                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                if (areAllMatchingItemsSelected) {
                    queueBulkExpenseAction(
                        CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD,
                        getAllMatchingExpenseActionQuery(queryJSON, excludedTransactions, currentSearchResults?.data, currentSearchKey),
                        getRowsCheckedInExcludedGroups(selectedTransactions, excludedTransactions),
                    );
                    clearSelectedTransactions();
                    return;
                }

                for (const transactionID of selectedTransactionsKeys) {
                    const childReportID = selectedTransactions[transactionID].reportAction?.childReportID;
                    if (!childReportID) {
                        Log.info('[BulkUnhold] Skipping transaction: report action has no childReportID', false, {transactionID});
                        continue;
                    }
                    const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];
                    const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] ?? selectedTransactions[transactionID].transaction;
                    unholdRequest({
                        transactionID,
                        reportID: childReportID,
                        transaction,
                        transactionReport: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`],
                        report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`],
                        policy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedTransactions[transactionID].policyID}`],
                        isOffline,
                        currentUserLogin: currentUserLogin ?? '',
                        currentUserAccountID: accountID,
                        transactionViolations,
                        isTrackIntentUser,
                        delegateAccountID,
                        rules,
                    });
                }
                clearSelectedTransactions();
            },
        };

        const isExpenseReportSearch = isExpenseReportType || searchResults?.search?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;

        const downloadPDFOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.Download,
            text: translate('common.downloadReport', {count: selectedReportIDs.length}),
            value: CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_PDF,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DOWNLOAD_PDF,
            shouldCloseModalOnSelect: true,
            onSelected: async () => {
                if (isOffline) {
                    showOfflineModal();
                    return;
                }
                // In "Select all" mode the matching reports aren't enumerated on the client (results are paged),
                // so send the search query to the backend and let it resolve the reports. The searchKey changes what
                // the backend query matches, so it must be sent exactly as search() does or the exported set differs from the viewed set.
                if (areAllMatchingItemsSelected) {
                    const allMatchingReportQuery = queryJSON ? getAllMatchingReportQuery(queryJSON, excludedTransactions) : undefined;
                    if (!allMatchingReportQuery) {
                        showDownloadErrorModal();
                        return;
                    }
                    const serializedQuery = serializeQueryJSONForBackend({...allMatchingReportQuery, searchKey: currentSearchKey});
                    exportReportsToPDF([], serializedQuery);

                    // Clear the selection now that the export has started. The ExportDownloadStatusManager shows the modal.
                    selectAllMatchingItems(false);
                    clearSelectedTransactions(undefined, true);
                    return;
                }
                if (selectedReportIDs.length === 1) {
                    const reportIDForPDF = selectedReportIDs.at(0);
                    if (!reportIDForPDF) {
                        return;
                    }
                    await exportReportToPDF({reportID: reportIDForPDF});
                    showReportPDFDownloadModal({reportID: reportIDForPDF});
                    selectAllMatchingItems(false);
                    clearSelectedTransactions(undefined, true);
                    return;
                }
                exportReportsToPDF(selectedReportIDs);

                // Clear the selection now that the export has started. The ExportDownloadStatusManager shows the modal.
                selectAllMatchingItems(false);
                clearSelectedTransactions(undefined, true);
            },
        };

        // The same rules as Change workspace on a single report, so exported or settled reports stay put.
        const transactionsByReportID = getTransactionsByReportID(searchResults?.data ?? {});
        const canChangeWorkspaceOfReport = (selectedReport: SelectedReports) =>
            canChangeWorkspaceOfSearchReport({
                report: getReportFromSearchSnapshot(selectedReport.reportID, searchResults?.data, allReports),
                liveReport: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.reportID}`],
                reportTransactions: selectedReport.reportID ? transactionsByReportID.get(selectedReport.reportID) : undefined,
                currentSearchResults: searchResults?.data,
                allReportActions,
                policies,
                currentUserLogin,
                personalDetails,
            });
        const changeWorkspaceOption: DropdownOption<SearchHeaderOptionValue> = {
            icon: expensifyIcons.Buildings,
            text: translate('iou.changeWorkspace'),
            value: CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_WORKSPACE,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_CHANGE_WORKSPACE,
            shouldCloseModalOnSelect: true,
            onSelected: () => Navigation.navigate(ROUTES.SEARCH_CHANGE_WORKSPACE_RHP),
        };

        if (areAllMatchingItemsSelected) {
            // Approve and Submit are report actions, and the backend skips the matching reports the user can't act on.
            const shouldShowApproveOptionForAllMatchingItems =
                !isOffline && isExpenseReportType && !doSelectedItemsBelongToSubmitPolicy && selectedReports.some((report) => report.canApprove);
            // A Submit plan report needs the submitter to pick an approver and Mark as done has its own label, so either hides Submit.
            const shouldShowSubmitOptionForAllMatchingItems =
                !isOffline && isExpenseReportType && !doSelectedItemsBelongToSubmitPolicy && noReportsShouldMarkAsDone && selectedReports.some((report) => report.canSubmit);

            // Offer an all-matching move only when no rows are excluded and unloaded matches are unreported.
            // The backend rejects the entire move if any matching expense is invalid
            const isAllMatchingSelectionMovable = isEmptyObject(excludedTransactions) && (!hasUnloadedMatchingExpenses || isUnreportedOnlyQuery);

            // Unapprove is a report action too, so show it when any loaded report qualifies and let the backend skip the rest.
            // The backend job needs a connection, so this option is hidden offline.
            const shouldShowUnapproveOptionForAllMatchingItems = !isOffline && isExpenseReportType && selectedReports.some(canUnapproveSelectedReport);

            const allMatchingOptions: Array<DropdownOption<SearchHeaderOptionValue>> = [];
            if (shouldShowApproveOptionForAllMatchingItems) {
                allMatchingOptions.push(approveButtonOption);
            }

            if (shouldShowUnapproveOptionForAllMatchingItems) {
                allMatchingOptions.push(unapproveButtonOption);
            }

            if (shouldShowSubmitOptionForAllMatchingItems) {
                allMatchingOptions.push(submitButtonOption);
            }
            if (shouldShowPayOption) {
                allMatchingOptions.push(payButtonOption);
            }
            // A deselected group that can't be turned into a filter, like a date group, can't be left out of the query.
            const canQueueExpenseAction = !isOffline && !!getAllMatchingExpenseActionQuery(queryJSON, excludedTransactions, currentSearchResults?.data, currentSearchKey);
            // The backend only rejects expenses on reports the user can reject, so one loaded item is enough to offer it.
            if (isExpenseType && canQueueExpenseAction && selectedTransactionsKeys.some((id) => selectedTransactions[id].canReject)) {
                allMatchingOptions.push(rejectOption);
            }
            // The backend only acts on the matching expenses the user can hold or unhold, so one loaded item is enough to offer it.
            if ((isExpenseType || isExpenseReportType) && canQueueExpenseAction && selectedTransactionsKeys.some((id) => selectedTransactions[id].canHold)) {
                allMatchingOptions.push(holdOption);
            }
            if ((isExpenseType || isExpenseReportType) && canQueueExpenseAction && selectedTransactionsKeys.some((id) => selectedTransactions[id].canUnhold)) {
                allMatchingOptions.push(unholdOption);
            }
            // The backend only moves the matching reports the user can move, so one movable loaded report is enough to offer it.
            if (!isOffline && isExpenseReportType && selectedReports.some(canChangeWorkspaceOfReport)) {
                allMatchingOptions.push(changeWorkspaceOption);
            }
            // The bulk delete can't stop at the search's limit, or include an expense checked again inside a deselected group.
            const canQueueDelete =
                (isExpenseType || isExpenseReportType) &&
                canQueueExpenseAction &&
                queryJSON?.limit === undefined &&
                isEmptyObject(getRowsCheckedInExcludedGroups(selectedTransactions, excludedTransactions));
            // The backend only deletes what the user can delete, so one deletable loaded item is enough to offer it.
            const shouldShowDeleteOptionForAllMatchingItems =
                canQueueDelete &&
                canDeleteAnyLoadedItem(selectedTransactions, selectedReports, queryJSON?.type, getTransactionsByReportID(currentSearchResults?.data ?? {}), {
                    currentSearchResults: currentSearchResults?.data,
                    currentUserAccountID: accountID,
                    rules,
                    personalDetails,
                    cardList,
                    allReportActions,
                });
            if (shouldShowDeleteOptionForAllMatchingItems) {
                allMatchingOptions.push(deleteOption);
            }
            allMatchingOptions.push(exportButtonOption);
            if (isExpenseReportSearch) {
                allMatchingOptions.push(downloadPDFOption);
            }
            if (canMoveExpenses && isAllMatchingSelectionMovable) {
                allMatchingOptions.push(moveExpensesOption);
            }

            return buildResult(allMatchingOptions);
        }

        if (allSelectedAreDeleted) {
            const deletedTransactionOptions: Array<DropdownOption<SearchHeaderOptionValue>> = [
                {
                    icon: expensifyIcons.RotateLeft,
                    text: translate('search.bulkActions.undelete'),
                    value: CONST.SEARCH.BULK_ACTION_TYPES.UNDELETE,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_UNDELETE,
                    shouldCloseModalOnSelect: true,
                    onSelected: () => {
                        const totalTransactionsInResults = Object.keys(currentSearchResults?.data ?? {}).filter((key) => key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION)).length;
                        undeleteTransactions(selectedTransactionsKeys.map((id) => selectedTransactions[id]?.transaction).filter((t) => t !== undefined));
                        clearSelectedTransactions(undefined, selectedTransactionsKeys.length >= totalTransactionsInResults);
                    },
                },
                exportButtonOption,
            ];

            if (isDuplicateOptionVisible) {
                deletedTransactionOptions.push({
                    text: translate('search.bulkActions.duplicateExpense', {count: selectedTransactionsKeys.length}),
                    icon: expensifyIcons.ExpenseCopy,
                    value: CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DUPLICATE_EXPENSE,
                    shouldCloseModalOnSelect: true,
                    onSelected: () => {
                        if (defaultExpensePolicy && shouldRestrictUserBillableActions(defaultExpensePolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(defaultExpensePolicy.id));
                            return;
                        }
                        invokeDuplicateHandler();
                    },
                });
            }

            return buildResult(deletedTransactionOptions);
        }

        // Edit multiple, Merge and Download receipts act only on loaded expenses, so they would leave out a group entry's unloaded ones, though not a cash back row's, since it holds none.
        const hasGroupEntrySelected = selectedTransactionsKeys.some((key) => {
            if (!isGroupEntry(key)) {
                return false;
            }
            const group = currentSearchResults?.data?.[key];
            return !group || !('isCashBack' in group) || !group.isCashBack;
        });
        const selectedTransactionsList = Object.values(selectedTransactions)
            .map((transaction) => transaction.transaction)
            .filter((transaction): transaction is Transaction => !!transaction);
        // Check the beta first, so users without it skip checking edit permissions for every selected expense on each selection change
        const canEditMultiple =
            !hasGroupEntrySelected &&
            isBetaEnabled(CONST.BETAS.BULK_EDIT) &&
            canEditMultipleTransactions(selectedTransactionsList, allReportActions, allReports, policies, rules, isExpenseReportSearch, searchResults?.data);

        if (canEditMultiple) {
            options.push({
                icon: expensifyIcons.Pencil,
                text: translate('search.bulkActions.editMultiple'),
                value: CONST.SEARCH.BULK_ACTION_TYPES.EDIT,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_EDIT_MULTIPLE,
                shouldCloseModalOnSelect: true,
                onSelected: () => {
                    const selectedTransactionIDs = Object.keys(selectedTransactions).filter((transactionID) => {
                        const selectedTransaction = selectedTransactions[transactionID];
                        return !!selectedTransaction?.transaction?.transactionID || !!allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
                    });
                    initBulkEditDraftTransaction(selectedTransactionIDs);
                    Navigation.navigate(ROUTES.SEARCH_EDIT_MULTIPLE_TRANSACTIONS_RHP);
                },
            });
        }

        const areSelectedTransactionsIncludedInReports = selectedTransactionsKeys.every((id) =>
            selectedTransactions[id].reportID ? selectedReportIDSet.has(selectedTransactions[id].reportID) : true,
        );
        const hasSubmitPolicyTransactions = areIncludedSubmitPolicyTransactions(selectedTransactions, selectedReports, policies);
        const shouldShowApproveOption =
            !isOffline &&
            !isAnyTransactionOnHold &&
            areSelectedTransactionsIncludedInReports &&
            !hasSubmitPolicyTransactions &&
            (selectedReports.length
                ? selectedReports.every((report) => report.canApprove)
                : selectedTransactionsKeys.every((id) => selectedTransactions[id].action === CONST.SEARCH.ACTION_TYPES.APPROVE));

        if (shouldShowApproveOption) {
            options.push(approveButtonOption);
        }

        // Unapprove only applies to whole reports, so every selected expense must belong to a selected report and every report must pass the More menu rule.
        // Each report is unapproved with its own queued request, so this stays available offline like the report's More menu.
        const shouldShowUnapproveOption = isExpenseReportType && areSelectedTransactionsIncludedInReports && selectedReports.length > 0 && selectedReports.every(canUnapproveSelectedReport);

        if (shouldShowUnapproveOption) {
            options.push(unapproveButtonOption);
        }

        const hasNoRejectedTransaction = selectedTransactionsKeys.every(
            (id) => !hasTransactionBeenRejected(allTransactionViolations?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS + id] ?? []),
        );

        const shouldShowRejectOption =
            queryJSON?.type !== CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT &&
            !isOffline &&
            selectedTransactionsKeys.length > 0 &&
            selectedTransactionsKeys.every((id) => selectedTransactions[id].canReject) &&
            hasNoRejectedTransaction;

        if (shouldShowRejectOption) {
            options.push(rejectOption);
        }

        if (queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT && !isAnyTransactionOnHold && areSelectedTransactionsIncludedInReports && selectedReports.length > 0) {
            const approverActionsByReport = selectedReports.map((selectedReport) => {
                const report = getReportFromSearchSnapshot(selectedReport.reportID, currentSearchResults?.data, allReports);
                const policy = getPolicyFromSearchSnapshot(selectedReport.policyID, currentSearchResults?.data, policies);
                const isDEWEnabled = hasDynamicExternalWorkflow(policy);
                // Read admin access from the live workspace, because the selection's canChangeApprover flag keeps the
                // settings from when the report was selected, such as Prevent self-approvals or the workflow type.
                const canAdminChangeApprover = canPolicyAdminChangeApprover(report, policy);
                const canReassignCurrentReport = canReassignAsApprover({
                    report,
                    currentUserAccountID: accountID,
                    areStrictPolicyRulesEnabled,
                });

                return {
                    canAdd: canAdminChangeApprover && !isDEWEnabled,
                    canBypass: canAdminChangeApprover && isAllowedToApproveExpenseReport(report, accountID, policy),
                    canReassign:
                        !isDEWEnabled &&
                        (canAdminChangeApprover || canReassignCurrentReport) &&
                        isExpenseReportUtil(report) &&
                        isProcessingReport(report) &&
                        !isMoneyRequestReportPendingDeletion(report) &&
                        !!policy?.approvalMode &&
                        policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                };
            });
            // The picker applies one action to the whole selection, so that action must be available on every report.
            const shouldShowChangeApproverOption =
                approverActionsByReport.every(({canAdd}) => canAdd) ||
                approverActionsByReport.every(({canBypass}) => canBypass) ||
                approverActionsByReport.every(({canReassign}) => canReassign);

            if (shouldShowChangeApproverOption) {
                options.push({
                    icon: expensifyIcons.Workflows,
                    text: translate('iou.changeApprover.title'),
                    value: CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_APPROVER,
                    sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_CHANGE_APPROVER,
                    shouldCloseModalOnSelect: true,
                    onSelected: () => navigateToSearchRHP(ROUTES.CHANGE_APPROVER_SEARCH_RHP),
                });
            }
        }

        // The same as Select all, the reports that can't move are skipped and listed in the status modal.
        if (!isOffline && isExpenseReportType && selectedReports.some(canChangeWorkspaceOfReport)) {
            options.push(changeWorkspaceOption);
        }

        const uniqueSelectedReportIDsFromTransactions = new Set(
            selectedTransactionsKeys.map((id) => selectedTransactions[id]?.reportID).filter((reportID): reportID is string => !!reportID),
        );
        const hasSingleSubmitPolicySelection = selectedReports.length === 1 || uniqueSelectedReportIDsFromTransactions.size === 1;

        const shouldShowSubmitOption =
            !isOffline &&
            (!doSelectedItemsBelongToSubmitPolicy || (doSelectedItemsBelongToSubmitPolicy && hasSingleSubmitPolicySelection)) &&
            areSelectedTransactionsIncludedInReports &&
            (selectedReports.length
                ? selectedReports.every((report) => report.canSubmit) &&
                  // Disable for mixed selections: all must be the same submit type
                  (isTrackIntentUser ? allReportsShouldMarkAsDone || noReportsShouldMarkAsDone : true)
                : selectedTransactionsKeys.every((id) => selectedTransactions[id].action === CONST.SEARCH.ACTION_TYPES.SUBMIT) &&
                  // Disable for mixed selections: all must be the same submit type
                  (isTrackIntentUser ? allReportsShouldMarkAsDone || noReportsShouldMarkAsDone : true));

        if (shouldShowSubmitOption) {
            options.push(submitButtonOption);
        }
        if (shouldShowPayOption) {
            options.push(payButtonOption);
        }

        const selectedMergeReports = areAllMatchingItemsSelected
            ? []
            : selectedReports
                  .map(({reportID}) => currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`])
                  .filter((report) => !!report?.reportID && report.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        if (
            selectedMergeReports.length === selectedReports.length &&
            queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT &&
            canMergeReports(
                selectedMergeReports,
                currentUserPersonalDetails.accountID,
                rules,
                getLoginByAccountID(selectedMergeReports.at(0)?.ownerAccountID, personalDetails),
                allReportNameValuePairs,
                policies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedMergeReports.at(0)?.policyID}`],
            )
        ) {
            options.push({
                icon: expensifyIcons.ArrowCollapse,
                text: translate('search.mergeReports.title'),
                value: CONST.SEARCH.BULK_ACTION_TYPES.MERGE_REPORTS,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_MERGE_REPORTS,
                shouldCloseModalOnSelect: true,
                onSelected: () => {
                    setSearchMergeReportIDs(selectedReportIDs).then(() => {
                        Navigation.navigate(ROUTES.MERGE_REPORTS_SEARCH_RHP.getRoute(Navigation.getActiveRoute()));
                    });
                },
            });
        }

        options.push(exportButtonOption);

        if (isExpenseReportSearch && selectedReportIDs.length > 0) {
            options.push(downloadPDFOption);
        }

        const selectedReportReceiptCount = Object.values(allTransactions ?? {}).filter(
            (transaction) => !!transaction && selectedReportIDSet.has(transaction.reportID) && hasReceiptTransactionUtils(transaction),
        ).length;
        if (isExpenseReportSearch && selectedReportIDs.length > 0 && selectedReportReceiptCount > 0) {
            options.push({
                icon: expensifyIcons.Download,
                text: translate('common.downloadReceipt', {count: selectedReportReceiptCount}),
                value: CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_RECEIPTS,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DOWNLOAD_RECEIPTS,
                shouldCloseModalOnSelect: true,
                onSelected: () => {
                    if (isOffline) {
                        showOfflineModal();
                        return;
                    }
                    exportReceiptsToZip({reportIDs: selectedReportIDs});

                    // Clear the selection now that the export has started. The ExportDownloadStatusManager shows the modal.
                    selectAllMatchingItems(false);
                    clearSelectedTransactions(undefined, true);
                },
            });
        }

        const isExpenseSearch = queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE || searchResults?.search?.type === CONST.SEARCH.DATA_TYPES.EXPENSE;
        // Only export transactions that have a downloadable receipt. Drop group_ keys (a group selected before its
        // children load is not a real transaction ID) and deleted transactions so ExportReceiptsToZip gets a clean set.
        const transactionIDs = selectedTransactionsKeys.filter((key) => {
            if (key.startsWith(CONST.SEARCH.GROUP_PREFIX)) {
                return false;
            }
            const selected = selectedTransactions[key];
            return hasReceiptTransactionUtils(selected?.transaction) && !isDeletedTransaction(selected ?? {});
        });
        if (isExpenseSearch && !hasGroupEntrySelected && transactionIDs.length > 0) {
            options.push({
                icon: expensifyIcons.Download,
                text: translate('common.downloadReceipt', {count: transactionIDs.length}),
                value: CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_RECEIPTS,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DOWNLOAD_RECEIPTS,
                shouldCloseModalOnSelect: true,
                onSelected: () => {
                    if (isOffline) {
                        showOfflineModal();
                        return;
                    }
                    exportReceiptsToZip({transactionIDs});

                    // Clear the selection now that the export has started. The ExportDownloadStatusManager shows the modal.
                    selectAllMatchingItems(false);
                    clearSelectedTransactions(undefined, true);
                },
            });
        }

        // A standalone bulk action (not nested under Export). "Select all matching" only loads the visible
        // rows, so we would export an incomplete set of settlements while the UI claims everything is selected;
        // the statement has no whole-query export path (unlike CSV/templates), so require an explicit selection.
        if (expensifyCardStatementSelection && !areAllMatchingItemsSelected) {
            options.push({
                icon: expensifyIcons.Document,
                text: translate('export.downloadStatementPDF'),
                value: CONST.SEARCH.BULK_ACTION_TYPES.DOWNLOAD_STATEMENT_PDF,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DOWNLOAD_STATEMENT_PDF,
                onSelected: exportExpensifyCardStatementPDF,
                shouldCloseModalOnSelect: true,
            });
        }

        const shouldShowHoldOption = !isOffline && selectedTransactionsKeys.every((id) => selectedTransactions[id].canHold);

        if (shouldShowHoldOption) {
            options.push(holdOption);
        }

        const shouldShowUnholdOption = selectedTransactionsKeys.every((id) => selectedTransactions[id].canUnhold);

        if (shouldShowUnholdOption) {
            options.push(unholdOption);
        }

        if (!hasGroupEntrySelected && selectedTransactionsKeys.length < 3 && searchResults?.search?.type !== CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT && searchResults?.data) {
            const {transactions: searchedTransactions, reports, policies: transactionPolicies} = getTransactionsAndReportsFromSearch(searchResults, selectedTransactionsKeys);

            if (isMergeActionForSelectedTransactions(searchedTransactions, reports, transactionPolicies, rules, personalDetails, accountID)) {
                const transactionID = searchedTransactions.at(0)?.transactionID;
                if (transactionID) {
                    options.push({
                        text: translate('common.merge'),
                        icon: expensifyIcons.ArrowCollapse,
                        value: CONST.SEARCH.BULK_ACTION_TYPES.MERGE,
                        sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_MERGE,
                        onSelected: () =>
                            setupMergeTransactionDataAndNavigate(transactionID, searchedTransactions, localeCompare, translate, getCurrencyDecimals, reports, false, true, undefined),
                    });
                }
            }
        }

        if (canMoveExpenses) {
            options.push(moveExpensesOption);
        }

        const firstTransactionKey = selectedTransactionsKeys.at(0);
        const firstTransactionMeta = firstTransactionKey ? selectedTransactions[firstTransactionKey] : undefined;
        const canShowDeleteAction = shouldShowDeleteOption(
            selectedTransactions,
            currentSearchResults?.data,
            accountID,
            rules,
            personalDetails,
            cardList,
            allReportActions,
            selectedReports,
            queryJSON?.type,
        );

        const isSplittable = !!firstTransactionMeta?.canSplit;
        const isAlreadySplit = !!firstTransactionMeta?.hasBeenSplit;

        const canSplitTransaction = selectedTransactionsKeys.length === 1 && !isAlreadySplit && isSplittable;
        const firstOriginalTransactionID = firstTransaction?.comment?.originalTransactionID;
        const firstOriginalTransaction =
            (firstOriginalTransactionID ? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${firstOriginalTransactionID}`] : undefined) ??
            (firstOriginalTransactionID ? transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${firstOriginalTransactionID}`] : undefined) ??
            (firstOriginalTransactionID ? allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${firstOriginalTransactionID}`] : undefined);
        const {isExpenseSplit: isFirstTransactionExpenseSplit, originalTransaction: firstSourceTransaction} = getOriginalTransactionWithSplitInfo(firstTransaction, firstOriginalTransaction);
        const isFirstTransactionPerDiemSplit = selectedTransactionsKeys.length === 1 && isFirstTransactionExpenseSplit && isPerDiemRequest(firstSourceTransaction);

        if (canSplitTransaction) {
            options.push({
                text: translate('iou.split'),
                icon: expensifyIcons.ArrowSplit,
                value: CONST.SEARCH.BULK_ACTION_TYPES.SPLIT,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_SPLIT,
                onSelected: () => {
                    initSplitExpense(
                        firstTransaction,
                        firstTransactionReport,
                        splitEffectivePolicy,
                        selfDMReportID,
                        restrictedActionPolicyID,
                        personalPolicy?.outputCurrency,
                        getCurrencyDecimals,
                        getCurrencySymbol,
                    );
                },
            });
        }

        if (isDuplicateOptionVisible) {
            const exceedsBulkDuplicateLimit = selectedTransactionsKeys.length > CONST.SEARCH.BULK_DUPLICATE_LIMIT;
            options.push({
                text: translate('search.bulkActions.duplicateExpense', {count: selectedTransactionsKeys.length}),
                icon: expensifyIcons.ExpenseCopy,
                value: CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DUPLICATE_EXPENSE,
                shouldCloseModalOnSelect: true,
                onSelected: () => {
                    if (defaultExpensePolicy && shouldRestrictUserBillableActions(defaultExpensePolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(defaultExpensePolicy.id));
                        return;
                    }
                    if (exceedsBulkDuplicateLimit) {
                        showConfirmModal({
                            title: translate('common.duplicateExpense'),
                            prompt: translate('iou.bulkDuplicateLimit'),
                            confirmText: translate('common.buttonConfirm'),
                            shouldShowCancelButton: false,
                        });
                        return;
                    }
                    invokeDuplicateHandler();
                },
            });
        }

        if (isDuplicateReportOptionVisible) {
            options.push({
                text: translate('search.bulkActions.duplicateReport', {count: selectedReports.length}),
                icon: expensifyIcons.ReportCopy,
                value: CONST.SEARCH.BULK_ACTION_TYPES.DUPLICATE_REPORT,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_DUPLICATE_REPORT,
                shouldCloseModalOnSelect: true,
                onSelected: invokeDuplicateReportHandler,
            });
        }
        if (canShowDeleteAction && !isFirstTransactionPerDiemSplit) {
            options.push(deleteOption);
        }

        if (options.length === 0) {
            const emptyOptionStyle = {
                interactive: false,
                iconFill: theme.icon,
                iconHeight: variables.iconSizeLarge,
                iconWidth: variables.iconSizeLarge,
                numberOfLinesTitle: 2,
                titleStyle: {...styles.colorMuted, ...styles.fontWeightNormal, ...styles.textWrap},
            };

            options.push({
                icon: expensifyIcons.Exclamation,
                text: translate('search.bulkActions.noOptionsAvailable'),
                value: undefined,
                sentryLabel: CONST.SENTRY_LABEL.SEARCH.BULK_ACTIONS_NO_OPTIONS_AVAILABLE,
                ...emptyOptionStyle,
            });
        }

        return buildResult(options);
    }, [
        selectedTransactionsKeys,
        areStrictPolicyRulesEnabled,
        showOfflineModal,
        showDownloadErrorModal,
        cardList,
        hash,
        selectedTransactions,
        excludedTransactions,
        queryJSON,
        expensifyIcons,
        translate,
        dateFnsLocale,
        convertToDisplayString,
        areAllMatchingItemsSelected,
        isExpenseType,
        isOffline,
        selectedReports,
        payableSelectedReports.length,
        lastPaymentMethods,
        selectedReportIDs,
        personalPolicyID,
        searchResults,
        currentSearchResults?.data,
        selectedTransactionReportIDs,
        selectedPolicyIDs,
        policies,
        allReportActions,
        integrationsExportTemplates,
        csvExportLayouts,
        allReports,
        accountID,
        email,
        currentUserLogin,
        bankAccountList,
        styles.integrationIcon,
        showConfirmModal,
        clearSelectedTransactions,
        handleBasicExport,
        handleExportCurrentView,
        beginExportWithTemplate,
        handleApproveWithDEWCheck,
        canUnapproveSelectedReport,
        unapproveSelectedReports,
        allTransactionViolations,
        isDelegateAccessRestricted,
        dismissedRejectUseExplanation,
        showDelegateNoAccessModal,
        bulkPayButtonOptions,
        onBulkPaySelected,
        areAllTransactionsFromSubmitter,
        areAllTransactionsFromDMReports,
        dismissedHoldUseExplanation,
        showHoldOrRejectEducationalModal,
        showHoldSubmitterEducationalModal,
        dismissRejectModalBasedOnAction,
        dismissModalAndUpdateUseHold,
        localeCompare,
        firstTransaction,
        isDuplicateOptionVisible,
        invokeDuplicateHandler,
        isDuplicateReportOptionVisible,
        invokeDuplicateReportHandler,
        isExpenseReportType,
        handleDeleteSelectedTransactions,
        undeleteTransactions,
        theme.icon,
        styles.colorMuted,
        styles.fontWeightNormal,
        userBillingGracePeriodEnds,
        ownerBillingGracePeriodEnd,
        currentSearchKey,
        isTrackIntentUser,
        getCurrencyDecimals,
        getCurrencySymbol,
        amountOwed,
        allTransactions,
        transactions,
        isBetaEnabled,
        defaultExpensePolicy,
        expensifyCardStatementSelection,
        exportExpensifyCardStatementPDF,
        exportExpensifyCardSettlementsCSV,
        personalDetails,
        selfDMReportID,
        splitEffectivePolicy,
        personalPolicy?.outputCurrency,
        restrictedActionPolicyID,
        doSelectedItemsBelongToSubmitPolicy,
        doAllSelectedItemsBelongToCADPolicies,
        hasCardEnabledAdminPolicy,
        openSearchReportSubmitToPopover,
        firstTransactionReport,
        styles.textWrap,
        selectAllMatchingItems,
        allReportsShouldMarkAsDone,
        noReportsShouldMarkAsDone,
        currentUserPersonalDetails.accountID,
        delegateAccountID,
        hasUnloadedMatchingExpenses,
        isUnreportedOnlyQuery,
        currentSearchQueryJSON,
        shouldReturnTripRooms,
        currentSearchResults?.search?.isLoading,
        shouldCalculateTotalsOnRefresh,
        rules,
        allReportNameValuePairs,
        showReportPDFDownloadModal,
        getPersonalDetailsByLogin,
        canMoveSelectedTransactions,
    ]);

    // When the dropdown surfaces the export options directly there is no "Export" row above them, so on its own the
    // list gives no clue what the options refer to. Put "Export" back as a plain header. It reads the same as the
    // label the back button normally carries, minus the caret, since there is no menu to go back to.
    const isShowingExportOptionsDirectly =
        dropdownButtonsOptions.length > 0 && dropdownButtonsOptions.every((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EXPORT && !option.subMenuItems);
    const bulkActionsMenuHeaderText = isShowingExportOptionsDirectly ? translate('common.export') : undefined;

    return {
        headerButtonsOptions,
        dropdownButtonsOptions,
        bulkActionsMenuHeaderText,
        selectedPolicyIDs,
        selectedTransactionReportIDs,
        selectedReportIDs,
        businessBankAccountOptions,
        isBankPayBlockedForSelection,
        confirmPayment: stableOnBulkPaySelected,
        showOfflineModal,
        isDuplicateOptionVisible,
        setDuplicateHandler,
        isDuplicateReportOptionVisible,
        setDuplicateReportHandler,
        allTransactions: allTransactionsForDuplicate,
        allReports,
        searchData: currentSearchResults?.data,
    };
}

export default useSearchBulkActions;
export {getTemplateGroupExportQuery, shouldShowBulkDuplicateOption};
export type {SearchHeaderOptionValue};
