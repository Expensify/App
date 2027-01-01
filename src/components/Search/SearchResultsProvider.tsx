import useOnyxState from '@hooks/useOnyxState';
import useReconciledBillTodoSnapshot from '@hooks/useReconciledBillTodoSnapshot';
import useStableObjectReference from '@hooks/useStableObjectReference';
import useTodoSearchResults from '@hooks/useTodoSearchResults';

import {getInvoiceReceiverPolicyID} from '@libs/ReportUtils';
import {isReportEntry} from '@libs/SearchKeyUtils';
import {getFooterSelectionFromQuery} from '@libs/SearchQueryUtils';
import {getTransactionsByReportID, getViolationsFromSearchData, isTodoSearch} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, SearchResults} from '@src/types/onyx';
import type {SearchResultsInfo} from '@src/types/onyx/SearchResults';

import type {OnyxStateView} from 'react-native-onyx';

import {shallowEqual} from 'fast-equals';
import React, {useState} from 'react';
// This provider is the source of the snapshot data that `@hooks/useOnyx` later routes consumers onto,
// so going through that wrapper here would be self-referential. The wrapper also short-circuits its own
// logic for snapshot keys (see the snapshot collection guard in `isSnapshotCompatibleKey` in @libs/SnapshotUtils),
// so it would add nothing for this read. Use the raw react-native-onyx hook directly.
// eslint-disable-next-line no-restricted-imports
import {useOnyx} from 'react-native-onyx';

import type {SearchResultsActionsValue, SearchResultsContextValue} from './types';

import {useSearchQueryContext} from './SearchContext';
import {EMPTY_TRANSACTIONS_BY_REPORT_ID, SearchResultsActionsContext, SearchResultsContext, SearchShouldUseLiveDataContext} from './SearchContextDefinitions';

type SearchResultsProviderProps = {
    children: React.ReactNode;
};

type LiveInvoiceReceiverPolicies = Record<`${typeof ONYXKEYS.COLLECTION.POLICY}${string}`, Policy>;

const LIVE_INVOICE_RECEIVER_POLICY_OPTIONS = {
    shouldUseLiveData: true,
    selectorEquality: shallowEqual,
};

function getMissingInvoiceReceiverPolicyIDs(data: SearchResults['data'] | undefined): readonly string[] {
    if (!data) {
        return CONST.EMPTY_ARRAY;
    }
    const missingPolicyIDs = new Set<string>();
    for (const key of Object.keys(data)) {
        if (!isReportEntry(key)) {
            continue;
        }
        const policyID = getInvoiceReceiverPolicyID(data[key]);
        if (policyID && !data[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]) {
            missingPolicyIDs.add(policyID);
        }
    }
    return missingPolicyIDs.size > 0 ? Array.from(missingPolicyIDs) : CONST.EMPTY_ARRAY;
}

function selectLiveInvoiceReceiverPolicies(state: OnyxStateView, missingPolicyIDs: readonly string[]): LiveInvoiceReceiverPolicies | undefined {
    if (missingPolicyIDs.length === 0) {
        return undefined;
    }
    let policies: LiveInvoiceReceiverPolicies | undefined;
    for (const policyID of missingPolicyIDs) {
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
        const policy = state[policyKey];
        if (policy) {
            policies ??= {};
            policies[policyKey] = policy;
        }
    }
    return policies;
}

// Default search info when building from live data
// Used for to-do searches where we build SearchResults from live Onyx data instead of API snapshots
const defaultSearchInfo: SearchResultsInfo = {
    offset: 0,
    hash: 0,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    hasMoreResults: false,
    hasResults: true,
    isLoading: false,
    count: 0,
    total: 0,
    currency: undefined,
};

function SearchResultsProvider({children}: SearchResultsProviderProps) {
    const {currentSearchHash, currentSearchKey, currentSearchQueryJSON, suggestedSearches} = useSearchQueryContext();
    const currentRecentSearchHash = currentSearchQueryJSON?.recentSearchHash ?? -1;

    const [snapshotSearchResults] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchHash}`);

    const shouldUseLiveData = !!currentSearchKey && isTodoSearch(currentRecentSearchHash, suggestedSearches);
    // A to-do search has no snapshot to carry the backend's aggregate, so the breakdown the footer asks for is
    // applied while the live totals are summed.
    const {footerTotal} = getFooterSelectionFromQuery(currentSearchQueryJSON);
    const liveTodoData = useTodoSearchResults(shouldUseLiveData ? currentSearchKey : undefined, footerTotal, snapshotSearchResults?.search);
    // Writes outside the to-do list rebuild its data with the same entries, so keep the old object and rows don't rebuild.
    const liveTodoSearchData = useStableObjectReference(liveTodoData?.data);
    const isDefaultBillTodoQuery =
        currentSearchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY && currentRecentSearchHash === suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]?.recentSearchHash;
    const reconciledSnapshotResults = useReconciledBillTodoSnapshot(shouldUseLiveData ? undefined : currentSearchKey, snapshotSearchResults, footerTotal, isDefaultBillTodoQuery);
    const missingInvoiceReceiverPolicyIDs = shouldUseLiveData ? CONST.EMPTY_ARRAY : getMissingInvoiceReceiverPolicyIDs(reconciledSnapshotResults?.data);

    // Paying an invoice as a business updates the shared invoice room in the snapshot, but Onyx
    // only merges keys that already exist in the snapshot so the receiver policy can be absent.
    const liveInvoiceReceiverPolicies = useOnyxState((state) => selectLiveInvoiceReceiverPolicies(state, missingInvoiceReceiverPolicyIDs), LIVE_INVOICE_RECEIVER_POLICY_OPTIONS);

    // If viewing a to-do search, use live Onyx data for the active category, otherwise return the snapshot data.
    // We do this so the results stay fresh as the user acts on reports, instead of showing a stale server snapshot.
    let currentSearchResults;
    if (shouldUseLiveData) {
        const liveData = liveTodoSearchData ?? {};
        const searchInfo: SearchResultsInfo = {
            ...(snapshotSearchResults?.search ?? defaultSearchInfo),
            count: liveTodoData?.metadata.count ?? 0,
            total: liveTodoData?.metadata.total ?? 0,
            currency: liveTodoData?.metadata.currency,
            reportCount: liveTodoData?.metadata.reportCount,
        };
        const hasResults = Object.keys(liveData).length > 0;
        // For to-do searches, always return a valid SearchResults object (even with empty data)
        // This ensures we show the empty state instead of loading/blocking views
        // isLoading forced off: the shared flag survives a reload and would strand the skeletons
        currentSearchResults = {
            search: {...searchInfo, isLoading: false, hasResults},
            data: liveData,
        };
    } else if (reconciledSnapshotResults && liveInvoiceReceiverPolicies) {
        currentSearchResults = {
            ...reconciledSnapshotResults,
            data: {
                ...reconciledSnapshotResults.data,
                ...liveInvoiceReceiverPolicies,
            },
        };
    } else {
        currentSearchResults = reconciledSnapshotResults;
    }

    const [sortedReportIDs, setSortedReportIDsState] = useState<ReadonlyArray<string | undefined>>(CONST.EMPTY_ARRAY);
    const [shouldShowFiltersBarLoading, setShouldShowFiltersBarLoading] = useState(false);
    const [lastSearchType, setLastSearchType] = useState<string>();

    const setSortedReportIDs: SearchResultsActionsValue['setSortedReportIDs'] = (newIDs) => {
        setSortedReportIDsState((prev) => {
            // ensure that we don't save the same report IDs unless they are really different
            const hasChanged = prev.length !== newIDs.length || prev.some((id, i) => id !== newIDs.at(i));
            return hasChanged ? newIDs : prev;
        });
    };

    // Computed here, not per row: it scans every snapshot key.
    const searchData = currentSearchResults?.data;
    const currentSearchTransactionsByReportID = searchData ? getTransactionsByReportID(searchData) : EMPTY_TRANSACTIONS_BY_REPORT_ID;
    const currentSearchViolations = searchData ? getViolationsFromSearchData(searchData) : CONST.EMPTY_OBJECT;

    const resultsValue: SearchResultsContextValue = {
        currentSearchResults,
        currentSearchTransactionsByReportID,
        currentSearchViolations,
        shouldUseLiveData,
        sortedReportIDs,
        shouldShowFiltersBarLoading,
        lastSearchType,
    };

    const resultsActionsValue: SearchResultsActionsValue = {
        setSortedReportIDs,
        setShouldShowFiltersBarLoading,
        setLastSearchType,
    };

    return (
        <SearchShouldUseLiveDataContext value={shouldUseLiveData}>
            <SearchResultsContext value={resultsValue}>
                <SearchResultsActionsContext value={resultsActionsValue}>{children}</SearchResultsActionsContext>
            </SearchResultsContext>
        </SearchShouldUseLiveDataContext>
    );
}

export default SearchResultsProvider;
