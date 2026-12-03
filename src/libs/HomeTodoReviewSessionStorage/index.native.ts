import type {HomeTodoReview} from '@src/types/onyx';

// Native apps have no tabs or page refresh, so the RAM-only Onyx key is enough
function saveHomeTodoReview() {}

function getSavedHomeTodoReview(): HomeTodoReview | null {
    return null;
}

export {saveHomeTodoReview, getSavedHomeTodoReview};
