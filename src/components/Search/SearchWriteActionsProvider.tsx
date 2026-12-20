import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSelfDMReport from '@hooks/useSelfDMReport';
import useShiftRangeSelection from '@hooks/useShiftRangeSelection';

import {turnOffMobileSelectionMode, turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {canRejectReportAction} from '@libs/ReportUtils';
import {isReportEntry} from '@libs/SearchKeyUtils';
import {
    isGroupedItemArray,
    isGroupEntry,
    isReportActionListItemType,
    isTaskListItemType,
    isTransactionEntry,
    isTransactionGroupListItemType,
    isTransactionListItemType,
    isTripListItemType,
} from '@libs/SearchUIUtils';
import type {SearchGroupKey} from '@libs/SearchUIUtils';
import type {ShiftRangeBatch} from '@libs/shiftRangeSelection';
import {isTransactionPendingDelete} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, SearchResults, Transaction} from '@src/types/onyx';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import {getEmptyObject, isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {deepEqual} from 'fast-equals';
import React, {useEffect, useLayoutEffect, useRef} from 'react';

import type {SearchListItem, TransactionGroupListItemType, TransactionListItemType} from './SearchList/ListItem/types';
import type {DepartedExclusion, SharedGroupKeysLookup} from './selectionBuilders';
import type {OtherGroupCheck, SearchData, SearchRowSelectionActionsValue, SelectedTransactionInfo, SelectedTransactions} from './types';

import useOpenGroupsRegistry from './hooks/useOpenGroupsRegistry';
import {useSearchSelectionActions, useSearchSelectionContext, useSelectionClearGeneration} from './SearchContext';
import {SearchRowSelectionActionsContext, SearchShiftRangeGroupsContext} from './SearchContextDefinitions';
import {useSyncSelectedReports} from './SearchSelectionProvider';
import {
    applyShiftRangeBatchToSelection,
    buildShiftRangeSource,
    getClaimedGroupCountField,
    getClaimedGroupKeys,
    getCoveredGroupCount,
    getExclusionWithoutDeparture,
    releaseDepartedExclusions,
    getGroupByCount,
    getGroupClaimCount,
    getGroupClaims,
    getGroupKeysWithUncheckedRows,
    getLowerCount,
    getNextDepartureOrder,
    getOtherGroupChecksExcept,
    getOtherGroupChecksField,
    getSearchGroupCountByKey,
    getSharedGroupKeysLookup,
    getSelectableRows,
    getSelectedRowKeysByGroupKey,
    getUncheckedRowsOfGroupEntries,
    hasUnloadedGroupRows,
    isGroupSelected,
    isRowChecked,
    isRowToggledWithinGroupClaim,
    mapEmptyReportToSelectedEntry,
    mapTransactionItemToSelectedEntry,
    moveGroupClaimToGroupEntry,
    prepareTransactionsList,
    deselectSharedGroup,
    addGroupCheckToHeldRows,
    resolveGroupCount,
    spellOutGroupSelection,
    releaseGroupChecks,
    recheckRowInGroupEntries,
    recheckRowsOfCheckedGroup,
    uncheckRowInGroupEntries,
    stampGroupCoverageFlags,
} from './selectionBuilders';

type SearchWriteActionsProviderProps = {
    /** The currently displayed (filtered, grouped) rows. Screen-derived; the provider cannot recompute it. */
    filteredData: SearchData;

    /** In on-screen order, which `filteredData` is not. The grouped view additionally drops rows being deleted while online, which `isDisabledItem` keeps out of a range anyway */
    renderedData: SearchListItem[];

    /** Keeps "select all matching" in lock-step: select-all unchecks once the selection no longer covers every item. */
    totalSelectableItemsCount: number;

    /** The raw search snapshot, read for denormalized transaction/report lookups. */
    searchResults: SearchResults | undefined;

    /** Everything scoped to one search is keyed on it */
    searchHash: number;

    /** The live TRANSACTION collection, subscribed by `<Search>` and passed down. */
    transactions: OnyxCollection<Transaction>;

    isMobileSelectionModeEnabled: boolean;
    type: SearchDataTypes;

    /** Grouped meaning either a group-by view or the expense-report view. */
    areItemsGrouped: boolean;

    /** Drives report-level selection propagation. */
    isExpenseReportType: boolean;

    /** Whether one expense can sit in several groups, as with violations, so a row in a second group has not left the first */
    doGroupsShareExpenses: boolean;

    /** Whether the current search produced no results. */
    isSearchResultsEmpty: boolean;

    /** The list subtree whose rows and header consume the write actions. */
    children: React.ReactNode;
};

type ReconcileSelectionParams = {
    /** Whether the search screen is currently focused */
    isFocused: boolean;

    /** The search data type (expense, chat, etc.) */
    type: SearchDataTypes;

    /** Whether rows are grouped (a group-by view or the expense-report view) */
    areItemsGrouped: boolean;

    /** Whether this is the expense-report view */
    isExpenseReportType: boolean;

    /** Set where one expense can sit in several groups, telling which groups a row sits in, so a row in a second group has not left the first */
    getSharedGroupKeys: SharedGroupKeysLookup | undefined;

    /** The currently displayed (filtered, grouped) rows */
    filteredData: SearchData;

    /** Raw search snapshot data, used for denormalized transaction/report lookups */
    searchResultsData: SearchResults['data'] | undefined;

    /** The live TRANSACTION Onyx collection */
    transactions: OnyxCollection<Transaction>;

    /** Login (email or phone) of the current user */
    currentUserLogin: string;

    currentUserAccountID: number;

    /** The current user's self-DM report, used as the parent for unreported (track) expenses */
    selfDMReport: OnyxEntry<Report>;

    /** Whether the current snapshot is settled and can safely refresh/prune exclusions */
    shouldReconcileExcludedTransactions: boolean;
};

/** The keys of every row the groups have loaded, which places a row by the group it sits in rather than the group its entry still names. */
function getLoadedGroupRowKeys(data: SearchData): Set<string> {
    return new Set(isGroupedItemArray(data) ? data.flatMap((group) => group.transactions.map((transaction) => transaction.keyForList)) : []);
}

/** The keys of the rows the groups' own searches returned that the list now hides, which have left their group, as an expense submitted under a drafts filter has. */
function getHiddenGroupRowKeys(data: SearchData): Set<string> {
    return new Set(isGroupedItemArray(data) ? data.flatMap((group) => group.hiddenTransactionIDs ?? []) : []);
}

/** A group-by count above the one the header was checked at means an expense joined, which the group's rows can't show once creating one marks its own search complete. */
function hasGroupGrownSinceCheck(claimedGroupCount: number | undefined, groupByCount: number | undefined): boolean {
    return claimedGroupCount !== undefined && (groupByCount ?? 0) > claimedGroupCount;
}

/** The group's own entry for a header check that rows were unchecked from, with the group's current figures and a count that follows the group-by count down. */
function buildGroupEntryForStandingCheck(group: TransactionGroupListItemType, claimedGroupCount: number | undefined, groupByCount: number | undefined): SelectedTransactionInfo {
    return {...mapEmptyReportToSelectedEntry(group)[1], ...getClaimedGroupCountField(getLowerCount(claimedGroupCount, groupByCount))};
}

type GroupClaimChange = {
    /** Groups whose header check now covers the row, with the count each was checked at */
    added: Map<string, number | undefined>;

    /** Groups whose header check no longer does */
    removed: Set<string>;
};

/**
 * The transaction behind a row, the one it was split from, and its parent report, which every selection entry is built from.
 * Live Onyx comes first, since the hold and split flags read the optimistic row and the snapshot only refreshes when the search returns.
 */
function resolveTransactionRefs(item: TransactionListItemType, transactions: OnyxCollection<Transaction>, searchResultsData: SearchResults['data'] | undefined) {
    const readTransaction = (transactionID: string | undefined): OnyxEntry<Transaction> => {
        if (!transactionID) {
            return undefined;
        }
        const key = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`;
        return isTransactionEntry(key) ? (transactions?.[key] ?? searchResultsData?.[key]) : undefined;
    };
    const itemTransaction = readTransaction(item.transactionID);
    const parentReportKey = `${ONYXKEYS.COLLECTION.REPORT}${item.report?.parentReportID}`;
    return {
        itemTransaction,
        originalItemTransaction: readTransaction(itemTransaction?.comment?.originalTransactionID),
        parentReport: item.report?.parentReportID && isReportEntry(parentReportKey) ? searchResultsData?.[parentReportKey] : undefined,
    };
}

/**
 * Rebuilds `selectedTransactions` whenever the underlying data changes (e.g. an Onyx push adds rows to a
 * selected report) so the selection stays in sync with what is on screen, then atomically commits it via
 * `applySelection`. Ported verbatim from the former `<Search>` refresh-selection effect: it reads
 * `selectedTransactions` from closure (not deps) on purpose so it only re-runs on data/focus/select-all
 * changes, and keeps the deep-equality bail-out that prevents the #89588 infinite-update loop.
 */
function useReconcileSelectionWithData({
    isFocused,
    type,
    areItemsGrouped,
    isExpenseReportType,
    getSharedGroupKeys,
    filteredData,
    searchResultsData,
    transactions,
    currentUserLogin,
    currentUserAccountID,
    selfDMReport,
    shouldReconcileExcludedTransactions,
}: ReconcileSelectionParams) {
    const {selectedTransactions, excludedTransactions = getEmptyObject<SelectedTransactions>(), areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {applySelection} = useSearchSelectionActions();
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    useEffect(() => {
        const shouldReconcileMovedExcludedTransaction =
            isExpenseReportType &&
            areAllMatchingItemsSelected &&
            shouldReconcileExcludedTransactions &&
            filteredData.some((item) => {
                if (!('transactions' in item) || !item.keyForList) {
                    return false;
                }
                return item.transactions.some((transaction) => {
                    const listKey = transaction.keyForList ?? transaction.transactionID;
                    const exclusion = excludedTransactions[listKey] ?? excludedTransactions[transaction.transactionID];
                    return !!exclusion?.reportID && exclusion.reportID !== item.keyForList;
                });
            });
        if (!isFocused && shouldReconcileMovedExcludedTransaction === false) {
            return;
        }

        if (type === CONST.SEARCH.DATA_TYPES.CHAT) {
            return;
        }
        const newTransactionList: SelectedTransactions = {};
        const inferredExcludedTransactions: SelectedTransactions = {};
        const liveSelectionEntries = new Map<string, SelectedTransactionInfo>();
        // Rows excluded from a header check without Select all, refreshed from the rows as listed, and the ones listed under another group by now
        const refreshedGroupClaimExclusions: SelectedTransactions = {};
        const movedGroupClaimExclusionKeys = new Set<string>();
        const presentGroupKeys = new Set<string>();
        // The group entries queued to hold a header check that rows were unchecked from, written once every row is placed
        const groupEntriesForStandingChecks = new Map<SearchGroupKey, SelectedTransactionInfo>();
        // Neither pass that keeps rows the list does not show keeps one that left its group.
        const hiddenRowKeys = getHiddenGroupRowKeys(filteredData);
        const nonEmptyReportKeys = new Set<string>();
        const excludedReportKeys = new Set(
            isExpenseReportType
                ? Object.values(excludedTransactions)
                      .map((transaction) => transaction.reportID)
                      .filter((reportID): reportID is string => !!reportID)
                : [],
        );
        if (areItemsGrouped) {
            // A group's claim is read over the whole selection rather than its loaded rows, since a refresh can bring back rows the claimed ones are not among.
            const groupClaims = getGroupClaims(selectedTransactions);
            // Without Select all, a row is excluded only from a header check, so these are the groups whose check has rows unchecked from it that its count still holds
            const groupKeysWithUncheckedRows = areAllMatchingItemsSelected ? new Set<string>() : getGroupKeysWithUncheckedRows(excludedTransactions);
            const selectedRowKeysByGroupKey = getSelectedRowKeysByGroupKey(selectedTransactions);
            // Read before any group is processed, so a row that moved to a group further down is not kept in, and counted for, the group it left.
            const loadedRowKeys = getLoadedGroupRowKeys(filteredData);
            const groupsByKey = new Map(isGroupedItemArray(filteredData) ? filteredData.map((group) => [group.keyForList, group]) : []);
            // Where groups share expenses, a checked group holds an expense through the expense's violations even while the expense loads only under another group
            // An expense unchecked out of a group checked while collapsed isn't held by it.
            const getHoldingGroupKey = (transactionItem: TransactionListItemType, listingGroupKey: string | undefined) =>
                getSharedGroupKeys?.(transactionItem).find(
                    (groupKey) =>
                        groupKey !== listingGroupKey &&
                        !selectedTransactions[groupKey]?.uncheckedRows?.[transactionItem.keyForList] &&
                        (!!selectedTransactions[groupKey]?.isSelected || groupClaims.has(groupKey)),
                );
            // Claims that groups sharing a row add or end on it, applied once every group has been read, since the group the row is stored under can come later.
            const groupClaimChangesByRowKey = new Map<string, GroupClaimChange>();
            // Groups whose header selection ended in this refresh. A shared row can still name one of them while it is off that group's page, so the claim is ended on every row.
            const endedGroupKeys = new Set<string>();
            // The expenses unchecked out of groups checked while collapsed, rebuilt from the rows that loaded, since the groups' refreshed figures take in any edit to them
            const uncheckedRowKeys = new Set(Object.keys(getUncheckedRowsOfGroupEntries(selectedTransactions)));
            const refreshedUncheckedRows = new Map<string, SelectedTransactionInfo>();
            // The groups each loaded expense unchecked out of a group still sits in. One that lost the violation putting it in a group has left it, so that group's
            // check no longer leaves it out: kept listed, it would be taken off a count and total that no longer include it, and could uncheck the whole group.
            const loadedUncheckedRowGroupKeys = new Map<string, string[]>();
            for (const transactionGroup of uncheckedRowKeys.size > 0 && getSharedGroupKeys ? filteredData : []) {
                for (const transactionItem of 'transactions' in transactionGroup ? transactionGroup.transactions : []) {
                    const listKey = transactionItem.keyForList ?? transactionItem.transactionID;
                    if (uncheckedRowKeys.has(listKey)) {
                        loadedUncheckedRowGroupKeys.set(listKey, getSharedGroupKeys?.(transactionItem) ?? []);
                    }
                }
            }
            const getUncheckedRowsStillInGroup = (groupKey: string) => {
                const uncheckedRows = selectedTransactions[groupKey]?.uncheckedRows;
                const rowsStillInGroup = Object.entries(uncheckedRows ?? {}).filter(
                    ([rowKey]) => loadedUncheckedRowGroupKeys.get(rowKey)?.some((rowGroupKey) => rowGroupKey === groupKey) ?? true,
                );
                return rowsStillInGroup.length > 0 ? Object.fromEntries(rowsStillInGroup) : undefined;
            };
            const buildBaseEntry = (transactionItem: TransactionListItemType) => {
                const {itemTransaction, originalItemTransaction, parentReport: itemParentReport} = resolveTransactionRefs(transactionItem, transactions, searchResultsData);
                return mapTransactionItemToSelectedEntry({
                    item: transactionItem,
                    itemTransaction,
                    originalItemTransaction,
                    currentUserLogin,
                    currentUserAccountID,
                    selfDMReport,
                    allowNegativeAmount: true,
                    parentReport: itemParentReport,
                    rules,
                })[1];
            };
            for (const transactionGroup of filteredData) {
                if (!Object.hasOwn(transactionGroup, 'transactions') || !('transactions' in transactionGroup)) {
                    continue;
                }

                const reportKey = transactionGroup.keyForList;
                // Only a group with no rows goes in here, since a group that has rows keeps the selected ones a refresh left out itself while it still has rows to load.
                if (reportKey && !isExpenseReportType && transactionGroup.transactions.length === 0 && transactionGroup.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                    presentGroupKeys.add(reportKey);
                }
                if (shouldReconcileExcludedTransactions && reportKey && transactionGroup.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                    const [, groupSelection] = mapEmptyReportToSelectedEntry(transactionGroup);
                    liveSelectionEntries.set(reportKey, groupSelection);
                }

                if (transactionGroup.transactions.length === 0) {
                    if (transactionGroup.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                        continue;
                    }
                    const isEmptyReportExcluded = !!reportKey && isExpenseReportType && (Object.hasOwn(excludedTransactions, reportKey) || excludedReportKeys.has(reportKey));
                    const groupByCount = reportKey ? getGroupByCount(transactionGroup, searchResultsData, reportKey) : undefined;
                    const isCheckWithUncheckedRows = !!reportKey && !isExpenseReportType && isGroupEntry(reportKey) && groupKeysWithUncheckedRows.has(reportKey);
                    // The group's own entry is read at its own count, since rows that still claim the group can carry an older one
                    const hasGroupEntryCheckEnded = isCheckWithUncheckedRows && hasGroupGrownSinceCheck(selectedTransactions[reportKey]?.claimedGroupCount, groupByCount);
                    if (isEmptyReportExcluded) {
                        inferredExcludedTransactions[reportKey] = liveSelectionEntries.get(reportKey) ?? mapEmptyReportToSelectedEntry(transactionGroup)[1];
                    } else if (
                        reportKey &&
                        !Object.hasOwn(excludedTransactions, reportKey) &&
                        (reportKey in selectedTransactions || areAllMatchingItemsSelected) &&
                        // A check that rows were unchecked from ends once an expense joins the group, as it does while the group lists rows
                        !hasGroupEntryCheckEnded
                    ) {
                        const emptyReportSelection = liveSelectionEntries.get(reportKey) ?? mapEmptyReportToSelectedEntry(transactionGroup)[1];
                        const uncheckedRows = getUncheckedRowsStillInGroup(reportKey);
                        newTransactionList[reportKey] = {
                            ...emptyReportSelection,
                            isSelected: areAllMatchingItemsSelected || selectedTransactions[reportKey]?.isSelected,
                            ...(isExpenseReportType
                                ? {}
                                : {
                                      claimedGroupCount: getLowerCount(selectedTransactions[reportKey]?.claimedGroupCount, groupByCount),
                                      // The entry is rebuilt from the group's figures, which would drop the expenses unchecked out of it, so counts, totals and exports would take them in again
                                      ...(uncheckedRows ? {uncheckedRows} : {}),
                                  }),
                        };
                    } else if (reportKey && isCheckWithUncheckedRows && groupClaims.has(reportKey)) {
                        // The checked rows a group no longer lists can have all left it, so the rest of a check that rows were unchecked from still stands unless an expense joined since
                        const claimedGroupCount = groupClaims.get(reportKey)?.claimedGroupCount;
                        if (!hasGroupGrownSinceCheck(claimedGroupCount, groupByCount) && hasUnloadedGroupRows(resolveGroupCount(transactionGroup, searchResultsData, reportKey), [])) {
                            groupEntriesForStandingChecks.set(reportKey, buildGroupEntryForStandingCheck(transactionGroup, claimedGroupCount, groupByCount));
                        }
                    }
                    continue;
                }

                if (isExpenseReportType && reportKey) {
                    nonEmptyReportKeys.add(reportKey);
                }

                // For expense reports: when ANY transaction is selected, we want ALL transactions in the report selected.
                // This ensures report-level selection persists when new transactions are added.
                // Also check if the report itself was selected (when it was empty) by checking the reportID key
                const wasReportSelected = !!(reportKey && reportKey in selectedTransactions);
                const hasIndividualSelectedInGroup = transactionGroup.transactions.some(
                    (transaction) => (!!transaction.keyForList && transaction.keyForList in selectedTransactions) || transaction.transactionID in selectedTransactions,
                );
                const getRowSelection = (transaction: TransactionListItemType) =>
                    (transaction.keyForList ? selectedTransactions[transaction.keyForList] : undefined) ?? selectedTransactions[transaction.transactionID];
                const groupClaim = !isExpenseReportType && reportKey && isGroupEntry(reportKey) ? groupClaims.get(reportKey) : undefined;
                // Without Select all, a row is excluded only from the header check of the group it was unchecked in, so a row listed under another group has left it
                const getRowExclusion = (transaction: TransactionListItemType) => {
                    const exclusion = excludedTransactions[transaction.keyForList ?? transaction.transactionID] ?? excludedTransactions[transaction.transactionID];
                    return areAllMatchingItemsSelected || exclusion?.groupKey === reportKey ? exclusion : undefined;
                };
                // A row the count dropped that its group lists again never left it, so it is still unchecked there
                const hasUncheckedRows =
                    !!reportKey &&
                    (groupKeysWithUncheckedRows.has(reportKey) ||
                        transactionGroup.transactions.some((transaction) => !isTransactionPendingDelete(transaction) && !!getRowExclusion(transaction)?.isDroppedFromGroupCount));
                // The group's own entry also holds a header check once every row it checked was unchecked, and then follows the same rules as a check its rows hold
                const isClaimHeldByGroupEntry = wasReportSelected && !isExpenseReportType && hasUncheckedRows;
                const isWritingOutCollapsedCheck = wasReportSelected && !isClaimHeldByGroupEntry;
                const hasHeaderCheck = !!groupClaim || isClaimHeldByGroupEntry;
                const groupCount = reportKey ? resolveGroupCount(transactionGroup, searchResultsData, reportKey) : undefined;
                const loadedSelectableCount = transactionGroup.transactions.filter((transaction) => !isTransactionPendingDelete(transaction)).length;
                const hasUnloadedRows = hasUnloadedGroupRows(groupCount, transactionGroup.transactions);
                // Once every row has loaded, the rows can all be named, so the header check gives way to the rows it checked and the unchecked ones need no exclusion
                const isClaimSettledByLoadedRows = hasHeaderCheck && !hasUnloadedRows && hasUncheckedRows;
                // Once a claim covers every row, a later row is one it does not hold, which stays unchecked and ends the claim.
                const hasClaimCoveredGroup = !!groupClaim?.isEntireGroupSelected;
                // Kept rows can be stale, so a partly loaded group keeps its coverage from the count it was covered at, not from its rows.
                const priorCoveredGroupCount = reportKey ? getCoveredGroupCount(selectedTransactions, selectedRowKeysByGroupKey.get(reportKey) ?? []) : undefined;
                // A row the user unchecked is excluded, so it is never mistaken for an expense that joined the group
                const hasUnselectedRow = () =>
                    transactionGroup.transactions.some((transaction) => !isTransactionPendingDelete(transaction) && !getRowSelection(transaction) && !getRowExclusion(transaction));
                const groupByCount = reportKey ? getGroupByCount(transactionGroup, searchResultsData, reportKey) : undefined;
                // A group checked while collapsed keeps its count on its own entry, which a refresh lowers while the rows' claims keep the count they were made at
                const claimedGroupCount = getLowerCount(groupClaim?.claimedGroupCount, reportKey ? selectedTransactions[reportKey]?.claimedGroupCount : undefined);
                const hasGroupGrownSinceClaim = hasGroupGrownSinceCheck(claimedGroupCount, groupByCount);
                // Rows still loading only arrive through Show more, which reads past the first page, so an unselected row from a read of the first page joined the group.
                // A group checked while collapsed is being written out from its own entry, whose first page is rows the check already stands for.
                const hasRowJoinedOnFirstPage = hasHeaderCheck && !isWritingOutCollapsedCheck && !transactionGroup.transactionsOffset && hasUnselectedRow();
                const hasExpenseJoinedSinceClaim = hasGroupGrownSinceClaim || hasRowJoinedOnFirstPage;
                const isClaimEnding = hasExpenseJoinedSinceClaim || (hasClaimCoveredGroup && hasUnselectedRow()) || isClaimSettledByLoadedRows;
                if (!!getSharedGroupKeys && isClaimEnding && !!groupClaim && reportKey) {
                    endedGroupKeys.add(reportKey);
                }
                // The expenses unchecked out of a group checked while collapsed. Its entry still stands for its other rows that haven't loaded, so it stays
                // while some haven't, and its loaded rows read their check from it. Once every row has loaded, the group is written out without them,
                // as rows checked one by one, which is how a loaded group reads once one of its rows is unchecked.
                const uncheckedRowsOfGroup = !isExpenseReportType && wasReportSelected && reportKey ? getUncheckedRowsStillInGroup(reportKey) : undefined;
                const isKeepingUncheckedGroupEntry = !!uncheckedRowsOfGroup && hasUnloadedRows;
                // A group checked through its header stands for every row in it, loaded or not, so the rows it is written out into and the rows that load later keep that claim.
                const isWritingOutGroupSelection =
                    !isExpenseReportType && !isKeepingUncheckedGroupEntry && (isWritingOutCollapsedCheck || (hasHeaderCheck && !hasClaimCoveredGroup && !hasExpenseJoinedSinceClaim));
                // Its header check ends there, so a row another group listed earlier, which still claims it, can't bring back the whole group with the unchecked expenses
                if (!!uncheckedRowsOfGroup && isWritingOutGroupSelection && reportKey) {
                    endedGroupKeys.add(reportKey);
                }
                const propagateSelectionToAllRows = isExpenseReportType && (wasReportSelected || hasIndividualSelectedInGroup);
                const isParentGroupExcluded =
                    !!reportKey &&
                    ((type === CONST.SEARCH.DATA_TYPES.EXPENSE && Object.hasOwn(excludedTransactions, reportKey)) ||
                        (isExpenseReportType && (Object.hasOwn(excludedTransactions, reportKey) || excludedReportKeys.has(reportKey))));

                for (const transactionItem of transactionGroup.transactions) {
                    const listKey = transactionItem.keyForList ?? transactionItem.transactionID;
                    const directExclusion = getRowExclusion(transactionItem);
                    if (!directExclusion && Object.hasOwn(excludedTransactions, listKey)) {
                        movedGroupClaimExclusionKeys.add(listKey);
                    }
                    // A report exclusion belongs to the report where it was created. If the transaction moves to a
                    // selected report, it must inherit that destination report's selection instead of carrying the
                    // source report's exclusion with it.
                    const directExclusionBelongsToCurrentReport = !isExpenseReportType || !reportKey || !directExclusion?.reportID || directExclusion.reportID === reportKey;
                    const isDirectlyExcluded = !!directExclusion && directExclusionBelongsToCurrentReport;
                    const isSelected = listKey in selectedTransactions || transactionItem.transactionID in selectedTransactions;
                    // A row picked on its own outranks an exclusion covering the group it sits in, so re-checking one child
                    // of an excluded group holds. A report is not a group in that sense: an expense moving into an excluded
                    // report takes its destination's state, which is the same rule the source-report check above states.
                    const isExcluded = (isExpenseReportType || !isSelected) && (isParentGroupExcluded || isDirectlyExcluded);
                    // A group selection is not written out to a row being deleted, which the header click leaves out as well.
                    const isReachedByGroupSelection =
                        propagateSelectionToAllRows || (isWritingOutGroupSelection && !isTransactionPendingDelete(transactionItem) && !uncheckedRowsOfGroup?.[listKey]);

                    const holdingGroupKey = !isSelected && !isReachedByGroupSelection && !areAllMatchingItemsSelected ? getHoldingGroupKey(transactionItem, reportKey) : undefined;

                    // Include transaction if: already individually selected, part of select-all, or group-level propagation (expense report / empty group expanded)
                    const shouldInclude = !isExcluded && (isSelected || areAllMatchingItemsSelected || isReachedByGroupSelection || !!holdingGroupKey);
                    if (!shouldInclude && !isDirectlyExcluded && !(isExpenseReportType && isParentGroupExcluded)) {
                        if (uncheckedRowKeys.has(listKey)) {
                            refreshedUncheckedRows.set(listKey, buildBaseEntry(transactionItem));
                        }
                        continue;
                    }

                    const previousSelection = selectedTransactions[listKey] ?? selectedTransactions[transactionItem.transactionID];
                    // Where groups share expenses, a row a second group lists has not left the group it is stored under while that group is still listed and lists
                    // the row, or has rows it has not loaded that could include it. So it stays there, and this group only adds or ends its own check.
                    const storedEntry = getSharedGroupKeys ? newTransactionList[listKey] : undefined;
                    const storedGroupKey = storedEntry?.groupKey ?? previousSelection?.groupKey;
                    const storedGroup = getSharedGroupKeys && storedGroupKey !== reportKey ? groupsByKey.get(storedGroupKey ?? '') : undefined;
                    const isStoredUnderOtherGroup =
                        !!reportKey && !!storedGroup && (storedGroup.hasMoreTransactions !== false || storedGroup.transactions.some((transaction) => transaction.keyForList === listKey));
                    const hasMovedGroup = !isExpenseReportType && !isStoredUnderOtherGroup && !!reportKey && !!previousSelection?.groupKey && previousSelection.groupKey !== reportKey;

                    const baseEntry = buildBaseEntry(transactionItem);
                    if (!areAllMatchingItemsSelected && directExclusion) {
                        // A row pending delete is still counted, so its stamp, or the header check's count without one, follows the count down, and any other listed row is unchecked again.
                        const deletedAtGroupCount = isTransactionPendingDelete(transactionItem)
                            ? getLowerCount(directExclusion.leftAtGroupCount ?? (reportKey ? getGroupClaimCount(selectedTransactions, reportKey, groupClaims) : undefined), groupByCount)
                            : undefined;
                        refreshedGroupClaimExclusions[listKey] =
                            deletedAtGroupCount === undefined
                                ? {...getExclusionWithoutDeparture(directExclusion), ...baseEntry}
                                : {...directExclusion, ...baseEntry, leftAtGroupCount: deletedAtGroupCount};
                    }

                    const isEntrySelected = !isExcluded && (areAllMatchingItemsSelected || !!previousSelection?.isSelected || isReachedByGroupSelection || !!holdingGroupKey);
                    if (holdingGroupKey && shouldInclude) {
                        const heldEntry: SelectedTransactionInfo = {
                            ...baseEntry,
                            isSelected: true,
                            canReject: transactionItem.report ? canRejectReportAction(transactionItem.report, currentUserAccountID, transactionItem.policy) : false,
                            policyID: transactionItem.report?.policyID,
                            groupKey: holdingGroupKey,
                            isSelectedViaGroup: true,
                            ...getClaimedGroupCountField(groupClaims.get(holdingGroupKey)?.claimedGroupCount ?? selectedTransactions[holdingGroupKey]?.claimedGroupCount),
                        };
                        liveSelectionEntries.set(listKey, heldEntry);
                        liveSelectionEntries.set(transactionItem.transactionID, heldEntry);
                        newTransactionList[listKey] = heldEntry;
                        continue;
                    }
                    if (isStoredUnderOtherGroup && shouldInclude && reportKey) {
                        const claimChange = groupClaimChangesByRowKey.get(listKey) ?? {added: new Map<string, number | undefined>(), removed: new Set<string>()};
                        if (isClaimEnding) {
                            claimChange.removed.add(reportKey);
                        } else if (groupClaim || wasReportSelected) {
                            claimChange.added.set(reportKey, getLowerCount(claimedGroupCount, groupByCount));
                        }
                        groupClaimChangesByRowKey.set(listKey, claimChange);
                        // The group the row is stored under writes it when it lists the row too, so the row is refreshed here only when that group has not.
                        const previousSelectionFields: Partial<SelectedTransactionInfo> = previousSelection ?? {};
                        const {isKeptOffPage, ...previousGroupFields} = previousSelectionFields;
                        const sharedEntry: SelectedTransactionInfo = storedEntry ?? {
                            ...previousGroupFields,
                            ...baseEntry,
                            isSelected: isEntrySelected,
                            canReject: transactionItem.report ? canRejectReportAction(transactionItem.report, currentUserAccountID, transactionItem.policy) : false,
                            policyID: transactionItem.report?.policyID,
                        };
                        liveSelectionEntries.set(listKey, sharedEntry);
                        liveSelectionEntries.set(transactionItem.transactionID, sharedEntry);
                        newTransactionList[listKey] = sharedEntry;
                        continue;
                    }

                    // A row whose group a refresh dropped moves to a group that shares it. When that group's header already covered the row, its claim
                    // becomes the row's own, or the group would stop reading as checked through its header once it is the only claim left.
                    const isPromotingClaim = hasMovedGroup && !!reportKey && !!previousSelection?.otherGroupChecks?.[reportKey];
                    const isSelectedViaGroup =
                        isClaimEnding || (hasMovedGroup && !isPromotingClaim)
                            ? false
                            : isPromotingClaim || (previousSelection?.isSelectedViaGroup ?? (isWritingOutGroupSelection ? !uncheckedRowsOfGroup : undefined));
                    const liveSelectionEntry: SelectedTransactionInfo = {
                        ...baseEntry,
                        isSelected: isEntrySelected,
                        canReject: transactionItem.report ? canRejectReportAction(transactionItem.report, currentUserAccountID, transactionItem.policy) : false,
                        policyID: transactionItem.report?.policyID,
                        groupKey: hasMovedGroup
                            ? reportKey
                            : (previousSelection?.groupKey ?? (isWritingOutGroupSelection || (isExpenseReportType && isParentGroupExcluded) ? reportKey : undefined)),
                        isSelectedViaGroup,
                        ...getClaimedGroupCountField(isSelectedViaGroup ? getLowerCount(claimedGroupCount, groupByCount) : undefined),
                        ...getOtherGroupChecksField(
                            Object.fromEntries(Object.entries(previousSelection?.otherGroupChecks ?? {}).filter(([otherGroupKey]) => !isPromotingClaim || otherGroupKey !== reportKey)),
                        ),
                    };
                    liveSelectionEntries.set(listKey, liveSelectionEntry);
                    liveSelectionEntries.set(transactionItem.transactionID, liveSelectionEntry);
                    if (isExpenseReportType && isParentGroupExcluded && !isDirectlyExcluded) {
                        inferredExcludedTransactions[listKey] = liveSelectionEntry;
                    }
                    if (shouldInclude) {
                        newTransactionList[listKey] = liveSelectionEntry;
                    }
                }

                // A refresh can bring back only a group's first page, so the selected rows it left out stay selected while the group has rows still to load.
                if (reportKey && !isExpenseReportType && hasUnloadedRows) {
                    for (const key of selectedRowKeysByGroupKey.get(reportKey) ?? []) {
                        const selection = selectedTransactions[key];
                        if (selection && !loadedRowKeys.has(key) && !hiddenRowKeys.has(key)) {
                            newTransactionList[key] = {...selection, isKeptOffPage: true, ...(isClaimEnding ? {isSelectedViaGroup: false} : {})};
                        }
                    }
                }

                // Copying `isEntireGroupSelected` would leave delete thinking the group is still fully covered
                // after a new child lands in it (the create path bumps `count` without touching the selection).
                if (reportKey) {
                    for (const transactionItem of transactionGroup.transactions) {
                        const listKey = transactionItem.keyForList ?? transactionItem.transactionID;
                        const selectedEntry = newTransactionList[listKey];
                        if (!selectedEntry) {
                            continue;
                        }
                        newTransactionList[listKey] = {...selectedEntry, groupKey: selectedEntry.groupKey ?? reportKey};
                    }

                    const stampedSelection = stampGroupCoverageFlags({
                        selectedTransactions: newTransactionList,
                        groupKey: reportKey,
                        groupCount,
                        loadedRows: transactionGroup.transactions,
                        priorCoveredGroupCount,
                    });
                    for (const [key, entry] of Object.entries(stampedSelection)) {
                        newTransactionList[key] = entry;
                    }

                    const isEntireGroupSelected = Object.values(stampedSelection).some((entry) => entry.groupKey === reportKey && entry.isEntireGroupSelected);
                    for (const transactionItem of transactionGroup.transactions) {
                        const listKey = transactionItem.keyForList ?? transactionItem.transactionID;
                        const liveEntry = liveSelectionEntries.get(listKey) ?? liveSelectionEntries.get(transactionItem.transactionID);
                        if (!liveEntry) {
                            continue;
                        }
                        const nextEntry = stampedSelection[listKey] ?? {...liveEntry, groupKey: liveEntry.groupKey ?? reportKey, isEntireGroupSelected};
                        liveSelectionEntries.set(listKey, nextEntry);
                        liveSelectionEntries.set(transactionItem.transactionID, nextEntry);
                    }
                }

                // A group selected under its own key keeps that entry while none of its loaded rows can take the selection and some of its rows have not loaded.
                if (reportKey && wasReportSelected && !isExpenseReportType && (isKeepingUncheckedGroupEntry || (loadedSelectableCount === 0 && hasUnloadedRows))) {
                    const previousGroupEntry = selectedTransactions[reportKey];
                    // Its figures are read again from the group, since an edit to one of its expenses changes them, while its check and the expenses
                    // unchecked out of it that are still in it stay as they were
                    newTransactionList[reportKey] = {
                        ...previousGroupEntry,
                        ...mapEmptyReportToSelectedEntry(transactionGroup)[1],
                        isSelected: previousGroupEntry?.isSelected,
                        claimedGroupCount: getLowerCount(previousGroupEntry?.claimedGroupCount, groupByCount),
                        uncheckedRows: uncheckedRowsOfGroup,
                    };
                } else if (reportKey && isGroupEntry(reportKey) && hasHeaderCheck && hasUncheckedRows && !isClaimEnding) {
                    // A check that rows were unchecked from still stands for the rows not loaded yet, so the group's own entry is queued in case no row holds it
                    groupEntriesForStandingChecks.set(reportKey, buildGroupEntryForStandingCheck(transactionGroup, claimedGroupCount, groupByCount));
                }
            }

            for (const [key, entry] of refreshedUncheckedRows.size > 0 ? Object.entries(newTransactionList) : []) {
                if (!isGroupEntry(key) || !entry.uncheckedRows || !Object.keys(entry.uncheckedRows).some((rowKey) => refreshedUncheckedRows.has(rowKey))) {
                    continue;
                }
                const uncheckedRows = Object.fromEntries(Object.entries(entry.uncheckedRows).map(([rowKey, row]) => [rowKey, {...row, ...refreshedUncheckedRows.get(rowKey)}]));
                newTransactionList[key] = {...entry, uncheckedRows};
            }

            for (const [key, claimChange] of groupClaimChangesByRowKey) {
                const entry = newTransactionList[key];
                if (!entry) {
                    continue;
                }
                const otherGroupChecks: Record<string, OtherGroupCheck> = {...entry.otherGroupChecks};
                for (const [groupKey, addedClaimedGroupCount] of claimChange.added) {
                    otherGroupChecks[groupKey] = getClaimedGroupCountField(addedClaimedGroupCount);
                }
                for (const groupKey of claimChange.removed) {
                    delete otherGroupChecks[groupKey];
                }
                if (entry.groupKey) {
                    delete otherGroupChecks[entry.groupKey];
                }
                const {otherGroupChecks: previousOtherGroupChecks, ...rest} = entry;
                newTransactionList[key] = {...rest, ...getOtherGroupChecksField(otherGroupChecks)};
            }

            // A group a refresh dropped is never read above, so its claims are ended here. Left in, they would keep it in
            // the selection, and an export of the selected groups would fail on a group the results no longer hold.
            // A group whose header selection ended is dropped the same way, so an export or the union no longer takes it whole. That includes
            // the claim of the group a row is stored under, which a row loaded only under another group carries over unchanged.
            for (const [key, entry] of Object.entries(newTransactionList)) {
                const goneGroupKeys = new Set(getClaimedGroupKeys(entry).filter((groupKey) => endedGroupKeys.has(groupKey) || (!!searchResultsData && !searchResultsData[groupKey])));
                if (goneGroupKeys.size > 0) {
                    newTransactionList[key] = releaseGroupChecks(entry, goneGroupKeys);
                }
            }
        } else {
            for (const transactionItem of filteredData) {
                if (!Object.hasOwn(transactionItem, 'transactionID') || !('transactionID' in transactionItem)) {
                    continue;
                }
                const listKey = transactionItem.keyForList ?? transactionItem.transactionID;
                const isExcluded = Object.hasOwn(excludedTransactions, listKey) || Object.hasOwn(excludedTransactions, transactionItem.transactionID);
                if (!isExcluded && !(listKey in selectedTransactions) && !(transactionItem.transactionID in selectedTransactions) && !areAllMatchingItemsSelected) {
                    continue;
                }

                const {itemTransaction, originalItemTransaction, parentReport: itemParentReport} = resolveTransactionRefs(transactionItem, transactions, searchResultsData);
                const flatPreviousSelection = selectedTransactions[listKey] ?? selectedTransactions[transactionItem.transactionID];

                const [, baseEntry] = mapTransactionItemToSelectedEntry({
                    item: transactionItem,
                    itemTransaction,
                    originalItemTransaction,
                    currentUserLogin,
                    currentUserAccountID,
                    selfDMReport,
                    allowNegativeAmount: true,
                    parentReport: itemParentReport,
                    rules,
                });

                const liveSelectionEntry: SelectedTransactionInfo = {
                    ...baseEntry,
                    isSelected: areAllMatchingItemsSelected || !!flatPreviousSelection?.isSelected,
                    canReject: transactionItem.report ? canRejectReportAction(transactionItem.report, currentUserAccountID, transactionItem.policy) : false,
                    policyID: transactionItem.report?.policyID,
                };
                liveSelectionEntries.set(listKey, liveSelectionEntry);
                liveSelectionEntries.set(transactionItem.transactionID, liveSelectionEntry);
                if (!isExcluded) {
                    newTransactionList[listKey] = liveSelectionEntry;
                }
            }
        }

        // A lazy group's children never reach `filteredData`, so the group's presence is what keeps them.
        if (areItemsGrouped) {
            for (const [key, selectedTransaction] of Object.entries(selectedTransactions)) {
                const parentGroupKey = selectedTransaction.groupKey;
                if (
                    !parentGroupKey ||
                    Object.hasOwn(newTransactionList, key) ||
                    Object.hasOwn(excludedTransactions, key) ||
                    Object.hasOwn(excludedTransactions, parentGroupKey) ||
                    !presentGroupKeys.has(parentGroupKey) ||
                    hiddenRowKeys.has(key)
                ) {
                    continue;
                }
                newTransactionList[key] = liveSelectionEntries.get(key) ?? selectedTransaction;
            }

            // A check is held by its rows or by the group's own entry, never both, so the entry takes it over only once no row holds it, as when the last one was hidden or moved
            if (groupEntriesForStandingChecks.size > 0) {
                const standingGroupClaims = getGroupClaims(newTransactionList);
                for (const [groupKey, groupEntry] of groupEntriesForStandingChecks) {
                    if (!standingGroupClaims.has(groupKey)) {
                        newTransactionList[groupKey] = groupEntry;
                    }
                }
            }
        }

        let reconciledExcludedTransactions = excludedTransactions;
        if (shouldReconcileExcludedTransactions && areAllMatchingItemsSelected && !isEmptyObject(excludedTransactions)) {
            const nextExcludedTransactions: SelectedTransactions = {...inferredExcludedTransactions};
            for (const [key, excludedTransaction] of Object.entries(excludedTransactions)) {
                // Once an empty excluded report gains children, replace its report-level marker with the current
                // child exclusions seeded above so the footer counts the report only once.
                if (isExpenseReportType && key === excludedTransaction.reportID && nonEmptyReportKeys.has(key)) {
                    continue;
                }
                const transactionID = excludedTransaction.transaction?.transactionID;
                const liveEntry = liveSelectionEntries.get(key) ?? (transactionID ? liveSelectionEntries.get(transactionID) : undefined);
                if (liveEntry) {
                    if (isExpenseReportType && excludedTransaction.reportID && liveEntry.reportID && excludedTransaction.reportID !== liveEntry.reportID) {
                        continue;
                    }
                    nextExcludedTransactions[key] = {
                        ...liveEntry,
                        groupKey: isExpenseReportType ? excludedTransaction.groupKey : (liveEntry.groupKey ?? excludedTransaction.groupKey),
                        isSelectedViaGroup: excludedTransaction.isSelectedViaGroup,
                        isEntireGroupSelected: liveEntry.isEntireGroupSelected,
                    };
                    continue;
                }

                // Lazy expense-group children are held in a separate snapshot. Keep their exclusions while the parent
                // group is still present; report rows contain their current children, so a missing child was removed.
                if (!isExpenseReportType && excludedTransaction.groupKey && liveSelectionEntries.has(excludedTransaction.groupKey)) {
                    nextExcludedTransactions[key] = excludedTransaction;
                }
            }
            if (!deepEqual(nextExcludedTransactions, excludedTransactions)) {
                reconciledExcludedTransactions = nextExcludedTransactions;
            }
        } else if (shouldReconcileExcludedTransactions && !areAllMatchingItemsSelected && !isEmptyObject(excludedTransactions)) {
            // A deleted, hidden or moved row still comes off its group's count until the group-by count falls below the count the row left at.
            // The group-by count holds the row until the group-by search runs again, and each expense it falls by marks one departed row as dropped.
            const nextExcludedTransactions: SelectedTransactions = {};
            const departedGroupsByKey = new Map<string, {groupByCount: number; departedExclusions: DepartedExclusion[]; returnedCount: number}>();
            const getDepartedGroup = (groupKey: string, groupByCount: number) => {
                const departedGroup = departedGroupsByKey.get(groupKey) ?? {groupByCount, departedExclusions: [], returnedCount: 0};
                departedGroupsByKey.set(groupKey, departedGroup);
                return departedGroup;
            };
            let nextDepartureOrder = getNextDepartureOrder(excludedTransactions);
            let groupClaims: ReturnType<typeof getGroupClaims> | undefined;
            for (const [key, excludedTransaction] of Object.entries(excludedTransactions)) {
                const refreshedExclusion = refreshedGroupClaimExclusions[key];
                const {groupKey} = excludedTransaction;
                const groupByCount = getSearchGroupCountByKey(searchResultsData, groupKey);
                // A dropped row that its group lists again never left, so the fall in the count was another row's.
                // The earliest row still waiting takes the drop, and this row is held at the current count.
                if (excludedTransaction.isDroppedFromGroupCount) {
                    const hasReturned = !!refreshedExclusion && !refreshedExclusion.isDroppedFromGroupCount;
                    if (hasReturned && groupKey && groupByCount !== undefined) {
                        getDepartedGroup(groupKey, groupByCount).returnedCount += 1;
                    }
                    nextExcludedTransactions[key] = hasReturned
                        ? {...refreshedExclusion, ...getClaimedGroupCountField(getLowerCount(refreshedExclusion.claimedGroupCount, groupByCount))}
                        : (refreshedExclusion ?? excludedTransaction);
                    continue;
                }
                let leftAtGroupCount = refreshedExclusion ? undefined : excludedTransaction.leftAtGroupCount;
                const hasMovedGroup = !refreshedExclusion && movedGroupClaimExclusionKeys.has(key);
                // A hidden or moved row leaves at the count it was unchecked at, lowered by any fall that already let earlier rows go, since the rows and the group-by count update separately.
                if (!refreshedExclusion && leftAtGroupCount === undefined && !!groupKey && (hasMovedGroup || hiddenRowKeys.has(key))) {
                    if (!groupClaims) {
                        groupClaims = getGroupClaims(selectedTransactions);
                    }
                    leftAtGroupCount = excludedTransaction.claimedGroupCount ?? getGroupClaimCount(selectedTransactions, groupKey, groupClaims);
                }
                // With no count to wait for, a moved row leaves at once
                if (hasMovedGroup && leftAtGroupCount === undefined) {
                    continue;
                }
                let exclusion = refreshedExclusion ?? (leftAtGroupCount === undefined ? excludedTransaction : {...excludedTransaction, leftAtGroupCount});
                // Rows found leaving in the same refresh can't be told apart, so they take turns in the order they were unchecked
                if (exclusion.leftAtGroupCount !== undefined && exclusion.departureOrder === undefined) {
                    exclusion = {...exclusion, departureOrder: nextDepartureOrder};
                    nextDepartureOrder += 1;
                }
                if (groupKey && leftAtGroupCount !== undefined && groupByCount !== undefined) {
                    getDepartedGroup(groupKey, groupByCount).departedExclusions.push({key, exclusion, leftAtGroupCount});
                    continue;
                }
                nextExcludedTransactions[key] = exclusion;
            }
            const otherExclusionsByGroupKey = new Map<string, SelectedTransactions>();
            for (const [key, exclusion] of Object.entries(nextExcludedTransactions)) {
                if (!exclusion.groupKey || !departedGroupsByKey.has(exclusion.groupKey)) {
                    continue;
                }
                const otherExclusions = otherExclusionsByGroupKey.get(exclusion.groupKey) ?? {};
                otherExclusions[key] = exclusion;
                otherExclusionsByGroupKey.set(exclusion.groupKey, otherExclusions);
            }
            for (const [groupKey, departedGroup] of departedGroupsByKey) {
                Object.assign(
                    nextExcludedTransactions,
                    releaseDepartedExclusions(departedGroup.departedExclusions, otherExclusionsByGroupKey.get(groupKey) ?? {}, departedGroup.groupByCount, departedGroup.returnedCount),
                );
            }
            if (!deepEqual(nextExcludedTransactions, excludedTransactions)) {
                reconciledExcludedTransactions = nextExcludedTransactions;
            }
        }

        const isSelectionUnchanged = deepEqual(newTransactionList, selectedTransactions);
        const areExclusionsUnchanged = reconciledExcludedTransactions === excludedTransactions;
        if (isEmptyObject(newTransactionList) && Object.keys(selectedTransactions).length === 0 && areExclusionsUnchanged) {
            return;
        }

        // Bail out when the rebuilt selection is deeply equal to the current one. Without this,
        // a dep that re-derives to a new reference but the same value re-runs this effect, which
        // commits an equivalent payload and loops until React aborts with "Maximum update depth
        // exceeded". See https://github.com/Expensify/App/issues/89588
        if (isSelectionUnchanged && areExclusionsUnchanged) {
            return;
        }

        // Commit without `totalSelectableItemsCount` so the select-all flag is left untouched while the data
        // reconcile is in flight (this replaces the former `isRefreshingSelection` guard). `filteredData` is passed
        // so `selectedReports` is derived atomically and a stale `useSyncSelectedReports` derivation can't briefly
        // clear it (which would close screens like SearchChangeApproverPage that dismiss on empty `selectedReports`).
        applySelection(() => (isSelectionUnchanged ? selectedTransactions : newTransactionList), {
            data: filteredData,
            ...(areExclusionsUnchanged ? {} : {reconciledExcludedTransactions}),
        });
        // `selectedTransactions` and `excludedTransactions` are intentionally omitted from the deps and read from
        // closure instead (see the hook doc above): including them would re-run this reconcile on every checkbox
        // press. We only want it to run when the underlying data, focus, or select-all state changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filteredData, applySelection, areAllMatchingItemsSelected, isFocused, isExpenseReportType, getSharedGroupKeys, shouldReconcileExcludedTransactions]);
}

/** Turn mobile selection mode off once nothing is selected and the selection asked to exit the mode. */
function useTurnOffSelectionModeWhenEmpty({isFocused, isMobileSelectionModeEnabled}: {isFocused: boolean; isMobileSelectionModeEnabled: boolean}) {
    const {selectedTransactions, shouldTurnOffSelectionMode} = useSearchSelectionContext();

    useEffect(() => {
        if (!isFocused) {
            return;
        }

        const selectedKeys = Object.keys(selectedTransactions).filter((transactionKey) => selectedTransactions[transactionKey]);
        if (selectedKeys.length === 0 && isMobileSelectionModeEnabled && shouldTurnOffSelectionMode) {
            turnOffMobileSelectionMode();
        }

        // `isFocused` is intentionally omitted from the deps: it is only read for the early-return guard above,
        // and we don't want the effect to re-run when focus changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedTransactions, isMobileSelectionModeEnabled, shouldTurnOffSelectionMode]);
}

/** Switch mobile selection mode on/off as the screen size changes, based on whether anything is selected. */
function useSyncMobileSelectionModeWithScreenSize({
    isFocused,
    isMobileSelectionModeEnabled,
    isSearchResultsEmpty,
}: {
    isFocused: boolean;
    isMobileSelectionModeEnabled: boolean;
    isSearchResultsEmpty: boolean;
}) {
    const {selectedTransactions} = useSearchSelectionContext();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();

    useEffect(() => {
        if (!isFocused) {
            return;
        }

        const selectedKeys = Object.keys(selectedTransactions).filter((transactionKey) => selectedTransactions[transactionKey]);
        if (!isSmallScreenWidth) {
            if (selectedKeys.length === 0 && isMobileSelectionModeEnabled) {
                turnOffMobileSelectionMode();
            }
            return;
        }
        if (selectedKeys.length > 0 && !isMobileSelectionModeEnabled && !isSearchResultsEmpty) {
            turnOnMobileSelectionMode();
        }

        // We only want this effect to handle the switching of mobile selection mode state when screen size changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isSmallScreenWidth]);
}

// Screen-level owner of the selection write path. Actions commit via `applySelection` instead of closing over
// `selectedTransactions`, so dispatching one re-renders neither this provider's stable children nor the rows.
function SearchWriteActionsProvider({
    filteredData,
    renderedData,
    totalSelectableItemsCount,
    searchResults,
    searchHash,
    transactions,
    isMobileSelectionModeEnabled,
    type,
    areItemsGrouped,
    isExpenseReportType,
    doGroupsShareExpenses,
    isSearchResultsEmpty,
    children,
}: SearchWriteActionsProviderProps) {
    const isFocused = useIsFocused();
    const {isOffline} = useNetwork();
    const {accountID, email, login} = useCurrentUserPersonalDetails();
    const selfDMReport = useSelfDMReport();
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const {applySelection, getSelectedTransactions, getExcludedTransactions, getAreAllMatchingItemsSelected} = useSearchSelectionActions();

    const {openGroupKeys, shiftRangeGroupsActions} = useOpenGroupsRegistry(searchHash);

    // Read at the gesture: closing over it would give every row a new `toggle` each time a group opens.
    const groupKeyByChildKeyRef = useRef<ReadonlyMap<string, string>>(new Map());
    const childrenByGroupKeyRef = useRef<ReadonlyMap<string, TransactionListItemType[]>>(new Map());

    const searchResultsData = searchResults?.data;
    const currentUserEmail = email ?? '';
    const currentUserLogin = login ?? '';
    const shouldPreserveAllMatchingSelection = type === CONST.SEARCH.DATA_TYPES.EXPENSE || isExpenseReportType;

    const buildSelectedEntry = (item: TransactionListItemType) => {
        const {itemTransaction, originalItemTransaction, parentReport} = resolveTransactionRefs(item, transactions, searchResultsData);
        return mapTransactionItemToSelectedEntry({
            item,
            itemTransaction,
            originalItemTransaction,
            currentUserLogin: currentUserEmail,
            currentUserAccountID: accountID,
            selfDMReport,
            allowNegativeAmount: true,
            parentReport,
            rules,
        });
    };

    // Where one expense can sit in several groups, which groups a row sits in. Undefined for any other grouping, which is how the writers below tell the two apart.
    const getSharedGroupKeys = getSharedGroupKeysLookup(doGroupsShareExpenses, searchResultsData);

    const buildHeaderCheckedEntry = (
        item: TransactionListItemType,
        groupKey: string | undefined,
        claimedGroupCountField: {claimedGroupCount?: number},
        existingEntry?: SelectedTransactionInfo,
    ): [string, SelectedTransactionInfo] => {
        const [key, entry] = buildSelectedEntry(item);
        // Where groups share expenses, the groups whose header checks already cover the row keep covering it alongside this one, each at its own count.
        const otherGroupChecks = getSharedGroupKeys && existingEntry?.isSelected ? getOtherGroupChecksExcept(existingEntry, groupKey) : undefined;
        return [key, {...entry, groupKey, isSelectedViaGroup: !!groupKey, ...claimedGroupCountField, ...getOtherGroupChecksField(otherGroupChecks)}];
    };

    const commitOptions = {
        totalSelectableItemsCount,
        shouldPreserveAllMatchingSelection,
        shouldClearAllMatchingSelectionWhenEmpty: isOffline || searchResults?.search?.hasMoreResults === false,
    };

    // Expense-report rows are the selectable unit, so only group-by rows are headers whose children flatten in.
    const hasValidGroupBy = areItemsGrouped && !isExpenseReportType;
    const {items: flattenedShiftRangeItems, childrenByGroupKey, groupKeyByChildKey} = buildShiftRangeSource(getSelectableRows(renderedData), openGroupKeys, hasValidGroupBy);
    useLayoutEffect(() => {
        groupKeyByChildKeyRef.current = groupKeyByChildKey;
        childrenByGroupKeyRef.current = childrenByGroupKey;
    }, [groupKeyByChildKey, childrenByGroupKey]);

    const isShiftRangeHeaderItem = (item: SearchData[number]) => isTransactionGroupListItemType(item) && hasValidGroupBy;

    // Built from the drawn groups, whose rows the range and the group checks are given, so a group is counted from those same rows.
    const groupByKey = new Map(isGroupedItemArray(renderedData) ? renderedData.map((group) => [group.keyForList, group]) : []);

    // Read when the click happens, like the refs they come from, and passed to the writers, which cannot read Onyx or the rows themselves.
    const readGroupLookups = () => ({
        groupKeyByChildKey: groupKeyByChildKeyRef.current,
        childrenByGroupKey: childrenByGroupKeyRef.current,
        buildSelectedEntry,
        getGroupCount: (groupKey: string, group?: TransactionGroupListItemType) => resolveGroupCount(group ?? groupByKey.get(groupKey), searchResultsData, groupKey),
        getSharedGroupKeys,
    });

    /**
     * Recounts the coverage of groups whose header claims a click ended. A group whose rows still read as wholly selected after one of its
     * expenses was unchecked would be hidden by a delete of those rows, though the unchecked expense is still in it.
     */
    const recountGroupCoverage = (selection: SelectedTransactions, groupKeys: Iterable<string>, lookups: ReturnType<typeof readGroupLookups>): SelectedTransactions => {
        let recountedSelection = selection;
        for (const groupKey of groupKeys) {
            const group = isGroupedItemArray(filteredData) ? filteredData.find((groupItem) => groupItem.keyForList === groupKey) : undefined;
            recountedSelection = stampGroupCoverageFlags({
                selectedTransactions: recountedSelection,
                groupKey,
                groupCount: lookups.getGroupCount(groupKey, group),
                loadedRows: group?.transactions ?? [],
            });
        }
        return recountedSelection;
    };

    // Called from a click, the defaults read the current selection. A state updater passes the values from its own update instead.
    const groupSelectionParams = (
        groupKey: string | undefined,
        groupChildren: TransactionListItemType[],
        selectedTransactions = getSelectedTransactions(),
        excludedTransactions = getExcludedTransactions(),
        areAllMatchingItemsSelected = getAreAllMatchingItemsSelected(),
        lookups = readGroupLookups(),
    ) => ({
        groupKey,
        children: groupChildren,
        selectedTransactions,
        excludedTransactions,
        areAllMatchingItemsSelected,
        groupCount: groupKey ? lookups.getGroupCount(groupKey) : undefined,
    });

    const applyShiftRangeBatch = (batch: ShiftRangeBatch<SearchData[number]>) => {
        // Read at the gesture, not in the updater: the batch has to land on the rows the range was computed from.
        const lookups = readGroupLookups();
        applySelection(
            (selectedTransactions, {excludedTransactions, areAllMatchingItemsSelected}) =>
                applyShiftRangeBatchToSelection(batch, selectedTransactions, areAllMatchingItemsSelected, lookups, excludedTransactions),
            {
                ...commitOptions,
                data: filteredData,
            },
        );
    };

    // The same predicate the checkbox renders from, so a range reaches exactly the rows the user sees checked.
    const isRowVisiblyChecked = (item: SearchData[number]) => {
        const selectedTransactions = getSelectedTransactions();
        const excludedTransactions = getExcludedTransactions();
        const areAllMatchingItemsSelected = getAreAllMatchingItemsSelected();
        if (isTransactionGroupListItemType(item)) {
            return isGroupSelected(groupSelectionParams(item.keyForList, item.transactions, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected));
        }
        if (!item.keyForList) {
            return false;
        }
        return isRowChecked({
            rowKey: item.keyForList,
            parentGroupKey: groupKeyByChildKeyRef.current.get(item.keyForList),
            selectedTransactions,
            excludedTransactions,
            areAllMatchingItemsSelected,
        });
    };

    // A row checked through a group header belongs to that block, so a range may take it back.
    const isRowHandPicked = (item: SearchData[number]) => {
        const selectedTransactions = getSelectedTransactions();
        const entry = item.keyForList ? selectedTransactions[item.keyForList] : undefined;
        // A report row is the row the user clicked, so any selected child makes it hand-picked. So does its own entry, which is where the click lands until its rows arrive to carry one.
        if (isTransactionGroupListItemType(item)) {
            return !!entry?.isSelected || item.transactions.some((transaction) => selectedTransactions[transaction.keyForList]?.isSelected);
        }
        return !!entry?.isSelected && !entry.isSelectedViaGroup;
    };

    const rangeApi = useShiftRangeSelection<SearchData[number]>({
        items: flattenedShiftRangeItems,
        getItemKey: (item) => item.keyForList,
        isItemSelected: isRowVisiblyChecked,
        isItemProtected: isRowHandPicked,
        isDisabledItem: (item) => (isTransactionListItemType(item) ? isTransactionPendingDelete(item) : item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
        onApplyRange: applyShiftRangeBatch,
        isHeaderItem: isShiftRangeHeaderItem,
    });

    // The session belongs to one search and one selection, so a new query or a clear from outside the list ends it.
    const selectionClearGeneration = useSelectionClearGeneration();
    useEffect(() => {
        rangeApi.clearAnchor();
    }, [searchHash, selectionClearGeneration, rangeApi]);

    const seedGroup = (groupKey: string) => rangeApi.seedRangeFromSelection((childKey) => groupKeyByChildKeyRef.current.get(childKey) === groupKey);

    /**
     * Unchecks, or checks again, a row of a group whose header check still stands for rows not loaded yet, so the check stays on the group's other rows.
     * Returns false for an ordinary click.
     */
    const toggleRowWithinGroupClaim = (item: TransactionListItemType, itemTransactions: TransactionListItemType[] | undefined, lookups: ReturnType<typeof readGroupLookups>): boolean => {
        // Only an Expense search reconciles exclusions, and where groups share expenses an unchecked expense leaves every group holding it, which one exclusion can't say.
        if (!hasValidGroupBy || doGroupsShareExpenses || type !== CONST.SEARCH.DATA_TYPES.EXPENSE || getAreAllMatchingItemsSelected() || !isGroupedItemArray(filteredData)) {
            return false;
        }
        const selectedTransactions = getSelectedTransactions();
        const excludedTransactions = getExcludedTransactions();
        const groupKey = selectedTransactions[item.keyForList]?.groupKey ?? excludedTransactions[item.keyForList]?.groupKey;
        // A row clicked under a group other than the one it is stored with has moved, so the click is an ordinary one in its new group
        if (!groupKey || !isGroupEntry(groupKey) || (!!item.selectionGroupKey && item.selectionGroupKey !== groupKey)) {
            return false;
        }
        const parentGroup = filteredData.find((group) => group.keyForList === groupKey);
        const loadedRows = itemTransactions ?? parentGroup?.transactions ?? [];
        const groupCount = lookups.getGroupCount(groupKey, parentGroup);
        if (!isRowToggledWithinGroupClaim({rowKey: item.keyForList, groupKey, groupCount, loadedRows, selectedTransactions, excludedTransactions})) {
            return false;
        }
        const stampGroup = (selection: SelectedTransactions) => stampGroupCoverageFlags({selectedTransactions: selection, groupKey, groupCount, loadedRows});
        const rowEntry = selectedTransactions[item.keyForList];
        if (rowEntry?.isSelected) {
            applySelection(
                (currentSelection) => {
                    const remainingSelection = {...currentSelection};
                    delete remainingSelection[item.keyForList];
                    if (!parentGroup) {
                        return stampGroup(remainingSelection);
                    }
                    return stampGroup(moveGroupClaimToGroupEntry(remainingSelection, currentSelection, groupKey, mapEmptyReportToSelectedEntry(parentGroup)[1]));
                },
                {...commitOptions, excludedFromGroupClaims: {[item.keyForList]: rowEntry}},
            );
            return true;
        }
        applySelection((currentSelection) => {
            const claimedGroupCount = getGroupClaimCount(currentSelection, groupKey, getGroupClaims(currentSelection));
            const [key, entry] = buildHeaderCheckedEntry(item, groupKey, getClaimedGroupCountField(claimedGroupCount));
            const selection = {...currentSelection, [key]: entry};
            // The row holds the check from now on, so the group's own entry, which held it while no row did, gives way
            delete selection[groupKey];
            return stampGroup(selection);
        }, commitOptions);
        return true;
    };

    const toggle: SearchRowSelectionActionsValue['toggle'] = (item, itemTransactions, shiftKey) => {
        if (isReportActionListItemType(item) || isTaskListItemType(item) || isTripListItemType(item)) {
            return;
        }

        // The hook rejects headers as range targets, so shift+click on one falls through to the group toggle.
        if (rangeApi.applyShiftClick(item, shiftKey)) {
            return;
        }

        // One children source for the seed and the selection, so a group can't seed a different block than it selects.
        const groupTransactions = isTransactionGroupListItemType(item) ? (itemTransactions ?? item.transactions ?? []) : [];

        if (isShiftRangeHeaderItem(item)) {
            // What the press below writes: an unloaded group unless it is being deleted, a loaded one only for the rows it can still select.
            const willSelectRows =
                groupTransactions.length === 0
                    ? item.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE
                    : groupTransactions.some((transactionItem) => !isTransactionPendingDelete(transactionItem));
            if (isGroupSelected(groupSelectionParams(item.keyForList, groupTransactions))) {
                // Deselecting paints no block, so reset instead of leaving a stale span to collapse.
                rangeApi.clearAnchor();
            } else if (willSelectRows) {
                // Just this block: seeding the whole selection would span unrelated rows and deselect them.
                seedGroup(item.keyForList);
            }
        } else {
            // Seed the anchor so a later shift+click continues from here. The hook ignores rows a range can't reach.
            rangeApi.notifyAnchor(item);
        }

        if (isTransactionListItemType(item)) {
            if (!item.keyForList || isTransactionPendingDelete(item)) {
                return;
            }
            const lookups = readGroupLookups();
            if (toggleRowWithinGroupClaim(item, itemTransactions, lookups)) {
                return;
            }
            applySelection((selectedTransactions, {excludedTransactions, areAllMatchingItemsSelected}) => {
                // A group checked while collapsed whose rows then loaded only in part keeps its entry, which checks its rows, so a click on one of them only
                // takes it out of, or puts it back in, the groups' entries. Writing the rows out would drop the group's rows that haven't loaded.
                const listingGroupKey = item.selectionGroupKey;
                const listingGroupEntry = lookups.getSharedGroupKeys && listingGroupKey && isGroupEntry(listingGroupKey) ? selectedTransactions[listingGroupKey] : undefined;
                if (lookups.getSharedGroupKeys && listingGroupKey && listingGroupEntry?.isSelected && !areAllMatchingItemsSelected && !selectedTransactions[item.keyForList]) {
                    if (listingGroupEntry.uncheckedRows?.[item.keyForList]) {
                        return recheckRowInGroupEntries(selectedTransactions, item.keyForList);
                    }
                    return uncheckRowInGroupEntries(
                        selectedTransactions,
                        item.keyForList,
                        lookups.buildSelectedEntry(item)[1],
                        [listingGroupKey, ...lookups.getSharedGroupKeys(item)],
                        lookups.getGroupCount,
                    );
                }
                const {itemTransaction, originalItemTransaction, parentReport: itemParentReport} = resolveTransactionRefs(item, transactions, searchResultsData);
                const baseSelection = spellOutGroupSelection(selectedTransactions, item.keyForList, areAllMatchingItemsSelected, lookups, excludedTransactions);
                const updatedTransactions = prepareTransactionsList({
                    item,
                    itemTransaction,
                    originalItemTransaction,
                    selectedTransactions: baseSelection,
                    currentUserLogin: currentUserEmail,
                    currentUserAccountID: accountID,
                    selfDMReport,
                    parentReport: itemParentReport,
                    rules,
                });

                if (areItemsGrouped && isGroupedItemArray(filteredData)) {
                    const findGroupCarryingItem = () => filteredData.find((group) => group.transactions.some((transaction) => transaction.keyForList === item.keyForList));
                    // Where groups share expenses, the row is listed under several groups, so the one it was clicked in is the group the click changes.
                    const clickedGroupKey = lookups.getSharedGroupKeys ? item.selectionGroupKey : undefined;
                    const groupKey =
                        clickedGroupKey ??
                        baseSelection[item.keyForList]?.groupKey ??
                        lookups.groupKeyByChildKey.get(item.keyForList) ??
                        item.selectionGroupKey ??
                        findGroupCarryingItem()?.keyForList;
                    const parentGroup = (groupKey ? filteredData.find((group) => group.keyForList === groupKey) : undefined) ?? findGroupCarryingItem();
                    const loadedChildren = itemTransactions ?? parentGroup?.transactions ?? [];
                    const releasedGroupKeys = new Set<string>();

                    const movedGroupKeys = new Set<string>();

                    if (groupKey) {
                        // Toggling one expense makes this group a partial selection, so export the remaining expenses individually.
                        // Every other group whose header check covered the expense becomes partial as well, since the expense is in each of them.
                        releasedGroupKeys.add(groupKey);
                        for (const claimedGroupKey of getClaimedGroupKeys(baseSelection[item.keyForList])) {
                            releasedGroupKeys.add(claimedGroupKey);
                        }
                        // An unchecked expense also leaves the groups checked while collapsed that hold it through its violations. Each of them keeps its check
                        // on its other expenses, which it stands for without their rows, so only the expense leaves it, and its check isn't released.
                        if (lookups.getSharedGroupKeys && !areAllMatchingItemsSelected && !updatedTransactions[item.keyForList]) {
                            const collapsedGroupKeys = [...releasedGroupKeys, ...lookups.getSharedGroupKeys(item)].filter(
                                (key) => isGroupEntry(key) && !!updatedTransactions[key]?.isSelected,
                            );
                            const uncheckedRow = baseSelection[item.keyForList] ?? lookups.buildSelectedEntry(item)[1];
                            const withRowUnchecked = uncheckRowInGroupEntries(updatedTransactions, item.keyForList, uncheckedRow, collapsedGroupKeys, lookups.getGroupCount);
                            for (const collapsedGroupKey of collapsedGroupKeys) {
                                if (withRowUnchecked[collapsedGroupKey]) {
                                    updatedTransactions[collapsedGroupKey] = withRowUnchecked[collapsedGroupKey];
                                    releasedGroupKeys.delete(collapsedGroupKey);
                                } else {
                                    releasedGroupKeys.add(collapsedGroupKey);
                                }
                            }
                        }
                        for (const [key, transaction] of Object.entries(updatedTransactions)) {
                            // Such a group has only its own entry, which goes with its check
                            if (!!lookups.getSharedGroupKeys && isGroupEntry(key) && releasedGroupKeys.has(key)) {
                                delete updatedTransactions[key];
                                continue;
                            }
                            const nextTransaction = releaseGroupChecks(transaction, releasedGroupKeys);
                            if (nextTransaction === transaction) {
                                continue;
                            }
                            if (nextTransaction.groupKey && nextTransaction.groupKey !== transaction.groupKey) {
                                movedGroupKeys.add(nextTransaction.groupKey);
                            }
                            updatedTransactions[key] = nextTransaction;
                        }

                        // Selecting every child individually is still a whole-group selection for delete, so stamp
                        // the parent key on siblings that were picked one by one and had no group key yet.
                        // A sibling stored under another group that shares it stays there.
                        for (const child of loadedChildren) {
                            const childEntry = child.keyForList ? updatedTransactions[child.keyForList] : undefined;
                            if (!childEntry || (!!lookups.getSharedGroupKeys && !!childEntry.groupKey && childEntry.groupKey !== groupKey)) {
                                continue;
                            }
                            updatedTransactions[child.keyForList] = {...childEntry, groupKey};
                        }
                        if (updatedTransactions[item.keyForList]) {
                            updatedTransactions[item.keyForList] = {...updatedTransactions[item.keyForList], groupKey};
                            // An expense checked again goes back into the groups checked while collapsed that it was unchecked out of
                            if (lookups.getSharedGroupKeys) {
                                Object.assign(updatedTransactions, recheckRowInGroupEntries(updatedTransactions, item.keyForList));
                            }
                        }
                    }

                    const stampedTransactions = stampGroupCoverageFlags({
                        selectedTransactions: updatedTransactions,
                        groupKey,
                        groupCount: groupKey ? lookups.getGroupCount(groupKey, parentGroup) : undefined,
                        loadedRows: loadedChildren,
                    });
                    // The other groups the expense sits in are recounted too. That includes the group it is stored under when it was clicked in another one,
                    // since a group whose expenses were all checked one by one reads as wholly selected without any header claim to release.
                    const storedGroupKey = baseSelection[item.keyForList]?.groupKey;
                    const recountedGroupKeys = new Set([...releasedGroupKeys, ...movedGroupKeys]);
                    if (storedGroupKey && isGroupEntry(storedGroupKey)) {
                        recountedGroupKeys.add(storedGroupKey);
                    }
                    recountedGroupKeys.delete(groupKey ?? '');
                    return recountGroupCoverage(stampedTransactions, [...recountedGroupKeys], lookups);
                }

                return updatedTransactions;
            }, commitOptions);
            return;
        }

        // Under select-all-matching, a group with fewer rows than its group-by count is excluded whole, because excluding only the loaded rows would leave the rest selected.
        const groupByCount = getGroupByCount(item, searchResultsData, item.keyForList);
        const isUncheckingPartlyLoadedGroup =
            type === CONST.SEARCH.DATA_TYPES.EXPENSE &&
            getAreAllMatchingItemsSelected() &&
            groupByCount !== undefined &&
            groupTransactions.length > 0 &&
            groupTransactions.length < groupByCount &&
            isGroupSelected(groupSelectionParams(item.keyForList, groupTransactions));
        const deselectedWithoutEntry: SelectedTransactions = {};
        if (isUncheckingPartlyLoadedGroup) {
            const [groupKey, groupEntry] = mapEmptyReportToSelectedEntry(item);
            deselectedWithoutEntry[groupKey] = groupEntry;
        }

        const lookups = readGroupLookups();
        applySelection(
            (selectedTransactions, {excludedTransactions, areAllMatchingItemsSelected}) => {
                if (groupTransactions.length === 0 && item.keyForList) {
                    const reportKey = item.keyForList;

                    if (item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                        return selectedTransactions;
                    }

                    if (selectedTransactions[reportKey]?.isSelected) {
                        // Where groups share expenses, the group's check can also sit on expenses it holds by their violations, which go with it
                        if (lookups.getSharedGroupKeys) {
                            const deselection = deselectSharedGroup(selectedTransactions, reportKey, [], lookups.getSharedGroupKeys);
                            return recountGroupCoverage(deselection.selectedTransactions, deselection.touchedGroupKeys, lookups);
                        }
                        const reducedSelectedTransactions: SelectedTransactions = {...selectedTransactions};
                        delete reducedSelectedTransactions[reportKey];
                        return reducedSelectedTransactions;
                    }

                    const [, emptyReportSelection] = mapEmptyReportToSelectedEntry(item);
                    const withGroupEntry = {...selectedTransactions, [reportKey]: emptyReportSelection};
                    if (!lookups.getSharedGroupKeys) {
                        return withGroupEntry;
                    }
                    // Its expenses aren't loaded, but one already selected can carry its violation, and the group's figures already count it.
                    // One unchecked out of another collapsed group is selected again by this check.
                    const withHeldRows = addGroupCheckToHeldRows(withGroupEntry, reportKey, emptyReportSelection.claimedGroupCount, new Set(), lookups.getSharedGroupKeys);
                    return recheckRowsOfCheckedGroup(withHeldRows, reportKey, new Set(), lookups.getSharedGroupKeys);
                }

                // A group selected before its children were fetched is stored under the group key. Once the children load,
                // deselecting has to clear that entry too, otherwise the group stays selected with no way to deselect it.
                const groupKey = item.keyForList;
                // Clearing a group-by group also clears selected rows a refresh left unloaded. A report carries all its expenses, so one missing from its rows has moved and stays selected.
                const getSelectedGroupRowKeys = () => (groupKey && isGroupEntry(groupKey) ? (getSelectedRowKeysByGroupKey(selectedTransactions).get(groupKey) ?? []) : []);

                if (isGroupSelected(groupSelectionParams(groupKey, groupTransactions, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected, lookups))) {
                    if (lookups.getSharedGroupKeys && groupKey) {
                        const deselection = deselectSharedGroup(
                            selectedTransactions,
                            groupKey,
                            groupTransactions.map((transaction) => transaction.keyForList),
                            lookups.getSharedGroupKeys,
                        );
                        return recountGroupCoverage(deselection.selectedTransactions, deselection.touchedGroupKeys, lookups);
                    }
                    const reducedSelectedTransactions: SelectedTransactions = {...selectedTransactions};
                    if (groupKey) {
                        delete reducedSelectedTransactions[groupKey];
                    }
                    for (const key of [...groupTransactions.map((transaction) => transaction.keyForList), ...getSelectedGroupRowKeys()]) {
                        delete reducedSelectedTransactions[key];
                    }
                    return reducedSelectedTransactions;
                }

                const selectableTransactions = groupTransactions.filter((transactionItem) => !isTransactionPendingDelete(transactionItem));
                if (selectableTransactions.length === 0) {
                    // Nothing under it can be checked, so the press clears whatever it still holds. Leaving any of it counts rows the checkbox does not show, and no checkbox is left to uncheck them.
                    const staleKeys: string[] = [];
                    for (const key of [groupKey, ...groupTransactions.map((transactionItem) => transactionItem.keyForList), ...getSelectedGroupRowKeys()]) {
                        if (key && selectedTransactions[key]) {
                            staleKeys.push(key);
                        }
                    }
                    if (staleKeys.length === 0) {
                        // Same map, not an equal one: the commit bails on identity, so this must not re-render every row.
                        return selectedTransactions;
                    }
                    const withoutStaleKeys = {...selectedTransactions};
                    for (const key of staleKeys) {
                        delete withoutStaleKeys[key];
                    }
                    return withoutStaleKeys;
                }
                const claimedGroupCountField = getClaimedGroupCountField(groupByCount);
                const stampedTransactions = stampGroupCoverageFlags({
                    selectedTransactions: {
                        ...selectedTransactions,
                        ...Object.fromEntries(
                            selectableTransactions.map((transactionItem) =>
                                buildHeaderCheckedEntry(transactionItem, item.keyForList, claimedGroupCountField, selectedTransactions[transactionItem.keyForList]),
                            ),
                        ),
                    },
                    groupKey,
                    groupCount: groupKey ? lookups.getGroupCount(groupKey, item) : undefined,
                    loadedRows: groupTransactions,
                });
                if (!lookups.getSharedGroupKeys || !groupKey) {
                    return stampedTransactions;
                }
                // An expense already selected that the group holds on a page it hasn't loaded is counted in the group's figures, so it joins the group's check.
                // One unchecked out of another collapsed group is selected again by this check.
                const loadedRowKeys = new Set(groupTransactions.map((transactionItem) => transactionItem.keyForList));
                const withHeldRows = addGroupCheckToHeldRows(stampedTransactions, groupKey, groupByCount, loadedRowKeys, lookups.getSharedGroupKeys);
                return recheckRowsOfCheckedGroup(withHeldRows, groupKey, loadedRowKeys, lookups.getSharedGroupKeys);
                // A report row's own selection is derived from `selectedReports`, so this one commit has to re-derive it.
            },
            {...commitOptions, ...(isExpenseReportType ? {data: filteredData} : {}), deselectedWithoutEntry},
        );
    };

    const toggleAll: SearchRowSelectionActionsValue['toggleAll'] = () => {
        // Read once, so the session and the selection cannot act on two different answers.
        const isClearing = Object.keys(getSelectedTransactions()).length > 0;
        if (isClearing) {
            rangeApi.clearAnchor();
        } else {
            rangeApi.seedFullRange();
        }
        const lookups = readGroupLookups();
        applySelection(
            () => {
                if (isClearing) {
                    return {};
                }

                if (areItemsGrouped && isGroupedItemArray(filteredData)) {
                    // A row a later group also lists is written again for it, so it carries the claims of the groups written before.
                    const selectedSoFar: SelectedTransactions = {};
                    const allSelections: Array<[string, SelectedTransactionInfo]> = filteredData.flatMap((item) => {
                        if (item.transactions.length === 0 && item.keyForList) {
                            if (item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                                return [];
                            }
                            return [mapEmptyReportToSelectedEntry(item)];
                        }
                        const entries: Array<[string, SelectedTransactionInfo]> = [];
                        const selectableTransactions = item.transactions.filter((transactionItem) => !isTransactionPendingDelete(transactionItem));
                        const claimedGroupCountField = getClaimedGroupCountField(getGroupByCount(item, searchResultsData, item.keyForList));
                        for (const transactionItem of selectableTransactions) {
                            entries.push(buildHeaderCheckedEntry(transactionItem, item.keyForList, claimedGroupCountField, selectedSoFar[transactionItem.keyForList]));
                        }
                        const groupEntries = Object.entries(
                            stampGroupCoverageFlags({
                                selectedTransactions: Object.fromEntries(entries),
                                groupKey: item.keyForList,
                                groupCount: lookups.getGroupCount(item.keyForList, item),
                                loadedRows: item.transactions,
                            }),
                        );
                        for (const [key, entry] of groupEntries) {
                            selectedSoFar[key] = entry;
                        }
                        return groupEntries;
                    });
                    return Object.fromEntries(allSelections);
                }

                // When items are not grouped, data is TransactionListItemType[] not TransactionGroupListItemType[]
                const entries: Array<[string, SelectedTransactionInfo]> = [];
                for (const transactionItem of filteredData) {
                    if (!isTransactionListItemType(transactionItem)) {
                        continue;
                    }
                    if (isTransactionPendingDelete(transactionItem)) {
                        continue;
                    }
                    entries.push(buildSelectedEntry(transactionItem));
                }
                return Object.fromEntries(entries);
            },
            // Selecting writes like every other path, so the rows it checks stop being excluded. Clearing turns select-all-matching off instead.
            isClearing ? {data: filteredData, totalSelectableItemsCount} : {...commitOptions, data: filteredData},
        );
    };

    useReconcileSelectionWithData({
        isFocused,
        type,
        areItemsGrouped,
        isExpenseReportType,
        getSharedGroupKeys,
        filteredData,
        searchResultsData,
        transactions,
        currentUserLogin,
        currentUserAccountID: accountID,
        selfDMReport,
        shouldReconcileExcludedTransactions:
            (type === CONST.SEARCH.DATA_TYPES.EXPENSE || isExpenseReportType) && !!searchResultsData && searchResults?.search?.isLoading === false && !searchResults?.errors,
    });
    useTurnOffSelectionModeWhenEmpty({isFocused, isMobileSelectionModeEnabled});
    useSyncMobileSelectionModeWithScreenSize({isFocused, isMobileSelectionModeEnabled, isSearchResultsEmpty});
    useSyncSelectedReports(filteredData);

    // Every row reads these, and toggle/toggleAll close over whole Onyx collections that change while a report opens.
    // Read at the gesture so the context value never changes and rows don't re-render with it.
    const toggleRef = useRef(toggle);
    const toggleAllRef = useRef(toggleAll);
    useLayoutEffect(() => {
        toggleRef.current = toggle;
        toggleAllRef.current = toggleAll;
    });
    const rowSelectionActionsValue: SearchRowSelectionActionsValue = {
        toggle: (item, itemTransactions, shiftKey) => toggleRef.current(item, itemTransactions, shiftKey),
        toggleAll: () => toggleAllRef.current(),
    };

    return (
        <SearchRowSelectionActionsContext value={rowSelectionActionsValue}>
            <SearchShiftRangeGroupsContext value={shiftRangeGroupsActions}>{children}</SearchShiftRangeGroupsContext>
        </SearchRowSelectionActionsContext>
    );
}

export default SearchWriteActionsProvider;
