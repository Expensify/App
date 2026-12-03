/**
 * Keeps a copy of the Home to-do review in the tab's session storage. The review lives in a RAM-only Onyx key so
 * another tab can't end or replace it, and this copy brings it back after a page refresh.
 */
import CONST from '@src/CONST';
import type {HomeTodoReview} from '@src/types/onyx';

function saveHomeTodoReview(homeTodoReview: HomeTodoReview | null) {
    if (!homeTodoReview) {
        sessionStorage.removeItem(CONST.SESSION_STORAGE_KEYS.HOME_TODO_REVIEW);
        return;
    }
    sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.HOME_TODO_REVIEW, JSON.stringify(homeTodoReview));
}

function isHomeTodoReview(value: unknown): value is HomeTodoReview {
    if (typeof value !== 'object' || value === null || !('searchKey' in value) || !('reportIDs' in value)) {
        return false;
    }
    return typeof value.searchKey === 'string' && Array.isArray(value.reportIDs) && value.reportIDs.every((reportID) => typeof reportID === 'string');
}

function getSavedHomeTodoReview(): HomeTodoReview | null {
    const savedHomeTodoReview = sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.HOME_TODO_REVIEW);
    if (!savedHomeTodoReview) {
        return null;
    }
    try {
        const parsedHomeTodoReview: unknown = JSON.parse(savedHomeTodoReview);
        return isHomeTodoReview(parsedHomeTodoReview) ? parsedHomeTodoReview : null;
    } catch {
        // A copy that can't be read only means the refreshed tab starts without a review
        return null;
    }
}

export {saveHomeTodoReview, getSavedHomeTodoReview};
