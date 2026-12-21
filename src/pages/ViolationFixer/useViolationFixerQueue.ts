/**
 * The violation fixer's queue of flagged expenses, frozen when the fixer opens, and the position of the card on top.
 */
import type {FlaggedExpense} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';
import {useFlaggedExpenses} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';

import {useState} from 'react';

type ViolationFixerQueue = {
    /** The flagged expenses in the order the fixer shows them. Undefined until the first scan finishes. */
    queue: FlaggedExpense[] | undefined;

    /** Position of the card on top, which can equal the queue's length once every card is handled */
    currentIndex: number;

    /** How many expenses the user skipped since the fixer opened that still need review */
    skippedCount: number;

    /** Moves to the next card after the current one was saved, dropping the given expenses from the cards still to come */
    advance: (settledTransactionIDs: string[]) => void;

    /** Moves to the next card after the current one was skipped, dropping the given expenses from the cards still to come. A skipped expense, ignored or saved with violations left, keeps them, so Home still counts it and the next run shows it again. */
    advanceSkipped: (settledTransactionIDs: string[]) => void;
};

/**
 * The violation fixer's queue. It is taken from the same scan as Home's "Review X expenses" row and frozen the first time
 * the scan finds any expense, so saving a card, which clears its violations, doesn't reorder the queue under the user.
 * The one change is that a card leaving, saved or skipped, drops the cards still to come whose expenses it settled
 * too, such as the other expense of a duplicate pair. While the scan finds nothing the queue is empty, and it fills in if expenses load later.
 */
function useViolationFixerQueue(): ViolationFixerQueue {
    const [queue, setQueue] = useState<FlaggedExpense[]>();
    // Once the queue is frozen nothing reads the scan, so it stops running on every save.
    const flaggedExpenses = useFlaggedExpenses(!queue);
    const [currentIndex, setCurrentIndex] = useState(0);
    // A skipped expense can still be settled by a later card, such as the other expense of a duplicate pair, so the
    // skipped expenses are kept by ID and every card that leaves takes out the ones it settled.
    const [skippedTransactionIDs, setSkippedTransactionIDs] = useState<string[]>([]);

    if (!queue && flaggedExpenses && flaggedExpenses.length > 0) {
        setQueue(flaggedExpenses);
    }

    const dropSettledExpenses = (settledTransactionIDs: string[]) => {
        if (settledTransactionIDs.length === 0) {
            return;
        }
        const settledTransactionIDSet = new Set(settledTransactionIDs);
        setQueue((previousQueue) => previousQueue?.filter(({transactionID}, index) => index <= currentIndex || !settledTransactionIDSet.has(transactionID)));
        setSkippedTransactionIDs((previousIDs) => previousIDs.filter((transactionID) => !settledTransactionIDSet.has(transactionID)));
    };

    const advance = (settledTransactionIDs: string[]) => {
        dropSettledExpenses(settledTransactionIDs);
        setCurrentIndex((index) => index + 1);
    };

    const advanceSkipped = (settledTransactionIDs: string[]) => {
        dropSettledExpenses(settledTransactionIDs);
        const skippedTransactionID = queue?.at(currentIndex)?.transactionID;
        if (skippedTransactionID) {
            setSkippedTransactionIDs((previousIDs) => [...previousIDs, skippedTransactionID]);
        }
        setCurrentIndex((index) => index + 1);
    };

    return {
        queue: queue ?? (flaggedExpenses ? [] : undefined),
        currentIndex,
        skippedCount: skippedTransactionIDs.length,
        advance,
        advanceSkipped,
    };
}

export default useViolationFixerQueue;
