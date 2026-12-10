import {getJSONFromSessionStorage, saveJSONToSessionStorage} from '@libs/JSONSessionStorage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {HomeTodoReview, HomeTodoSearchKey} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

/**
 * A Home to-do review starts when the user presses `Begin` on a report row (submit, approve, pay or export). It holds
 * the row's reports so the report screen can page through them and move on to the next one after each action. It
 * ends when the user is back on Home.
 */

function isHomeTodoReview(value: unknown): value is HomeTodoReview {
    if (typeof value !== 'object' || value === null || !('searchKey' in value) || !('reportIDs' in value)) {
        return false;
    }
    return typeof value.searchKey === 'string' && Array.isArray(value.reportIDs) && value.reportIDs.every((reportID) => typeof reportID === 'string');
}

function startHomeTodoReview(searchKey: HomeTodoSearchKey, reportIDs: string[]) {
    const homeTodoReview = {searchKey, reportIDs};
    saveJSONToSessionStorage(CONST.SESSION_STORAGE_KEYS.HOME_TODO_REVIEW, homeTodoReview);
    return Onyx.set(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, homeTodoReview);
}

function clearHomeTodoReview() {
    saveJSONToSessionStorage(CONST.SESSION_STORAGE_KEYS.HOME_TODO_REVIEW, null);
    return Onyx.set(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, null);
}

/** Brings back the review the tab had before a page refresh */
function restoreHomeTodoReview() {
    const savedHomeTodoReview = getJSONFromSessionStorage(CONST.SESSION_STORAGE_KEYS.HOME_TODO_REVIEW, isHomeTodoReview);
    if (!savedHomeTodoReview) {
        return;
    }
    Onyx.set(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, savedHomeTodoReview);
}

export {startHomeTodoReview, clearHomeTodoReview, restoreHomeTodoReview};
