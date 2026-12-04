import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionContext} from '@components/Search/SearchContext';
import {getClaimedGroupKeys, getGroupKeysSelectedViaGroup, getRowViolationGroupKeys, getSearchGroupCountByKey, getViolationGroupKeyByName} from '@components/Search/selectionBuilders';
import type {SearchQueryJSON, SelectedTransactionInfo, SelectedTransactions} from '@components/Search/types';

/**
 * The union of the violation groups checked through their headers. One expense can sit in several of them, so adding the
 * groups up would count a shared expense once per group, and the server is asked for the expenses they hold between them.
 * The footer sends that request, and the footer and the selection bar both read its answer from here.
 */
import useOnyx from '@hooks/useOnyx';
import {getTemplateGroupExportQuery} from '@hooks/useSearchBulkActions';

import {buildSearchQueryJSON, getFooterSelectionFromQuery, getQueryWithFooterSelection} from '@libs/SearchQueryUtils';
import {canGroupsShareExpenses, isGroupEntry} from '@libs/SearchUIUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

type SharedGroupUnion = {
    /** Every expense in the selected groups, which the server counts and sums once each however many of the groups it sits in */
    unionQueryJSON: SearchQueryJSON;

    /** How many groups are selected, which is all the footer and the bar can show while no answer can arrive */
    groupCount: number;

    /** The selected groups' totals added up, which the request sends as the source of the total it asks for */
    groupsTotal: number;

    /**
     * Each selected group's expense count and total, as `groupKey:count:total` entries. The request is sent again when any of them changes,
     * including a change the groups' summed total can't show, as when a group gains an expense with no change in amount.
     */
    groupsFigures: string;

    /** Expenses checked on their own that none of the selected groups hold, which are added to the union's figures */
    looseEntries: SelectedTransactionInfo[];

    /** The currency the selected groups are summed in, which the union is asked in when the search names none */
    currency: string | undefined;
};

/**
 * The selection's groups and loose expenses, where groups can share an expense. Undefined for any other grouping, under Select all (whose figures
 * are the search's own), when fewer than two groups are selected as a whole (one group can't count an expense twice, so its own figures are exact),
 * or when the groups can't be turned into one query.
 */
function getSharedGroupUnion(
    queryJSON: SearchQueryJSON | undefined,
    selectedTransactions: SelectedTransactions,
    searchData: SearchResultDataType | undefined,
    areAllMatchingItemsSelected: boolean,
): SharedGroupUnion | undefined {
    if (!queryJSON || !searchData || areAllMatchingItemsSelected || !canGroupsShareExpenses(queryJSON.groupBy)) {
        return undefined;
    }
    const groupKeys = getGroupKeysSelectedViaGroup(selectedTransactions);
    const groupsQueryJSON = groupKeys.length > 1 ? getTemplateGroupExportQuery(queryJSON, selectedTransactions, searchData) : undefined;
    // The union is asked for the breakdown the footer shows, so it keeps the query's footer total. The count and the currency are left out:
    // the currency is sent as the request's target, and neither changes which expenses the union holds.
    const unionQueryJSON = groupsQueryJSON
        ? buildSearchQueryJSON(
              getQueryWithFooterSelection(groupsQueryJSON, {footerCount: undefined, footerTotal: getFooterSelectionFromQuery(queryJSON).footerTotal, footerCurrency: undefined}),
          )
        : undefined;
    if (!unionQueryJSON) {
        return undefined;
    }
    let groupsTotal = 0;
    let currency: string | undefined;
    const groupFigures: string[] = [];
    for (const groupKey of groupKeys) {
        const group: unknown = searchData[groupKey];
        const groupTotal = group && typeof group === 'object' && 'total' in group && typeof group.total === 'number' ? group.total : undefined;
        groupFigures.push(`${groupKey}:${getSearchGroupCountByKey(searchData, groupKey) ?? ''}:${groupTotal ?? ''}`);
        groupsTotal += groupTotal ?? 0;
        if (!currency && group && typeof group === 'object' && 'currency' in group && typeof group.currency === 'string') {
            currency = group.currency;
        }
    }
    // An expense checked on its own is in the union already when one of the selected groups holds it, which its violations tell even while that group is collapsed
    const selectedGroupKeys = new Set<string>(groupKeys);
    const groupKeyByViolationName = getViolationGroupKeyByName(searchData);
    const looseEntries = Object.entries(selectedTransactions)
        .filter(
            ([key, transaction]) =>
                !isGroupEntry(key) &&
                getClaimedGroupKeys(transaction).length === 0 &&
                !getRowViolationGroupKeys(transaction.transaction, groupKeyByViolationName).some((groupKey) => selectedGroupKeys.has(groupKey)),
        )
        .map(([, transaction]) => transaction);
    return {
        unionQueryJSON,
        groupCount: groupKeys.length,
        groupsTotal,
        // Sorted, since the groups are listed in the order they were checked, which says nothing about what they hold
        groupsFigures: groupFigures.sort().join(','),
        looseEntries,
        currency,
    };
}

type SharedGroupUnionState = {
    /** The selected groups and loose expenses, or undefined when the selection needs no union */
    sharedGroupUnion: SharedGroupUnion | undefined;

    /** The currency the union is asked and read in: the footer's, else the search's, else the groups' own */
    currency: string | undefined;

    /** The union's count and total once the server has answered */
    answer: {count: number; total: number} | undefined;

    /** Whether the last request in this currency failed, so no answer is coming until the request is sent again */
    hasFailed: boolean;
};

/** The union of the selected violation groups and the server's answer for it, which the footer asks for and the selection bar reads. */
function useSharedGroupUnion(): SharedGroupUnionState {
    const {selectedTransactions, areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchQueryJSON} = useSearchQueryContext();

    const sharedGroupUnion = getSharedGroupUnion(currentSearchQueryJSON, selectedTransactions, currentSearchResults?.data, areAllMatchingItemsSelected);
    const hash = sharedGroupUnion?.unionQueryJSON.hash;
    const currency = getFooterSelectionFromQuery(currentSearchQueryJSON).footerCurrency ?? currentSearchResults?.search?.currency ?? sharedGroupUnion?.currency;
    const [conversion] = useOnyx(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
        selector: (footerConversion) =>
            hash === undefined || !currency ? undefined : {answer: footerConversion?.searchTotals?.[hash]?.[currency], hasFailed: !!footerConversion?.failedCurrencies?.[currency]},
    });

    return {sharedGroupUnion, currency, answer: conversion?.answer ?? undefined, hasFailed: !!conversion?.hasFailed};
}

export default useSharedGroupUnion;
export {getSharedGroupUnion};
export type {SharedGroupUnion};
