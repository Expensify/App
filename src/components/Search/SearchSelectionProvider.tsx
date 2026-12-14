import {isGroupEntry} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';

import type {SearchData, SearchSelectionActionsValue, SearchSelectionContextValue, SelectedReports, SelectedTransactions} from './types';

import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from './SearchContext';
import {SearchSelectionActionsContext, SearchSelectionClearGenerationContext, SearchSelectionContext} from './SearchContextDefinitions';
import {
    buildSearchGroupSelectedEntry,
    deriveSelectedReports,
    getClaimedGroupKey,
    getClaimedGroupKeys,
    getExclusionsOfStandingGroupClaims,
    getGroupClaimCount,
    getGroupClaims,
    getGroupKeysWithUncheckedRows,
    getNextDepartureOrder,
    isRowChecked,
    moveGroupClaimToGroupEntry,
    releaseGroupChecks,
} from './selectionBuilders';

type SearchSelectionProviderProps = {
    children: React.ReactNode;
};

type SelectionState = {
    selectedTransactions: SelectedTransactions;
    excludedTransactions: SelectedTransactions;
    selectedTransactionIDs: string[];
    selectedReports: SelectedReports[];
    currentSelectedTransactionReportID: string | undefined;
    shouldTurnOffSelectionMode: boolean;
    areAllMatchingItemsSelected: boolean;
    clearGeneration: number;
};

const defaultSelectionState: SelectionState = {
    selectedTransactions: {},
    excludedTransactions: {},
    selectedTransactionIDs: [],
    selectedReports: [],
    currentSelectedTransactionReportID: undefined,
    shouldTurnOffSelectionMode: false,
    areAllMatchingItemsSelected: false,
    clearGeneration: 0,
};

// Owns selection state + pure setters only; the write actions (toggle/toggleAll) live in SearchWriteActionsProvider.
function SearchSelectionProvider({children}: SearchSelectionProviderProps) {
    const {currentSearchHash, currentSearchQueryJSON} = useSearchQueryContext();
    const {currentSearchResults} = useSearchResultsContext();
    const supportsAllMatchingExclusions = currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE || currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;

    const [selectionState, setSelectionState] = useState<SelectionState>(defaultSelectionState);

    const [{actions: selectionActionsValue, syncSelection, syncSearchHash, syncSearchData}] = useState(() => createSelectionActions(setSelectionState, currentSearchHash));

    // The whole selection is synced as one object, so a handler never reads parts of it from different renders.
    useLayoutEffect(() => {
        syncSelection(selectionState);
    });

    useLayoutEffect(() => {
        syncSearchData(currentSearchResults?.data);
    }, [currentSearchResults?.data, syncSearchData]);

    // A passive effect, so it runs after the page's own passive effect has cleared the selection against the old hash.
    useEffect(() => {
        syncSearchHash(currentSearchHash);
    }, [currentSearchHash, syncSearchHash]);

    const hasSelectedTransactions =
        (supportsAllMatchingExclusions && selectionState.areAllMatchingItemsSelected) ||
        selectionState.selectedTransactionIDs.length > 0 ||
        Object.values(selectionState.selectedTransactions).some((t) => t.isSelected);

    const {clearGeneration, ...selection} = selectionState;
    const selectionValue: SearchSelectionContextValue = {
        ...selection,
        hasSelectedTransactions,
    };

    return (
        <SearchSelectionContext value={selectionValue}>
            <SearchSelectionActionsContext value={selectionActionsValue}>
                <SearchSelectionClearGenerationContext value={clearGeneration}>{children}</SearchSelectionClearGenerationContext>
            </SearchSelectionActionsContext>
        </SearchSelectionContext>
    );
}

type SelectionActions = {
    /** The context value, stable for the provider's lifetime */
    actions: SearchSelectionActionsValue;

    /** Pushes the latest render's values in, from the provider's layout effect */
    syncSelection: (selectionState: SelectionState) => void;

    /** Separate from the selection, since the two are synced in different effects */
    syncSearchHash: (currentSearchHash: number) => void;

    /** The current search's results, which hold the figures of a group whose rows have not all loaded */
    syncSearchData: (searchData: SearchResultDataType | undefined) => void;
};

/** Built once per provider, so a consumer may list any of these in an effect's dependencies. */
function createSelectionActions(setSelectionState: React.Dispatch<React.SetStateAction<SelectionState>>, initialSearchHash: number): SelectionActions {
    let latestSelectionState = defaultSelectionState;
    // Starts at the current hash rather than undefined, because a child's layout effect runs before the sync below and may already clear against it.
    let latestSearchHash = initialSearchHash;
    let latestSearchData: SearchResultDataType | undefined;
    let isTransactionIDListEmpty = true;

    const setSelectedTransactions: SearchSelectionActionsValue['setSelectedTransactions'] = (transactionIDs, data) => {
        if (transactionIDs instanceof Array) {
            if (!transactionIDs.length && isTransactionIDListEmpty) {
                return;
            }
            isTransactionIDListEmpty = false;
            setSelectionState((prevState) => ({
                ...prevState,
                selectedTransactionIDs: transactionIDs,
            }));
            return;
        }

        // When the caller provides `data`, derive `selectedReports` in the same commit so the
        // two state slices can't diverge for a render.
        if (data) {
            setSelectionState((prevState) => ({
                ...prevState,
                selectedTransactions: transactionIDs,
                selectedReports: deriveSelectedReports(transactionIDs, data),
                shouldTurnOffSelectionMode: false,
            }));
            return;
        }

        setSelectionState((prevState) => ({
            ...prevState,
            selectedTransactions: transactionIDs,
            shouldTurnOffSelectionMode: false,
        }));
    };

    // Read-modify-write the selection atomically. The updater receives the previous map so write actions never
    // need to close over (and re-render on) selection state. `totalSelectableItemsCount` unchecks select-all when
    // the new selection no longer covers every item; omitting it (e.g. during data reconcile) leaves select-all
    // untouched, which is what the former `isRefreshingSelection` flag protected. Expense and report row toggles
    // preserve an all-matching selection and record their removed entries as explicit exclusions.
    const applySelection: SearchSelectionActionsValue['applySelection'] = (updater, options) => {
        setSelectionState((prevState) => {
            const selectedTransactions = updater(prevState.selectedTransactions, {
                excludedTransactions: prevState.excludedTransactions,
                areAllMatchingItemsSelected: prevState.areAllMatchingItemsSelected,
            });
            const reconciledExcludedTransactions = options?.reconciledExcludedTransactions;
            const deselectedWithoutEntry = options?.deselectedWithoutEntry ?? {};
            if (selectedTransactions === prevState.selectedTransactions && (!reconciledExcludedTransactions || reconciledExcludedTransactions === prevState.excludedTransactions)) {
                return prevState;
            }

            const totalSelectableItemsCount = options?.totalSelectableItemsCount;
            let areAllMatchingItemsSelected =
                totalSelectableItemsCount && totalSelectableItemsCount !== Object.keys(selectedTransactions).length ? false : prevState.areAllMatchingItemsSelected;
            let excludedTransactions = reconciledExcludedTransactions ?? prevState.excludedTransactions;

            const shouldClearAllMatchingSelection = options?.shouldClearAllMatchingSelectionWhenEmpty && isEmptyObject(selectedTransactions);
            if (shouldClearAllMatchingSelection) {
                areAllMatchingItemsSelected = false;
            }
            if (prevState.areAllMatchingItemsSelected && options?.shouldPreserveAllMatchingSelection && !shouldClearAllMatchingSelection) {
                areAllMatchingItemsSelected = true;
                excludedTransactions = {...prevState.excludedTransactions};
                for (const [key, transaction] of Object.entries(prevState.selectedTransactions)) {
                    // A row re-checked inside a group excluded whole is already covered by the group's exclusion when it is unchecked again.
                    const isCoveredByExcludedGroup = !!transaction.groupKey && isGroupEntry(transaction.groupKey) && Object.hasOwn(excludedTransactions, transaction.groupKey);
                    if (!Object.hasOwn(selectedTransactions, key) && !isCoveredByExcludedGroup) {
                        excludedTransactions[key] = transaction;
                    }
                }
                // This runs before the loop below, so a commit that also selects the group again still un-excludes it.
                for (const [key, transaction] of Object.entries(deselectedWithoutEntry)) {
                    excludedTransactions[key] = transaction;
                    // An excluded group stands for every row in it, so a row keeping its own exclusion would be counted twice.
                    for (const [excludedKey, excludedTransaction] of Object.entries(excludedTransactions)) {
                        if (excludedTransaction.groupKey === key) {
                            delete excludedTransactions[excludedKey];
                        }
                    }
                }
                for (const [key, transaction] of Object.entries(selectedTransactions)) {
                    if (!Object.hasOwn(prevState.selectedTransactions, key) && Object.hasOwn(excludedTransactions, key)) {
                        delete excludedTransactions[key];
                    }
                    // A group's exclusion goes once its rows are back as a whole, whether through the header or one row at a time.
                    if (!Object.hasOwn(prevState.selectedTransactions, key) && (transaction.isSelectedViaGroup || transaction.isEntireGroupSelected) && transaction.groupKey) {
                        delete excludedTransactions[transaction.groupKey];
                    }
                }
            } else if (!areAllMatchingItemsSelected) {
                // Select all's exclusions go with it. Without it, a row is excluded only from a header check that still stands for the rows not loaded yet.
                const excludedFromGroupClaims = options?.excludedFromGroupClaims;
                const candidateExclusions = excludedFromGroupClaims ? {...excludedTransactions, ...excludedFromGroupClaims} : excludedTransactions;
                excludedTransactions = prevState.areAllMatchingItemsSelected ? {} : getExclusionsOfStandingGroupClaims(candidateExclusions, selectedTransactions);
            }

            return {
                ...prevState,
                selectedTransactions,
                excludedTransactions,
                areAllMatchingItemsSelected,
                selectedReports: options?.data ? deriveSelectedReports(selectedTransactions, options.data) : prevState.selectedReports,
                shouldTurnOffSelectionMode: false,
            };
        });
    };

    const setSelectedReports: SearchSelectionActionsValue['setSelectedReports'] = (reports) => {
        setSelectionState((prevState) => {
            if (prevState.selectedReports.length === 0 && reports.length === 0) {
                return prevState;
            }
            return {
                ...prevState,
                selectedReports: reports,
            };
        });
    };

    const setCurrentSelectedTransactionReportID: SearchSelectionActionsValue['setCurrentSelectedTransactionReportID'] = (reportID) => {
        setSelectionState((prevState) => {
            if (reportID === prevState.currentSelectedTransactionReportID) {
                return prevState;
            }
            return {
                ...prevState,
                currentSelectedTransactionReportID: reportID,
            };
        });
    };

    const selectAllMatchingItems: SearchSelectionActionsValue['selectAllMatchingItems'] = (shouldSelectAll) => {
        setSelectionState((prevState) => {
            if (prevState.areAllMatchingItemsSelected === shouldSelectAll && isEmptyObject(prevState.excludedTransactions)) {
                return prevState;
            }
            return {
                ...prevState,
                areAllMatchingItemsSelected: shouldSelectAll,
                excludedTransactions: {},
            };
        });
    };

    const clearSelectedTransactions: SearchSelectionActionsValue['clearSelectedTransactions'] = (searchHashOrClearIDsFlag, shouldTurnOffSelectionMode = false) => {
        if (typeof searchHashOrClearIDsFlag === 'boolean') {
            // No clear-counter bump: this empties the report list's ID selection, and the counter only tells Search that its own selection was cleared.
            setSelectionState((prevState) => (prevState.selectedTransactionIDs.length === 0 ? prevState : {...prevState, selectedTransactionIDs: []}));
            return;
        }

        if (searchHashOrClearIDsFlag === latestSearchHash) {
            return;
        }

        setSelectionState((prevState) => {
            if (
                prevState.selectedReports.length === 0 &&
                isEmptyObject(prevState.selectedTransactions) &&
                isEmptyObject(prevState.excludedTransactions) &&
                !prevState.shouldTurnOffSelectionMode &&
                !prevState.areAllMatchingItemsSelected
            ) {
                return prevState;
            }
            return {
                ...prevState,
                shouldTurnOffSelectionMode,
                selectedTransactions: {},
                excludedTransactions: {},
                selectedReports: [],
                areAllMatchingItemsSelected: false,
                clearGeneration: prevState.clearGeneration + 1,
            };
        });
    };

    const removeTransaction: SearchSelectionActionsValue['removeTransaction'] = (transactionID, {isDeleted}) => {
        if (!transactionID) {
            return;
        }

        setSelectionState((prevState) => {
            const hasSelectedTransactions = !isEmptyObject(prevState.selectedTransactions);
            const hasExcludedTransactions = !isEmptyObject(prevState.excludedTransactions);
            const hasSelectedIDs = prevState.selectedTransactionIDs.length > 0;

            if (!hasSelectedTransactions && !hasExcludedTransactions && !hasSelectedIDs) {
                return prevState;
            }

            const newState = {...prevState};
            if (hasSelectedTransactions) {
                // An expense that stays in its group makes the group partial, while a deleted one leaves the group whole.
                // So does every other group whose header check covered it, where groups share expenses.
                const removedTransaction = prevState.selectedTransactions[transactionID];
                const removedGroupKey = removedTransaction?.groupKey;
                const partialGroupKeys = new Set<string>(
                    isDeleted ? [] : [...(removedGroupKey && isGroupEntry(removedGroupKey) ? [removedGroupKey] : []), ...getClaimedGroupKeys(removedTransaction)],
                );
                const newSelectedTransactions = Object.entries(prevState.selectedTransactions).reduce((acc, [key, value]) => {
                    if (key === transactionID) {
                        return acc;
                    }
                    const remainingValue = releaseGroupChecks(value, partialGroupKeys);
                    acc[key] =
                        remainingValue.groupKey && partialGroupKeys.has(remainingValue.groupKey)
                            ? {...remainingValue, isSelectedViaGroup: false, isEntireGroupSelected: false, coveredGroupCount: undefined}
                            : remainingValue;
                    return acc;
                }, {} as SelectedTransactions);
                // A deleted row leaves a header check that rows were unchecked from standing, so the check moves to the group's own entry once no checked row is left
                const claimedGroupKey = isDeleted && !prevState.areAllMatchingItemsSelected && removedTransaction ? getClaimedGroupKey(removedTransaction) : undefined;
                const claimedGroup = claimedGroupKey ? latestSearchData?.[claimedGroupKey] : undefined;
                const hasUncheckedRows = !!claimedGroupKey && getGroupKeysWithUncheckedRows(prevState.excludedTransactions).has(claimedGroupKey);
                newState.selectedTransactions =
                    claimedGroupKey && claimedGroup && hasUncheckedRows
                        ? moveGroupClaimToGroupEntry(
                              newSelectedTransactions,
                              prevState.selectedTransactions,
                              claimedGroupKey,
                              buildSearchGroupSelectedEntry(claimedGroup, 'policyID' in claimedGroup ? claimedGroup.policyID : undefined),
                          )
                        : newSelectedTransactions;
            }
            if (hasExcludedTransactions) {
                const newExcludedTransactions = {...prevState.excludedTransactions};
                const exclusion = newExcludedTransactions[transactionID];
                const leftAtGroupCount =
                    !prevState.areAllMatchingItemsSelected && isDeleted && exclusion?.groupKey
                        ? getGroupClaimCount(prevState.selectedTransactions, exclusion.groupKey, getGroupClaims(prevState.selectedTransactions))
                        : undefined;
                // Without Select all, dropping an exclusion checks its row again, so a deleted row keeps it until the group's count no longer holds the row.
                if (exclusion && leftAtGroupCount !== undefined) {
                    newExcludedTransactions[transactionID] = {
                        ...exclusion,
                        leftAtGroupCount,
                        departureOrder: exclusion.departureOrder ?? getNextDepartureOrder(prevState.excludedTransactions),
                    };
                } else if (prevState.areAllMatchingItemsSelected || isDeleted) {
                    delete newExcludedTransactions[transactionID];
                }
                // A header check the removal ended takes the rows excluded from it along, the same as any other commit does without Select all
                newState.excludedTransactions = prevState.areAllMatchingItemsSelected
                    ? newExcludedTransactions
                    : getExclusionsOfStandingGroupClaims(newExcludedTransactions, newState.selectedTransactions);
            }
            if (hasSelectedIDs) {
                newState.selectedTransactionIDs = prevState.selectedTransactionIDs.filter((ID) => transactionID !== ID);
            }
            return newState;
        });
    };

    return {
        actions: {
            setSelectedTransactions,
            applySelection,
            getSelectedTransactions: () => latestSelectionState.selectedTransactions,
            getExcludedTransactions: () => latestSelectionState.excludedTransactions,
            getAreAllMatchingItemsSelected: () => latestSelectionState.areAllMatchingItemsSelected,
            setSelectedReports,
            setCurrentSelectedTransactionReportID,
            clearSelectedTransactions,
            removeTransaction,
            selectAllMatchingItems,
        },
        syncSelection: (selectionState) => {
            latestSelectionState = selectionState;
        },
        syncSearchHash: (currentSearchHash) => {
            latestSearchHash = currentSearchHash;
        },
        syncSearchData: (searchData) => {
            latestSearchData = searchData;
        },
    };
}

/**
 * Derives `selectedReports` from the current selection + visible rows and syncs it into context.
 *
 * Note: `selectedTransactionIDs` and `selectedTransactions` are two separate properties.
 * Setting or clearing one of them does not influence the other.
 * IDs should be used if transaction details are not required.
 *
 * `data` is read via a ref so this effect only fires when `selectedTransactions` changes.
 * Without that, a `data` change (e.g. Onyx push) would fire this effect with a stale
 * `selectedTransactions` from closure and clobber any atomic update made in the same commit.
 */
function useSyncSelectedReports(data: SearchData) {
    const {selectedTransactions} = useSearchSelectionContext();
    const {setSelectedReports} = useSearchSelectionActions();

    const dataRef = useRef(data);
    useEffect(() => {
        dataRef.current = data;
    });

    useEffect(() => {
        setSelectedReports(deriveSelectedReports(selectedTransactions, dataRef.current));
    }, [selectedTransactions, setSelectedReports]);
}

/** Narrow per-row selection read: whether the row for `keyForList` is selected (or covered by select-all). */
function useRowSelection(keyForList: string | undefined, parentGroupKey?: string): {isSelected: boolean} {
    const {selectedTransactions, excludedTransactions, areAllMatchingItemsSelected} = useSearchSelectionContext();
    if (!keyForList) {
        return {isSelected: false};
    }
    return {isSelected: isRowChecked({rowKey: keyForList, parentGroupKey, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected})};
}

/** Aggregate count of currently-selected transactions, for the selection top bar. */
function useSelectionCounts(): {selected: number} {
    const {selectedTransactions} = useSearchSelectionContext();
    const selected = Object.values(selectedTransactions).filter((value) => value?.isSelected).length;
    return {selected};
}

export {SearchSelectionProvider, useSyncSelectedReports, useRowSelection, useSelectionCounts};
