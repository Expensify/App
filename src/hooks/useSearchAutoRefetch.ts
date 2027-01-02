import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchQueryJSON} from '@components/Search/types';

import {search} from '@libs/actions/Search';
import {isClientTheLeader} from '@libs/ActiveClientManager';
import {shouldHideBillSearch} from '@libs/BillUtils';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {isSearchWriteHeld, waitForSearchWriteRelease} from '@libs/pendingSearchWrite';
import {isPayAction} from '@libs/ReportActionsUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getValidGroupBy, shouldRefetchSearchOnAnyTransactionWrite, shouldRefetchSearchOnReportActionChange} from '@libs/SearchQueryUtils';
import {isReportActionEntry} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {MemberCustomFieldsByPolicyID} from '@src/selectors/Policy';
import type {BulkAction, Policy, ReportActions, SearchResults, Transaction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {deepEqual} from 'fast-equals';
import {useEffect, useRef, useState} from 'react';

import useIsInPreloadedTab from './useIsInPreloadedTab';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePrevious from './usePrevious';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';

type UseSearchAutoRefetch = {
    /** Current Search snapshot */
    searchResults: OnyxEntry<SearchResults>;

    /** Current transactions collection */
    transactions: OnyxCollection<Transaction>;

    /** Previous transactions collection, compared against `transactions` to detect newly-added ones */
    previousTransactions: OnyxCollection<Transaction>;

    /** Current report actions collection */
    reportActions: OnyxCollection<ReportActions>;

    /** Previous report actions collection, compared against `reportActions` to detect new entries */
    previousReportActions: OnyxCollection<ReportActions>;

    /** Member custom fields of the policies the results display, keyed by policy ID then member login */
    memberCustomFields: MemberCustomFieldsByPolicyID | undefined;

    /** Previous member custom fields, compared against `memberCustomFields` to detect edits */
    previousMemberCustomFields: MemberCustomFieldsByPolicyID | undefined;

    /** Parsed search query the refetch is issued for */
    queryJSON: SearchQueryJSON;

    /** Key identifying the current search */
    searchKey: SearchKey | undefined;

    /** Pagination offset for the refetch request */
    offset: number;

    /** Whether the refetch should recalculate result totals */
    shouldCalculateTotals: boolean;

    /** Whether a refetch from the first page should recalculate result totals */
    shouldCalculateFirstPageTotals: boolean;
};

type DeferredRefetchBaseline = {
    transactions: OnyxCollection<Transaction>;
    reportActions: OnyxCollection<ReportActions>;
    memberCustomFields: MemberCustomFieldsByPolicyID | undefined;
};

/** The running Select all jobs as one string, so a job's progress doesn't wake Search. */
function runningBulkActionKeysSelector(bulkActions: OnyxCollection<BulkAction>): string {
    return Object.entries(bulkActions ?? {})
        .filter(([, bulkAction]) => bulkAction?.state === CONST.BULK_ACTION.STATE.RUNNING)
        .map(([key]) => key)
        .sort()
        .join(',');
}

const emptyStringSelector = () => '';

/** Each policy's approval mode and self approval rule as one string, so unrelated policy writes do not wake Search. */
function policyApprovalSettingsSelector(policies: OnyxCollection<Policy>): string {
    let result = '';
    for (const [key, policy] of Object.entries(policies ?? {})) {
        if (!policy) {
            continue;
        }
        result += `${key}:${policy.approvalMode ?? ''}:${!!policy.preventSelfApproval},`;
    }
    return result;
}

/** Whether an existing policy changed its approval mode or self approval rule between two selector outputs. */
function hasChangedPolicyApprovalSettings(current: string, previous: string | undefined): boolean {
    if (!previous || current === previous) {
        return false;
    }

    const previousByKey = new Map<string, string>();
    for (const entry of previous.split(',')) {
        if (!entry) {
            continue;
        }
        const separatorIndex = entry.indexOf(':');
        if (separatorIndex === -1) {
            continue;
        }
        previousByKey.set(entry.slice(0, separatorIndex), entry.slice(separatorIndex + 1));
    }

    for (const entry of current.split(',')) {
        if (!entry) {
            continue;
        }
        const separatorIndex = entry.indexOf(':');
        if (separatorIndex === -1) {
            continue;
        }
        const key = entry.slice(0, separatorIndex);
        const previousValue = previousByKey.get(key);
        if (previousValue !== undefined && previousValue !== entry.slice(separatorIndex + 1)) {
            return true;
        }
    }

    return false;
}

/**
 * Triggers a search when a transaction or report action is added so the snapshot reflects it.
 * Returns the newly-added transactions, which the grouped views use to refetch each expanded group's child snapshot.
 */
function useSearchAutoRefetch({
    searchResults,
    transactions,
    previousTransactions,
    reportActions,
    previousReportActions,
    memberCustomFields,
    previousMemberCustomFields,
    queryJSON,
    searchKey,
    offset,
    shouldCalculateTotals,
    shouldCalculateFirstPageTotals,
}: UseSearchAutoRefetch) {
    const isFocused = useIsFocused();
    const {isOffline} = useNetwork();
    const isInPreloadedTab = useIsInPreloadedTab();
    const searchTriggeredRef = useRef(false);
    const [transactionWrites] = useOnyx(ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES);

    // Bumped when a held submit write is released, so a check deferred for it runs again even if no collection changes
    const [searchWriteReleaseCount, setSearchWriteReleaseCount] = useState(0);
    // A write from before this Search mounted is not refetched here, the same as any other change made while it was unmounted.
    const handledTransactionWriteIDRef = useRef(transactionWrites?.writeID ?? CONST.DEFAULT_NUMBER_ID);
    const deferredRefetchBaselineRef = useRef<DeferredRefetchBaseline | undefined>(undefined);
    const isChat = queryJSON.type === CONST.SEARCH.DATA_TYPES.CHAT;
    const shouldRefetchOnReportActionChange = shouldRefetchSearchOnReportActionChange(queryJSON);
    const shouldRefetchOnPaymentAction = queryJSON.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION);
    const isGroupedSearch = !!getValidGroupBy(queryJSON.groupBy);
    const shouldRefetchFromFirstPage = shouldRefetchSearchOnAnyTransactionWrite(queryJSON);
    const shouldCountAnyTransaction = isGroupedSearch || shouldRefetchFromFirstPage;
    const shouldRefetchOnResolvedRejection = queryJSON.flatFilters.some((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED_UNRESOLVED);
    const shouldReturnTripRooms = useShouldReturnTripRooms(queryJSON.type);
    const {isBetaEnabled} = usePermissions();
    const isBillSearchHidden = shouldHideBillSearch(queryJSON.type, isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY));

    const searchResultsData = searchResults?.data;

    const prevTransactionsIDs = Object.keys(previousTransactions ?? {});
    const newTransactions: Transaction[] = [];
    if (prevTransactionsIDs.length > 0) {
        const previousIDs = new Set(prevTransactionsIDs);
        for (const [id, transaction] of Object.entries(transactions ?? {})) {
            if (!previousIDs.has(id) && transaction) {
                newTransactions.push(transaction);
            }
        }
    }

    // Must run before the refetch effect, so it releases the latch first and a baseline kept or a write that arrived during an in-flight search is compared when the response lands.
    useEffect(() => {
        // For live data, isLoading is always false, so we also need to reset when searchResultsData changes
        // For snapshot data, we wait for isLoading to become false after the API call completes
        if (searchResults?.search?.isLoading) {
            return;
        }

        searchTriggeredRef.current = false;
    }, [searchResults?.search?.isLoading, searchResultsData]);

    // Trigger search when a new report action is added while on chat or when a new transaction is added for the other search types.
    useEffect(() => {
        // Trip rows don't change when transactions or report actions do, and bill searches stay off without the newDotBillPay beta.
        if (shouldReturnTripRooms || isBillSearchHidden) {
            return;
        }

        // A preloaded tab refreshes its whole snapshot on first open, so a refetch deferred while hidden would only repeat it.
        if (isInPreloadedTab) {
            return;
        }

        const newTransactionWrite = transactionWrites && transactionWrites.writeID > handledTransactionWriteIDRef.current ? transactionWrites : undefined;

        // `usePrevious` keeps advancing while Search is inactive, so a deferred refetch compares against the saved baseline.
        const baseline = deferredRefetchBaselineRef.current;
        const previous = {transactions: previousTransactions, reportActions: previousReportActions, memberCustomFields: previousMemberCustomFields};
        const {transactions: baseTransactions, reportActions: baseReportActions, memberCustomFields: baseMemberCustomFields} = baseline ?? previous;

        // Snapshot and focus updates re-run this effect with collections unchanged since the last comparison.
        if (transactions === baseTransactions && reportActions === baseReportActions && memberCustomFields === baseMemberCustomFields && !newTransactionWrite) {
            return;
        }

        // Skip if offline, or if the user has navigated to a different fullscreen page entirely.
        // An RHP layered on top of Search makes `isFocused` false but keeps Search as the topmost
        // fullscreen route, so we still want to refetch — otherwise the snapshot can't reflect
        // entries the user creates from the RHP until they close it.
        const isSearchStillActive = isFocused || isSearchTopmostFullScreenRoute();

        const isSubmitWriteHeld = isSearchWriteHeld();

        // Defer checks for earlier changes while the submission holds its write, so the refetch does not compete with revealing Search.
        if (!isSearchStillActive || isOffline || isSubmitWriteHeld) {
            // Skip the full diff while inactive and compare once on return. Empty (still loading) collections aren't saved,
            // or every later change would look like the initial load. Writes stay unhandled until then, so they are compared on return too.
            if (!baseline) {
                if (hasCollectionData(previousTransactions, previousReportActions)) {
                    deferredRefetchBaselineRef.current = previous;
                }
            } else if (previousMemberCustomFields !== memberCustomFields) {
                // Policies and members that first show up while inactive start their baseline here, so their later edits still refetch.
                baseline.memberCustomFields = addMissingMembers(baseline.memberCustomFields, previousMemberCustomFields);
            }
            // Wait for release only while Search is active and online. Focus and connectivity changes already trigger another check.
            if (!isSearchStillActive || isOffline || !isSubmitWriteHeld) {
                return;
            }

            // The submit can end without a write, e.g. when its checks reject it, so do not wait on a collection change
            let isCancelled = false;
            waitForSearchWriteRelease().then(() => {
                if (isCancelled) {
                    return;
                }
                setSearchWriteReleaseCount((count) => count + 1);
            });
            return () => {
                isCancelled = true;
            };
        }

        // Keep the baseline until the in-flight search responds.
        if (searchTriggeredRef.current) {
            return;
        }
        deferredRefetchBaselineRef.current = undefined;

        // Only proceed if we have previous data to compare against
        // This prevents triggering on initial data load
        if (!hasCollectionData(baseTransactions, baseReportActions)) {
            return;
        }

        const previousTransactionIDsLocal = Object.keys(baseTransactions ?? {});
        const transactionsIDs = Object.keys(transactions ?? {});

        // Only chat searches are driven by report actions, so the rest skip walking that collection entirely.
        const reportActionsIDs = isChat ? Object.values(reportActions ?? {}).flatMap((actions) => Object.keys(actions ?? {})) : [];
        const previousReportActionsIDs = isChat ? Object.values(baseReportActions ?? {}).flatMap((actions) => Object.keys(actions ?? {})) : [];

        const previousTransactionsIDsSet = new Set(previousTransactionIDsLocal);
        const previousReportActionsIDsSet = new Set(previousReportActionsIDs);
        const hasTransactionsIDsChange = transactionsIDs.length !== previousTransactionIDsLocal.length || transactionsIDs.some((id) => !previousTransactionsIDsSet.has(id));
        const hasReportActionsIDsChange = reportActionsIDs.some((id) => !previousReportActionsIDsSet.has(id));

        // Editing an expense changes no transaction ID, so the ID checks above miss it. The footer total, row actions
        // and filter membership are computed by the server, so a user write to a transaction the results depend on
        // needs a refetch. Reads that rewrite transactions, like OpenReport, never raise this signal.
        const hasWrittenResultTransaction =
            !isChat &&
            !!newTransactionWrite &&
            // Older writes were dropped from the signal, so a Search that missed them cannot tell what changed.
            (handledTransactionWriteIDRef.current < newTransactionWrite.oldestWriteID - 1 ||
                hasWrittenTransactionInSearchResults(
                    getIDsWrittenSince(newTransactionWrite.transactionIDs, handledTransactionWriteIDRef.current),
                    getIDsWrittenSince(newTransactionWrite.reportIDs, handledTransactionWriteIDRef.current),
                    transactions,
                    searchResultsData,
                    shouldCountAnyTransaction,
                ));
        if (newTransactionWrite) {
            handledTransactionWriteIDRef.current = newTransactionWrite.writeID;
        }
        // Only the leader tab raises the signal, and it is RAM-only so it never reaches other tabs. They see the synced transactions instead.
        const hasSyncedTransactionChange =
            !isChat &&
            !isClientTheLeader() &&
            transactions !== baseTransactions &&
            hasChangedTransactionInSearchResults(transactions, transactionsIDs, baseTransactions, previousTransactionsIDsSet, searchResultsData, shouldCountAnyTransaction);
        const hasChangedResultMemberCustomField = !isChat && hasChangedMemberCustomField(memberCustomFields, baseMemberCustomFields);

        // Submitting, approving or forwarding a report changes no transaction, but it can move the report's expenses in or out of the results.
        // Resolving a rejection changes no transaction. Only the leader tab gets the write signal, so other tabs wait for the server to confirm the synced action.
        const hasSyncedResolvedRejection = !isChat && shouldRefetchOnResolvedRejection && !isClientTheLeader() && hasConfirmedResolvedRejection(reportActions, baseReportActions);
        const hasRelevantReportActionChange =
            (!isChat && shouldRefetchOnReportActionChange && hasAddedWorkflowReportAction(reportActions, baseReportActions, shouldRefetchOnPaymentAction)) || hasSyncedResolvedRejection;

        // Check if there is a change in the transactions or report actions list
        if (
            isChat
                ? hasReportActionsIDsChange
                : hasTransactionsIDsChange || hasWrittenResultTransaction || hasSyncedTransactionChange || hasChangedResultMemberCustomField || hasRelevantReportActionChange
        ) {
            // Transaction Onyx keys are `transactions_<id>` but search results yield bare IDs, so read the ID off the value.
            const addedTransactionIDs: string[] = [];
            for (const [key, transaction] of Object.entries(transactions ?? {})) {
                const transactionID = transaction?.transactionID;
                if (!transactionID) {
                    continue;
                }
                if (!previousTransactionsIDsSet.has(key)) {
                    addedTransactionIDs.push(transactionID);
                }
            }

            let currentSearchResultIDs: string[] = [];
            if (searchResultsData) {
                currentSearchResultIDs = isChat ? extractReportActionIDsFromSearchResults(searchResultsData) : extractTransactionIDsFromSearchResults(searchResultsData);
            }
            const existingSearchResultIDsSet = new Set(currentSearchResultIDs);
            const hasAGenuinelyNewID = (isChat ? reportActionsIDs : addedTransactionIDs).some((id) => !existingSearchResultIDsSet.has(id));

            // Only skip search if there are no new items AND search results aren't empty
            // This ensures deletions that result in empty data still trigger search
            // A deferred comparison can't see server edits to expenses added while inactive, so it always searches again.
            if (
                !baseline &&
                !hasAGenuinelyNewID &&
                !hasWrittenResultTransaction &&
                !hasSyncedTransactionChange &&
                !hasChangedResultMemberCustomField &&
                !hasRelevantReportActionChange &&
                currentSearchResultIDs.length > 0
            ) {
                // Most transaction rows were never loaded into Onyx, so a row missing from Onyx is not a deletion. Only a member that just left the collection is.
                const reportActionsIDsSet = new Set(reportActionsIDs);
                const hasDeletedID = isChat
                    ? currentSearchResultIDs.some((id) => !reportActionsIDsSet.has(id))
                    : Object.entries(baseTransactions ?? {}).some(
                          ([key, transaction]) => !transactions?.[key] && !!transaction?.transactionID && existingSearchResultIDsSet.has(transaction.transactionID),
                      );
                if (!hasDeletedID) {
                    return;
                }
            }

            // Trigger the search
            TransitionTracker.runAfterTransitions({
                callback: () => {
                    // A matching expense can disappear from any loaded page, so replace server-matched results rather than merging only the current page.
                    search({
                        queryJSON,
                        searchKey,
                        offset: shouldRefetchFromFirstPage ? 0 : offset,
                        shouldCalculateTotals: shouldRefetchFromFirstPage ? shouldCalculateFirstPageTotals : shouldCalculateTotals,
                        isLoading: !!searchResults?.search?.isLoading,
                    });
                },
            });

            // Set the ref to prevent further triggers until reset
            searchTriggeredRef.current = true;
        }
    }, [
        isFocused,
        transactions,
        previousTransactions,
        queryJSON,
        searchKey,
        offset,
        shouldCalculateTotals,
        shouldCalculateFirstPageTotals,
        reportActions,
        previousReportActions,
        memberCustomFields,
        previousMemberCustomFields,
        isChat,
        shouldRefetchOnReportActionChange,
        shouldRefetchOnPaymentAction,
        shouldCountAnyTransaction,
        shouldRefetchFromFirstPage,
        shouldRefetchOnResolvedRejection,
        searchResultsData,
        isOffline,
        searchResults?.search?.isLoading,
        shouldReturnTripRooms,
        isBillSearchHidden,
        isInPreloadedTab,
        transactionWrites,
        searchWriteReleaseCount,
    ]);

    const [runningBulkActionKeys = ''] = useOnyx(ONYXKEYS.COLLECTION.BULK_ACTION, {selector: runningBulkActionKeysSelector});
    const previousRunningBulkActionKeys = usePrevious(runningBulkActionKeys);
    const hasFinishedBulkActionRef = useRef(false);

    // A Select all job changes reports the results already show, so search again once one stops running.
    useEffect(() => {
        if (previousRunningBulkActionKeys) {
            const runningKeys = new Set(runningBulkActionKeys.split(','));
            if (previousRunningBulkActionKeys.split(',').some((key) => !runningKeys.has(key))) {
                hasFinishedBulkActionRef.current = true;
            }
        }
        // A preloaded tab refreshes its whole snapshot on first open, so a refetch deferred while hidden would only repeat it.
        if (isInPreloadedTab) {
            hasFinishedBulkActionRef.current = false;
            return;
        }
        // Kept until Search can run, since `usePrevious` moves on and the finished job can't be detected again.
        const isSearchStillActive = isFocused || isSearchTopmostFullScreenRoute();
        // Waits for a refetch already sent, so it doesn't race this first-page one.
        if (
            !hasFinishedBulkActionRef.current ||
            !isSearchStillActive ||
            isOffline ||
            shouldReturnTripRooms ||
            isBillSearchHidden ||
            searchResults?.search?.isLoading ||
            searchTriggeredRef.current
        ) {
            return;
        }
        hasFinishedBulkActionRef.current = false;
        searchTriggeredRef.current = true;
        // The job can change reports on every page, so the results are fetched again from the first one.
        TransitionTracker.runAfterTransitions({
            callback: () => {
                search({queryJSON, searchKey, offset: 0, shouldCalculateTotals: shouldCalculateFirstPageTotals, isLoading: !!searchResults?.search?.isLoading});
            },
        });
    }, [
        runningBulkActionKeys,
        previousRunningBulkActionKeys,
        isFocused,
        isOffline,
        shouldReturnTripRooms,
        isBillSearchHidden,
        isInPreloadedTab,
        queryJSON,
        searchKey,
        shouldCalculateFirstPageTotals,
        searchResults?.search?.isLoading,
        searchResultsData,
    ]);

    const isBillSearch = queryJSON.type === CONST.SEARCH.DATA_TYPES.BILL;
    const [policyApprovalSettings = ''] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: isBillSearch ? policyApprovalSettingsSelector : emptyStringSelector,
    });
    const previousPolicyApprovalSettings = usePrevious(policyApprovalSettings);
    const hasChangedPolicyApprovalSettingsRef = useRef(false);

    // Bill search snapshots depend on policy approval settings, so refetch when they change on an existing policy.
    useEffect(() => {
        // A preloaded tab refreshes its whole snapshot on first open, and an unloaded snapshot is already requested by useSearchPageSetup.
        if (isInPreloadedTab || !isBillSearch || !searchResultsData) {
            hasChangedPolicyApprovalSettingsRef.current = false;
            return;
        }

        if (hasChangedPolicyApprovalSettings(policyApprovalSettings, previousPolicyApprovalSettings)) {
            hasChangedPolicyApprovalSettingsRef.current = true;
        }

        // Keep the flag until Search is active and online because usePrevious advances on each render.
        const isSearchStillActive = isFocused || isSearchTopmostFullScreenRoute();
        if (!hasChangedPolicyApprovalSettingsRef.current || !isSearchStillActive || isOffline || searchResults?.search?.isLoading || searchTriggeredRef.current) {
            return;
        }

        hasChangedPolicyApprovalSettingsRef.current = false;
        searchTriggeredRef.current = true;

        // Changing policy approval settings can add or remove bills on any page, so refetch from the first page.
        TransitionTracker.runAfterTransitions({
            callback: () => {
                search({queryJSON, searchKey, offset: 0, shouldCalculateTotals: shouldCalculateFirstPageTotals, isLoading: !!searchResults?.search?.isLoading});
            },
        });
    }, [
        policyApprovalSettings,
        previousPolicyApprovalSettings,
        isBillSearch,
        isFocused,
        isOffline,
        isInPreloadedTab,
        queryJSON,
        searchKey,
        shouldCalculateFirstPageTotals,
        searchResults?.search?.isLoading,
        searchResultsData,
    ]);

    return {newTransactions};
}

function getTransactionIDFromEntry(entry: unknown) {
    if (typeof entry !== 'object' || entry === null || !('transactionID' in entry) || typeof entry.transactionID !== 'string') {
        return undefined;
    }
    return entry.transactionID;
}

function hasNestedTransactions(entry: unknown): entry is {transactions: Array<Partial<TransactionListItemType>>} {
    if (typeof entry !== 'object' || entry === null || !('transactions' in entry)) {
        return false;
    }
    return Array.isArray(entry.transactions);
}

/**
 * Helper function to extract transaction IDs from search results data.
 */
function getPolicyIDsFromSearchResults(searchResultsData: Partial<SearchResults['data']> | undefined): string[] {
    return Object.keys(searchResultsData ?? {})
        .filter((key) => key.startsWith(ONYXKEYS.COLLECTION.POLICY))
        .map((key) => key.slice(ONYXKEYS.COLLECTION.POLICY.length));
}

function extractTransactionIDsFromSearchResults(searchResultsData: Partial<SearchResults['data']>): string[] {
    const transactionIDs: string[] = [];

    for (const item of Object.values(searchResultsData)) {
        // Check for transactionID directly on the item (TransactionListItemType)
        const transactionID = getTransactionIDFromEntry(item);
        if (transactionID) {
            transactionIDs.push(transactionID);
        }

        // Check for transactions array within the item (TransactionGroupListItemType)
        if (!hasNestedTransactions(item)) {
            continue;
        }
        for (const transaction of item.transactions) {
            const nestedTransactionID = getTransactionIDFromEntry(transaction);
            if (!nestedTransactionID) {
                continue;
            }
            transactionIDs.push(nestedTransactionID);
        }
    }

    return transactionIDs;
}

/**
 * Helper function to extract report action IDs from search results data.
 */
function extractReportActionIDsFromSearchResults(searchResultsData: Partial<SearchResults['data']>): string[] {
    return Object.keys(searchResultsData ?? {})
        .filter(isReportActionEntry)
        .flatMap((key) => Object.keys(searchResultsData[key] ?? {}));
}

function getIDsWrittenSince(writeIDs: Record<string, number> | undefined, handledWriteID: number): string[] {
    return Object.keys(writeIDs ?? {}).filter((id) => (writeIDs?.[id] ?? 0) > handledWriteID);
}

/**
 * Whether a transaction a user write just changed affects the current results: it is on screen, or it belongs to,
 * or just left, a report on screen, whose row owes its count and total to the server.
 *
 * Grouped results only hold the groups. Their transactions and reports live in each group's child snapshot, so neither
 * check can tell whether a write touches a group, and any written transaction counts. Server-matched filters also need
 * every write, because an expense outside the snapshot may now match.
 */
function hasWrittenTransactionInSearchResults(
    writtenTransactionIDs: string[],
    writtenReportIDs: string[],
    transactions: OnyxCollection<Transaction>,
    searchResultsData: Partial<SearchResults['data']> | undefined,
    shouldCountAnyTransaction: boolean,
): boolean {
    if (!searchResultsData) {
        return false;
    }

    if (shouldCountAnyTransaction) {
        return true;
    }

    const isReportInSearchResults = (reportID: string | undefined) => !!reportID && !!searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (writtenReportIDs.some(isReportInSearchResults)) {
        return true;
    }
    const searchResultIDs = new Set(extractTransactionIDsFromSearchResults(searchResultsData));
    return writtenTransactionIDs.some(
        (transactionID) => searchResultIDs.has(transactionID) || isReportInSearchResults(transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.reportID),
    );
}

/**
 * Whether a transaction the results depend on was replaced in Onyx: it is on screen, or it moved into or out of a report on screen.
 *
 * A replaced object only counts when its values differ. Another tab's write reaches this tab as a fresh copy read from
 * storage, even when nothing changed, and a to-do search response writes every transaction it returns. Without the
 * value comparison, background tabs on the same to-do search refetch each other's responses forever.
 */
function hasChangedTransactionInSearchResults(
    transactions: OnyxCollection<Transaction>,
    transactionKeys: string[],
    previousTransactions: OnyxCollection<Transaction>,
    previousTransactionKeys: Set<string>,
    searchResultsData: Partial<SearchResults['data']> | undefined,
    shouldCountAnyTransaction: boolean,
): boolean {
    if (!searchResultsData) {
        return false;
    }

    const isReportInSearchResults = (reportID: string | undefined) => !!reportID && !!searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

    const changedTransactionIDs: string[] = [];
    for (const key of transactionKeys) {
        const transaction = transactions?.[key];
        const previousTransaction = previousTransactions?.[key];
        if (!transaction?.transactionID || !previousTransactionKeys.has(key) || previousTransaction === transaction || deepEqual(previousTransaction, transaction)) {
            continue;
        }
        if (shouldCountAnyTransaction) {
            return true;
        }
        if (transaction.reportID !== previousTransaction?.reportID && (isReportInSearchResults(transaction.reportID) || isReportInSearchResults(previousTransaction?.reportID))) {
            return true;
        }
        changedTransactionIDs.push(transaction.transactionID);
    }

    // Walking the results is the expensive half, so only do it once something actually changed.
    if (changedTransactionIDs.length === 0) {
        return false;
    }

    const searchResultIDs = new Set(extractTransactionIDsFromSearchResults(searchResultsData));
    return changedTransactionIDs.some((transactionID) => searchResultIDs.has(transactionID));
}

function hasCollectionData(transactions: OnyxCollection<Transaction>, reportActions: OnyxCollection<ReportActions>): boolean {
    return !isEmptyObject(transactions) || Object.values(reportActions ?? {}).some((actions) => !isEmptyObject(actions));
}

const WORKFLOW_ACTION_TYPES = new Set<string>(CONST.REPORT.WORKFLOW_ACTIONS);
const PAYMENT_ACTION_TYPES = new Set<string>([
    CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
    CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
]);

/**
 * Whether a workflow or payment report action was added, which can change the report's approver, action membership,
 * workflow dates, and its submitted or approved violations.
 *
 * Onyx only replaces the report action maps it writes, so maps with an unchanged reference are skipped, and the walk stops at the first match.
 */
function hasAddedWorkflowReportAction(reportActions: OnyxCollection<ReportActions>, previousReportActions: OnyxCollection<ReportActions>, includePaymentActions = false): boolean {
    for (const [key, actions] of Object.entries(reportActions ?? {})) {
        const previousActions = previousReportActions?.[key];
        if (!actions || actions === previousActions) {
            continue;
        }
        for (const [reportActionID, reportAction] of Object.entries(actions)) {
            if (previousActions?.[reportActionID]) {
                continue;
            }
            if (!reportAction) {
                continue;
            }
            if (WORKFLOW_ACTION_TYPES.has(reportAction.actionName)) {
                return true;
            }
            if (includePaymentActions && (PAYMENT_ACTION_TYPES.has(reportAction.actionName) || isPayAction(reportAction))) {
                return true;
            }
        }
    }

    return false;
}

/** Whether a resolved rejection action arrived without a pending write, or its pending write was just confirmed. */
function hasConfirmedResolvedRejection(reportActions: OnyxCollection<ReportActions>, previousReportActions: OnyxCollection<ReportActions>): boolean {
    for (const [key, actions] of Object.entries(reportActions ?? {})) {
        const previousActions = previousReportActions?.[key];
        if (!actions || actions === previousActions) {
            continue;
        }
        for (const [reportActionID, reportAction] of Object.entries(actions)) {
            if (reportAction?.actionName !== CONST.REPORT.ACTIONS.TYPE.REJECTED_TRANSACTION_MARKASRESOLVED || reportAction.pendingAction) {
                continue;
            }
            const previousAction = previousActions?.[reportActionID];
            if (!previousAction || previousAction.pendingAction) {
                return true;
            }
        }
    }

    return false;
}

/** Adds the policies and members the baseline doesn't have yet. Values already in the baseline win. */
function addMissingMembers(baseline: MemberCustomFieldsByPolicyID | undefined, previous: MemberCustomFieldsByPolicyID | undefined): MemberCustomFieldsByPolicyID {
    const merged = {...baseline};
    for (const [policyID, membersByLogin] of Object.entries(previous ?? {})) {
        merged[policyID] = {...membersByLogin, ...baseline?.[policyID]};
    }
    return merged;
}

function hasChangedMemberCustomField(memberCustomFields: MemberCustomFieldsByPolicyID | undefined, previousMemberCustomFields: MemberCustomFieldsByPolicyID | undefined): boolean {
    if (!memberCustomFields || !previousMemberCustomFields) {
        return false;
    }

    const customFieldKeys = Object.values(CONST.CUSTOM_FIELD_KEYS);
    for (const [policyID, customFieldsByLogin] of Object.entries(memberCustomFields)) {
        const previousCustomFieldsByLogin = previousMemberCustomFields[policyID];
        if (!previousCustomFieldsByLogin) {
            continue;
        }
        for (const [login, customFields] of Object.entries(customFieldsByLogin)) {
            const previousCustomFields = previousCustomFieldsByLogin[login];
            if (previousCustomFields && customFieldKeys.some((key) => customFields[key] !== previousCustomFields[key])) {
                return true;
            }
        }
    }

    return false;
}

export default useSearchAutoRefetch;
export {getPolicyIDsFromSearchResults};
export type {UseSearchAutoRefetch};
