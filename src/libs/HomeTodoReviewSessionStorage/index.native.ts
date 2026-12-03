import type {HomeTodoReview} from '@src/types/onyx';

// Native apps have no tabs or page refresh, so the RAM-only Onyx key is enough
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function saveHomeTodoReview(homeTodoReview: HomeTodoReview | null) {}

function getSavedHomeTodoReview(): HomeTodoReview | null {
    return null;
}

export {saveHomeTodoReview, getSavedHomeTodoReview};
