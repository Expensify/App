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

    /** How many expenses the user ignored since the fixer opened that still need review */
    ignoredCount: number;

    /** Moves to the next card after the current one was saved, dropping the given expenses from the cards still to come */
    advance: (settledTransactionIDs: string[]) => void;

    /** Moves to the next card after the current one was ignored. Ignoring lasts only until the fixer closes: the expense keeps its violations, so Home still counts it and the next run shows it again. */
    advanceIgnored: () => void;
};

/**
 * The violation fixer's queue. It is taken from the same scan as Home's "Review X expenses" row and frozen the first time
 * the scan finds any expense, so saving a card, which clears its violations, doesn't reorder the queue under the user.
 * The one change is that a saved card drops the cards still to come whose expenses its save settled too, such as the
 * other expense of a duplicate pair. While the scan finds nothing the queue is empty, and it fills in if expenses load later.
 */
function useViolationFixerQueue(): ViolationFixerQueue {
    const [queue, setQueue] = useState<FlaggedExpense[]>();
    // Once the queue is frozen nothing reads the scan, so it stops running on every save.
    const flaggedExpenses = useFlaggedExpenses(!queue);
    const [currentIndex, setCurrentIndex] = useState(0);
    // An ignored expense can still be settled by a later card, such as the other expense of a duplicate pair, so the
    // ignored expenses are kept by ID and a save takes out the ones it settled.
    const [ignoredTransactionIDs, setIgnoredTransactionIDs] = useState<string[]>([]);

    if (!queue && flaggedExpenses && flaggedExpenses.length > 0) {
        setQueue(flaggedExpenses);
    }

    const advance = (settledTransactionIDs: string[]) => {
        if (settledTransactionIDs.length > 0) {
            const settledTransactionIDSet = new Set(settledTransactionIDs);
            setQueue((previousQueue) => previousQueue?.filter(({transactionID}, index) => index <= currentIndex || !settledTransactionIDSet.has(transactionID)));
            setIgnoredTransactionIDs((previousIDs) => previousIDs.filter((transactionID) => !settledTransactionIDSet.has(transactionID)));
        }
        setCurrentIndex((index) => index + 1);
    };

    const advanceIgnored = () => {
        const ignoredTransactionID = queue?.at(currentIndex)?.transactionID;
        if (ignoredTransactionID) {
            setIgnoredTransactionIDs((previousIDs) => [...previousIDs, ignoredTransactionID]);
        }
        setCurrentIndex((index) => index + 1);
    };

    return {
        queue: queue ?? (flaggedExpenses ? [] : undefined),
        currentIndex,
        ignoredCount: ignoredTransactionIDs.length,
        advance,
        advanceIgnored,
    };
}

export default useViolationFixerQueue;
