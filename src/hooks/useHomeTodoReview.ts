import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {HomeTodoReview} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

/** Whether the report was opened from Home and is one of the reports the Home to-do review pages through */
function isReportInHomeTodoReview(homeTodoReview: OnyxEntry<HomeTodoReview | null>, reportID: string | undefined, backTo: Route | undefined): boolean {
    return backTo === ROUTES.HOME && !!reportID && !!homeTodoReview?.reportIDs.includes(reportID);
}

/** Returns the Home to-do review and whether the report, opened from Home, is one of its reports */
function useHomeTodoReview(reportID: string | undefined, backTo: Route | undefined) {
    const [homeTodoReview] = useOnyx(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW);
    const isInHomeTodoReview = isReportInHomeTodoReview(homeTodoReview, reportID, backTo);
    return {homeTodoReview, isInHomeTodoReview};
}

export default useHomeTodoReview;
export {isReportInHomeTodoReview};
