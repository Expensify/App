import type {SearchQueryJSON} from '@components/Search/types';

import useOnyx from '@hooks/useOnyx';

import {shouldOptimisticallyUpdateSearch} from '@libs/actions/IOU/SearchUpdate';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {flushPendingSearchWrite, getSearchWriteWatchKey, hasPendingSearchWrite} from '@libs/pendingSearchWrite';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {isInvoiceReport} from '@libs/ReportUtils';
import {isReportActionEntry, isSearchDataLoaded, isTransactionEntry, isTransactionSearchType} from '@libs/SearchUIUtils';
import {getPendingSubmitFollowUpAction} from '@libs/telemetry/submitFollowUpAction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import type {ReportActions} from '@src/types/onyx/ReportAction';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import {useEffect, useRef, useState} from 'react';

import type {OptimisticTrackingState, TrackingMutableState} from './useStableOptimisticSortedData';

import {OPTIMISTIC_TRACKING_TIMEOUT_MS, resolveWatchKey} from './useStableOptimisticSortedData';

type UseOptimisticSearchTrackingParams = {
    /** Current search results snapshot from Onyx. */
    searchResults: SearchResults | undefined;
    /** Parsed query controlling the active search (type, filters, etc.). */
    queryJSON: SearchQueryJSON;
    /** Account ID of the current user, used to match the optimistic transaction against the query. */
    currentUserAccountID: number;
    /** Full transactions collection used to resolve optimistic watch keys. */
    transactions: OnyxCollection<Transaction> | undefined;
};

function selectReportActionsWithTransaction(
    reportActions: OnyxCollection<ReportActions>,
    transactionID: string | undefined,
): Record<`${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}`, ReportActions> | undefined {
    if (!transactionID) {
        return undefined;
    }

    const matchingReportActions: Record<`${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}`, ReportActions> = {};
    for (const [reportActionsKey, actions] of Object.entries(reportActions ?? {})) {
        if (!actions || !isReportActionEntry(reportActionsKey)) {
            continue;
        }

        const hasTransactionAction = Object.values(actions).some((action) => isMoneyRequestAction(action) && getOriginalMessage(action)?.IOUTransactionID === transactionID);
        if (hasTransactionAction) {
            matchingReportActions[reportActionsKey] = actions;
        }
    }
    return matchingReportActions;
}

/**
 * Phase 1: Call this hook BEFORE computing sortedData.
 *
 * Manages optimistic item tracking state: watch key resolution, split parent
 * swapping, data augmentation, timeouts, and cleanup.
 *
 * Returns `searchDataWithOptimisticTransaction` (used to compute filteredData -> sortedData)
 * and a `trackingState` object to pass to `useStableOptimisticSortedData`.
 */
function useOptimisticSearchTracking({searchResults, queryJSON, currentUserAccountID, transactions}: UseOptimisticSearchTrackingParams) {
    const {type} = queryJSON;

    const hasPendingWriteOnMount = hasPendingSearchWrite();
    const initialWatchKey = hasPendingWriteOnMount ? getSearchWriteWatchKey() : undefined;

    const mutableRef = useRef<TrackingMutableState>({
        hasPendingWriteOnMount,
        optimisticWatchKey: initialWatchKey,
        cachedOptimisticItem: null,
        cachedOptimisticItemIndex: 0,
        isCleanedUp: false,
        hasSwappedFromParent: false,
        rollbackTimeout: undefined,
    });

    const [optimisticWatchKey, setOptimisticWatchKey] = useState(() => initialWatchKey);
    const skipDeferralOnFocusRef = useRef(isSearchDataLoaded(searchResults, queryJSON) && !hasPendingWriteOnMount);

    const [shouldDeferHeavySearchWork, setShouldDeferHeavySearchWork] = useState(() => !isSearchDataLoaded(searchResults, queryJSON) || hasPendingWriteOnMount);
    const [showPendingExpensePlaceholder, setShowPendingExpensePlaceholder] = useState(() => hasPendingWriteOnMount);
    const [isOptimisticTrackingCleared, setIsOptimisticTrackingCleared] = useState(false);

    const optimisticTransactionKey = optimisticWatchKey && isTransactionEntry(optimisticWatchKey) ? optimisticWatchKey : undefined;
    const optimisticTransaction = optimisticTransactionKey ? transactions?.[optimisticTransactionKey] : undefined;
    const [optimisticIOUReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(optimisticTransaction?.reportID)}`);
    const optimisticTransactionID = optimisticTransaction?.transactionID;
    const [optimisticTransactionReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
        selector: (reportActions) => selectReportActionsWithTransaction(reportActions, optimisticTransactionID),
    });

    // The server leaves an expense that doesn't match the query out of its results, so it must not be added here either.
    const doesOptimisticTransactionMatchQuery =
        !optimisticTransaction ||
        optimisticTransaction.reportID === CONST.REPORT.SPLIT_REPORT_ID ||
        shouldOptimisticallyUpdateSearch(queryJSON, optimisticIOUReport, isInvoiceReport(optimisticIOUReport), currentUserAccountID, optimisticTransaction);

    const clearOptimisticTracking = () => {
        const tracking = mutableRef.current;
        if (tracking.isCleanedUp) {
            return;
        }
        tracking.isCleanedUp = true;
        tracking.cachedOptimisticItem = null;
        tracking.optimisticWatchKey = undefined;
        setOptimisticWatchKey(undefined);
        setShowPendingExpensePlaceholder(false);
        setIsOptimisticTrackingCleared(true);
    };

    // Safety timeout: clear skeleton if the lifecycle hasn't resolved within 10s.
    useEffect(() => {
        if (!showPendingExpensePlaceholder) {
            return;
        }
        const id = setTimeout(() => setShowPendingExpensePlaceholder(false), OPTIMISTIC_TRACKING_TIMEOUT_MS);
        return () => clearTimeout(id);
    }, [showPendingExpensePlaceholder]);

    // Flush on unmount so the API.write() still executes if user navigates away.
    useEffect(
        () => () => {
            if (getPendingSubmitFollowUpAction()?.followUpAction !== CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH) {
                flushPendingSearchWrite();
            }
            if (mutableRef.current.rollbackTimeout) {
                clearTimeout(mutableRef.current.rollbackTimeout);
            }
        },
        [],
    );

    // Unified watch-key effect: resolves the key when missing, then swaps from
    // split-parent to child when applicable. Merging avoids the PERF-9 pattern
    // where one effect's setState triggers another.
    useEffect(() => {
        const tracking = mutableRef.current;

        if (isOptimisticTrackingCleared || !tracking.hasPendingWriteOnMount) {
            return;
        }

        // Step 1: resolve watch key if not yet available.
        if (!optimisticWatchKey) {
            const cleanup = resolveWatchKey(tracking, setOptimisticWatchKey);
            if (!cleanup && !hasPendingSearchWrite()) {
                clearOptimisticTracking();
            }
            return cleanup;
        }

        // Step 2: stop tracking an expense the query filters out. The server never returns it, so tracking
        // would otherwise never resolve.
        if (isTransactionSearchType(type) && !doesOptimisticTransactionMatchQuery) {
            clearOptimisticTracking();
            return;
        }

        // Step 3: if the watched transaction is a split parent, swap to child.
        // The O(n) scan over transactions only runs when the watched tx is
        // confirmed to be a split parent (reportID === SPLIT_REPORT_ID), which
        // is a rare, single-occurrence event per optimistic lifecycle.
        // Guard: only swap once per lifecycle to prevent an infinite rAF loop
        // if the child also temporarily has SPLIT_REPORT_ID during rollback.
        if (tracking.hasSwappedFromParent) {
            return;
        }
        const watchedTx = transactions?.[optimisticWatchKey];
        if (watchedTx?.reportID !== CONST.REPORT.SPLIT_REPORT_ID) {
            return;
        }

        const parentTransactionID = watchedTx.transactionID;
        const childEntry = Object.entries(transactions ?? {}).find(([, tx]) => tx?.comment?.originalTransactionID === parentTransactionID && tx.reportID !== CONST.REPORT.SPLIT_REPORT_ID);
        if (!childEntry) {
            return;
        }
        const childKey = childEntry[0];
        if (!isTransactionEntry(childKey)) {
            return;
        }
        tracking.optimisticWatchKey = childKey;
        tracking.hasSwappedFromParent = true;
        const rafID = requestAnimationFrame(() => setOptimisticWatchKey(childKey));
        return () => cancelAnimationFrame(rafID);
    }, [isOptimisticTrackingCleared, optimisticWatchKey, transactions, type, doesOptimisticTransactionMatchQuery]);

    // Augment search data with the optimistic transaction (before it appears in server snapshot).
    const searchDataWithOptimisticTransaction = (() => {
        const searchData = searchResults?.data;
        if (!searchData || !isTransactionSearchType(type) || !optimisticWatchKey || isOptimisticTrackingCleared) {
            return searchData;
        }

        if (
            !optimisticTransactionKey ||
            !optimisticTransaction?.transactionID ||
            searchData[optimisticTransactionKey] ||
            optimisticTransaction.reportID === CONST.REPORT.SPLIT_REPORT_ID ||
            !doesOptimisticTransactionMatchQuery
        ) {
            return searchData;
        }

        const nextSearchData: SearchResults['data'] = {
            ...searchData,
            [optimisticTransactionKey]: optimisticTransaction,
            ...optimisticTransactionReportActions,
        };
        return nextSearchData;
    })();

    /**
     * Re-arms optimistic tracking for subsequent expense creations while Search
     * stays mounted. Called from useFocusEffect when hasPendingWrite is detected
     * on re-focus.
     *
     * Safe to call setState here: useFocusEffect only fires while the component
     * is mounted, and React 18+ silently ignores setState on unmounted components.
     *
     * @param shouldShowPlaceholder - false keeps the optimistic row tracked without the skeleton footer row
     */
    const rearmTracking = (shouldShowPlaceholder = true) => {
        const tracking = mutableRef.current;
        tracking.hasPendingWriteOnMount = true;
        tracking.isCleanedUp = false;
        tracking.hasSwappedFromParent = false;
        tracking.cachedOptimisticItem = null;
        setIsOptimisticTrackingCleared(false);
        setShowPendingExpensePlaceholder(shouldShowPlaceholder);
        const latestKey = getSearchWriteWatchKey();
        tracking.optimisticWatchKey = latestKey;
        setOptimisticWatchKey(latestKey);
    };

    const trackingState: OptimisticTrackingState = {
        mutableRef,
        optimisticWatchKey,
        isOptimisticTrackingCleared,
        clearOptimisticTracking,
        setShowPendingExpensePlaceholder,
        setOptimisticWatchKey,
    };

    return {
        showPendingExpensePlaceholder,
        shouldDeferHeavySearchWork,
        setShouldDeferHeavySearchWork,
        searchDataWithOptimisticTransaction,
        hasPendingWriteOnMountRef: mutableRef,
        skipDeferralOnFocusRef,
        rearmTracking,
        trackingState,
    };
}

export default useOptimisticSearchTracking;
