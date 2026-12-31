import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionContext} from '@components/Search/SearchContext';
import {
    getClaimedGroupKeys,
    getGroupKeysSelectedViaGroup,
    getSearchGroupCountByKey,
    getSharedGroupKeysLookup,
    getTemplateGroupExportQuery,
    getUncheckedRowsOfGroupEntries,
} from '@components/Search/selectionBuilders';
import type {SearchQueryJSON, SelectedTransactionInfo, SelectedTransactions} from '@components/Search/types';

/**
 * The union of the violation groups checked through their headers. One expense can sit in several of them, so adding the
 * groups up would count a shared expense once per group, and the server is asked for the expenses they hold between them.
 * The footer sends that request, and the footer and the selection bar both read its answer from here.
 */
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import {buildSearchQueryJSON, getFooterSelectionFromQuery, getQueryWithFooterSelection} from '@libs/SearchQueryUtils';
import {canGroupsShareExpenses, isGroupEntry} from '@libs/SearchUIUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import type {ValueOf} from 'type-fest';

type SharedGroupUnion = {
    /** Every expense in the selected groups, which the server counts and sums once each however many of the groups it sits in */
    unionQueryJSON: SearchQueryJSON;

    /** How many groups are selected, which is all the footer and the bar can show while no answer can arrive */
    groupCount: number;

    /**
     * Each selected group's expense count and total, as `groupKey:count:total` entries. The request is sent again when any of them changes,
     * including a change the groups' summed total can't show, as when a group gains an expense with no change in amount.
     */
    groupsFigures: string;

    /** Expenses checked on their own that none of the selected groups hold, which are added to the union's figures */
    looseEntries: SelectedTransactionInfo[];

    /** Expenses unchecked out of the groups checked while collapsed, which the union's figures still hold and are taken off them */
    uncheckedEntries: SelectedTransactionInfo[];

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
    let currency: string | undefined;
    const groupFigures: string[] = [];
    for (const groupKey of groupKeys) {
        const group: unknown = searchData[groupKey];
        const groupTotal = group && typeof group === 'object' && 'total' in group && typeof group.total === 'number' ? group.total : undefined;
        groupFigures.push(`${groupKey}:${getSearchGroupCountByKey(searchData, groupKey) ?? ''}:${groupTotal ?? ''}`);
        if (!currency && group && typeof group === 'object' && 'currency' in group && typeof group.currency === 'string') {
            currency = group.currency;
        }
    }
    // An expense checked on its own is in the union already when one of the selected groups holds it, which its violations tell even while that group is collapsed.
    // The lookup reads the whole snapshot the first time it is used, so it is only made once there is a union to check against.
    const getSharedGroupKeys = getSharedGroupKeysLookup(true, searchData);
    const selectedGroupKeys = new Set<string>(groupKeys);
    const looseEntries = Object.entries(selectedTransactions)
        .filter(
            ([key, transaction]) =>
                !isGroupEntry(key) && getClaimedGroupKeys(transaction).length === 0 && !getSharedGroupKeys?.(transaction.transaction).some((groupKey) => selectedGroupKeys.has(groupKey)),
        )
        .map(([, transaction]) => transaction);
    return {
        unionQueryJSON,
        groupCount: groupKeys.length,
        // Sorted, since the groups are listed in the order they were checked, which says nothing about what they hold
        groupsFigures: groupFigures.sort().join(','),
        looseEntries,
        uncheckedEntries: Object.values(getUncheckedRowsOfGroupEntries(selectedTransactions)),
        currency,
    };
}

/**
 * The same union for the groups excluded from Select all, so an expense two of them share comes off the search's figures once. Its loose expenses are
 * the excluded ones none of those groups hold. Undefined outside Select all, or when fewer than two groups are excluded.
 */
function getExcludedGroupUnion(
    queryJSON: SearchQueryJSON | undefined,
    excludedTransactions: SelectedTransactions,
    searchData: SearchResultDataType | undefined,
    areAllMatchingItemsSelected: boolean,
): SharedGroupUnion | undefined {
    if (!areAllMatchingItemsSelected) {
        return undefined;
    }
    // A row excluded on its own can still list the groups it was checked through, which are not excluded ones
    const exclusions = Object.fromEntries(
        Object.entries(excludedTransactions).map(([key, transaction]) => {
            if (isGroupEntry(key)) {
                return [key, transaction];
            }
            const {isSelectedViaGroup, otherGroupChecks, ...row} = transaction;
            return [key, row];
        }),
    );
    return getSharedGroupUnion(queryJSON, exclusions, searchData, false);
}

/** How many expenses the selection holds, from the server's count for the union: the expenses checked on its own are added, and the ones unchecked out of the groups taken off. */
function getSharedGroupUnionCount(answerCount: number, sharedGroupUnion: SharedGroupUnion): number {
    return Math.max(answerCount + sharedGroupUnion.looseEntries.length - sharedGroupUnion.uncheckedEntries.length, 0);
}

/** Where the union's answer stands, which the footer and the selection bar both show the same way */
const SHARED_GROUP_UNION_STATUS = {
    /** The server has answered, so its count and total can be shown */
    ANSWERED: 'answered',

    /** The request is on its way */
    LOADING: 'loading',

    /** No answer can arrive, offline or once the request failed, so only how many groups are selected can be shown */
    UNAVAILABLE: 'unavailable',
} as const;

type SharedGroupUnionStatus = ValueOf<typeof SHARED_GROUP_UNION_STATUS>;

type SharedGroupUnionState = {
    /** The selected groups and loose expenses, or undefined when the selection needs no union */
    sharedGroupUnion: SharedGroupUnion | undefined;

    /** The groups excluded from Select all and the loose exclusions, or undefined when they need no union */
    excludedGroupUnion: SharedGroupUnion | undefined;

    /** The currency the union is asked and read in: the footer's, else the search's, else the groups' own */
    currency: string | undefined;

    /** The union's count and total once the server has answered */
    answer: {count: number; total: number} | undefined;

    /** Where the answer stands, when there is a union to answer */
    status: SharedGroupUnionStatus | undefined;
};

/** The union of the selected violation groups and the server's answer for it, which the footer asks for and the selection bar reads. */
function useSharedGroupUnion(): SharedGroupUnionState {
    const {selectedTransactions, excludedTransactions = getEmptyObject<SelectedTransactions>(), areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const {isOffline} = useNetwork();

    const sharedGroupUnion = getSharedGroupUnion(currentSearchQueryJSON, selectedTransactions, currentSearchResults?.data, areAllMatchingItemsSelected);
    const excludedGroupUnion = getExcludedGroupUnion(currentSearchQueryJSON, excludedTransactions, currentSearchResults?.data, areAllMatchingItemsSelected);
    // Only one of the two exists, since Select all decides which
    const union = sharedGroupUnion ?? excludedGroupUnion;
    const hash = union?.unionQueryJSON.hash;
    const currency = getFooterSelectionFromQuery(currentSearchQueryJSON).footerCurrency ?? currentSearchResults?.search?.currency ?? union?.currency;
    // The failure is read under the union's own hash, since every other request in the currency clears the currency's failure when it starts
    const [conversion] = useOnyx(ONYXKEYS.SEARCH_FOOTER_CONVERSION, {
        selector: (footerConversion) =>
            hash === undefined || !currency ? undefined : {answer: footerConversion?.searchTotals?.[hash]?.[currency], hasFailed: !!footerConversion?.failedSearchTotals?.[hash]?.[currency]},
    });

    const answer = conversion?.answer ?? undefined;
    let status: SharedGroupUnionStatus | undefined;
    if (union) {
        if (answer) {
            status = SHARED_GROUP_UNION_STATUS.ANSWERED;
        } else if (isOffline || conversion?.hasFailed) {
            status = SHARED_GROUP_UNION_STATUS.UNAVAILABLE;
        } else {
            status = SHARED_GROUP_UNION_STATUS.LOADING;
        }
    }

    return {sharedGroupUnion, excludedGroupUnion, currency, answer, status};
}

export default useSharedGroupUnion;
export {getSharedGroupUnion, getExcludedGroupUnion, getSharedGroupUnionCount, SHARED_GROUP_UNION_STATUS};
