import {getSavedHomeTodoReview, saveHomeTodoReview} from '@libs/HomeTodoReviewSessionStorage';

import ONYXKEYS from '@src/ONYXKEYS';
import type {HomeTodoSearchKey} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

/**
 * A Home to-do review starts when the user presses `Begin` on a report row (submit, approve, pay or export). It holds
 * the row's reports so the report screen can page through them and move on to the next one after each action. It
 * ends when the user is back on Home.
 */

function startHomeTodoReview(searchKey: HomeTodoSearchKey, reportIDs: string[]) {
    const homeTodoReview = {searchKey, reportIDs};
    saveHomeTodoReview(homeTodoReview);
    return Onyx.set(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, homeTodoReview);
}

function clearHomeTodoReview() {
    saveHomeTodoReview(null);
    return Onyx.set(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, null);
}

/** Brings back the review the tab had before a page refresh */
function restoreHomeTodoReview() {
    const savedHomeTodoReview = getSavedHomeTodoReview();
    if (!savedHomeTodoReview) {
        return;
    }
    Onyx.set(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, savedHomeTodoReview);
}

export {startHomeTodoReview, clearHomeTodoReview, restoreHomeTodoReview};
