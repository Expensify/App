import {clearHomeTodoReview} from '@libs/actions/HomeTodoReview';
import {CAROUSEL_SOURCE, clearActiveTransactionIDsForSource} from '@libs/actions/TransactionThreadNavigation';

import {useFocusEffect} from '@react-navigation/native';

/**
 * Ends the Home to-do review whenever the user is back on Home, so the next `Begin` starts from the row's current
 * reports and a report opened later from elsewhere doesn't page through a stale list. The same goes for the
 * "Review X expenses" carousel, which a page refresh would otherwise bring back.
 */
function useClearHomeTodoReviewOnFocus() {
    useFocusEffect(() => {
        clearHomeTodoReview();
        clearActiveTransactionIDsForSource(CAROUSEL_SOURCE.homeReviewFlagged);
    });
}

export default useClearHomeTodoReviewOnFocus;
