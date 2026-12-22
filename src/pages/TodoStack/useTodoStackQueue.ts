/**
 * The queue of a to-do stack, frozen when the stack opens, and the position of the card on top.
 */
import {useState} from 'react';

type TodoStackQueue<TItem> = {
    /** The items in the order the stack shows them. Undefined until the queue is frozen. */
    queue: TItem[] | undefined;

    /** Sets the queue once. Later calls change nothing, so acting on a card doesn't reorder the queue under the user. */
    freeze: (items: TItem[]) => void;

    /** Position of the card on top, which can equal the queue's length once every card is handled */
    currentIndex: number;

    /** How many items the user skipped since the stack opened that still need doing */
    skippedCount: number;

    /** Moves to the next card after the current one was done, dropping the given items from the cards still to come */
    advance: (settledIDs: string[]) => void;

    /** Moves to the next card after the current one was skipped, dropping the given items from the cards still to come */
    advanceSkipped: (settledIDs: string[]) => void;
};

/**
 * A to-do stack's queue. The one change after it is frozen is that a card leaving, done or skipped, drops the cards still
 * to come whose items it settled too, such as the other expense of a duplicate pair.
 */
function useTodoStackQueue<TItem>(getItemID: (item: TItem) => string): TodoStackQueue<TItem> {
    const [queue, setQueue] = useState<TItem[]>();
    const [currentIndex, setCurrentIndex] = useState(0);
    // A skipped item can still be settled by a later card, such as the other expense of a duplicate pair, so the skipped
    // items are kept by ID and every card that leaves takes out the ones it settled.
    const [skippedIDs, setSkippedIDs] = useState<string[]>([]);

    const freeze = (items: TItem[]) => setQueue((previousQueue) => previousQueue ?? items);

    const dropSettledItems = (settledIDs: string[]) => {
        if (settledIDs.length === 0) {
            return;
        }
        const settledIDSet = new Set(settledIDs);
        setQueue((previousQueue) => previousQueue?.filter((item, index) => index <= currentIndex || !settledIDSet.has(getItemID(item))));
        setSkippedIDs((previousIDs) => previousIDs.filter((id) => !settledIDSet.has(id)));
    };

    const advance = (settledIDs: string[]) => {
        dropSettledItems(settledIDs);
        setCurrentIndex((index) => index + 1);
    };

    const advanceSkipped = (settledIDs: string[]) => {
        dropSettledItems(settledIDs);
        const skippedItem = queue?.at(currentIndex);
        if (skippedItem) {
            const skippedID = getItemID(skippedItem);
            setSkippedIDs((previousIDs) => [...previousIDs, skippedID]);
        }
        setCurrentIndex((index) => index + 1);
    };

    return {
        queue,
        freeze,
        currentIndex,
        skippedCount: skippedIDs.length,
        advance,
        advanceSkipped,
    };
}

export default useTodoStackQueue;
