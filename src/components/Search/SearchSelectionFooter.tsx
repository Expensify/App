import useActivePolicy from '@hooks/useActivePolicy';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useSearchShouldCalculateTotals from '@hooks/useSearchShouldCalculateTotals';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';

import {close} from '@libs/actions/Modal';
import {getFooterConvertedAmounts, search} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {buildSearchQueryJSON, getDefaultFooterCount, getFooterSelectionFromQuery, getQueryWithFooterSelection} from '@libs/SearchQueryUtils';
import {doesTransactionMatchFooterTotal, getGroupTotalsByBreakdown, isGroupEntry} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {SearchFooterCount, SearchFooterTotal, SelectedTransactionInfo, SelectedTransactions} from './types';

import useSharedGroupUnion, {SHARED_GROUP_UNION_STATUS} from './hooks/useSharedGroupUnion';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionContext} from './SearchContext';
import SearchPageFooter from './SearchPageFooter';
import {getClaimedGroupKeys, getRowsCheckedInExcludedGroups, mergeRowsIntoPartlyLoadedGroups} from './selectionBuilders';

type SearchSelectionFooterProps = {
    /** The (sorting-aware) results the page is displaying; source of the footer's totals metadata. */
    searchResults: OnyxEntry<SearchResults>;

    /** Styles for the footer's container */
    style?: StyleProp<ViewStyle>;
};

type FooterCurrencyState = {
    /** Search hash this footer currency state belongs to */
    searchHash: number | undefined;

    /** Custom currency selected in the footer, if any */
    selectedCurrency: string | undefined;

    /** Default currency captured for this search */
    defaultCurrency: string | undefined;

    /** The query's currency when the pick was made. Once the query moves off it, the query's own currency wins */
    queryCurrency: string | undefined;

    /** The currency the pick wrote into the query. The default is left out, so a Reset writes none */
    writtenQueryCurrency: string | undefined;
};

const EMPTY_REPORT_IDS: string[] = [];
const EMPTY_GROUP_KEYS: string[] = [];
const EMPTY_TRANSACTION_IDS: string[] = [];
const EMPTY_SOURCES: Record<string, number> = {};
const EMPTY_SELECTED_TRANSACTIONS = getEmptyObject<SelectedTransactions>();

type AnsweredFooterTotals = {
    /** The breakdown the snapshot's `total` belongs to */
    answered: SearchFooterTotal;

    /** Each breakdown's last answered total */
    totals: Partial<Record<SearchFooterTotal, number>>;
};

// Breakdown totals answered per account and search hash, so offline can show the one the query asks for. Not on the
// snapshot (a search response replaces it) nor in the footer (tab switches remount it). In memory only. Keyed by account
// too, since a hash comes from the query text alone and another account signed in later shares it.
const answeredFooterTotalsByHash = new Map<string, AnsweredFooterTotals>();

/** Test-only: clears the recorded answers between tests. */
function resetAnsweredFooterTotalsForTesting() {
    answeredFooterTotalsByHash.clear();
}

/**
 * Records a settled answer and returns this search's answers. A function, not an inline read: React Compiler would
 * cache a bare map read on the hash, which a footer switch never changes.
 */
function recordAnsweredFooterTotals(
    accountID: number,
    searchHash: number,
    requestedFooterTotal: SearchFooterTotal,
    total: number | undefined,
    isSettledAnswer: boolean,
): AnsweredFooterTotals | undefined {
    const key = `${accountID}_${searchHash}`;
    if (isSettledAnswer) {
        const previous = answeredFooterTotalsByHash.get(key);
        answeredFooterTotalsByHash.set(key, {
            answered: requestedFooterTotal,
            totals: typeof total === 'number' ? {...previous?.totals, [requestedFooterTotal]: total} : (previous?.totals ?? {}),
        });
    }
    return answeredFooterTotalsByHash.get(key);
}

function getGroupCount(group: unknown): number {
    if (group && typeof group === 'object' && 'count' in group && typeof group.count === 'number') {
        return group.count;
    }

    return 0;
}

function getTransactionCount(transactionKeys: string[], transactions: SelectedTransactions, searchData: SearchResults['data'] | undefined): number {
    return transactionKeys.reduce((count, key) => {
        if (isGroupEntry(key)) {
            return count + getGroupCount(searchData?.[key]);
        }
        const item = transactions[key];
        if (item.action === CONST.SEARCH.ACTION_TYPES.VIEW && key === item.reportID) {
            return count;
        }
        return count + 1;
    }, 0);
}

// The live default-currency figure a row contributes to the footer total (also what the footer falls back to before a
// conversion arrives). The footer stamps each conversion against this value and compares it on every render, so an
// inline edit that moves it is detected and the cached conversion is fetched again.
// Sources are expense-signed (the negation of the displayed amount), so callers sum them with `total - source`.
// A group selected under its own key stands for rows the client never loaded, so it contributes the server's total for
// the breakdown on display instead of a figure summed from the rows themselves.
function getEntrySource(entry: SelectedTransactionInfo, footerTotal: SearchFooterTotal): number {
    const groupTotal = entry.groupTotalsByBreakdown?.[footerTotal];
    if (groupTotal !== undefined) {
        return -groupTotal;
    }

    return entry.groupAmount ?? -entry.displayAmount;
}

function getTransactionTotal(transactions: SelectedTransactionInfo[], footerTotal: SearchFooterTotal): number {
    return transactions.reduce((total, transaction) => total - getEntrySource(transaction, footerTotal), 0);
}

// A group carries one figure per breakdown, so it contributes under every one of them rather than being classified the
// way a row is.
function doesEntryMatchFooterTotal(key: string, entry: SelectedTransactionInfo | undefined, footerTotal: SearchFooterTotal): boolean {
    return isGroupEntry(key) || doesTransactionMatchFooterTotal(entry?.transaction, footerTotal);
}

// Every selected row needs a fresh cached conversion for the target currency before the selected total can be shown
// in that currency. A whole-group selection converts by group; an individual row converts by its transaction (so a
// grouped selection can mix the two). Report-view rows carry no transaction of their own and are ignored.
function areAllSelectedEntriesConverted(selectedTransactions: SelectedTransactions, isGroupFresh: (key: string) => boolean, isTransactionFresh: (transactionID: string) => boolean): boolean {
    return Object.keys(selectedTransactions).every((key) => {
        if (isGroupEntry(key)) {
            return isGroupFresh(key);
        }

        const transaction = selectedTransactions[key];
        if (transaction.action === CONST.SEARCH.ACTION_TYPES.VIEW && key === transaction.reportID) {
            return true;
        }

        const transactionID = transaction.transaction?.transactionID;
        if (!transactionID) {
            return false;
        }

        return isTransactionFresh(transactionID);
    });
}

// The Reports search converts a selection by report, so every selected report needs a fresh cached converted total.
function areAllSelectedReportsConverted(selectedReportIDs: string[], isReportFresh: (reportID: string) => boolean): boolean {
    return selectedReportIDs.every(isReportFresh);
}

// Self-subscribing footer leaf. Owns the `selectedTransactions` read so a checkbox press re-renders only this
// footer — not SearchPage and the <Search> list it contains.
function SearchSelectionFooter({searchResults, style}: SearchSelectionFooterProps) {
    const {selectedTransactions: loadedSelection, excludedTransactions = EMPTY_SELECTED_TRANSACTIONS, areAllMatchingItemsSelected, selectedReports} = useSearchSelectionContext();
    const {currentSearchResults, currentSearchTransactionsByReportID, shouldUseLiveData} = useSearchResultsContext();
    const selectedTransactions = mergeRowsIntoPartlyLoadedGroups(loadedSelection, currentSearchResults?.data, areAllMatchingItemsSelected);
    const {currentSearchHash, currentSearchKey, currentSearchQueryJSON} = useSearchQueryContext();
    const shouldAllowFooterTotals = useSearchShouldCalculateTotals(currentSearchKey, true, areAllMatchingItemsSelected);
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const {isOffline} = useNetwork();
    const activePolicy = useActivePolicy();
    const [accountID = CONST.DEFAULT_NUMBER_ID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    // The server converts search figures to the active policy's currency when the query carries no explicit target.
    const searchTargetCurrency = activePolicy?.outputCurrency ?? CONST.CURRENCY.USD;
    const [footerCurrencyState, setFooterCurrencyState] = useState<FooterCurrencyState>({
        searchHash: undefined,
        selectedCurrency: undefined,
        defaultCurrency: undefined,
        queryCurrency: undefined,
        writtenQueryCurrency: undefined,
    });
    // Whether the backend is still answering the breakdown the footer asked for. The request keys no hash of its own —
    // it refreshes the figures of the search already on screen — so the wait is held here and ends with the response.
    const [isAwaitingBreakdownTotal, setIsAwaitingBreakdownTotal] = useState(false);
    // Onyx delivers an optimistic source stamp asynchronously. Bridge that short gap locally so a render caused by
    // selection reconciliation cannot dispatch the same report conversion twice before the stamp is observed.
    const pendingReportConversionSources = useRef<Record<string, Record<string, number>>>({});
    // The Auth command merges converted figures here (by transaction, report, group, and query hash, each nested
    // under the target currency); the live search snapshot stays in its original currency. Read before
    // getFooterSelectionFromQuery so React Compiler can cache the computations that follow.
    const [footerConversion] = useOnyx(ONYXKEYS.SEARCH_FOOTER_CONVERSION);
    const footerSelection = getFooterSelectionFromQuery(currentSearchQueryJSON);
    const isCurrentFooterState = footerCurrencyState.searchHash === currentSearchHash;
    // The query carries the currency across a reload and into a saved search, so it is what an untouched footer starts
    // from. This session's own pick holds while the query is on the currency it was made on or the one it wrote. Once
    // the query moves anywhere else (an edit, or a saved search on the same hash), the query wins.
    const isPickAheadOfQuery =
        isCurrentFooterState && (footerCurrencyState.queryCurrency === footerSelection.footerCurrency || footerCurrencyState.writtenQueryCurrency === footerSelection.footerCurrency);
    const selectedCurrency = (isPickAheadOfQuery ? footerCurrencyState.selectedCurrency : undefined) ?? footerSelection.footerCurrency;
    const defaultFooterCurrency = isCurrentFooterState ? footerCurrencyState.defaultCurrency : undefined;

    const convertedTransactions = footerConversion?.transactions;
    const convertedReports = footerConversion?.reports;
    const convertedGroups = footerConversion?.groups;
    const convertedGroupTotals = footerConversion?.groupTotals;
    const convertedSearchTotal = footerConversion?.searchTotals?.[currentSearchHash];
    const failedConversionCurrencies = footerConversion?.failedCurrencies;

    // Source figures each conversion was stamped against. A conversion is "fresh" only while its stamped source
    // still equals the live snapshot value; an inline edit moves the live value and makes the conversion stale.
    const conversionSources = footerConversion?.sources;

    // The Reports search converts a selection by report. Other searches convert per row — by group for a whole-group
    // selection (grouped views) and by transaction otherwise — so a grouped selection can mix whole groups and
    // individual transactions from other groups.
    const isReportsSearch = currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
    const isGroupedSearch = !isReportsSearch && !!currentSearchQueryJSON?.groupBy;

    // Where one expense can sit in several groups, adding up the selected groups counts a shared expense once per group, so the footer shows the groups' union
    const {sharedGroupUnion, currency: sharedGroupCurrency, answer: sharedGroupAnswer, status: sharedGroupUnionStatus} = useSharedGroupUnion();

    const metadata = searchResults?.search;

    const requestedFooterTotal = footerSelection.footerTotal ?? CONST.SEARCH.FOOTER_TOTAL.TOTAL;
    // A total stamped for another breakdown (a request dropped or overtaken, or a switch made while a selection was summed
    // locally) is never shown under this one's label: the footer waits on it and asks again below.
    const isSnapshotTotalForOtherBreakdown = !isOffline && !shouldUseLiveData && !!metadata?.footerTotal && metadata.footerTotal !== requestedFooterTotal;
    const isSettledAnswer = !isOffline && !isAwaitingBreakdownTotal && !isSnapshotTotalForOtherBreakdown && !metadata?.isLoading && metadata?.hash === currentSearchHash;

    const answeredFooterTotals = recordAnsweredFooterTotals(accountID, currentSearchHash, requestedFooterTotal, metadata?.total, isSettledAnswer);

    // Offline, the snapshot may still hold another breakdown's total: show this breakdown's recorded one, or none. The stamp
    // survives a reload, which empties the recorded answers.
    const snapshotAnsweredFooterTotal = metadata?.footerTotal ?? answeredFooterTotals?.answered;
    const isSnapshotTotalFromEarlierBreakdown = isOffline && !shouldUseLiveData && !!snapshotAnsweredFooterTotal && snapshotAnsweredFooterTotal !== requestedFooterTotal;
    const metadataCount = metadata?.count;
    const metadataReportCount = metadata?.reportCount;
    const metadataCurrency = metadata?.currency;
    const metadataTotal = isSnapshotTotalFromEarlierBreakdown ? answeredFooterTotals?.totals[requestedFooterTotal] : metadata?.total;
    const selectedTransactionsKeys = Object.keys(selectedTransactions ?? {});
    const excludedTransactionsKeys = Object.keys(excludedTransactions);
    const isExpenseType = currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE;
    const selectedExpenseCount = getTransactionCount(selectedTransactionsKeys, selectedTransactions, currentSearchResults?.data);
    // The Reports footer is also expense-based, so excluding one report removes each of its child expenses here.
    const excludedExpenseCount = isExpenseType || isReportsSearch ? getTransactionCount(excludedTransactionsKeys, excludedTransactions, currentSearchResults?.data) : 0;

    let excludedReportCount;
    if (!isReportsSearch || excludedTransactionsKeys.length === 0) {
        excludedReportCount = 0;
    } else {
        const excludedKeys = new Set(excludedTransactionsKeys);
        let count = 0;
        for (const [reportID, reportTransactions] of currentSearchTransactionsByReportID ?? []) {
            if (!reportID || reportTransactions.length === 0) {
                continue;
            }
            if (reportTransactions.every((transaction) => excludedKeys.has(transaction.transactionID))) {
                count += 1;
            }
        }
        // An empty report has no expenses to exclude, so it is excluded under its own report key.
        for (const key of excludedTransactionsKeys) {
            if (key === excludedTransactions[key]?.reportID && !currentSearchTransactionsByReportID?.get(key)?.length) {
                count += 1;
            }
        }
        excludedReportCount = count;
    }

    // Individually-selected transactions (loose rows in a grouped view, or every row on a flat search).
    const selectedTransactionIDs = selectedTransactionsKeys
        .map((key) => selectedTransactions[key]?.transaction?.transactionID)
        .filter((transactionID): transactionID is string => !!transactionID);
    const excludedTransactionIDs = excludedTransactionsKeys
        .map((key) => excludedTransactions[key]?.transaction?.transactionID)
        .filter((transactionID): transactionID is string => !!transactionID);
    // A group's exclusion takes off the rows checked again inside it along with the rest of the group, so the count and the total add them back.
    const rowsCheckedInExcludedGroups = getRowsCheckedInExcludedGroups(selectedTransactions, excludedTransactions);
    const rowsCheckedInExcludedGroupsCount = Object.keys(rowsCheckedInExcludedGroups).length;
    const rowsCheckedInExcludedGroupsTransactionIDs = Object.values(rowsCheckedInExcludedGroups)
        .map((transaction) => transaction.transaction?.transactionID)
        .filter((transactionID): transactionID is string => !!transactionID);
    const selectedReportIDs = !isReportsSearch ? EMPTY_REPORT_IDS : selectedReports.map((report) => report.reportID).filter((reportID): reportID is string => !!reportID);
    const excludedReportIDs = !isReportsSearch
        ? EMPTY_REPORT_IDS
        : [
              ...new Set(
                  Object.values(excludedTransactions)
                      .map((transaction) => transaction.reportID)
                      .filter((reportID): reportID is string => !!reportID),
              ),
          ];
    const selectedGroupKeys = selectedTransactionsKeys.filter(isGroupEntry);
    const excludedGroupKeys = excludedTransactionsKeys.filter(isGroupEntry);

    // Live default-currency source figures, keyed the same way as the conversion cache, captured from the current
    // selection/snapshot on every render. The freshness checks below compare these to the figures stamped when each
    // conversion was requested.
    const transactionSourceByID: Record<string, number> = {};
    const groupSourceByKey: Record<string, number> = {};
    for (const transactions of [selectedTransactions, excludedTransactions]) {
        for (const [key, transaction] of Object.entries(transactions)) {
            const transactionID = transaction.transaction?.transactionID;
            if (!isGroupEntry(key) && transactionID) {
                transactionSourceByID[transactionID] = getEntrySource(transaction, CONST.SEARCH.FOOTER_TOTAL.TOTAL);
            }
            if (isGroupEntry(key)) {
                groupSourceByKey[key] = getEntrySource(transaction, CONST.SEARCH.FOOTER_TOTAL.TOTAL);
            }
        }
    }

    // Source figures for every loaded group, not just the selected ones. The grouped response caches every group's
    // converted value, so stamping them all lets a later selection of another group reuse the cache instead of
    // re-running the grouped query. Uses the same expense-signed figure as getEntrySource so a stamp always matches
    // the live source the freshness checks compare against.
    let loadedGroupSourceByKey;
    const data = currentSearchResults?.data;
    if (!isGroupedSearch || !data) {
        loadedGroupSourceByKey = EMPTY_SOURCES;
    } else {
        const loadedSources: Record<string, number> = {};
        for (const key of Object.keys(data)) {
            if (!isGroupEntry(key)) {
                continue;
            }
            const group: unknown = data[key];
            if (group && typeof group === 'object' && 'total' in group && typeof group.total === 'number') {
                loadedSources[key] = -group.total;
            }
        }
        loadedGroupSourceByKey = loadedSources;
    }
    let reportSourceByID;
    if (!isReportsSearch) {
        reportSourceByID = EMPTY_SOURCES;
    } else {
        const reportSources: Record<string, number> = {};
        for (const report of selectedReports) {
            if (report.reportID) {
                reportSources[report.reportID] = report.total;
            }
        }
        for (const transaction of Object.values(excludedTransactions)) {
            if (transaction.reportID) {
                reportSources[transaction.reportID] = (reportSources[transaction.reportID] ?? 0) + getEntrySource(transaction, CONST.SEARCH.FOOTER_TOTAL.TOTAL);
            }
        }
        reportSourceByID = reportSources;
    }

    // A conversion is fresh only when its converted figure is cached AND the source it was stamped against still equals
    // the live source — so an inline edit that moves the live source makes it stale and triggers a refetch below.
    const isTransactionFresh = (transactionID: string, currency: string) =>
        convertedTransactions?.[transactionID]?.[currency] !== undefined && conversionSources?.transactions?.[transactionID]?.[currency] === transactionSourceByID[transactionID];
    const isReportFresh = (reportID: string, currency: string) =>
        convertedReports?.[reportID]?.[currency] !== undefined && conversionSources?.reports?.[reportID]?.[currency] === reportSourceByID[reportID];

    // A conversion has been requested for the current live source when the stamp (written optimistically at request
    // time) matches it — the converted value may still be in flight. The fetch effect fires on this weaker predicate,
    // not on freshness: freshness also requires the value, so using it would fire a duplicate request when the
    // effect re-runs off its own optimistic stamp merge.
    const wasTransactionRequested = (transactionID: string, currency: string) => conversionSources?.transactions?.[transactionID]?.[currency] === transactionSourceByID[transactionID];
    const wasGroupRequested = (key: string, currency: string) => conversionSources?.groups?.[key]?.[currency] === groupSourceByKey[key];
    const wasReportRequested = (reportID: string, currency: string) =>
        conversionSources?.reports?.[reportID]?.[currency] === reportSourceByID[reportID] || pendingReportConversionSources.current[reportID]?.[currency] === reportSourceByID[reportID];

    // A cash back row holds no expenses, so leaving it out still matches the server count while the server total nets it.
    // An unloaded page can still hold one, and matching counts mean that page has no expenses left to select.
    const hasUnselectedCashBackGroup =
        !!metadata?.hasMoreResults ||
        Object.entries(currentSearchResults?.data ?? {}).some(
            ([key, group]) => isGroupEntry(key) && !!group && typeof group === 'object' && 'isCashBack' in group && !!group.isCashBack && !selectedTransactions[key],
        );
    // Groups that share expenses add up to more than they hold, so their sum can't tell whether every expense is selected.
    const areAllSelectedForFooter =
        areAllMatchingItemsSelected ||
        (!sharedGroupUnion && selectedTransactionsKeys.length > 0 && metadataCount !== undefined && selectedExpenseCount === metadataCount && !hasUnselectedCashBackGroup);
    const hasPartialSelection = selectedTransactionsKeys.length > 0 && !areAllSelectedForFooter;

    // Both selectors stay available for whatever the footer is describing. A hand-picked selection is counted and summed
    // from the selected rows themselves. Everything else (nothing selected, or a select-all with or without exclusions)
    // is the server's figures, since a select-all covers rows that were never loaded and so cannot be counted here.
    const defaultFooterCountType = getDefaultFooterCount(currentSearchQueryJSON?.type);

    // A group row selected as a whole has no count to switch to: the server returns how many expenses a group holds,
    // never how many reports they sit on. Its total is a different matter — the group carries one figure per breakdown
    // — so only the count selector steps aside for it.
    //
    // It reaches the selection one of two ways: as a single group entry when its expenses are not loaded, or as those
    // expenses each flagged `isSelectedViaGroup` when they are. The flag is cleared as soon as one of them is toggled
    // off, so a part-deselected group counts as an individual selection again and keeps both selectors. Where groups share expenses, an expense can
    // also list the other groups whose header check covers it.
    //
    // Only a grouped search is affected. A Reports search carries the same flag, because a report row is a group row
    // there, but a report is that search's natural unit and its expenses are exactly what the selection holds.
    const hasGroupSelection =
        isGroupedSearch &&
        (selectedTransactionsKeys.some(isGroupEntry) ||
            excludedTransactionsKeys.some(isGroupEntry) ||
            selectedTransactionsKeys.some((key) => getClaimedGroupKeys(selectedTransactions[key]).length > 0) ||
            excludedTransactionsKeys.some((key) => getClaimedGroupKeys(excludedTransactions[key]).length > 0));

    // The other case with no answer to give: the whole-search report count comes from the server, and a search that
    // returned none of it (a grouped search, or a to-do search counting live Onyx data) has nothing to switch to.
    const shouldShowCountSelector = (isExpenseType || isReportsSearch) && !hasGroupSelection && (hasPartialSelection || (!shouldUseLiveData && typeof metadataReportCount === 'number'));
    const footerCountType = shouldShowCountSelector ? (footerSelection.footerCount ?? defaultFooterCountType) : undefined;

    // An empty result set has no total to break down, so it keeps the plain total spend with no selector.
    // Footer selections are only kept for expense and report searches, so other types keep the plain total.
    const isFooterTotalSupported = isExpenseType || isReportsSearch;
    const shouldShowTotalSelector = isFooterTotalSupported && (!!metadataCount || selectedTransactionsKeys.length > 0);

    // Use the per-selection (client) total for a partial selection; nothing-selected and everything-selected both fall
    // to the whole-search grand total, which every search type now returns converted, keyed by the search hash.
    const shouldUseClientTotal = !metadataCount || hasPartialSelection;

    const shouldNameQueryBreakdown = isFooterTotalSupported && (shouldShowTotalSelector || !shouldUseClientTotal);
    const footerTotalType = shouldNameQueryBreakdown ? (footerSelection.footerTotal ?? CONST.SEARCH.FOOTER_TOTAL.TOTAL) : undefined;
    // No selector means no breakdown, which is the plain total, so the sums below never have to special-case it.
    const footerTotalBreakdown = footerTotalType ?? CONST.SEARCH.FOOTER_TOTAL.TOTAL;
    // The command converts a group once per breakdown, so a group shows its own figure in the chosen currency instead
    // of falling back to the search's own. The plain total keeps reading the flat figure, which older caches also have.
    const getConvertedGroupAmount = (key: string, currency: string) =>
        footerTotalBreakdown === CONST.SEARCH.FOOTER_TOTAL.TOTAL
            ? convertedGroups?.[key]?.[currency]
            : getGroupTotalsByBreakdown(convertedGroupTotals?.[key]?.[currency] ?? {})[footerTotalBreakdown];
    // A conversion that carries no figure for the breakdown on display is no use to it, so the footer keeps the whole
    // selection in the default currency rather than mixing one currency's breakdown into another's total.
    const isGroupFresh = (key: string, currency: string) => getConvertedGroupAmount(key, currency) !== undefined && conversionSources?.groups?.[key]?.[currency] === groupSourceByKey[key];
    const firstSelectedTransactionKey = selectedTransactionsKeys.at(0);
    const firstSelectedTransaction = firstSelectedTransactionKey ? selectedTransactions[firstSelectedTransactionKey] : undefined;
    const selectedTransactionDefaultCurrency = firstSelectedTransaction?.groupCurrency ?? firstSelectedTransaction?.currency;
    const effectiveDefaultCurrency = defaultFooterCurrency ?? metadataCurrency ?? selectedTransactionDefaultCurrency;
    const hasCustomFooterCurrency = !!selectedCurrency && selectedCurrency !== effectiveDefaultCurrency;

    // Groups whose union the footer shows are converted as part of that union, so they need no conversion of their own
    const isSharedGroupUnionSelected = !!sharedGroupUnion;
    // What the footer's total converts, which the fetch effect asks for: for a sum of the selection, its reports on the Reports search, otherwise its whole groups
    // and its expenses; for the whole-search total, which converts on its own, the excluded ones and the expenses added back inside excluded groups.
    const reportIDsForTotal = shouldUseClientTotal ? selectedReportIDs : excludedReportIDs;
    let groupKeysForTotal = EMPTY_GROUP_KEYS;
    let transactionIDsForTotal = EMPTY_TRANSACTION_IDS;
    if (!isReportsSearch && shouldUseClientTotal) {
        groupKeysForTotal = isSharedGroupUnionSelected ? EMPTY_GROUP_KEYS : selectedGroupKeys;
        transactionIDsForTotal = selectedTransactionIDs;
    } else if (!isReportsSearch) {
        groupKeysForTotal = excludedGroupKeys;
        transactionIDsForTotal = [...excludedTransactionIDs, ...rowsCheckedInExcludedGroupsTransactionIDs];
    }

    // Failures only matter in a currency the footer converts to, which the default currency isn't
    const failureCurrency = hasCustomFooterCurrency ? selectedCurrency : undefined;
    // Whether any of the items failed in its own most recent request, which holds until that item is asked for again, unlike the currency's failure, which any later request in it clears
    const hasAnyItemFailed = (failuresByID: Record<string, Record<string, boolean>> | undefined, ids: readonly string[]) =>
        !!failureCurrency && !!failuresByID && ids.some((id) => !!failuresByID[id]?.[failureCurrency]);
    // The most recent conversion request for this currency failed, or one for an item the footer's total converts did, so stop waiting on a converted value that isn't coming.
    // An item already asked for isn't asked for again, so once a later request clears the currency's failure, only the item's own one is left.
    const hasConversionFailed =
        !!failureCurrency &&
        (!!failedConversionCurrencies?.[failureCurrency] ||
            hasAnyItemFailed(footerConversion?.failedTransactions, transactionIDsForTotal) ||
            hasAnyItemFailed(footerConversion?.failedGroups, groupKeysForTotal) ||
            hasAnyItemFailed(footerConversion?.failedReports, reportIDsForTotal));
    // The whole-search total's own failure, which a request for another figure in the currency can't clear
    const hasSearchTotalFailed = !!failureCurrency && !!footerConversion?.failedSearchTotals?.[currentSearchHash]?.[failureCurrency];

    const selectedCurrencyConvertedTotal = hasCustomFooterCurrency && selectedCurrency ? convertedSearchTotal?.[selectedCurrency] : undefined;

    // The whole-search grand total is fresh only while its stamped source still equals the live snapshot total.
    const isSearchTotalFresh = !!selectedCurrencyConvertedTotal && !!selectedCurrency && conversionSources?.searchTotals?.[currentSearchHash]?.[selectedCurrency] === metadataTotal;
    const wasSearchTotalRequested = !!selectedCurrency && metadataTotal !== undefined && conversionSources?.searchTotals?.[currentSearchHash]?.[selectedCurrency] === metadataTotal;

    // Whether the selection has anything to convert per-row: reports on the Reports search, otherwise selected whole
    // groups and/or individual transactions.
    const hasConvertibleSelection = isReportsSearch ? selectedReportIDs.length > 0 : selectedGroupKeys.length > 0 || selectedTransactionIDs.length > 0;

    const areAllSelectedConverted =
        !(!hasCustomFooterCurrency || !selectedCurrency) &&
        (isReportsSearch
            ? areAllSelectedReportsConverted(selectedReportIDs, (reportID) => isReportFresh(reportID, selectedCurrency))
            : areAllSelectedEntriesConverted(
                  selectedTransactions,
                  (key) => isGroupFresh(key, selectedCurrency),
                  (transactionID) => isTransactionFresh(transactionID, selectedCurrency),
              ));

    const hasExcludedExpenses = isExpenseType && excludedTransactionsKeys.length > 0;
    const hasExcludedReports = isReportsSearch && excludedReportIDs.length > 0;
    // A report's converted total has no breakdown inside it, so excluding one under a breakdown falls to the default
    // currency, where the exclusion is summed from the report's own matching expenses.
    const canConvertExcludedReports = !hasExcludedReports || footerTotalBreakdown === CONST.SEARCH.FOOTER_TOTAL.TOTAL;
    const isBreakdownApplied = footerTotalBreakdown !== CONST.SEARCH.FOOTER_TOTAL.TOTAL;
    // A group answered before the server returned its breakdowns carries only a plain total, and that total counts rows
    // the breakdown leaves out. No figure is shown rather than one that still counts them.
    const hasGroupWithUnknownBreakdownTotal =
        isBreakdownApplied &&
        [...selectedGroupKeys.map((key) => selectedTransactions[key]), ...excludedGroupKeys.map((key) => excludedTransactions[key])].some(
            (entry) => entry?.groupTotalsByBreakdown?.[footerTotalBreakdown] === undefined,
        );
    const areAllExcludedConverted =
        !(!hasCustomFooterCurrency || !selectedCurrency || (!hasExcludedExpenses && !hasExcludedReports)) &&
        (hasExcludedReports
            ? areAllSelectedReportsConverted(excludedReportIDs, (reportID) => isReportFresh(reportID, selectedCurrency))
            : [excludedTransactions, rowsCheckedInExcludedGroups].every((entries) =>
                  areAllSelectedEntriesConverted(
                      entries,
                      (key) => isGroupFresh(key, selectedCurrency),
                      (transactionID) => isTransactionFresh(transactionID, selectedCurrency),
                  ),
              ));

    // Show the loading skeleton only while a conversion can still arrive — there is something to convert, the request
    // can be made (online) and hasn't failed. Otherwise the footer stays on the default-currency total instead of a
    // skeleton that would never resolve.
    const isFooterTotalConverting =
        !isOffline &&
        !hasConversionFailed &&
        hasCustomFooterCurrency &&
        (shouldUseClientTotal || canConvertExcludedReports) &&
        (shouldUseClientTotal
            ? hasConvertibleSelection && !areAllSelectedConverted
            : (!isSearchTotalFresh && !hasSearchTotalFailed) || ((hasExcludedExpenses || hasExcludedReports) && !areAllExcludedConverted));
    const shouldShowFooter = (!areAllMatchingItemsSelected && selectedTransactionsKeys.length > 0) || (shouldAllowFooterTotals && !!metadata?.count);

    // The union comes in the currency the query names, which a picked currency reaches a moment after the footer shows it. Expenses checked on their own
    // are added to it, so in a picked currency they have to be converted first. Until then the union is treated as still loading.
    const isSharedGroupUnionInFooterCurrency = !!sharedGroupCurrency && (!hasCustomFooterCurrency || selectedCurrency === sharedGroupCurrency);
    const areSharedGroupLooseEntriesConverted =
        !hasCustomFooterCurrency ||
        (!!selectedCurrency &&
            !!sharedGroupUnion?.looseEntries.every((transaction) => !!transaction.transaction?.transactionID && isTransactionFresh(transaction.transaction.transactionID, selectedCurrency)));
    const sharedGroupAnswerToShow =
        sharedGroupUnionStatus === SHARED_GROUP_UNION_STATUS.ANSWERED && isSharedGroupUnionInFooterCurrency && areSharedGroupLooseEntriesConverted ? sharedGroupAnswer : undefined;
    // With no answer coming, the footer says how many groups are selected rather than a figure it can't know. That includes an answer it can't show yet
    // while offline, or once the conversion of an expense checked on its own failed, since the conversion it waits on can't arrive either.
    // Each expense's own failure is read, since the currency's failure is cleared by any later request in it, the union's included
    const hasLooseEntryConversionFailed = hasAnyItemFailed(
        footerConversion?.failedTransactions,
        (sharedGroupUnion?.looseEntries ?? []).map((transaction) => transaction.transaction?.transactionID).filter((transactionID): transactionID is string => !!transactionID),
    );
    const shouldShowSelectedGroupCount =
        sharedGroupUnionStatus === SHARED_GROUP_UNION_STATUS.UNAVAILABLE ||
        (sharedGroupUnionStatus === SHARED_GROUP_UNION_STATUS.ANSWERED && !sharedGroupAnswerToShow && (isOffline || hasLooseEntryConversionFailed));
    const isSharedGroupUnionLoading = !!sharedGroupUnion && !sharedGroupAnswerToShow && !shouldShowSelectedGroupCount;

    // Computed before the effects below so React Compiler can cache it. Moving it after them stops the caching.
    let footerData;
    if (!shouldAllowFooterTotals && selectedTransactionsKeys.length === 0) {
        footerData = {
            count: undefined,
            total: undefined,
            currency: undefined,
        };
    } else {
        const selectedTransactionItems = Object.values(selectedTransactions);
        const fallbackCurrency = effectiveDefaultCurrency ?? selectedTransactionItems.at(0)?.groupCurrency ?? selectedTransactionItems.at(0)?.currency;
        if (shouldUseClientTotal && sharedGroupUnion) {
            // The union is asked for the breakdown on display, so the expenses checked on their own add only the amounts it counts.
            const looseTotal = sharedGroupUnion.looseEntries.reduce((total, transaction) => {
                if (!doesTransactionMatchFooterTotal(transaction.transaction, footerTotalBreakdown)) {
                    return total;
                }
                const transactionID = transaction.transaction?.transactionID;
                const convertedAmount = hasCustomFooterCurrency && selectedCurrency && transactionID ? convertedTransactions?.[transactionID]?.[selectedCurrency] : undefined;
                return total - (convertedAmount ?? getEntrySource(transaction, footerTotalBreakdown));
            }, 0);
            footerData = {
                count: sharedGroupAnswerToShow ? sharedGroupAnswerToShow.count + sharedGroupUnion.looseEntries.length : undefined,
                total: sharedGroupAnswerToShow ? sharedGroupAnswerToShow.total + looseTotal : undefined,
                currency: sharedGroupCurrency,
            };
        } else if (shouldUseClientTotal && hasGroupWithUnknownBreakdownTotal) {
            footerData = {count: selectedExpenseCount, total: undefined, currency: fallbackCurrency};
        } else if (shouldUseClientTotal) {
            const shouldUseConvertedSelectedTotal = hasCustomFooterCurrency && areAllSelectedConverted && !hasConversionFailed && !!selectedCurrency;

            // Reports sum each selected report's converted total; other searches sum per row — whole groups from the
            // groups cache, individual transactions from the transactions cache — falling back to the default per-row
            // amount until the conversion is ready, which keeps the footer on the default currency meanwhile.
            //
            // A report's converted total is a single figure with no breakdown inside it, so a breakdown has to be summed
            // from the reports' own expenses instead. A Reports search converts by report, so those expenses have no
            // converted figures of their own, so the breakdown stays in the default currency and is labelled as such.
            const shouldConvertSelectedTotal = shouldUseConvertedSelectedTotal && !(isReportsSearch && footerTotalBreakdown !== CONST.SEARCH.FOOTER_TOTAL.TOTAL);
            const total =
                shouldConvertSelectedTotal && isReportsSearch && selectedCurrency
                    ? selectedReportIDs.reduce((acc, reportID) => acc - (convertedReports?.[reportID]?.[selectedCurrency] ?? 0), 0)
                    : selectedTransactionsKeys.reduce((acc, key) => {
                          const transaction = selectedTransactions[key];
                          if (!doesEntryMatchFooterTotal(key, transaction, footerTotalBreakdown)) {
                              return acc;
                          }
                          let convertedAmount;
                          if (shouldConvertSelectedTotal && selectedCurrency) {
                              if (isGroupEntry(key)) {
                                  convertedAmount = getConvertedGroupAmount(key, selectedCurrency);
                              } else if (transaction.transaction?.transactionID) {
                                  convertedAmount = convertedTransactions?.[transaction.transaction.transactionID]?.[selectedCurrency];
                              }
                          }
                          return acc - (convertedAmount ?? getEntrySource(transaction, footerTotalBreakdown));
                      }, 0);
            footerData = {
                count: selectedExpenseCount,
                total,
                currency: shouldConvertSelectedTotal ? selectedCurrency : fallbackCurrency,
            };
        } else if (hasGroupWithUnknownBreakdownTotal) {
            footerData = {
                count: metadataCount === undefined ? undefined : Math.max(metadataCount - excludedExpenseCount + rowsCheckedInExcludedGroupsCount, 0),
                total: undefined,
                currency: effectiveDefaultCurrency ?? metadataCurrency,
            };
        } else {
            const excludedKeysForTotal = excludedTransactionsKeys.filter((key) => doesEntryMatchFooterTotal(key, excludedTransactions[key], footerTotalBreakdown));
            const rowsCheckedInExcludedGroupsForTotal = Object.entries(rowsCheckedInExcludedGroups).filter(([key, transaction]) =>
                doesEntryMatchFooterTotal(key, transaction, footerTotalBreakdown),
            );
            if (
                hasCustomFooterCurrency &&
                isSearchTotalFresh &&
                canConvertExcludedReports &&
                ((!hasExcludedExpenses && !hasExcludedReports) || areAllExcludedConverted) &&
                !hasConversionFailed &&
                selectedCurrencyConvertedTotal
            ) {
                const getConvertedTotal = (entries: Array<[string, SelectedTransactionInfo]>) =>
                    entries.reduce((total, [key, transaction]) => {
                        const transactionID = transaction.transaction?.transactionID;
                        let convertedAmount;
                        if (isGroupEntry(key)) {
                            convertedAmount = getConvertedGroupAmount(key, selectedCurrency);
                        } else if (transactionID) {
                            convertedAmount = convertedTransactions?.[transactionID]?.[selectedCurrency];
                        }
                        return total - (convertedAmount ?? getEntrySource(transaction, footerTotalBreakdown));
                    }, 0);
                let excludedConvertedTotal = 0;
                if (hasExcludedReports && selectedCurrency) {
                    excludedConvertedTotal = excludedReportIDs.reduce((total, reportID) => total - (convertedReports?.[reportID]?.[selectedCurrency] ?? 0), 0);
                } else if (hasExcludedExpenses) {
                    excludedConvertedTotal =
                        getConvertedTotal(excludedKeysForTotal.map((key): [string, SelectedTransactionInfo] => [key, excludedTransactions[key]])) -
                        getConvertedTotal(rowsCheckedInExcludedGroupsForTotal);
                }
                footerData = {
                    count: Math.max(selectedCurrencyConvertedTotal.count - excludedExpenseCount + rowsCheckedInExcludedGroupsCount, 0),
                    total: selectedCurrencyConvertedTotal.total - excludedConvertedTotal,
                    currency: selectedCurrency,
                };
            } else {
                const excludedTotal =
                    hasExcludedExpenses || hasExcludedReports
                        ? getTransactionTotal(
                              excludedKeysForTotal.map((key) => excludedTransactions[key]),
                              footerTotalBreakdown,
                          ) -
                          getTransactionTotal(
                              rowsCheckedInExcludedGroupsForTotal.map(([, transaction]) => transaction),
                              footerTotalBreakdown,
                          )
                        : 0;
                footerData = {
                    count: metadataCount === undefined ? undefined : Math.max(metadataCount - excludedExpenseCount + rowsCheckedInExcludedGroupsCount, 0),
                    total: metadataTotal === undefined ? undefined : metadataTotal - excludedTotal,
                    currency: effectiveDefaultCurrency ?? metadataCurrency,
                };
            }
        }
    }

    // Fetch converted figures whenever a custom currency is chosen and no request has covered what the footer needs.
    // Each request stamps the source figures it converts, so the requested checks keep this to one request per
    // out-of-coverage change (or per edit) rather than one per checkbox or render.
    useEffect(() => {
        // No conversion can complete offline, so don't queue reads that can't resolve; the effect re-runs on reconnect.
        if (isOffline || !hasCustomFooterCurrency || !currentSearchQueryJSON || !selectedCurrency) {
            return;
        }

        if (shouldUseClientTotal) {
            if (areAllSelectedConverted) {
                return;
            }
            if (isReportsSearch) {
                // Request only the reports without a covering request: items already converted (or in flight) keep
                // their cached figures, so growing a selection converts just the delta.
                const reportIDsToConvert = reportIDsForTotal.filter((reportID) => !wasReportRequested(reportID, selectedCurrency));
                if (reportIDsToConvert.length > 0) {
                    for (const reportID of reportIDsToConvert) {
                        pendingReportConversionSources.current[reportID] = {
                            ...pendingReportConversionSources.current[reportID],
                            [selectedCurrency]: reportSourceByID[reportID],
                        };
                    }
                    getFooterConvertedAmounts({
                        queryJSON: currentSearchQueryJSON,
                        searchKey: currentSearchKey,
                        targetCurrency: selectedCurrency,
                        reportIDList: reportIDsToConvert.join(','),
                        sources: {reports: Object.fromEntries(reportIDsToConvert.map((reportID) => [reportID, {[selectedCurrency]: reportSourceByID[reportID]}]))},
                    });
                }
                return;
            }

            // Selected whole groups: one grouped request (derived from the query's groupBy) returns every group's
            // converted total, so no ID list is sent. Stamp every loaded group (selected ones from their entries, so
            // the request always settles its own fire condition) — later selections of other groups then reuse the
            // cached response instead of re-running the grouped query.
            if (groupKeysForTotal.some((key) => !wasGroupRequested(key, selectedCurrency))) {
                const groupSources = {...loadedGroupSourceByKey, ...groupSourceByKey};
                getFooterConvertedAmounts({
                    queryJSON: currentSearchQueryJSON,
                    searchKey: currentSearchKey,
                    targetCurrency: selectedCurrency,
                    sources: {groups: Object.fromEntries(Object.entries(groupSources).map(([key, source]) => [key, {[selectedCurrency]: source}]))},
                });
            }

            // Individually-selected transactions convert by transaction ID (the loose rows in a grouped view, or the
            // whole selection on a flat search). Request only the ones without a covering request, so growing a
            // selection converts just the delta.
            const transactionIDsToConvert = transactionIDsForTotal.filter((transactionID) => !wasTransactionRequested(transactionID, selectedCurrency));
            if (transactionIDsToConvert.length > 0) {
                getFooterConvertedAmounts({
                    queryJSON: currentSearchQueryJSON,
                    searchKey: currentSearchKey,
                    targetCurrency: selectedCurrency,
                    transactionIDList: transactionIDsToConvert.join(','),
                    sources: {
                        transactions: Object.fromEntries(transactionIDsToConvert.map((transactionID) => [transactionID, {[selectedCurrency]: transactionSourceByID[transactionID]}])),
                    },
                });
            }
            return;
        }

        if (isReportsSearch) {
            const excludedReportIDsToConvert = reportIDsForTotal.filter((reportID) => !wasReportRequested(reportID, selectedCurrency));
            if (excludedReportIDsToConvert.length > 0) {
                for (const reportID of excludedReportIDsToConvert) {
                    pendingReportConversionSources.current[reportID] = {
                        ...pendingReportConversionSources.current[reportID],
                        [selectedCurrency]: reportSourceByID[reportID],
                    };
                }
                getFooterConvertedAmounts({
                    queryJSON: currentSearchQueryJSON,
                    searchKey: currentSearchKey,
                    targetCurrency: selectedCurrency,
                    reportIDList: excludedReportIDsToConvert.join(','),
                    sources: {reports: Object.fromEntries(excludedReportIDsToConvert.map((reportID) => [reportID, {[selectedCurrency]: reportSourceByID[reportID]}]))},
                });
            }
        } else {
            if (groupKeysForTotal.some((key) => !wasGroupRequested(key, selectedCurrency))) {
                const groupSources = {...loadedGroupSourceByKey, ...groupSourceByKey};
                getFooterConvertedAmounts({
                    queryJSON: currentSearchQueryJSON,
                    searchKey: currentSearchKey,
                    targetCurrency: selectedCurrency,
                    sources: {groups: Object.fromEntries(Object.entries(groupSources).map(([key, source]) => [key, {[selectedCurrency]: source}]))},
                });
            }

            const excludedTransactionIDsToConvert = transactionIDsForTotal.filter((transactionID) => !wasTransactionRequested(transactionID, selectedCurrency));
            if (excludedTransactionIDsToConvert.length > 0) {
                getFooterConvertedAmounts({
                    queryJSON: currentSearchQueryJSON,
                    searchKey: currentSearchKey,
                    targetCurrency: selectedCurrency,
                    transactionIDList: excludedTransactionIDsToConvert.join(','),
                    sources: {
                        transactions: Object.fromEntries(excludedTransactionIDsToConvert.map((transactionID) => [transactionID, {[selectedCurrency]: transactionSourceByID[transactionID]}])),
                    },
                });
            }
        }

        // Nothing/everything selected: fetch the whole-search converted grand total (returned keyed by the search
        // hash — flat via the window total, reports via searchTotalsMetadata, grouped via the summed groups).
        if (!wasSearchTotalRequested) {
            getFooterConvertedAmounts({
                queryJSON: currentSearchQueryJSON,
                searchKey: currentSearchKey,
                targetCurrency: selectedCurrency,
                sources: metadataTotal !== undefined ? {searchTotals: {[currentSearchHash]: {[selectedCurrency]: metadataTotal}}} : undefined,
                // The new stamp would otherwise vouch for the total an earlier request left, such as one from before an inline edit, so it is cleared until this request answers
                shouldTrackQueryTotal: true,
            });
        }
    }, [
        areAllSelectedConverted,
        currentSearchHash,
        currentSearchKey,
        currentSearchQueryJSON,
        groupKeysForTotal,
        groupSourceByKey,
        hasCustomFooterCurrency,
        loadedGroupSourceByKey,
        wasGroupRequested,
        isOffline,
        wasReportRequested,
        isReportsSearch,
        wasSearchTotalRequested,
        wasTransactionRequested,
        metadataTotal,
        reportSourceByID,
        reportIDsForTotal,
        selectedCurrency,
        shouldUseClientTotal,
        transactionIDsForTotal,
        transactionSourceByID,
    ]);

    // Every selection is written into the query, so it is restored with the search (and saved with a saved search). The
    // query is rebuilt from the one on display rather than through the advanced-filters form: this footer is a
    // self-subscribing leaf that re-renders on every checkbox press, and the form route would subscribe it to the whole
    // policy collection. useSearchFilterSync writes the form from the query, so the form still follows.
    const applyFooterSelection = (selection: {footerCount?: SearchFooterCount; footerTotal?: SearchFooterTotal; footerCurrency?: string}) => {
        if (!currentSearchQueryJSON) {
            return;
        }

        const nextQuery = getQueryWithFooterSelection(currentSearchQueryJSON, selection);
        close(() => {
            Navigation.setParams({q: nextQuery, rawQuery: undefined});
        });
    };

    const handleFooterCurrencyChange = (currency: string) => {
        const writtenQueryCurrency = currency === searchTargetCurrency ? undefined : currency;
        setFooterCurrencyState({
            searchHash: currentSearchHash,
            selectedCurrency: currency,
            defaultCurrency: effectiveDefaultCurrency,
            queryCurrency: footerSelection.footerCurrency,
            writtenQueryCurrency,
        });
        applyFooterSelection({footerCurrency: writtenQueryCurrency});
    };

    const handleFooterTotalChange = (nextTotalType: SearchFooterTotal) => {
        // A hand-picked selection is summed from its own rows, and a to-do search from live Onyx data, so both show the
        // new breakdown as soon as the query carries it and wait on nothing.
        // Offline nothing can answer it, so the recorded figure stands in and the refetch below asks once back online.
        if (!isOffline && !hasPartialSelection && currentSearchQueryJSON && !shouldUseLiveData) {
            // Every other case needs the figure from the backend. The breakdown keys no hash — the rows it matches are
            // the ones already on screen — so nothing re-runs the search on its own and the footer asks for the
            // aggregate itself, against the snapshot the list is already reading. The request carries the page the
            // list has reached rather than the first one, so the rows it holds are left where they are.
            const nextQueryJSON = buildSearchQueryJSON(getQueryWithFooterSelection(currentSearchQueryJSON, {footerTotal: nextTotalType}));
            if (nextQueryJSON) {
                setIsAwaitingBreakdownTotal(true);
                Promise.resolve(
                    search({
                        queryJSON: nextQueryJSON,
                        searchKey: currentSearchKey,
                        offset: metadata?.offset ?? 0,
                        shouldCalculateTotals: true,
                        isLoading: false,
                        shouldShowLoading: false,
                        shouldReturnTripRooms,
                    }),
                ).finally(() => setIsAwaitingBreakdownTotal(false));
            }
        }

        // Every case writes the choice into the query: that is what every sum reads, and what saves it against this
        // search for the next visit.
        applyFooterSelection({footerTotal: nextTotalType});
    };

    // Asks for the breakdown the snapshot's total does not answer, once nothing the footer sent is still on its way.
    useEffect(() => {
        if (!isSnapshotTotalForOtherBreakdown || hasPartialSelection || isAwaitingBreakdownTotal || !currentSearchQueryJSON) {
            return;
        }
        search({
            queryJSON: currentSearchQueryJSON,
            searchKey: currentSearchKey,
            offset: metadata?.offset ?? 0,
            shouldCalculateTotals: true,
            isLoading: false,
            shouldShowLoading: false,
            shouldReturnTripRooms,
        });
    }, [currentSearchKey, currentSearchQueryJSON, hasPartialSelection, isAwaitingBreakdownTotal, isSnapshotTotalForOtherBreakdown, metadata?.offset, shouldReturnTripRooms]);

    const handleFooterCountChange = (nextCountType: SearchFooterCount) => {
        applyFooterSelection({footerCount: nextCountType});
    };

    // The union query is rebuilt from the selection on every render, so the request reads the latest one here and is sent again only when what it
    // asks changes: which groups, their counts and totals, the breakdown (which is part of the query), and the currency. Reconnecting sends it again.
    const sharedGroupUnionRef = useRef(sharedGroupUnion);
    useLayoutEffect(() => {
        sharedGroupUnionRef.current = sharedGroupUnion;
    });
    const sharedGroupUnionHash = sharedGroupUnion?.unionQueryJSON.hash;
    const sharedGroupsFigures = sharedGroupUnion?.groupsFigures;
    useEffect(() => {
        const union = sharedGroupUnionRef.current;
        if (isOffline || !union || !sharedGroupCurrency) {
            return;
        }
        getFooterConvertedAmounts({
            queryJSON: union.unionQueryJSON,
            searchKey: currentSearchKey,
            targetCurrency: sharedGroupCurrency,
            shouldTrackQueryTotal: true,
        });
    }, [currentSearchKey, isOffline, sharedGroupCurrency, sharedGroupUnionHash, sharedGroupsFigures]);

    if (!shouldShowFooter) {
        return null;
    }

    // A partial selection shows a client-side subtotal that is ready immediately, so it never waits on a search.
    const isFooterTotalLoading =
        (!isSharedGroupUnionSelected && isFooterTotalConverting) ||
        isSharedGroupUnionLoading ||
        (!hasPartialSelection && (isAwaitingBreakdownTotal || isSnapshotTotalForOtherBreakdown || (!!metadata?.isLoading && metadata?.offset === 0)));

    // The reports a selection covers. The server's report count describes the whole search, so a selection needs its own:
    // on a Reports search that is the selected reports, elsewhere the distinct reports the selected expenses sit on.
    // An unreported expense sits on no report — it carries the unreported placeholder ID — so it adds none. Neither does
    // an IOU report, which the server's count leaves out, so the count holds once the server's figures take over.
    const isIOUReportID = (reportID: string) => currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.type === CONST.REPORT.TYPE.IOU;
    const selectedReportCount = isReportsSearch
        ? selectedReports.filter((report) => report.type !== CONST.REPORT.TYPE.IOU).length
        : new Set(
              selectedTransactionsKeys
                  .map((key) => selectedTransactions[key]?.reportID)
                  .filter((reportID): reportID is string => !!reportID && reportID !== CONST.REPORT.UNREPORTED_REPORT_ID && !isIOUReportID(reportID)),
          ).size;

    // The count follows whatever the footer is describing: the selection's own reports when rows were hand-picked, the
    // server's report count otherwise. footerData.count already carries the expense side of both cases.
    const allMatchingReportCount = metadataReportCount === undefined ? undefined : Math.max(metadataReportCount - excludedReportCount, 0);
    const footerReportCount = hasPartialSelection ? selectedReportCount : allMatchingReportCount;
    const footerCount = footerCountType === CONST.SEARCH.FOOTER_COUNT.REPORTS ? footerReportCount : footerData.count;
    return (
        <View style={style}>
            <SearchPageFooter
                count={footerCount}
                countType={footerCountType}
                defaultCountType={defaultFooterCountType}
                total={footerData.total}
                totalType={footerTotalType}
                currency={footerData.currency}
                defaultCurrency={searchTargetCurrency}
                isTotalLoading={isFooterTotalLoading}
                selectedGroupCount={shouldShowSelectedGroupCount ? sharedGroupUnion?.groupCount : undefined}
                shouldShowTotalSelector={shouldShowTotalSelector}
                onCurrencyChange={handleFooterCurrencyChange}
                onCountChange={handleFooterCountChange}
                onTotalChange={handleFooterTotalChange}
            />
        </View>
    );
}

export default SearchSelectionFooter;
export {resetAnsweredFooterTotalsForTesting};
