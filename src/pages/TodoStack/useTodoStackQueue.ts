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

    /**
     * Moves to the next card after the current one was done. The settled items leave the cards still to come, and the passed
     * over ones still to come move behind the next card.
     */
    advance: (settledIDs: string[], passedOverIDs: string[]) => void;

    /**
     * Moves to the next card after the current one was skipped. The settled items leave the cards still to come, and the
     * passed over ones still to come move behind the next card.
     */
    advanceSkipped: (settledIDs: string[], passedOverIDs: string[]) => void;
};

/**
 * A to-do stack's queue. The one change after it is frozen is that a card leaving, done or skipped, drops the cards still
 * to come whose items it settled too, such as the other expense of a duplicate pair. A card the user expects to take items
 * with it, such as a duplicate pair kept as it is, passes over them: the stack shows the card after them behind it, and any
 * of them still to do after it leaves move behind that card, so the card that moved up is the one that comes next.
 */
function useTodoStackQueue<TItem>(getItemID: (item: TItem) => string): TodoStackQueue<TItem> {
    const [queue, setQueue] = useState<TItem[]>();
    const [currentIndex, setCurrentIndex] = useState(0);
    // A skipped item can still be settled by a later card, such as the other expense of a duplicate pair, so the skipped
    // items are kept by ID and every card that leaves takes out the ones it settled.
    const [skippedIDs, setSkippedIDs] = useState<string[]>([]);

    const freeze = (items: TItem[]) => setQueue((previousQueue) => previousQueue ?? items);

    const moveOn = (settledIDs: string[], passedOverIDs: string[]) => {
        const settledIDSet = new Set(settledIDs);
        const passedOverIDSet = new Set(passedOverIDs);
        setQueue((previousQueue) => {
            if (!previousQueue) {
                return previousQueue;
            }
            const upcomingItems = previousQueue.slice(currentIndex + 1).filter((item) => !settledIDSet.has(getItemID(item)));
            // Only the passed over items in front of the next card were left out of the stack. Those further back stay put.
            const nextItemIndex = upcomingItems.findIndex((item) => !passedOverIDSet.has(getItemID(item)));
            const passedOverCount = nextItemIndex === -1 ? upcomingItems.length : nextItemIndex;
            return [
                ...previousQueue.slice(0, currentIndex + 1),
                ...upcomingItems.slice(passedOverCount, passedOverCount + 1),
                ...upcomingItems.slice(0, passedOverCount),
                ...upcomingItems.slice(passedOverCount + 1),
            ];
        });
        setSkippedIDs((previousIDs) => previousIDs.filter((id) => !settledIDSet.has(id)));
    };

    const advance = (settledIDs: string[], passedOverIDs: string[]) => {
        moveOn(settledIDs, passedOverIDs);
        setCurrentIndex((index) => index + 1);
    };

    const advanceSkipped = (settledIDs: string[], passedOverIDs: string[]) => {
        moveOn(settledIDs, passedOverIDs);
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
