import getSearchTimeGroupingDateKey from '@libs/getSearchTimeGroupingDateKey';
import Log from '@libs/Log';
import {isSplitAction} from '@libs/ReportSecondaryActionUtils';
import {canHoldUnholdReportAction, canRejectReportAction, getReimbursableTotal, isMoneyRequestReport, isOneTransactionReport} from '@libs/ReportUtils';
import {buildSearchQueryJSON, buildSearchQueryString} from '@libs/SearchQueryUtils';
import {
    getGroupTotalsByBreakdown,
    getSelectedGroupFilterEntry,
    isGroupedItemArray,
    isGroupEntry,
    isTransactionGroupListItemType,
    isTransactionListItemType,
    isTransactionReportGroupListItemType,
    isTripListItemType,
    replaceIncludedFilterValues,
} from '@libs/SearchUIUtils';
import type {SearchDateRange, SearchGroupKey, SelectedGroupValueFilter} from '@libs/SearchUIUtils';
import type {ShiftRangeBatch} from '@libs/shiftRangeSelection';
import {getOriginalTransactionWithSplitInfo, hasValidModifiedAmount, isExpenseUnreported, isOnHold, isTransactionPendingDelete} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {Report, Rule, Transaction} from '@src/types/onyx';
import type {SearchGroupBase, SearchResultDataType} from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {deepEqual} from 'fast-equals';
import countBy from 'lodash/countBy';
import pickBy from 'lodash/pickBy';

import type {OpenGroupKeys} from './hooks/useOpenGroupsRegistry';
import type {SearchListItem, TransactionGroupListItemType, TransactionListItemType, TransactionReportGroupListItemType} from './SearchList/ListItem/types';
import type {ASTNode, OtherGroupCheck, SearchData, SearchGroupBy, SearchQueryJSON, SelectedReports, SelectedTransactionInfo, SelectedTransactions} from './types';

/**
 * Group-by snapshot rows carry the total number of transactions in the group. That total can be larger than the
 * rows currently loaded when the query has a `limit:` smaller than the group.
 */
function getSearchGroupCount(group: SearchGroupBase | TransactionGroupListItemType | undefined): number | undefined {
    if (!group || !('count' in group) || typeof group.count !== 'number') {
        return undefined;
    }
    return group.count;
}

function getSearchGroupCountByKey(searchData: SearchResultDataType | undefined, groupKey: string | undefined): number | undefined {
    if (!searchData || !groupKey || !isGroupEntry(groupKey)) {
        return undefined;
    }
    return getSearchGroupCount(searchData[groupKey]);
}

/** The group-by search's count for a group, read from the search results by key when the list does not carry the group. */
function getGroupByCount(group: TransactionGroupListItemType | undefined, searchData?: SearchResultDataType, groupKey?: string): number | undefined {
    return getSearchGroupCount(group) ?? getSearchGroupCountByKey(searchData, groupKey);
}

/**
 * How many expenses a group holds when deciding what its selection covers. Once a group's own search has returned every expense, the rows it shows are the whole group,
 * even while the group-by count still holds an expense that left it, since nothing lowers that count until the group-by search runs again.
 * Those rows can still miss an expense added elsewhere, which is why a delete takes a group whole only once its selection covers the group-by count.
 * A group with more to load, or one the list does not carry, is measured by the group-by count.
 */
function resolveGroupCount(group: TransactionGroupListItemType | undefined, searchData?: SearchResultDataType, groupKey?: string): number | undefined {
    if (group && group.hasMoreTransactions === false) {
        return group.transactions.length;
    }
    return getGroupByCount(group, searchData, groupKey);
}

/** Whether a group holds rows that have not loaded yet. Its count still holds the loaded rows being deleted, so they count as loaded. */
function hasUnloadedGroupRows(groupCount: number | undefined, loadedRows: TransactionListItemType[]): boolean {
    return groupCount !== undefined && groupCount > loadedRows.length;
}

function areLoadedRowsSelected(selectedTransactions: SelectedTransactions, loadedRows: TransactionListItemType[]): boolean {
    return loadedRows.every((row) => isTransactionPendingDelete(row) || !!selectedTransactions[row.keyForList ?? row.transactionID]);
}

/** The count recorded on a group's rows when its selection last covered it, or undefined when it does not. */
function getCoveredGroupCount(selectedTransactions: SelectedTransactions, rowKeys: string[]): number | undefined {
    for (const key of rowKeys) {
        const entry = selectedTransactions[key];
        if (entry?.coveredGroupCount !== undefined) {
            return entry.coveredGroupCount;
        }
    }
    return undefined;
}

type StampGroupCoverageFlagsParams = {
    selectedTransactions: SelectedTransactions;
    groupKey: string | undefined;
    groupCount: number | undefined;

    /** The group's rows as loaded, including any being deleted */
    loadedRows: TransactionListItemType[];

    /** The count the group was covered at before this change, which lets a partly loaded group keep its coverage while rows only leave it */
    priorCoveredGroupCount?: number;
};

/**
 * The count a group is wholly selected at, or undefined. Kept rows can be stale, so only a fully loaded group with every row checked earns it, and a partly loaded one
 * keeps it only while every loaded row stays checked and its count has not risen. With no rows loaded, the selected rows are counted instead.
 * The count is the server's, rows being deleted included, since it only drops once the search runs again.
 */
function getWholeGroupCoverage({selectedTransactions, groupKey, groupCount, loadedRows, priorCoveredGroupCount}: StampGroupCoverageFlagsParams): number | undefined {
    if (loadedRows.length === 0) {
        const selectedRowCount = Object.entries(selectedTransactions).filter(([key, transaction]) => key !== groupKey && transaction.groupKey === groupKey).length;
        return selectedRowCount > 0 && selectedRowCount === groupCount ? groupCount : undefined;
    }
    if (loadedRows.every((row) => isTransactionPendingDelete(row)) || !areLoadedRowsSelected(selectedTransactions, loadedRows)) {
        return undefined;
    }
    if (!hasUnloadedGroupRows(groupCount, loadedRows)) {
        return loadedRows.length;
    }
    return priorCoveredGroupCount !== undefined && groupCount !== undefined && groupCount <= priorCoveredGroupCount ? groupCount : undefined;
}

/**
 * Sets `isEntireGroupSelected`, with the count it holds at, on every row of the group.
 * A `limit:` that leaves children unloaded must not make a group look whole, so a partly loaded group is whole only while it keeps coverage it had.
 * `isSelectedViaGroup` is left alone so export can still treat a group-row click as a group export.
 */
function stampGroupCoverageFlags({selectedTransactions, groupKey, groupCount, loadedRows, priorCoveredGroupCount}: StampGroupCoverageFlagsParams): SelectedTransactions {
    if (!groupKey) {
        return selectedTransactions;
    }

    const coveredGroupCount = getWholeGroupCoverage({selectedTransactions, groupKey, groupCount, loadedRows, priorCoveredGroupCount});
    const isEntireGroupSelected = coveredGroupCount !== undefined;
    const nextSelectedTransactions = {...selectedTransactions};
    for (const [key, transaction] of Object.entries(nextSelectedTransactions)) {
        if (key !== groupKey && transaction.groupKey !== groupKey) {
            continue;
        }
        nextSelectedTransactions[key] = {...transaction, groupKey, isEntireGroupSelected, coveredGroupCount};
    }

    return nextSelectedTransactions;
}

type MapTransactionItemToSelectedEntryParams = {
    /** The transaction row being added to the selection */
    item: TransactionListItemType;

    /** Live Onyx transaction for the row, used for hold/split checks */
    itemTransaction: OnyxEntry<Transaction>;

    /** Original transaction when the row is a split, used to derive split info */
    originalItemTransaction: OnyxEntry<Transaction>;

    /** Email of the current user */
    currentUserLogin: string;

    currentUserAccountID: number;

    /** The current user's self-DM report, used as the parent for unreported (track) expenses */
    selfDMReport: OnyxEntry<Report>;

    /** Keep the amount signed instead of taking its absolute value */
    allowNegativeAmount: boolean;

    /** The row's parent report, used for split eligibility */
    parentReport: OnyxEntry<Report> | undefined;

    /** Approval workflow rules, used for split eligibility */
    rules: OnyxCollection<Rule>;
};

/**
 * Builds the `[keyForList, SelectedTransactionInfo]` entry for a single transaction row, precomputing the
 * per-row action flags (hold/unhold, reject, split, etc.) that the selection footer and bulk
 * actions rely on.
 */
function mapTransactionItemToSelectedEntry({
    item,
    itemTransaction,
    originalItemTransaction,
    currentUserLogin,
    currentUserAccountID,
    selfDMReport,
    allowNegativeAmount,
    parentReport,
    rules,
}: MapTransactionItemToSelectedEntryParams): [string, SelectedTransactionInfo] {
    const {canHoldRequest, canUnholdRequest} = canHoldUnholdReportAction(
        item.report,
        item.reportAction,
        item.holdReportAction,
        item,
        item.policy,
        currentUserAccountID,
        rules,
        item.reportOwnerLogin,
        item.reportManagerLogin,
    );
    const canRejectRequest = item.report ? canRejectReportAction(item.report, currentUserAccountID, item.policy) : false;
    const amount = hasValidModifiedAmount(item) ? Number(item.modifiedAmount) : item.amount;
    const isUnreported = isExpenseUnreported(item);
    const reportForSplit = item.report ?? (isUnreported ? selfDMReport : undefined);

    return [
        item.keyForList,
        {
            transaction: item,
            isSelected: true,
            canReject: canRejectRequest,
            canHold: canHoldRequest,
            isHeld: isOnHold(item),
            canUnhold: canUnholdRequest,
            canSplit: isSplitAction({
                report: reportForSplit,
                reportTransactions: [itemTransaction],
                originalTransaction: originalItemTransaction,
                currentUserLogin,
                currentUserAccountID,
                rules,
                reportOwnerLogin: item.reportOwnerLogin,
                reportManagerLogin: item.reportManagerLogin,
                policy: item.policy,
                parentReport,
            }),
            hasBeenSplit: getOriginalTransactionWithSplitInfo(itemTransaction, originalItemTransaction).isExpenseSplit,
            action: item.action,
            groupCurrency: item.groupCurrency,
            groupExchangeRate: item.groupExchangeRate,
            currencyConversionRate: item.currencyConversionRate,
            reportID: item.reportID,
            policyID: item.report?.policyID,
            amount: allowNegativeAmount ? amount : Math.abs(amount),
            displayAmount: item.formattedTotal,
            groupAmount: item.groupAmount,
            currency: item.currency,
            isFromOneTransactionReport: isOneTransactionReport(item.report),
            ownerAccountID: item.reportAction?.actorAccountID,
            reportAction: item.reportAction,
            report: item.report,
        },
    ];
}

function mapEmptyReportToSelectedEntry(item: TransactionReportGroupListItemType | TransactionGroupListItemType): [string, SelectedTransactionInfo] {
    if (isTransactionReportGroupListItemType(item)) {
        return [
            item.keyForList ?? '',
            buildGroupSelectedEntry({
                amount: item.totalDisplaySpend ?? item.total ?? 0,
                displayAmount: item.totalDisplaySpend ?? 0,
                currency: item.currency ?? '',
                action: item.action ?? CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: item.reportID,
                policyID: item.policyID,
            }),
        ];
    }

    const total = item.total ?? 0;
    return [
        item.keyForList ?? '',
        {
            ...buildGroupSelectedEntry({
                amount: total,
                displayAmount: total,
                currency: item.currency ?? '',
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                reportID: item.reportID,
                policyID: item.policyID,
            }),
            claimedGroupCount: getSearchGroupCount(item),
            groupTotalsByBreakdown: getGroupTotalsByBreakdown(item),
        },
    ];
}

type BuildGroupSelectedEntryParams = {
    /** The group's total, which the selection's total adds up */
    amount: number;

    /** The group's total as the footer shows it */
    displayAmount: number;

    currency: string;

    action: ValueOf<typeof CONST.SEARCH.ACTION_TYPES>;

    /** Set only for a report row, since a group of expenses is not a report */
    reportID: string | undefined;

    /** The workspace the entry belongs to, and a placeholder policy stands in when there is none */
    policyID: string | undefined;
};

/** The entry of a group selected under its own key, which stands for every row in it. */
function buildGroupSelectedEntry({amount, displayAmount, currency, action, reportID, policyID}: BuildGroupSelectedEntryParams): SelectedTransactionInfo {
    return {
        isFromOneTransactionReport: false,
        isSelected: true,
        canHold: false,
        canSplit: false,
        canReject: false,
        hasBeenSplit: false,
        isHeld: false,
        canUnhold: false,
        action,
        reportID,
        policyID: policyID ?? CONST.POLICY.ID_FAKE,
        amount,
        displayAmount,
        currency,
        ...(currency ? {groupCurrency: currency} : {}),
    };
}

/** The entry of a group selected under its own key, built from the group-by figures */
function buildSearchGroupSelectedEntry(group: SearchGroupBase, policyID: string | undefined): SelectedTransactionInfo {
    return {
        ...buildGroupSelectedEntry({
            amount: group.total,
            displayAmount: group.total,
            currency: group.currency,
            action: CONST.SEARCH.ACTION_TYPES.VIEW,
            reportID: undefined,
            policyID,
        }),
        groupTotalsByBreakdown: getGroupTotalsByBreakdown(group),
    };
}

/** The group a row checked through its group header stands for, or undefined for a row checked on its own. */
function getClaimedGroupKey(transaction: SelectedTransactionInfo): SearchGroupKey | undefined {
    return transaction.isSelectedViaGroup && transaction.groupKey && isGroupEntry(transaction.groupKey) ? transaction.groupKey : undefined;
}

/** Every group whose header check covers a row: the group it is stored under, then any other group that shares the expense. */
function getClaimedGroupKeys(transaction: SelectedTransactionInfo | undefined): SearchGroupKey[] {
    if (!transaction) {
        return [];
    }
    const claimedGroupKey = getClaimedGroupKey(transaction);
    const otherGroupKeys = Object.keys(transaction.otherGroupChecks ?? {}).filter((groupKey): groupKey is SearchGroupKey => isGroupEntry(groupKey));
    return claimedGroupKey ? [claimedGroupKey, ...otherGroupKeys] : otherGroupKeys;
}

/** The other group checks as a field of a selected row, left out when there are none, since the selection's equality checks read an empty key as a change. */
function getOtherGroupChecksField(otherGroupChecks: Record<string, OtherGroupCheck> | undefined): {otherGroupChecks?: Record<string, OtherGroupCheck>} {
    return otherGroupChecks && !isEmptyObject(otherGroupChecks) ? {otherGroupChecks: {...otherGroupChecks}} : {};
}

/** The count a row's header check on a group was made at, whether the row is stored under that group or lists it among its other checks. */
function getGroupCheckCount(transaction: SelectedTransactionInfo, groupKey: string): number | undefined {
    return getClaimedGroupKey(transaction) === groupKey ? transaction.claimedGroupCount : transaction.otherGroupChecks?.[groupKey]?.claimedGroupCount;
}

/** Every header check covering a row other than the given group's, each at the count it was made at, which is what the row lists once that group's check is the one it is stored with. */
function getOtherGroupChecksExcept(transaction: SelectedTransactionInfo | undefined, groupKey: string | undefined): Record<string, OtherGroupCheck> {
    if (!transaction) {
        return {};
    }
    return Object.fromEntries(
        getClaimedGroupKeys(transaction)
            .filter((claimedGroupKey) => claimedGroupKey !== groupKey)
            .map((claimedGroupKey) => [claimedGroupKey, getClaimedGroupCountField(getGroupCheckCount(transaction, claimedGroupKey))]),
    );
}

/**
 * Ends the header checks of the given groups on a row, which stays selected. When the check the row is stored with ends while another group's check still
 * covers it, the row moves under that group, so a row is stored with a check whenever it has one. Returns the same row when none of the groups covers it.
 */
function releaseGroupChecks(transaction: SelectedTransactionInfo, groupKeys: ReadonlySet<string>): SelectedTransactionInfo {
    // Any grouping releases the group a row is stored under this way, a report included, so its key is not required to be a group key
    const isStoredCheckEnding = !!transaction.isSelectedViaGroup && !!transaction.groupKey && groupKeys.has(transaction.groupKey);
    const otherGroupChecks = Object.entries(transaction.otherGroupChecks ?? {});
    const remainingGroupChecks = otherGroupChecks.filter(([groupKey]) => !groupKeys.has(groupKey));
    if (!isStoredCheckEnding && remainingGroupChecks.length === otherGroupChecks.length) {
        return transaction;
    }
    const {otherGroupChecks: endedGroupChecks, ...withoutOtherGroupChecks} = transaction;
    if (!isStoredCheckEnding) {
        return {...withoutOtherGroupChecks, ...getOtherGroupChecksField(Object.fromEntries(remainingGroupChecks))};
    }
    const [nextGroupCheck, ...otherRemainingGroupChecks] = remainingGroupChecks;
    if (!nextGroupCheck) {
        const {claimedGroupCount, ...stillSelected} = withoutOtherGroupChecks;
        return {...stillSelected, isSelectedViaGroup: false};
    }
    // The coverage the row carried was its old group's, so the caller recounts it for the group it moves under
    const {claimedGroupCount, isEntireGroupSelected, coveredGroupCount, ...movedRow} = withoutOtherGroupChecks;
    const [nextGroupKey, {claimedGroupCount: nextClaimedGroupCount}] = nextGroupCheck;
    return {
        ...movedRow,
        groupKey: nextGroupKey,
        isSelectedViaGroup: true,
        ...getClaimedGroupCountField(nextClaimedGroupCount),
        ...getOtherGroupChecksField(Object.fromEntries(otherRemainingGroupChecks)),
    };
}

/** Each violation group's key by the violation it groups, so a row's violations tell which groups hold it, loaded or not. */
function getViolationGroupKeyByName(searchData: SearchResultDataType | undefined): Map<string, SearchGroupKey> {
    const groupKeyByViolationName = new Map<string, SearchGroupKey>();
    for (const [key, group] of Object.entries(searchData ?? {})) {
        if (isGroupEntry(key) && !!group && typeof group === 'object' && 'violation' in group && typeof group.violation === 'string') {
            groupKeyByViolationName.set(group.violation, key);
        }
    }
    return groupKeyByViolationName;
}

/**
 * The violation groups a row sits in, read from the violation names saved when its report was submitted or approved, which a list row has and a selection entry
 * keeps on the row it was checked from. The row's live violations can't tell this, since resolving a violation clears it there while the expense stays in the group.
 */
function getRowViolationGroupKeys(row: unknown, groupKeyByViolationName: ReadonlyMap<string, SearchGroupKey>): SearchGroupKey[] {
    const rowViolationNames: unknown = row && typeof row === 'object' && 'violationNames' in row ? row.violationNames : undefined;
    const violationNames: unknown[] = Array.isArray(rowViolationNames) ? rowViolationNames : [];
    const groupKeys = new Set<SearchGroupKey>();
    for (const name of violationNames) {
        const groupKey = typeof name === 'string' ? groupKeyByViolationName.get(name) : undefined;
        if (groupKey) {
            groupKeys.add(groupKey);
        }
    }
    return [...groupKeys];
}

/** The groups a row sits in, read from the row itself, which tells which groups hold an expense even while they are collapsed. */
type SharedGroupKeysLookup = (row: unknown) => SearchGroupKey[];

/**
 * Where one expense can sit in several groups, as with violations, which groups a row sits in. Undefined for any other grouping, which is how the
 * selection code tells the two apart.
 */
function getSharedGroupKeysLookup(doGroupsShareExpenses: boolean, searchData: SearchResultDataType | undefined): SharedGroupKeysLookup | undefined {
    if (!doGroupsShareExpenses) {
        return undefined;
    }
    // Reading the violation groups scans the whole snapshot, so it waits until a row is first looked up, which only a click, a range or a refresh does
    let groupKeyByViolationName: Map<string, SearchGroupKey> | undefined;
    return (row) => {
        groupKeyByViolationName ??= getViolationGroupKeyByName(searchData);
        return getRowViolationGroupKeys(row, groupKeyByViolationName);
    };
}

/**
 * Unchecks one group's header when groups share expenses. Only that group's check ends: an expense another checked group still holds stays selected and moves
 * under that group, while the group's other expenses are unchecked. Besides the group's loaded rows, every selected row stored under the group goes too,
 * since a refresh can leave one off the group's page. A group checked while collapsed holds the expenses its violations put in it, through its own entry.
 * Returns the groups an expense moved under, so their coverage can be recounted.
 */
function deselectSharedGroup(
    selectedTransactions: SelectedTransactions,
    groupKey: string,
    loadedRowKeys: string[],
    getSharedGroupKeys: SharedGroupKeysLookup,
): {selectedTransactions: SelectedTransactions; touchedGroupKeys: Set<string>} {
    const nextSelectedTransactions = {...selectedTransactions};
    delete nextSelectedTransactions[groupKey];
    const rowKeys = new Set(loadedRowKeys);
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        if (!isGroupEntry(key) && (transaction.groupKey === groupKey || getClaimedGroupKeys(transaction).some((claimedGroupKey) => claimedGroupKey === groupKey))) {
            rowKeys.add(key);
        }
    }
    const touchedGroupKeys = new Set<string>();
    const endedGroupKeys = new Set([groupKey]);
    for (const key of rowKeys) {
        const transaction = nextSelectedTransactions[key];
        if (!transaction) {
            continue;
        }
        // A row checked on its own in this group loses that check as it would a header check, so it moves under another group's check that still covers it
        const storedCheck = isRowCheckedOnItsOwnInGroup(transaction, groupKey) ? {...transaction, isSelectedViaGroup: true} : transaction;
        let releasedTransaction = releaseGroupChecks(storedCheck, endedGroupKeys);
        // A row checked on its own in another group stays checked there, unless this group lists it, since its header counts that check and has to be able to clear it
        const isKeptByItsOwnCheck =
            !loadedRowKeys.includes(key) && !!transaction.groupKey && transaction.groupKey !== groupKey && isRowCheckedOnItsOwnInGroup(transaction, transaction.groupKey);
        if (getClaimedGroupKeys(releasedTransaction).length === 0 && !isKeptByItsOwnCheck) {
            // A collapsed group's entry holds the expense through the expense's violations, so the expense moves under that group's check
            const holdingGroupKey = getSharedGroupKeys(transaction.transaction).find(
                (violationGroupKey) => violationGroupKey !== groupKey && !!nextSelectedTransactions[violationGroupKey]?.isSelected,
            );
            if (!holdingGroupKey) {
                delete nextSelectedTransactions[key];
                continue;
            }
            const {isEntireGroupSelected, coveredGroupCount, ...rest} = releasedTransaction;
            releasedTransaction = {
                ...rest,
                groupKey: holdingGroupKey,
                isSelectedViaGroup: true,
                ...getClaimedGroupCountField(nextSelectedTransactions[holdingGroupKey]?.claimedGroupCount),
            };
        }
        if (releasedTransaction.groupKey && releasedTransaction.groupKey !== transaction.groupKey) {
            touchedGroupKeys.add(releasedTransaction.groupKey);
        }
        nextSelectedTransactions[key] = releasedTransaction;
    }
    return {selectedTransactions: nextSelectedTransactions, touchedGroupKeys};
}

/**
 * Records a group's new header check on the expenses already selected that the group holds by their violations but doesn't list among its loaded rows,
 * such as an expense checked on its own under another group before this group was checked while collapsed. The group's own figures already count
 * such an expense, so the expense lists this group among its other checks and stays stored where it was, which keeps one checked on its own checked
 * in the group it was checked in. Left as it was, the footer and the bar would add it to the group's figures a second time.
 */
function addGroupCheckToHeldRows(
    selectedTransactions: SelectedTransactions,
    groupKey: string,
    claimedGroupCount: number | undefined,
    loadedRowKeys: ReadonlySet<string>,
    getSharedGroupKeys: SharedGroupKeysLookup,
): SelectedTransactions {
    const nextSelectedTransactions = {...selectedTransactions};
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        const isHeldByGroup = getSharedGroupKeys(transaction.transaction).some((sharedGroupKey) => sharedGroupKey === groupKey);
        const isAlreadyChecked = getClaimedGroupKeys(transaction).some((claimedGroupKey) => claimedGroupKey === groupKey);
        if (isGroupEntry(key) || loadedRowKeys.has(key) || !transaction.isSelected || !isHeldByGroup || isAlreadyChecked) {
            continue;
        }
        nextSelectedTransactions[key] = {...transaction, otherGroupChecks: {...transaction.otherGroupChecks, [groupKey]: getClaimedGroupCountField(claimedGroupCount)}};
    }
    return nextSelectedTransactions;
}

/** Whether a row was checked on its own in the given group, which other groups' header checks on the row leave in place. */
function isRowCheckedOnItsOwnInGroup(transaction: SelectedTransactionInfo | undefined, groupKey: string): boolean {
    return !!transaction?.isSelected && !transaction.isSelectedViaGroup && transaction.groupKey === groupKey;
}

/** How many of a group's expenses its entry still stands for: a group checked while collapsed leaves out the expenses unchecked out of it since then. */
function getCheckedGroupCount(groupCount: number, groupEntry: SelectedTransactionInfo | undefined): number {
    return Math.max(groupCount - Object.keys(groupEntry?.uncheckedRows ?? {}).length, 0);
}

/** Whether a group checked while collapsed had any of its expenses unchecked since then, which leaves it partly selected. */
function hasUncheckedRows(groupEntry: SelectedTransactionInfo | undefined): boolean {
    return !!groupEntry?.uncheckedRows && !isEmptyObject(groupEntry.uncheckedRows);
}

/**
 * Unchecks one expense out of the given groups checked while collapsed, each of which keeps its check on its other expenses. Their rows aren't loaded, so
 * the group's entry lists the expense as one it leaves out. A group left with none of its expenses is unchecked.
 */
function uncheckRowInGroupEntries(
    selectedTransactions: SelectedTransactions,
    rowKey: string,
    row: SelectedTransactionInfo,
    groupKeys: Iterable<string>,
    getGroupCount: (groupKey: string) => number | undefined,
): SelectedTransactions {
    const nextSelectedTransactions = {...selectedTransactions};
    for (const groupKey of groupKeys) {
        const groupEntry = nextSelectedTransactions[groupKey];
        if (!isGroupEntry(groupKey) || !groupEntry?.isSelected) {
            continue;
        }
        const uncheckedRows = {...groupEntry.uncheckedRows, [rowKey]: row};
        const groupCount = getGroupCount(groupKey) ?? groupEntry.claimedGroupCount;
        if (groupCount !== undefined && Object.keys(uncheckedRows).length >= groupCount) {
            delete nextSelectedTransactions[groupKey];
            continue;
        }
        nextSelectedTransactions[groupKey] = {...groupEntry, uncheckedRows};
    }
    return nextSelectedTransactions;
}

/**
 * Checks an expense again in the groups checked while collapsed that it was unchecked out of. Their checks cover it once more, so a row of its own lists them
 * among its other checks, as it would had it been selected when they were checked, or the footer and the bar would count it a second time. Without a row of
 * its own, the groups' entries are all that check it.
 */
function recheckRowInGroupEntries(selectedTransactions: SelectedTransactions, rowKey: string): SelectedTransactions {
    const row = selectedTransactions[rowKey];
    const nextSelectedTransactions = {...selectedTransactions};
    const otherGroupChecks: Record<string, OtherGroupCheck> = {
        ...row?.otherGroupChecks,
    };
    for (const [groupKey, groupEntry] of Object.entries(selectedTransactions)) {
        if (!isGroupEntry(groupKey) || !groupEntry.uncheckedRows?.[rowKey]) {
            continue;
        }
        const {[rowKey]: recheckedRow, ...uncheckedRows} = groupEntry.uncheckedRows;
        nextSelectedTransactions[groupKey] = {...groupEntry, uncheckedRows: isEmptyObject(uncheckedRows) ? undefined : uncheckedRows};
        if (row && row.groupKey !== groupKey) {
            otherGroupChecks[groupKey] = getClaimedGroupCountField(groupEntry.claimedGroupCount);
        }
    }
    if (row) {
        nextSelectedTransactions[rowKey] = {
            ...row,
            ...getOtherGroupChecksField(otherGroupChecks),
        };
    }
    return nextSelectedTransactions;
}

/**
 * Checks again the expenses unchecked out of groups checked while collapsed that a group's new header check selects: its loaded rows, and those it holds
 * by their violations, which a collapsed group's check stands for without their rows. Left listed, they would be left out of counts, totals and exports.
 */
function recheckRowsOfCheckedGroup(
    selectedTransactions: SelectedTransactions,
    groupKey: string,
    loadedRowKeys: ReadonlySet<string>,
    getSharedGroupKeys: SharedGroupKeysLookup,
): SelectedTransactions {
    let nextSelectedTransactions = selectedTransactions;
    for (const [rowKey, row] of Object.entries(getUncheckedRowsOfGroupEntries(selectedTransactions))) {
        if (loadedRowKeys.has(rowKey) || getSharedGroupKeys(row.transaction).some((sharedGroupKey) => sharedGroupKey === groupKey)) {
            nextSelectedTransactions = recheckRowInGroupEntries(nextSelectedTransactions, rowKey);
        }
    }
    return nextSelectedTransactions;
}

/** The expenses unchecked out of the selected groups checked while collapsed, once each, which the groups' own figures still count. */
function getUncheckedRowsOfGroupEntries(selectedTransactions: SelectedTransactions): Record<string, SelectedTransactionInfo> {
    const uncheckedRows: Record<string, SelectedTransactionInfo> = {};
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        if (isGroupEntry(key) && transaction.isSelected && transaction.uncheckedRows) {
            Object.assign(uncheckedRows, transaction.uncheckedRows);
        }
    }
    return uncheckedRows;
}

/**
 * Rows checked again inside a group excluded whole from Select all. The group's exclusion still takes them off with the rest of the group,
 * so a count or a total adds them back.
 */
function getRowsCheckedInExcludedGroups(selectedTransactions: SelectedTransactions, excludedTransactions: SelectedTransactions): SelectedTransactions {
    const rows: SelectedTransactions = {};
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        if (!isGroupEntry(key) && transaction.isSelected && !!transaction.groupKey && isGroupEntry(transaction.groupKey) && Object.hasOwn(excludedTransactions, transaction.groupKey)) {
            rows[key] = transaction;
        }
    }
    return rows;
}

/** The lower of two counts, either of which can be missing. */
function getLowerCount(firstCount: number | undefined, secondCount: number | undefined): number | undefined {
    if (firstCount === undefined || secondCount === undefined) {
        return firstCount ?? secondCount;
    }
    return Math.min(firstCount, secondCount);
}

/** A group's count as a field of a selected row. The key is left out when there is no count, because the selection's equality checks read an undefined key as a change. */
function getClaimedGroupCountField(claimedGroupCount: number | undefined): {claimedGroupCount?: number} {
    return claimedGroupCount === undefined ? {} : {claimedGroupCount};
}

type GroupClaim = {
    isEntireGroupSelected: boolean;
    claimedGroupCount: number | undefined;
};

/**
 * For each group checked through its header, whether any of its rows records the group as wholly selected, and the lowest count they were checked at.
 * Where groups share expenses, a row also lists the other groups whose check covers it, each with its own count, since the groups' sizes differ.
 */
function getGroupClaims(selectedTransactions: SelectedTransactions): Map<SearchGroupKey, GroupClaim> {
    const claimByGroupKey = new Map<SearchGroupKey, GroupClaim>();
    for (const transaction of Object.values(selectedTransactions)) {
        const groupKey = getClaimedGroupKey(transaction);
        for (const [otherGroupKey, {claimedGroupCount}] of Object.entries(transaction.otherGroupChecks ?? {})) {
            if (!isGroupEntry(otherGroupKey)) {
                continue;
            }
            const otherClaim = claimByGroupKey.get(otherGroupKey) ?? {isEntireGroupSelected: false, claimedGroupCount: undefined};
            otherClaim.claimedGroupCount = getLowerCount(otherClaim.claimedGroupCount, claimedGroupCount);
            claimByGroupKey.set(otherGroupKey, otherClaim);
        }
        if (!groupKey) {
            continue;
        }
        const claim = claimByGroupKey.get(groupKey) ?? {isEntireGroupSelected: false, claimedGroupCount: undefined};
        claim.isEntireGroupSelected = claim.isEntireGroupSelected || !!transaction.isEntireGroupSelected;
        claim.claimedGroupCount = getLowerCount(claim.claimedGroupCount, transaction.claimedGroupCount);
        claimByGroupKey.set(groupKey, claim);
    }
    return claimByGroupKey;
}

/** The keys of the selected rows in each group, whether the group's rows are loaded or not. */
function getSelectedRowKeysByGroupKey(selectedTransactions: SelectedTransactions): Map<string, string[]> {
    const rowKeysByGroupKey = new Map<string, string[]>();
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        if (!transaction.groupKey || isGroupEntry(key)) {
            continue;
        }
        const rowKeys = rowKeysByGroupKey.get(transaction.groupKey);
        if (rowKeys) {
            rowKeys.push(key);
        } else {
            rowKeysByGroupKey.set(transaction.groupKey, [key]);
        }
    }
    return rowKeysByGroupKey;
}

/**
 * A header check stands for every row of the group, as an export reads it, so until the stamp finds the group wholly selected, one entry for the whole group replaces its rows.
 * So does a wholly selected group whose rows outnumber its count, since some left it unseen. Under Select all every action sends the query, so nothing is merged.
 */
function mergeRowsIntoPartlyLoadedGroups(
    selectedTransactions: SelectedTransactions,
    searchData: SearchResultDataType | undefined,
    areAllMatchingItemsSelected: boolean,
): SelectedTransactions {
    if (areAllMatchingItemsSelected) {
        return selectedTransactions;
    }
    const partlyLoadedGroups = new Map<SearchGroupKey, {group: SearchGroupBase; rowKeys: string[]}>();
    const rowKeysByGroupKey = getSelectedRowKeysByGroupKey(selectedTransactions);
    for (const [groupKey, rowKeys] of rowKeysByGroupKey) {
        if (!isGroupEntry(groupKey)) {
            continue;
        }
        const group = searchData?.[groupKey];
        const groupCount = getSearchGroupCount(group);
        if (!group || groupCount === undefined) {
            continue;
        }
        const isWhollySelected = rowKeys.some((key) => !!selectedTransactions[key].isEntireGroupSelected);
        const isClaimStillLoading = !isWhollySelected && rowKeys.some((key) => getClaimedGroupKey(selectedTransactions[key]) === groupKey);
        const hasRowsThatLeft = isWhollySelected && rowKeys.length > groupCount && rowKeys.some((key) => !!selectedTransactions[key].isKeptOffPage);
        if (isClaimStillLoading || hasRowsThatLeft) {
            partlyLoadedGroups.set(groupKey, {group, rowKeys});
        }
    }
    // Where groups share expenses, checking a second header stores the rows under it, so a group checked earlier can be named only among
    // the rows' other claims. When fewer rows claim it than it holds, the rest are still loading and its entry has to stand for them too.
    const otherClaimRowKeysByGroupKey = new Map<SearchGroupKey, string[]>();
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        if (isGroupEntry(key)) {
            continue;
        }
        for (const groupKey of Object.keys(transaction.otherGroupChecks ?? {})) {
            if (!isGroupEntry(groupKey) || rowKeysByGroupKey.has(groupKey) || Object.hasOwn(selectedTransactions, groupKey)) {
                continue;
            }
            const rowKeys = otherClaimRowKeysByGroupKey.get(groupKey);
            if (rowKeys) {
                rowKeys.push(key);
            } else {
                otherClaimRowKeysByGroupKey.set(groupKey, [key]);
            }
        }
    }
    for (const [groupKey, rowKeys] of otherClaimRowKeysByGroupKey) {
        const group = searchData?.[groupKey];
        const groupCount = getSearchGroupCount(group);
        if (group && groupCount !== undefined && rowKeys.length < groupCount) {
            partlyLoadedGroups.set(groupKey, {group, rowKeys});
        }
    }
    // A group checked while collapsed counts every row it holds through its own entry, including one stored under another group. A partly loaded group's entry
    // below also counts a row checked on its own under another group that lists this group's check. A row stored with its own group's header check stays, since
    // it is that check's record.
    const isCountedByCheckedGroupEntry = (key: string, transaction: SelectedTransactionInfo) => {
        if (isGroupEntry(key)) {
            return false;
        }
        const isCheckedOnItsOwn = !getClaimedGroupKey(transaction);
        return getClaimedGroupKeys(transaction).some(
            (claimedGroupKey) => !!selectedTransactions[claimedGroupKey]?.isSelected || (isCheckedOnItsOwn && partlyLoadedGroups.has(claimedGroupKey)),
        );
    };
    if (partlyLoadedGroups.size === 0 && !Object.entries(selectedTransactions).some(([key, transaction]) => isCountedByCheckedGroupEntry(key, transaction))) {
        return selectedTransactions;
    }

    // The group's entry stands for every row in it, so a row of the group checked one by one would otherwise be counted a second time.
    const merged: SelectedTransactions = {};
    const rowsCountedByGroupEntry: SelectedTransactionInfo[] = [];
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        const groupKey = transaction.groupKey;
        if (isCountedByCheckedGroupEntry(key, transaction)) {
            rowsCountedByGroupEntry.push(transaction);
            continue;
        }
        if (!groupKey || !isGroupEntry(groupKey) || !partlyLoadedGroups.has(groupKey)) {
            merged[key] = transaction;
        }
    }
    for (const [groupKey, {group, rowKeys}] of partlyLoadedGroups) {
        const rows = rowKeys.map((key) => selectedTransactions[key]);
        const firstRowPolicyID = rows.at(0)?.policyID;
        // Where groups share expenses, the rows can be the only record that another group's header is checked, so the entry keeps those checks.
        const otherGroupChecks: Record<string, OtherGroupCheck> = {};
        for (const row of rows) {
            for (const [otherGroupKey, {claimedGroupCount}] of Object.entries(getOtherGroupChecksExcept(row, groupKey))) {
                otherGroupChecks[otherGroupKey] = getClaimedGroupCountField(getLowerCount(otherGroupChecks[otherGroupKey]?.claimedGroupCount, claimedGroupCount));
            }
        }
        // The Export menu reads the workspace, and whether every expense is from a one-expense report, to decide which options apply. That includes an expense
        // checked on its own that this entry counts in place of its own entry, whose amount the entry's total already holds.
        const heldRows = rowsCountedByGroupEntry.filter((transaction) => getClaimedGroupKeys(transaction).includes(groupKey));
        const exportedRows = [...rows, ...heldRows];
        // A group checked while collapsed keeps leaving out the expenses unchecked out of it, which the group's figures below still count
        const uncheckedRows = selectedTransactions[groupKey]?.uncheckedRows;
        merged[groupKey] = {
            ...buildSearchGroupSelectedEntry(group, exportedRows.every((row) => row.policyID === firstRowPolicyID) ? firstRowPolicyID : undefined),
            isFromOneTransactionReport: exportedRows.every((row) => row.isFromOneTransactionReport),
            ...getOtherGroupChecksField(otherGroupChecks),
            ...(uncheckedRows ? {uncheckedRows} : {}),
        };
    }
    return merged;
}

/** Whether a group's header check still stands, held by its rows or by the group's own entry */
function isGroupClaimStanding(selectedTransactions: SelectedTransactions, groupKey: string, groupClaims: ReadonlyMap<string, GroupClaim>): boolean {
    return groupClaims.has(groupKey) || !!selectedTransactions[groupKey]?.isSelected;
}

/** The group-by count a group's header check was made at */
function getGroupClaimCount(selectedTransactions: SelectedTransactions, groupKey: string, groupClaims: ReadonlyMap<string, GroupClaim>): number | undefined {
    return groupClaims.get(groupKey)?.claimedGroupCount ?? selectedTransactions[groupKey]?.claimedGroupCount;
}

/** Once no checked row is left to hold a group's header check, the group's own entry holds it for the rows not loaded yet */
function moveGroupClaimToGroupEntry(
    selectedTransactions: SelectedTransactions,
    previousSelection: SelectedTransactions,
    groupKey: SearchGroupKey,
    groupEntry: SelectedTransactionInfo,
): SelectedTransactions {
    if (isGroupClaimStanding(selectedTransactions, groupKey, getGroupClaims(selectedTransactions))) {
        return selectedTransactions;
    }
    const claimedGroupCount = getGroupClaimCount(previousSelection, groupKey, getGroupClaims(previousSelection));
    return {...selectedTransactions, [groupKey]: {...groupEntry, ...getClaimedGroupCountField(claimedGroupCount)}};
}

/** Drops the exclusions whose header check ended or whose row was checked again. Returns the given exclusions when every one is kept. */
function getExclusionsOfStandingGroupClaims(excludedTransactions: SelectedTransactions, selectedTransactions: SelectedTransactions): SelectedTransactions {
    if (isEmptyObject(excludedTransactions)) {
        return excludedTransactions;
    }
    const groupClaims = getGroupClaims(selectedTransactions);
    const keptExclusions: SelectedTransactions = pickBy(
        excludedTransactions,
        ({groupKey}, key) => !selectedTransactions[key]?.isSelected && !!groupKey && isGroupEntry(groupKey) && isGroupClaimStanding(selectedTransactions, groupKey, groupClaims),
    );
    return Object.keys(keptExclusions).length === Object.keys(excludedTransactions).length ? excludedTransactions : keptExclusions;
}

type DepartedExclusion = {
    key: string;
    exclusion: SelectedTransactionInfo;

    /** The group-by count that still held the row when it left the group */
    leftAtGroupCount: number;
};

/** The order the next row to leave its group takes */
function getNextDepartureOrder(excludedTransactions: SelectedTransactions): number {
    return Object.values(excludedTransactions).reduce((latestOrder, exclusion) => Math.max(latestOrder, exclusion.departureOrder ?? 0), 0) + 1;
}

/** The exclusion of a row its group lists again, without the record of it leaving */
function getExclusionWithoutDeparture({leftAtGroupCount, departureOrder, isDroppedFromGroupCount, ...exclusion}: SelectedTransactionInfo): SelectedTransactionInfo {
    return exclusion;
}

/**
 * Drops one departed unchecked row per expense the group-by count fell by, earliest departure first, since changes reach the server in order.
 * A returned row passes its drop to the earliest row still waiting, and the spent falls lower the counts the others wait on.
 */
function releaseDepartedExclusions(departedExclusions: DepartedExclusion[], otherExclusions: SelectedTransactions, groupByCount: number, returnedCount: number): SelectedTransactions {
    const exclusionsByDeparture = departedExclusions.toSorted(
        (first, second) => second.leftAtGroupCount - first.leftAtGroupCount || (first.exclusion.departureOrder ?? 0) - (second.exclusion.departureOrder ?? 0),
    );
    const highestLeftAtGroupCount = exclusionsByDeparture.at(0)?.leftAtGroupCount ?? groupByCount;
    const fallenBelowCount = exclusionsByDeparture.filter(({leftAtGroupCount}) => leftAtGroupCount > groupByCount).length;
    const fallCount = Math.max(0, Math.min(highestLeftAtGroupCount - groupByCount, fallenBelowCount));
    const droppedCount = Math.min(fallCount + returnedCount, exclusionsByDeparture.length);
    const holdAtCount = (exclusion: SelectedTransactionInfo, count: number) =>
        exclusion.claimedGroupCount === undefined ? exclusion : {...exclusion, claimedGroupCount: Math.min(exclusion.claimedGroupCount, count)};
    const keptExclusions: SelectedTransactions = {};
    for (const [key, exclusion] of Object.entries(otherExclusions)) {
        keptExclusions[key] = fallCount > 0 ? holdAtCount(exclusion, highestLeftAtGroupCount - fallCount) : exclusion;
    }
    for (const [index, departedExclusion] of exclusionsByDeparture.entries()) {
        const {key, exclusion, leftAtGroupCount} = departedExclusion;
        if (index < droppedCount) {
            keptExclusions[key] = {...exclusion, isDroppedFromGroupCount: true};
        } else {
            keptExclusions[key] = fallCount > 0 ? {...holdAtCount(exclusion, groupByCount), leftAtGroupCount: Math.min(leftAtGroupCount, groupByCount)} : exclusion;
        }
    }
    return keptExclusions;
}

/** The groups with rows unchecked from their header check that their count still holds */
function getGroupKeysWithUncheckedRows(excludedTransactions: SelectedTransactions): Set<string> {
    const groupKeys = new Set<string>();
    for (const exclusion of Object.values(excludedTransactions)) {
        if (exclusion.groupKey && !exclusion.isDroppedFromGroupCount) {
            groupKeys.add(exclusion.groupKey);
        }
    }
    return groupKeys;
}

/** The group a row was unchecked from, unless the row has been checked again since */
function getUncheckedRowGroupKey(key: string, exclusion: SelectedTransactionInfo, selection: SelectedTransactions): string | undefined {
    return isGroupEntry(key) || selection[key]?.isSelected ? undefined : exclusion.groupKey;
}

/**
 * The unchecked rows that a checked group's entry still counts, so they come off its count and total.
 * Under Select all there is no such entry, and the exclusions come off the server's figures instead.
 */
function getRowsExcludedFromGroupClaims(mergedSelection: SelectedTransactions, excludedTransactions: SelectedTransactions, areAllMatchingItemsSelected: boolean): SelectedTransactions {
    if (areAllMatchingItemsSelected) {
        return {};
    }
    return pickBy(excludedTransactions, (transaction, key) => {
        const groupKey = getUncheckedRowGroupKey(key, transaction, mergedSelection);
        return !transaction.isDroppedFromGroupCount && !!groupKey && isGroupEntry(groupKey) && !!mergedSelection[groupKey]?.isSelected;
    });
}

/** How many expenses the rows from getRowsExcludedFromGroupClaims take off the selected count. Rows that left a group unseen can outnumber what it still holds. */
function getExcludedRowCount(rowsExcludedFromGroupClaims: SelectedTransactions, searchData: SearchResultDataType | undefined): number {
    const rowCountByGroupKey = countBy(rowsExcludedFromGroupClaims, 'groupKey');
    return Object.entries(rowCountByGroupKey).reduce((total, [groupKey, rowCount]) => total + Math.min(rowCount, getSearchGroupCountByKey(searchData, groupKey) ?? 0), 0);
}

function isGroupSelection(key: string, transaction: SelectedTransactions[string]): boolean {
    // Where groups share expenses, a row can be checked through another group's header while stored under a group it was checked in on its own
    return key.startsWith(CONST.SEARCH.GROUP_PREFIX) || (!!transaction.isSelectedViaGroup && !!transaction.groupKey) || !!transaction.otherGroupChecks;
}

/**
 * How a selection made without Select all is exported. Use isGroupSelection rather than the key prefix, since loaded rows carry a header check too.
 * `transactionIDList` keeps the rows checked on their own, and `excludedTransactionIDList` the rows unchecked out of checked groups.
 */
function getGroupExportScope(
    queryJSON: SearchQueryJSON | undefined,
    selectedTransactions: SelectedTransactions,
    excludedTransactions: SelectedTransactions,
): {isGroupExport: boolean; transactionIDList: string[]; excludedTransactionIDList: string[]} {
    const selectedTransactionsKeys = Object.keys(selectedTransactions);
    const isGroupExport = !!queryJSON?.groupBy && Object.entries(selectedTransactions).some(([key, transaction]) => isGroupSelection(key, transaction));
    const exportedGroupKeys = new Set<string>(getGroupKeysSelectedViaGroup(selectedTransactions));
    return {
        isGroupExport,
        transactionIDList: isGroupExport ? selectedTransactionsKeys.filter((key) => !isGroupSelection(key, selectedTransactions[key])) : selectedTransactionsKeys,
        // A row that left its group can come back unseen, so every exclusion in an exported group is sent
        excludedTransactionIDList: [
            ...Object.keys(excludedTransactions).filter((key) => exportedGroupKeys.has(getUncheckedRowGroupKey(key, excludedTransactions[key], selectedTransactions) ?? '')),
            ...Object.keys(getUncheckedRowsOfGroupEntries(selectedTransactions)),
        ],
    };
}

type RowToggleWithinGroupClaimParams = {
    /** The clicked row's own key */
    rowKey: string;

    /** The group the clicked row belongs to */
    groupKey: string | undefined;

    /** How many rows the group holds, loaded or not */
    groupCount: number | undefined;

    /** The group's rows as loaded, including any being deleted */
    loadedRows: TransactionListItemType[];

    selectedTransactions: SelectedTransactions;

    excludedTransactions: SelectedTransactions;
};

/**
 * Whether a row click keeps its group's header check, which is all that stands for the rows not loaded yet. The clicked row becomes an exclusion, or stops being one.
 * A group with every row loaded doesn't need this, since its rows can all be selected one by one.
 */
function isRowToggledWithinGroupClaim({rowKey, groupKey, groupCount, loadedRows, selectedTransactions, excludedTransactions}: RowToggleWithinGroupClaimParams): boolean {
    if (!groupKey || !isGroupEntry(groupKey)) {
        return false;
    }
    const rowEntry = selectedTransactions[rowKey];
    if (!rowEntry?.isSelected) {
        return excludedTransactions[rowKey]?.groupKey === groupKey && isGroupClaimStanding(selectedTransactions, groupKey, getGroupClaims(selectedTransactions));
    }
    if (getClaimedGroupKey(rowEntry) !== groupKey || !!rowEntry.isEntireGroupSelected) {
        return false;
    }
    return hasUnloadedGroupRows(groupCount, loadedRows);
}

type PrepareTransactionsListParams = {
    /** The transaction row being toggled in the selection */
    item: TransactionListItemType;

    /** Live Onyx transaction for the row, used for hold/split checks */
    itemTransaction: OnyxEntry<Transaction>;

    /** Original transaction when the row is a split, used to derive split info */
    originalItemTransaction: OnyxEntry<Transaction>;

    /** Current selection map the row is toggled against */
    selectedTransactions: SelectedTransactions;

    /** Email of the current user */
    currentUserLogin: string;

    currentUserAccountID: number;

    /** The current user's self-DM report, used as the parent for unreported (track) expenses */
    selfDMReport: OnyxEntry<Report>;

    /** The row's parent report, used for split eligibility */
    parentReport: OnyxEntry<Report> | undefined;

    /** Approval workflow rules, used for split eligibility */
    rules: OnyxCollection<Rule>;
};

/**
 * Toggles a single transaction in the selection map: removes its entry when it is already selected, otherwise
 * adds it (built via `mapTransactionItemToSelectedEntry`). Returns the next selection map.
 */
function prepareTransactionsList({
    item,
    itemTransaction,
    originalItemTransaction,
    selectedTransactions,
    currentUserLogin,
    currentUserAccountID,
    selfDMReport,
    parentReport,
    rules,
}: PrepareTransactionsListParams) {
    if (selectedTransactions[item.keyForList]?.isSelected) {
        const {[item.keyForList]: omittedTransaction, ...transactions} = selectedTransactions;

        return transactions;
    }

    const [key, selectedInfo] = mapTransactionItemToSelectedEntry({
        item,
        itemTransaction,
        originalItemTransaction,
        currentUserLogin,
        currentUserAccountID,
        selfDMReport,
        allowNegativeAmount: false,
        parentReport,
        rules,
    });

    return {
        ...selectedTransactions,
        [key]: selectedInfo,
    };
}

/**
 * Derives `selectedReports` from the current selection + visible rows.
 *
 * Note: `selectedTransactionIDs` and `selectedTransactions` are two separate properties.
 * Setting or clearing one of them does not influence the other.
 * IDs should be used if transaction details are not required.
 */
function deriveSelectedReports(transactionIDs: SelectedTransactions, data: SearchData): SelectedReports[] {
    if (data.length && data.every(isTransactionReportGroupListItemType)) {
        const result: SelectedReports[] = [];
        for (const item of data) {
            if (!isMoneyRequestReport(item)) {
                continue;
            }
            const selectableTransactions = item.transactions.filter((transaction) => !isTransactionPendingDelete(transaction));
            const isSelected =
                item.transactions.length === 0
                    ? !!item.keyForList && transactionIDs[item.keyForList]?.isSelected
                    : selectableTransactions.length > 0 && selectableTransactions.every(({keyForList}) => transactionIDs[keyForList]?.isSelected);
            if (!isSelected) {
                continue;
            }
            result.push({
                reportID: item.reportID,
                action: item.action ?? CONST.SEARCH.ACTION_TYPES.VIEW,
                total: getReimbursableTotal({
                    total: item.total ?? CONST.DEFAULT_NUMBER_ID,
                    nonReimbursableTotal: item.nonReimbursableTotal,
                    reimbursableTotal: item.reimbursableTotal,
                }),
                policyID: item.policyID,
                canPay: item.canPay,
                canApprove: item.canApprove,
                canSubmit: item.canSubmit,
                canChangeApprover: item.canChangeApprover,
                canReject: item.canReject,
                currency: item.currency,
                chatReportID: item.chatReportID,
                managerID: item.managerID,
                ownerAccountID: item.ownerAccountID,
                parentReportActionID: item.parentReportActionID,
                parentReportID: item.parentReportID,
                type: item.type,
            });
        }
        return result;
    }
    if (data.length && data.every(isTransactionListItemType)) {
        const result: SelectedReports[] = [];
        for (const item of data) {
            if (!item.keyForList || !transactionIDs[item.keyForList]?.isSelected) {
                continue;
            }
            const total = hasValidModifiedAmount(item) ? Number(item.modifiedAmount) : (item.amount ?? CONST.DEFAULT_NUMBER_ID);
            result.push({
                reportID: item.reportID,
                action: item.action ?? CONST.SEARCH.ACTION_TYPES.VIEW,
                total,
                policyID: item.report?.policyID,
                canPay: item.canPay,
                canApprove: item.canApprove,
                canSubmit: item.canSubmit,
                canChangeApprover: item.canChangeApprover,
                // The expense's entry already ran the report-level reject check when the row was selected.
                canReject: transactionIDs[item.keyForList].canReject,
                currency: item.currency,
                chatReportID: item.report?.chatReportID,
                managerID: item.report?.managerID,
                ownerAccountID: item.report?.ownerAccountID,
                parentReportActionID: item.report?.parentReportActionID,
                parentReportID: item.report?.parentReportID,
                type: item.report?.type,
            });
        }
        return result;
    }
    return [];
}

type GroupSelectionParams = {
    /** The group's own key, which is where a group selected before its children loaded is stored */
    groupKey: string | undefined;

    /** The group's loaded rows */
    children: TransactionListItemType[];

    /** The rows with a selection entry of their own */
    selectedTransactions: SelectedTransactions;

    /** Rows taken back out of a wider selection */
    excludedTransactions: SelectedTransactions;

    /** Whether every matching item is selected, which checks rows that have no entry of their own */
    areAllMatchingItemsSelected: boolean;

    /** How many rows the group holds, loaded or not, or undefined where the group carries no count */
    groupCount: number | undefined;
};

/** Whether clicking a group's checkbox means "deselect": true once any row under it reads as checked. */
function isGroupSelected(params: GroupSelectionParams): boolean {
    const {isSelectAllChecked, isIndeterminate} = getGroupCheckboxState(params);
    return isSelectAllChecked || isIndeterminate;
}

/** What a group's checkbox shows: fully checked, and whether only some of its rows are. Rows being deleted count for neither. */
function getGroupCheckboxState({groupKey, children, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected, groupCount}: GroupSelectionParams): {
    isSelectAllChecked: boolean;
    isIndeterminate: boolean;
} {
    let selectableCount = 0;
    let checkedCount = 0;
    // Where groups share expenses, an expense checked only through another group's header is not checked in this group, so the checkbox shows this group's own check
    const isCheckedOnlyThroughOtherGroups = (rowKey: string) => {
        const claimedGroupKeys = getClaimedGroupKeys(selectedTransactions[rowKey]);
        return (
            !!groupKey &&
            claimedGroupKeys.length > 0 &&
            !claimedGroupKeys.some((claimedGroupKey) => claimedGroupKey === groupKey) &&
            !selectedTransactions[groupKey]?.isSelected &&
            !isRowCheckedOnItsOwnInGroup(selectedTransactions[rowKey], groupKey)
        );
    };
    for (const child of children) {
        if (isTransactionPendingDelete(child)) {
            continue;
        }
        selectableCount++;
        if (
            isRowChecked({rowKey: child.keyForList, parentGroupKey: groupKey, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected}) &&
            !isCheckedOnlyThroughOtherGroups(child.keyForList)
        ) {
            checkedCount++;
        }
    }
    // The group's own key answers for the rows it has not loaded, which is every row while none are.
    const areUnloadedRowsChecked = !!groupKey && isRowChecked({rowKey: groupKey, parentGroupKey: undefined, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected});
    // A group checked while collapsed that had some of its expenses unchecked since is only partly checked, wherever those expenses are.
    const hasGroupUncheckedRows = !!groupKey && areUnloadedRowsChecked && hasUncheckedRows(selectedTransactions[groupKey]);
    const hasUnloadedRows = hasUnloadedGroupRows(groupCount, children);
    const hasCheckedUnloadedRows = hasUnloadedRows && areUnloadedRowsChecked;
    // The rows not loaded are covered by the group's own key, Select all, a header check, or rows checked one by one that the stamp found to be every row of the group.
    const isGroupCoveredByLoadedRows = () =>
        !!groupKey &&
        children.some((child) => {
            const entry = selectedTransactions[child.keyForList];
            return !!entry && (getClaimedGroupKeys(entry).some((claimedGroupKey) => claimedGroupKey === groupKey) || (entry.groupKey === groupKey && !!entry.isEntireGroupSelected));
        });
    // A refresh can leave rows checked or unchecked one by one off the loaded page, and the header still has to show them.
    let loadedRowKeys: Set<string> | undefined;
    const isRowLeftOut = (key: string, entry: SelectedTransactionInfo) => {
        if (!groupKey || key === groupKey || entry.groupKey !== groupKey) {
            return false;
        }
        loadedRowKeys ??= new Set(children.map((child) => child.keyForList));
        return !loadedRowKeys.has(key);
    };
    // An unchecked row the group's count no longer holds takes nothing out of the check
    const hasExcludedRowLeftOut = () => Object.entries(excludedTransactions).some(([key, entry]) => !entry.isDroppedFromGroupCount && isRowLeftOut(key, entry));
    // A group listing no rows answers from its own key, less its unchecked rows. Select all ignores those, since it keeps them after they leave.
    if (children.length === 0) {
        const isCheckedWithRowsLeftOut = hasGroupUncheckedRows || (!areAllMatchingItemsSelected && hasCheckedUnloadedRows && hasExcludedRowLeftOut());
        return {isSelectAllChecked: areUnloadedRowsChecked && !isCheckedWithRowsLeftOut, isIndeterminate: isCheckedWithRowsLeftOut};
    }
    const hasCheckedRowLeftOut = () => Object.entries(selectedTransactions).some(([key, entry]) => !!entry.isSelected && isRowLeftOut(key, entry));
    const areUnloadedRowsCovered = () => !hasUnloadedRows || ((areUnloadedRowsChecked || isGroupCoveredByLoadedRows()) && !hasExcludedRowLeftOut());
    const isSelectAllChecked = selectableCount > 0 && checkedCount === selectableCount && areUnloadedRowsCovered() && !hasGroupUncheckedRows;
    return {isSelectAllChecked, isIndeterminate: !isSelectAllChecked && (checkedCount > 0 || hasCheckedUnloadedRows || hasGroupUncheckedRows || (hasUnloadedRows && hasCheckedRowLeftOut()))};
}

type RowCheckedParams = {
    /** The row's own selection key */
    rowKey: string;

    /** The group the row is rendered under, whose exclusion covers the row as well */
    parentGroupKey: string | undefined;

    /** The rows with a selection entry of their own */
    selectedTransactions: SelectedTransactions;

    /** Rows taken back out of a wider selection */
    excludedTransactions: SelectedTransactions;

    /** Whether every matching item is selected, which checks rows that have no entry of their own */
    areAllMatchingItemsSelected: boolean;
};

/** Whether a row's checkbox reads as checked, which is what a click has to toggle. */
function isRowChecked({rowKey, parentGroupKey, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected}: RowCheckedParams): boolean {
    // An entry of its own wins, since a row picked individually is not covered by anything wider.
    if (selectedTransactions[rowKey]?.isSelected) {
        return true;
    }
    if (Object.hasOwn(excludedTransactions, rowKey) || (!!parentGroupKey && Object.hasOwn(excludedTransactions, parentGroupKey))) {
        return false;
    }
    // Otherwise it is checked by whatever covers it: every matching item, or its group being selected as a whole, unless it was unchecked out of that group.
    const parentGroupEntry = parentGroupKey ? selectedTransactions[parentGroupKey] : undefined;
    return areAllMatchingItemsSelected || (!!parentGroupEntry?.isSelected && !parentGroupEntry.uncheckedRows?.[rowKey]);
}

/** Openness is the gate, not the rows: a closed group still carries the ones it loaded. */
function resolveGroupChildren(group: TransactionGroupListItemType, openGroupKeys: OpenGroupKeys): TransactionListItemType[] {
    return openGroupKeys.has(group.keyForList) ? group.transactions : [];
}

type ShiftRangeSource = {
    /** Each group header followed by the rows it carries, in visual order */
    items: Array<SearchData[number]>;

    childrenByGroupKey: Map<string, TransactionListItemType[]>;

    /** So a child's selection is stored and removed under the right parent */
    groupKeyByChildKey: Map<string, string>;
};

const NO_SELECTABLE_ROWS: Array<SearchData[number]> = [];

/** The rows selection can act on. Trip rows can't be selected, so a trip list has none. */
function getSelectableRows(data: SearchListItem[]): Array<SearchData[number]> {
    const isSelectable = (rows: SearchListItem[]): rows is Array<SearchData[number]> => !rows.some(isTripListItemType);
    return isSelectable(data) ? data : NO_SELECTABLE_ROWS;
}

/** One pass, so what a range spans and who owns each row cannot disagree. Flattens only in group-by views. */
function buildShiftRangeSource(sortedData: Array<SearchData[number]>, openGroupKeys: OpenGroupKeys, groupsAreHeaders: boolean): ShiftRangeSource {
    const childrenByGroupKey = new Map<string, TransactionListItemType[]>();
    const groupKeyByChildKey = new Map<string, string>();
    if (!groupsAreHeaders || !isGroupedItemArray(sortedData)) {
        return {items: sortedData, childrenByGroupKey, groupKeyByChildKey};
    }

    const items: Array<SearchData[number]> = [];
    for (const group of sortedData) {
        items.push(group);
        if (!group.keyForList) {
            continue;
        }
        const children = resolveGroupChildren(group, openGroupKeys);
        childrenByGroupKey.set(group.keyForList, children);
        for (const child of children) {
            items.push(child);
            if (child.keyForList) {
                groupKeyByChildKey.set(child.keyForList, group.keyForList);
            }
        }
    }
    return {items, childrenByGroupKey, groupKeyByChildKey};
}

type GroupLookups = {
    /** The group a child row belongs to, so its selection is stored and removed under the right parent */
    groupKeyByChildKey: ReadonlyMap<string, string>;

    /** Each group's rows as the range sees them */
    childrenByGroupKey: ReadonlyMap<string, TransactionListItemType[]>;

    /** Supplied by the provider, which is what reads Onyx for a row's action flags */
    buildSelectedEntry: (item: TransactionListItemType) => [string, SelectedTransactionInfo];

    /** How many expenses the group holds, which can be more or fewer than the rows it has loaded */
    getGroupCount: (groupKey: string) => number | undefined;

    /** Set where one expense can sit in several groups, so a row checked through one header keeps the other groups' checks on it */
    getSharedGroupKeys?: SharedGroupKeysLookup;
};

/** Undefined under select-all-matching, where the group is selected without its rows being known. */
function resolveGroupBlock(selection: SelectedTransactions, childKey: string, areAllMatchingItemsSelected: boolean, lookups: GroupLookups) {
    const groupKey = lookups.groupKeyByChildKey.get(childKey);
    if (!groupKey || areAllMatchingItemsSelected || !selection[groupKey]?.isSelected) {
        return undefined;
    }
    return {groupKey, loaded: lookups.childrenByGroupKey.get(groupKey) ?? []};
}

/** A group selected before its children loaded lives under its own key, so dropping one child means writing it out first. */
function spellOutGroupSelection(
    selection: SelectedTransactions,
    childKey: string,
    areAllMatchingItemsSelected: boolean,
    lookups: GroupLookups,
    excludedTransactions: SelectedTransactions | undefined,
): SelectedTransactions {
    const block = resolveGroupBlock(selection, childKey, areAllMatchingItemsSelected, lookups);
    if (!block) {
        return selection;
    }
    const {groupKey} = block;
    // Counted the same way the loop writes, so writing out can never delete the entry and put nothing back. An excluded row stays unchecked.
    const selectable = block.loaded.filter((child) => !isTransactionPendingDelete(child) && excludedTransactions?.[child.keyForList]?.groupKey !== groupKey);
    if (selectable.length === 0) {
        return selection;
    }
    // A group checked while collapsed that had expenses unchecked out of it keeps its entry while it has rows still to load, since its loaded rows can't
    // stand for those. The click takes the row out of the entry instead.
    if (hasUncheckedRows(selection[groupKey]) && hasUnloadedGroupRows(lookups.getGroupCount(groupKey), block.loaded)) {
        return selection;
    }
    const spelledOut: SelectedTransactions = {...selection};
    delete spelledOut[groupKey];
    for (const child of selectable) {
        const [key, info] = lookups.buildSelectedEntry(child);
        // No `isSelectedViaGroup`: the caller is about to drop one of these, so the group stops being a whole-group selection.
        spelledOut[key] = {...info, groupKey};
    }
    return spelledOut;
}

/**
 * The rows a shift+click range gives back that leave their group's header check as exclusions, as they do on a plain click.
 * The check ends instead when the range reached every row it holds and gives back the last one, since the rows not loaded yet come after it.
 */
function getRowsLeavingGroupClaims(batch: ShiftRangeBatch<SearchListItem>, selectedTransactions: SelectedTransactions, lookups: GroupLookups): SelectedTransactions {
    const selectedKeys = new Set(batch.toSelect.map((row) => row.keyForList));
    const givenBackKeys = new Set(batch.toDeselect.map((row) => row.keyForList));
    const isClaimKeptByGroupKey = new Map<SearchGroupKey, boolean>();
    const isClaimKept = (groupKey: SearchGroupKey) => {
        const loadedRows = lookups.childrenByGroupKey.get(groupKey) ?? [];
        if (!hasUnloadedGroupRows(lookups.getGroupCount(groupKey), loadedRows)) {
            return false;
        }
        const claimedKeys = loadedRows.map((row) => row.keyForList).filter((key) => !!selectedTransactions[key] && getClaimedGroupKey(selectedTransactions[key]) === groupKey);
        const lastClaimedKey = claimedKeys.at(-1);
        return (!!lastClaimedKey && !givenBackKeys.has(lastClaimedKey)) || claimedKeys.some((key) => !selectedKeys.has(key) && !givenBackKeys.has(key));
    };

    const leavingRows: SelectedTransactions = {};
    for (const {keyForList} of batch.toDeselect) {
        const rowEntry = keyForList ? selectedTransactions[keyForList] : undefined;
        const groupKey = rowEntry?.isSelected ? getClaimedGroupKey(rowEntry) : undefined;
        if (!keyForList || !rowEntry || !groupKey || !!rowEntry.isEntireGroupSelected || lookups.groupKeyByChildKey.get(keyForList) !== groupKey) {
            continue;
        }
        const isKept = isClaimKeptByGroupKey.get(groupKey) ?? isClaimKept(groupKey);
        isClaimKeptByGroupKey.set(groupKey, isKept);
        if (isKept) {
            leavingRows[keyForList] = rowEntry;
        }
    }
    return leavingRows;
}

/** What a shift+click range writes: the rows it covers selected, the rows it gave back dropped, and the same map back when neither happened. */
function applyShiftRangeBatchToSelection(
    batch: ShiftRangeBatch<SearchListItem>,
    selection: SelectedTransactions,
    areAllMatchingItemsSelected: boolean,
    lookups: GroupLookups,
    excludedTransactions?: SelectedTransactions,
    rowsLeavingGroupClaims?: SelectedTransactions,
): SelectedTransactions {
    let updated: SelectedTransactions = {...selection};
    let groupClaims: Map<SearchGroupKey, GroupClaim> | undefined;
    // Read once, so the range looks up only the rows unchecked out of a group rather than the whole selection for every row it checks
    const uncheckedRowKeys = new Set(Object.keys(getUncheckedRowsOfGroupEntries(selection)));
    // Returning the given map unchanged is what lets the commit bail on identity rather than re-render every row.
    let hasWritten = false;
    // Whole wins over partial, since that is the gesture a header click makes.
    const partialGroupKeys = new Set<string>();
    const wholeGroupKeys = new Set<string>();
    // Every group written under, with the rows it has loaded, so its coverage can be recounted once the batch is in.
    const touchedGroups = new Map<string, TransactionListItemType[]>();
    const touchGroup = (groupKey: string, loadedRows: TransactionListItemType[]) => {
        if (touchedGroups.has(groupKey)) {
            return;
        }
        touchedGroups.set(groupKey, loadedRows);
    };

    const dropKey = (key: string) => {
        if (!Object.hasOwn(updated, key)) {
            return;
        }
        delete updated[key];
        hasWritten = true;
    };

    // `blockGroupKey` is set only when a whole group row joins the range, which is what makes its children narrowable later.
    const addTransaction = (transaction: TransactionListItemType, blockGroupKey: string | undefined) => {
        if (!transaction.keyForList || isTransactionPendingDelete(transaction)) {
            return;
        }
        updated = spellOutGroupSelection(updated, transaction.keyForList, areAllMatchingItemsSelected, lookups, excludedTransactions);
        const [key, info] = lookups.buildSelectedEntry(transaction);
        const parentGroupKey = blockGroupKey ?? lookups.groupKeyByChildKey.get(transaction.keyForList);
        // A row stored under another group can already be covered by this group's header, so re-covering it leaves the row and both claims as they are.
        if (!!lookups.getSharedGroupKeys && !blockGroupKey && !!parentGroupKey && updated[key]?.groupKey !== parentGroupKey && !!updated[key]?.otherGroupChecks?.[parentGroupKey]) {
            return;
        }
        // A row the range only re-covers keeps its group claim. Only a row the range gives back makes the group partial.
        const isAlreadySelectedViaGroup = !!parentGroupKey && updated[key]?.groupKey === parentGroupKey && !!updated[key]?.isSelectedViaGroup;
        // A row unchecked from a standing header check goes back under it, as on a plain click
        let isBackUnderGroupClaim = false;
        let claimedGroupCount = isAlreadySelectedViaGroup ? updated[key]?.claimedGroupCount : undefined;
        if (
            !isAlreadySelectedViaGroup &&
            !blockGroupKey &&
            !areAllMatchingItemsSelected &&
            !lookups.getSharedGroupKeys &&
            !!parentGroupKey &&
            excludedTransactions?.[key]?.groupKey === parentGroupKey
        ) {
            groupClaims ??= getGroupClaims(selection);
            isBackUnderGroupClaim = isGroupClaimStanding(selection, parentGroupKey, groupClaims);
            claimedGroupCount = isBackUnderGroupClaim ? getGroupClaimCount(selection, parentGroupKey, groupClaims) : undefined;
            // The row holds the check from now on, so the group's own entry gives way
            if (isBackUnderGroupClaim) {
                dropKey(parentGroupKey);
            }
        }
        const isCoveredByGroupClaim = isAlreadySelectedViaGroup || isBackUnderGroupClaim;
        // A row another header already covers stays covered by it when this range checks the row through a group of its own.
        const otherGroupChecks = lookups.getSharedGroupKeys ? getOtherGroupChecksExcept(updated[key], parentGroupKey) : undefined;
        if (parentGroupKey) {
            if (blockGroupKey) {
                wholeGroupKeys.add(parentGroupKey);
            } else if (!isCoveredByGroupClaim) {
                partialGroupKeys.add(parentGroupKey);
            }
            touchGroup(parentGroupKey, lookups.childrenByGroupKey.get(parentGroupKey) ?? []);
        }
        const entry = parentGroupKey
            ? {
                  ...info,
                  groupKey: parentGroupKey,
                  isSelectedViaGroup: !!blockGroupKey || isCoveredByGroupClaim,
                  ...getClaimedGroupCountField(claimedGroupCount),
                  ...getOtherGroupChecksField(otherGroupChecks),
              }
            : info;
        // Re-covering a row is not a write, and coverage is recounted after the batch, so it is left out of the comparison.
        if (deepEqual({...updated[key], isEntireGroupSelected: undefined, coveredGroupCount: undefined}, {...entry, isEntireGroupSelected: undefined, coveredGroupCount: undefined})) {
            return;
        }
        updated[key] = entry;
        hasWritten = true;
        // An expense the range checks again goes back into the groups checked while collapsed that it was unchecked out of, as a click on it does
        if (uncheckedRowKeys.has(key)) {
            updated = recheckRowInGroupEntries(updated, key);
        }
    };

    const removeRow = (row: SearchListItem) => {
        if (isTransactionListItemType(row) || (isTransactionReportGroupListItemType(row) && row.transactions.length === 0)) {
            if (row.keyForList) {
                const parentGroupKey = lookups.groupKeyByChildKey.get(row.keyForList);
                // The caller records the row as an exclusion, so the group's header check stands
                if (parentGroupKey && rowsLeavingGroupClaims?.[row.keyForList]) {
                    touchGroup(parentGroupKey, lookups.childrenByGroupKey.get(parentGroupKey) ?? []);
                    dropKey(row.keyForList);
                    return;
                }
                if (parentGroupKey) {
                    partialGroupKeys.add(parentGroupKey);
                    touchGroup(parentGroupKey, lookups.childrenByGroupKey.get(parentGroupKey) ?? []);
                }
                // Every other header that covered the row stops covering its group as well, since the row is now unchecked in it. The row can be
                // stored under one of those groups rather than the one listed last, so each is recounted, or Delete would still take it whole.
                // A group checked while collapsed holds the row through the row's violations, so its check ends too.
                const violationGroupKeys = lookups.getSharedGroupKeys?.(row) ?? [];
                for (const claimedGroupKey of new Set([...getClaimedGroupKeys(updated[row.keyForList]), ...violationGroupKeys])) {
                    partialGroupKeys.add(claimedGroupKey);
                    touchGroup(claimedGroupKey, lookups.childrenByGroupKey.get(claimedGroupKey) ?? []);
                }
                // A group whose expenses were all checked one by one reads as wholly selected with no header claim, so the group the row is stored under is recounted too.
                const storedGroupKey = updated[row.keyForList]?.groupKey;
                if (storedGroupKey && isGroupEntry(storedGroupKey)) {
                    touchGroup(storedGroupKey, lookups.childrenByGroupKey.get(storedGroupKey) ?? []);
                }
                updated = spellOutGroupSelection(updated, row.keyForList, areAllMatchingItemsSelected, lookups, excludedTransactions);
                dropKey(row.keyForList);
            }
            return;
        }
        if (isTransactionGroupListItemType(row)) {
            // A group can hold an entry under its own key as well as under its children's.
            if (row.keyForList) {
                dropKey(row.keyForList);
            }
            for (const child of row.transactions ?? []) {
                if (child.keyForList) {
                    dropKey(child.keyForList);
                }
            }
        }
    };

    const addRow = (row: SearchListItem) => {
        if (isTransactionListItemType(row)) {
            addTransaction(row, undefined);
            return;
        }
        if (isTransactionReportGroupListItemType(row) && row.transactions.length === 0) {
            if (row.keyForList && row.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                const [key, info] = mapEmptyReportToSelectedEntry(row);
                if (!deepEqual(updated[key], info)) {
                    updated[key] = info;
                    hasWritten = true;
                }
            }
            return;
        }
        if (isTransactionGroupListItemType(row)) {
            const selectable = (row.transactions ?? []).filter((child) => !isTransactionPendingDelete(child));
            if (selectable.length === 0) {
                return;
            }
            // The children carry the selection from here, so the group's own key would count it twice.
            if (row.keyForList) {
                dropKey(row.keyForList);
                touchedGroups.set(row.keyForList, row.transactions ?? []);
            }
            for (const child of selectable) {
                addTransaction(child, row.keyForList);
            }
        }
    };

    for (const row of batch.toDeselect) {
        removeRow(row);
    }
    for (const row of batch.toSelect) {
        addRow(row);
    }

    // Rows left behind must stop claiming the group covers them, or an export sends a whole-group filter.
    const releasedGroupKeys = new Set([...partialGroupKeys].filter((groupKey) => !wholeGroupKeys.has(groupKey)));
    for (const [key, transaction] of Object.entries(updated)) {
        // Where groups share expenses, a group checked while collapsed has only its own entry, which goes with its check.
        if (!!lookups.getSharedGroupKeys && isGroupEntry(key) && releasedGroupKeys.has(key)) {
            dropKey(key);
            continue;
        }
        const nextTransaction = releaseGroupChecks(transaction, releasedGroupKeys);
        if (nextTransaction === transaction) {
            continue;
        }
        // A row whose stored check ended can move under another group that still covers it, whose coverage is then recounted.
        if (nextTransaction.groupKey && nextTransaction.groupKey !== transaction.groupKey) {
            touchGroup(nextTransaction.groupKey, lookups.childrenByGroupKey.get(nextTransaction.groupKey) ?? []);
        }
        updated[key] = nextTransaction;
        hasWritten = true;
    }

    // Delete takes a whole group on this flag, so each group the range wrote under is recounted, keeping the coverage it had while its rows only left it.
    const coverageByGroupKey = new Map<string, number | undefined>();
    let selectedRowKeysByGroupKey: Map<string, string[]> | undefined;
    for (const [groupKey, loadedRows] of touchedGroups) {
        selectedRowKeysByGroupKey ??= getSelectedRowKeysByGroupKey(selection);
        const priorCoveredGroupCount = getCoveredGroupCount(selection, selectedRowKeysByGroupKey.get(groupKey) ?? []);
        coverageByGroupKey.set(groupKey, getWholeGroupCoverage({selectedTransactions: updated, groupKey, groupCount: lookups.getGroupCount(groupKey), loadedRows, priorCoveredGroupCount}));
    }

    for (const [key, transaction] of Object.entries(updated)) {
        const groupKey = touchedGroups.has(key) ? key : transaction.groupKey;
        if (!groupKey || !coverageByGroupKey.has(groupKey)) {
            continue;
        }
        const coveredGroupCount = coverageByGroupKey.get(groupKey);
        const isEntireGroupSelected = coveredGroupCount !== undefined;
        if (transaction.groupKey === groupKey && transaction.isEntireGroupSelected === isEntireGroupSelected && transaction.coveredGroupCount === coveredGroupCount) {
            continue;
        }
        updated[key] = {...transaction, groupKey, isEntireGroupSelected, coveredGroupCount};
        hasWritten = true;
    }

    return hasWritten ? updated : selection;
}

/**
 * The group rows a selection covers in full.
 *
 * A group is fully selected when its rows carry `isEntireGroupSelected` at a covered count that reaches the group's count,
 * since the stamp counts pending-delete children, which snapshot `count` is not decremented for.
 * Clicking the group checkbox is not enough on its own: a `limit:` smaller than that count leaves children unloaded, so delete cannot remove the whole group.
 * An empty group row is still selected under its own group key.
 */
function getSelectedGroupKeys(selectedTransactions: SelectedTransactions, searchData?: SearchResultDataType): SearchGroupKey[] {
    const coverageByGroupKey = new Map<SearchGroupKey, {isEntireGroupSelected: boolean; coveredGroupCount: number}>();
    const groupKeys = new Set<SearchGroupKey>();

    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        if (isGroupEntry(key)) {
            groupKeys.add(key);
            continue;
        }
        if (!transaction.groupKey || !isGroupEntry(transaction.groupKey)) {
            continue;
        }
        const current = coverageByGroupKey.get(transaction.groupKey) ?? {isEntireGroupSelected: false, coveredGroupCount: 0};
        current.isEntireGroupSelected = current.isEntireGroupSelected || !!transaction.isEntireGroupSelected;
        current.coveredGroupCount = Math.max(current.coveredGroupCount, transaction.coveredGroupCount ?? 0);
        coverageByGroupKey.set(transaction.groupKey, current);
    }

    for (const [groupKey, {isEntireGroupSelected, coveredGroupCount}] of coverageByGroupKey) {
        const groupCount = getSearchGroupCountByKey(searchData, groupKey);
        if (groupCount !== undefined) {
            // A group whose own search returned every expense is stamped whole on its rows, which can be newer or older than its count, so it is taken whole only once it covers that count.
            if (isEntireGroupSelected && coveredGroupCount >= groupCount) {
                groupKeys.add(groupKey);
            }
            continue;
        }
        if (isEntireGroupSelected) {
            groupKeys.add(groupKey);
        }
    }

    return [...groupKeys];
}

/**
 * Maps each selected transaction to the group it belongs to when that group is fully covered by the
 * selection. Each delete request only flags its own group, so a failed request cannot restore a
 * different group's snapshot row.
 */
function getFullyDeletedGroupKeysByTransactionID(selectedTransactions: SelectedTransactions, searchData?: SearchResultDataType): Record<string, SearchGroupKey> {
    const fullyDeletedGroupKeys = new Set(getSelectedGroupKeys(selectedTransactions, searchData));
    if (fullyDeletedGroupKeys.size === 0) {
        return {};
    }

    const byTransactionID: Record<string, SearchGroupKey> = {};
    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        if (isGroupEntry(key) || !transaction.groupKey || !isGroupEntry(transaction.groupKey) || !fullyDeletedGroupKeys.has(transaction.groupKey)) {
            continue;
        }
        byTransactionID[key] = transaction.groupKey;
    }
    return byTransactionID;
}

/**
 * Groups the user selected through a group header, including when `limit:` left children unloaded.
 * Export uses this instead of `getSelectedGroupKeys`, which only covers a whole-group delete.
 * Where groups share expenses, a group whose rows are all stored under another group is read from those rows' other checks.
 */
function getGroupKeysSelectedViaGroup(selectedTransactions: SelectedTransactions): SearchGroupKey[] {
    const groupKeys = new Set<SearchGroupKey>();

    for (const [key, transaction] of Object.entries(selectedTransactions)) {
        // A group's own entry can also carry the other groups its merged rows were checked through
        for (const groupKey of isGroupEntry(key) ? [key, ...getClaimedGroupKeys(transaction)] : getClaimedGroupKeys(transaction)) {
            groupKeys.add(groupKey);
        }
    }

    return [...groupKeys];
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

export {
    addSelectedGroupsFilter,
    getTemplateGroupExportQuery,
    getUngroupedTemplateExportQuery,
    TEMPLATE_EXPORTABLE_GROUP_BYS,
    getCoveredGroupCount,
    mapTransactionItemToSelectedEntry,
    mapEmptyReportToSelectedEntry,
    buildSearchGroupSelectedEntry,
    getClaimedGroupKey,
    moveGroupClaimToGroupEntry,
    prepareTransactionsList,
    deriveSelectedReports,
    buildShiftRangeSource,
    getSelectableRows,
    applyShiftRangeBatchToSelection,
    spellOutGroupSelection,
    isGroupSelected,
    getGroupCheckboxState,
    isRowChecked,
    getGroupByCount,
    resolveGroupCount,
    getFullyDeletedGroupKeysByTransactionID,
    getGroupKeysSelectedViaGroup,
    getSelectedGroupKeys,
    getSearchGroupCountByKey,
    getClaimedGroupKeys,
    getOtherGroupChecksExcept,
    getSharedGroupKeysLookup,
    getOtherGroupChecksField,
    releaseGroupChecks,
    deselectSharedGroup,
    addGroupCheckToHeldRows,
    getGroupClaims,
    getLowerCount,
    getClaimedGroupCountField,
    getSelectedRowKeysByGroupKey,
    hasUnloadedGroupRows,
    getRowsCheckedInExcludedGroups,
    getGroupKeysWithUncheckedRows,
    getRowsExcludedFromGroupClaims,
    getExcludedRowCount,
    getRowsLeavingGroupClaims,
    getExclusionsOfStandingGroupClaims,
    releaseDepartedExclusions,
    getNextDepartureOrder,
    getExclusionWithoutDeparture,
    isGroupSelection,
    getGroupExportScope,
    isRowToggledWithinGroupClaim,
    getGroupClaimCount,
    getCheckedGroupCount,
    uncheckRowInGroupEntries,
    recheckRowInGroupEntries,
    recheckRowsOfCheckedGroup,
    getUncheckedRowsOfGroupEntries,
    mergeRowsIntoPartlyLoadedGroups,
    stampGroupCoverageFlags,
};
export type {SharedGroupKeysLookup, DepartedExclusion};
