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

    /** How many items the user skipped since the stack opened */
    skippedCount: number;

    /** Moves to the next card after the current one was done */
    advance: () => void;

    /** Moves to the next card after the current one was skipped */
    advanceSkipped: () => void;
};

function useTodoStackQueue<TItem>(): TodoStackQueue<TItem> {
    const [queue, setQueue] = useState<TItem[]>();
    const [currentIndex, setCurrentIndex] = useState(0);
    const [skippedCount, setSkippedCount] = useState(0);

    const freeze = (items: TItem[]) => setQueue((previousQueue) => previousQueue ?? items);

    const advance = () => setCurrentIndex((index) => index + 1);

    const advanceSkipped = () => {
        setSkippedCount((count) => count + 1);
        setCurrentIndex((index) => index + 1);
    };

    return {
        queue,
        freeze,
        currentIndex,
        skippedCount,
        advance,
        advanceSkipped,
    };
}

export default useTodoStackQueue;
