import {parsePendingNewTransactionFlagKey} from '@libs/PendingNewTransactionFlags';
import {getPendingDeleteMemberAccountIDs} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportLoadingState, ReportMetadata} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';
import {createCollectionSelector} from 'react-native-onyx';

const isActionLoadingSelector = (loadingState: OnyxEntry<ReportLoadingState>) => loadingState?.isActionLoading ?? false;

const hasOnceLoadedReportActionsSelector = (loadingState: OnyxEntry<ReportLoadingState>) => loadingState?.hasOnceLoadedReportActions;

// Preserves the distinction between a missing loading-state entry (undefined) and an entry whose
// `hasOnceLoadedReportActions` is not yet true, unlike the plain field selector above.
const reportActionsLoadingStateSelector = (loadingState: OnyxEntry<ReportLoadingState>): Pick<ReportLoadingState, 'hasOnceLoadedReportActions'> | undefined =>
    loadingState ? {hasOnceLoadedReportActions: loadingState.hasOnceLoadedReportActions} : undefined;

const reportActionsListLoadingStateSelector = (
    loadingState: OnyxEntry<ReportLoadingState>,
): Pick<ReportLoadingState, 'hasOnceLoadedReportActions' | 'isLoadingInitialReportActions' | 'isLoadingOlderReportActions' | 'hasLoadingOlderReportActionsError'> | undefined =>
    loadingState
        ? {
              hasOnceLoadedReportActions: loadingState.hasOnceLoadedReportActions,
              isLoadingInitialReportActions: loadingState.isLoadingInitialReportActions,
              isLoadingOlderReportActions: loadingState.isLoadingOlderReportActions,
              hasLoadingOlderReportActionsError: loadingState.hasLoadingOlderReportActionsError,
          }
        : undefined;

const isLoadingInitialReportActionsSelector = (loadingState: OnyxEntry<ReportLoadingState>) => loadingState?.isLoadingInitialReportActions;

const isLoadingReportStatusSelector = (loadingState: OnyxEntry<ReportLoadingState>) => loadingState?.isLoadingReportStatus;

const pendingChatMembersSelector = (reportMetadata: OnyxEntry<ReportMetadata>): OnyxEntry<ReportMetadata> =>
    reportMetadata ? {pendingChatMembers: reportMetadata.pendingChatMembers} : undefined;

const pendingDeleteMemberAccountIDsSelector = (reportMetadata: OnyxEntry<ReportMetadata>) => getPendingDeleteMemberAccountIDs(reportMetadata?.pendingChatMembers);

// Returned whenever nothing is pending, so every subscriber in that state gets the same reference.
const NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS: Readonly<Record<string, string[]>> = Object.freeze({});

// Shared, so a report that keeps having nothing pending compares equal and skips the rebuild. Frozen in its own
// statement to keep the mutable type callers of the combined result expect.
const NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS_FOR_REPORT: string[] = [];
Object.freeze(NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS_FOR_REPORT);

let previousPendingDeleteMemberAccountIDsByReportID: Readonly<Record<string, string[]>> = NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS;

function combinePendingDeleteMemberAccountIDs(memberResults: ReadonlyMap<string, string[]>): Readonly<Record<string, string[]>> {
    const result: Record<string, string[]> = {};
    let hasPendingDeletes = false;
    for (const [key, pendingDeleteMemberAccountIDs] of memberResults) {
        if (pendingDeleteMemberAccountIDs.length === 0) {
            continue;
        }
        result[key.replace(ONYXKEYS.COLLECTION.REPORT_METADATA, '')] = pendingDeleteMemberAccountIDs;
        hasPendingDeletes = true;
    }

    if (!hasPendingDeletes) {
        previousPendingDeleteMemberAccountIDsByReportID = NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS;
        return NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS;
    }

    // Combine also reruns when a report is added or its metadata changes without touching its pending removals.
    // The option list cache downstream compares its inputs by reference, so equal removals keep the previous object.
    if (!deepEqual(result, previousPendingDeleteMemberAccountIDsByReportID)) {
        previousPendingDeleteMemberAccountIDsByReportID = result;
    }
    return previousPendingDeleteMemberAccountIDsByReportID;
}

// Shared by every subscriber, and a write recomputes only the reports it changed.
const pendingDeleteMemberAccountIDsByReportIDSelector = createCollectionSelector({
    selectMember: (metadata: OnyxEntry<ReportMetadata>): string[] => {
        // Reports with no pending members at all are the overwhelming majority, so skip them before doing any work.
        if (!metadata?.pendingChatMembers?.length) {
            return NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS_FOR_REPORT;
        }
        const pendingDeleteMemberAccountIDs = getPendingDeleteMemberAccountIDs(metadata.pendingChatMembers);
        return pendingDeleteMemberAccountIDs.length === 0 ? NO_PENDING_DELETE_MEMBER_ACCOUNT_IDS_FOR_REPORT : pendingDeleteMemberAccountIDs;
    },
    combine: combinePendingDeleteMemberAccountIDs,
});

type PendingNewTransactions = {
    /** Transaction ID to the flag to sweep once shown. The newest flag wins. */
    activeFlagKeys: Record<string, string>;
    /** Flags to sweep without showing: stale, unreadable or superseded. */
    expiredFlagKeys: string[];
};

/** Runs on mount and when this report's metadata changes, not on a timer. So a reopened report drops a stale flag, while a consumer already waiting to show one keeps it until then. */
const pendingNewTransactionsSelector = (reportMetadata: OnyxEntry<ReportMetadata>): PendingNewTransactions | undefined => {
    const storedFlags = reportMetadata?.pendingNewTransactionIDs;
    if (!storedFlags) {
        return undefined;
    }
    const now = Date.now();
    const activeFlagKeys: Record<string, string> = {};
    const activeStamps: Record<string, number> = {};
    const expiredFlagKeys: string[] = [];
    for (const [flagKey, isFlagged] of Object.entries(storedFlags)) {
        if (!isFlagged) {
            continue;
        }
        const flag = parsePendingNewTransactionFlagKey(flagKey);
        if (!flag) {
            expiredFlagKeys.push(flagKey);
            continue;
        }
        const {transactionID, flaggedAt} = flag;
        const age = now - flaggedAt;
        // A stamp ahead of the clock would never age out.
        if (age < 0 || age >= CONST.PENDING_TRANSACTION_FRESHNESS_WINDOW) {
            expiredFlagKeys.push(flagKey);
            continue;
        }
        const previousFlagKey = activeFlagKeys[transactionID];
        if (previousFlagKey === undefined) {
            activeFlagKeys[transactionID] = flagKey;
            activeStamps[transactionID] = flaggedAt;
            continue;
        }
        const [newerFlagKey, olderFlagKey] = flaggedAt >= activeStamps[transactionID] ? [flagKey, previousFlagKey] : [previousFlagKey, flagKey];
        activeFlagKeys[transactionID] = newerFlagKey;
        activeStamps[transactionID] = Math.max(flaggedAt, activeStamps[transactionID]);
        expiredFlagKeys.push(olderFlagKey);
    }
    if (!Object.keys(activeFlagKeys).length && !expiredFlagKeys.length) {
        return undefined;
    }
    return {activeFlagKeys, expiredFlagKeys};
};

const pendingExpenseActionSelector = (reportMetadata: OnyxEntry<ReportMetadata>): OnyxEntry<ReportMetadata> =>
    reportMetadata ? {pendingExpenseAction: reportMetadata.pendingExpenseAction} : undefined;

/** The metadata fields an LHN row's option data reads: members pending removal and a pending DEW submit or approve. */
const optionRowReportMetadataSelector = (reportMetadata: OnyxEntry<ReportMetadata>): OnyxEntry<ReportMetadata> =>
    reportMetadata ? {pendingChatMembers: reportMetadata.pendingChatMembers, pendingExpenseAction: reportMetadata.pendingExpenseAction} : undefined;

const isOptimisticReportSelector = (reportMetadata: OnyxEntry<ReportMetadata>) => reportMetadata?.isOptimisticReport;

export {
    isActionLoadingSelector,
    hasOnceLoadedReportActionsSelector,
    reportActionsLoadingStateSelector,
    reportActionsListLoadingStateSelector,
    isLoadingInitialReportActionsSelector,
    isLoadingReportStatusSelector,
    isOptimisticReportSelector,
    pendingNewTransactionsSelector,
    pendingChatMembersSelector,
    pendingExpenseActionSelector,
    optionRowReportMetadataSelector,
    pendingDeleteMemberAccountIDsSelector,
    pendingDeleteMemberAccountIDsByReportIDSelector,
};
export type {PendingNewTransactions};
