import {getJSONFromSessionStorage, saveJSONToSessionStorage} from '@libs/JSONSessionStorage';
import type {TransactionThreadNavigationDescriptor} from '@libs/TransactionThreadNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * When a single transaction report is displayed in RHP it may need extra context in case user navigated to it from MoneyRequestReportView or Reports
 * This context is the list of "sibling" transactions ids.
 * These "siblings" are transactions connected to the same parent Report that the original transaction.
 *
 * We save this value in onyx, so that we can correctly display navigation UI in transaction thread RHP.
 *
 * Optionally a map of transactionID -> sibling descriptor can be provided. It is used by snapshot-backed flows
 * (e.g. the Home "Recently added" section) where the sibling transactions are not guaranteed to live in the
 * main Onyx collections, so the prev/next navigation can't re-derive the thread report from them. When the map
 * is provided, navigation resolves (and lazily creates) each sibling's thread on demand from its descriptor.
 *
 * The carousel is a single global value written by several different screens (the Spend page's flat expense
 * list, a report's own transaction list, the Home "Recently added" widget, duplicate review). To keep those
 * writers from clobbering each other, every writer stamps the list with a `source` that identifies it, and
 * only ever refreshes or clears a carousel it still owns. Ownership lives in module state rather than Onyx
 * because it only ever arbitrates writes within a single JS session.
 */

/**
 * Identities for the screens that can seed the carousel. Every writer stamps its list with one of these so it
 * can later refresh or clear only a carousel it still owns.
 */
const CAROUSEL_SOURCE = {
    /** A report's own transaction list */
    report: (reportID: string | undefined) => `report:${reportID}`,

    /**
     * A row pressed inside a report's transaction list. Distinct from `report` so that the list tearing down
     * behind the opened expense doesn't clear the carousel it just handed to that expense.
     */
    reportRow: (reportID: string | undefined) => `reportRow:${reportID}`,

    /** A search results list (the Spend page and its grouped variants) */
    search: (hash: number | undefined) => `search:${hash}`,

    /** The Home "Recently added" widget */
    homeRecentlyAdded: 'home:recentlyAdded',

    /** The Home "Review X expenses" row */
    homeReviewFlagged: 'home:reviewFlagged',

    /** The Top expenses list in the Insights Details panel */
    insightsTopExpenses: 'insights:topExpenses',

    /** A transaction row pressed inside a report preview in a chat */
    reportPreview: (reportID: string | undefined) => `reportPreview:${reportID}`,

    /** The duplicate-review flow */
    duplicateReview: (transactionID: string | undefined) => `duplicateReview:${transactionID}`,
} as const;

let lastSetIDs: string[] | null = null;
let lastSetSource: string | null = null;
let lastSetSnapshotHash: number | null = null;
let lastSetDescriptors: Record<string, TransactionThreadNavigationDescriptor> | null = null;

type SetActiveTransactionIDsOptions = {
    /**
     * Stable identity of the screen that owns this carousel, e.g. `search:<hash>` or `report:<reportID>`.
     * Writers pass their own source so they can later refresh or clear the carousel only while they still own it.
     */
    source?: string;

    /**
     * Hash of the search snapshot backing these IDs. The carousel falls back to that snapshot when a sibling
     * hasn't landed in the live Onyx collections yet.
     */
    snapshotHash?: number;

    /** Optional map of transactionID -> sibling descriptor for snapshot-backed flows. */
    descriptors?: Record<string, TransactionThreadNavigationDescriptor>;
};

function areDescriptorMapsEqual(a: Record<string, TransactionThreadNavigationDescriptor> | null, b: Record<string, TransactionThreadNavigationDescriptor> | null) {
    if (a === b) {
        return true;
    }
    if (!a || !b) {
        return false;
    }
    const aKeys = Object.keys(a);
    if (aKeys.length !== Object.keys(b).length) {
        return false;
    }
    // Compare the identity-bearing fields only; the transaction object is keyed by transactionID, so two
    // descriptors with the same reportID/childReportID/transactionID describe the same sibling.
    return aKeys.every((key) => {
        const next = b[key];
        return (
            !!next &&
            a[key].reportID === next.reportID &&
            a[key].reportAction?.childReportID === next.reportAction?.childReportID &&
            a[key].transaction?.transactionID === next.transaction?.transactionID
        );
    });
}

function areIDListsEqual(a: string[] | null, b: string[] | null) {
    if (a === b) {
        return true;
    }
    if (!a || !b) {
        return false;
    }
    return a.length === b.length && a.every((id, index) => id === b.at(index));
}

/**
 * Idempotent: skips the Onyx write when the IDs, source, snapshot hash, and descriptor map haven't changed.
 * This lets callers (e.g. useEffect in MoneyRequestReportTransactionList) fire
 * freely without worrying about referential equality of the input array.
 */
function setActiveTransactionIDs(ids: string[], {source, snapshotHash, descriptors}: SetActiveTransactionIDsOptions = {}) {
    const nextSource = source ?? null;
    const nextSnapshotHash = snapshotHash ?? null;
    const nextDescriptors = descriptors ?? null;
    const isUnchanged =
        areIDListsEqual(lastSetIDs, ids) && lastSetSource === nextSource && lastSetSnapshotHash === nextSnapshotHash && areDescriptorMapsEqual(lastSetDescriptors, nextDescriptors);
    // Track the newest array even when the write is skipped: callers compare this reference by identity to tell
    // "my seed is still active" from "someone re-seeded after me", and a stale one makes a newer seed look older.
    lastSetIDs = ids;
    lastSetSource = nextSource;
    lastSetSnapshotHash = nextSnapshotHash;
    lastSetDescriptors = nextDescriptors;
    if (isUnchanged) {
        return Promise.resolve();
    }
    saveJSONToSessionStorage(CONST.SESSION_STORAGE_KEYS.HOME_REVIEW_FLAGGED_TRANSACTION_IDS, nextSource === CAROUSEL_SOURCE.homeReviewFlagged ? ids : null);
    return Promise.all([
        Onyx.set(ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS, ids),
        Onyx.set(ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH, nextSnapshotHash),
        Onyx.set(ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS, nextDescriptors),
    ]);
}

/**
 * Returns the currently active transaction IDs, their owner, the backing snapshot hash, and sibling descriptors.
 * Used by screens that would otherwise take over the carousel context (e.g. a money request report opened on top
 * of an existing transaction thread) so they can detect a snapshot-backed carousel (one with descriptors) and
 * avoid clobbering it. It returns every field `setActiveTransactionIDs` accepts so a screen that temporarily
 * takes the carousel over (duplicate review) can hand the previous owner's carousel back intact.
 */
function getActiveTransactionIDs(): {
    ids: string[] | null;
    descriptors: Record<string, TransactionThreadNavigationDescriptor> | null;
    source: string | null;
    snapshotHash: number | null;
} {
    return {ids: lastSetIDs, descriptors: lastSetDescriptors, source: lastSetSource, snapshotHash: lastSetSnapshotHash};
}

/**
 * Whether a writer that stays mounted behind the RHP (e.g. the Spend page's list under an open expense) should
 * push a refreshed list into the carousel.
 *
 * It may only do so when it still owns the carousel, or when nothing owns it yet. Once the user drills into a
 * screen that seeds its own carousel, such as a report's transaction list, that screen becomes the owner and the
 * background list must leave it alone until the user comes back out to it.
 */
function shouldRefreshActiveTransactionIDs(source: string, ids: string[], snapshotHash?: number): boolean {
    if (!lastSetIDs?.length) {
        // Nothing to defer to: only seed a carousel for a list there is actually something to page through.
        return ids.length > 1;
    }

    if (lastSetSource && lastSetSource !== source) {
        return false;
    }

    // A replacement search can return identical IDs while needing a new backing snapshot for the open expense.
    return !areIDListsEqual(lastSetIDs, ids) || (snapshotHash !== undefined && snapshotHash !== lastSetSnapshotHash);
}

function clearActiveTransactionIDs() {
    lastSetIDs = null;
    lastSetSource = null;
    lastSetSnapshotHash = null;
    lastSetDescriptors = null;
    saveJSONToSessionStorage(CONST.SESSION_STORAGE_KEYS.HOME_REVIEW_FLAGGED_TRANSACTION_IDS, null);
    return Promise.all([
        Onyx.set(ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS, null),
        Onyx.set(ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH, null),
        Onyx.set(ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS, null),
    ]);
}

/**
 * Drops the carousel left over from before an app reload. Its owner lived in module state that died with the JS
 * runtime, so no mounted screen can refresh or release it, and an expense opened straight from a deeplink would
 * page through whatever the user last saw.
 *
 * The Home "Review X expenses" carousel is the exception. Its tab keeps a copy in session storage until the user is
 * back on Home, so a page refresh in the middle of the review keeps the arrows working.
 */
function isTransactionIDList(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((transactionID) => typeof transactionID === 'string');
}

function resetActiveTransactionIDsAfterReload() {
    const savedHomeReviewFlaggedTransactionIDs = getJSONFromSessionStorage(CONST.SESSION_STORAGE_KEYS.HOME_REVIEW_FLAGGED_TRANSACTION_IDS, isTransactionIDList);
    clearActiveTransactionIDs();
    if (!savedHomeReviewFlaggedTransactionIDs) {
        return;
    }
    setActiveTransactionIDs(savedHomeReviewFlaggedTransactionIDs, {source: CAROUSEL_SOURCE.homeReviewFlagged});
}

/**
 * Clears the carousel only when `source` still owns it.
 *
 * A writer that unmounts must not wipe a carousel another screen has since taken over. That is how the arrows
 * used to vanish when a screen re-seeded the list while the previous owner was tearing down.
 */
function clearActiveTransactionIDsForSource(source: string) {
    if (lastSetSource !== source) {
        return Promise.resolve();
    }
    return clearActiveTransactionIDs();
}

/**
 * Drops expenses that left `reportID` from a carousel seeded from that report, so its arrows stop paging to them.
 * Carousels from other screens, such as search results, span several reports and are left alone.
 */
function removeActiveTransactionIDsForReport(transactionIDs: string[], reportID: string | undefined) {
    if (!lastSetIDs?.length || !transactionIDs.length || !reportID) {
        return Promise.resolve();
    }

    const reportSources = new Set<string>([CAROUSEL_SOURCE.report(reportID), CAROUSEL_SOURCE.reportRow(reportID), CAROUSEL_SOURCE.reportPreview(reportID)]);
    if (!lastSetSource || !reportSources.has(lastSetSource)) {
        return Promise.resolve();
    }

    const removedIDs = new Set(transactionIDs);
    const remainingIDs = lastSetIDs.filter((transactionID) => !removedIDs.has(transactionID));
    if (remainingIDs.length === lastSetIDs.length) {
        return Promise.resolve();
    }

    // One expense left is nothing to page through.
    if (remainingIDs.length < 2) {
        return clearActiveTransactionIDs();
    }

    lastSetIDs = remainingIDs;
    return Onyx.set(ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS, remainingIDs);
}

/**
 * Gives up ownership of the carousel without clearing it, for a writer that unmounts while the list it seeded is
 * still driving the arrows of an expense open on top of it.
 *
 * Search changes carousel ownership when its query changes, even when sorting reuses the mounted expense list. Clearing
 * on the way out stripped the open expense's arrows until the new results finished loading, and left them gone for
 * good when the new results no longer contained that expense. Dropping only the stamp keeps the arrows working in
 * the meantime and lets the replacement take the carousel over once it has results of its own.
 */
function disownActiveTransactionIDs(source: string) {
    if (lastSetSource !== source) {
        return;
    }
    lastSetSource = null;
}

export {
    setActiveTransactionIDs,
    clearActiveTransactionIDs,
    clearActiveTransactionIDsForSource,
    resetActiveTransactionIDsAfterReload,
    removeActiveTransactionIDsForReport,
    disownActiveTransactionIDs,
    getActiveTransactionIDs,
    shouldRefreshActiveTransactionIDs,
    CAROUSEL_SOURCE,
};
