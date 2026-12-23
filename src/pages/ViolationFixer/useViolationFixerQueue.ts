/**
 * The violation fixer's queue of flagged expenses, frozen when the fixer opens, and the position of the card on top.
 */
import type {FlaggedExpense} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';
import {useFlaggedExpenses} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';
import useTodoStackQueue from '@pages/TodoStack/useTodoStackQueue';

import {useIsFocused} from '@react-navigation/native';

function getTransactionID({transactionID}: FlaggedExpense) {
    return transactionID;
}

/**
 * The violation fixer's queue. It is taken from the same scan as Home's "Review X expenses" row and frozen the first time
 * the scan finds any expense, so saving a card, which clears its violations, doesn't reorder the queue under the user.
 * A skipped expense, ignored or saved with violations left, keeps them, so Home still counts it and the next run shows it
 * again. While the scan finds nothing the queue is empty, and it fills in if expenses load later.
 */
function useViolationFixerQueue(isEnabled: boolean) {
    const isFocused = useIsFocused();
    const {queue, freeze, currentIndex, skippedCount, advance, advanceSkipped} = useTodoStackQueue(getTransactionID);
    // Once the queue is frozen nothing reads the scan, so it stops running on every save. It also stops while another screen
    // covers the fixer, and never runs for a user without the beta, who sees not found.
    const flaggedExpenses = useFlaggedExpenses(isEnabled && isFocused && !queue);

    if (!queue && flaggedExpenses && flaggedExpenses.length > 0) {
        freeze(flaggedExpenses);
    }

    return {
        queue: queue ?? (flaggedExpenses ? [] : undefined),
        currentIndex,
        skippedCount,
        advance,
        advanceSkipped,
    };
}

export default useViolationFixerQueue;
