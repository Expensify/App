/**
 * Keeps a copy of the Home "Review X expenses" carousel in the tab's session storage. The app drops every carousel
 * on startup, and this copy brings that one back after a page refresh.
 */
import CONST from '@src/CONST';

function saveHomeReviewFlaggedTransactionIDs(transactionIDs: string[] | null) {
    if (!transactionIDs) {
        sessionStorage.removeItem(CONST.SESSION_STORAGE_KEYS.HOME_REVIEW_FLAGGED_TRANSACTION_IDS);
        return;
    }
    sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.HOME_REVIEW_FLAGGED_TRANSACTION_IDS, JSON.stringify(transactionIDs));
}

function isTransactionIDList(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((transactionID) => typeof transactionID === 'string');
}

function getSavedHomeReviewFlaggedTransactionIDs(): string[] | null {
    const savedTransactionIDs = sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.HOME_REVIEW_FLAGGED_TRANSACTION_IDS);
    if (!savedTransactionIDs) {
        return null;
    }
    try {
        const parsedTransactionIDs: unknown = JSON.parse(savedTransactionIDs);
        return isTransactionIDList(parsedTransactionIDs) ? parsedTransactionIDs : null;
    } catch {
        // A copy that can't be read only means the refreshed tab starts without the carousel
        return null;
    }
}

export {saveHomeReviewFlaggedTransactionIDs, getSavedHomeReviewFlaggedTransactionIDs};
