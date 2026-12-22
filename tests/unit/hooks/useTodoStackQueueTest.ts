import {act, renderHook} from '@testing-library/react-native';

import useTodoStackQueue from '@pages/TodoStack/useTodoStackQueue';

type Item = {id: string};

const ITEMS: Item[] = [{id: 'duplicateA'}, {id: 'duplicateB'}, {id: 'other'}];

function getItemID({id}: Item) {
    return id;
}

/** Renders the queue frozen on a duplicate pair followed by another item */
function renderFrozenQueue() {
    const rendered = renderHook(() => useTodoStackQueue(getItemID));
    act(() => rendered.result.current.freeze(ITEMS));
    return rendered;
}

describe('useTodoStackQueue', () => {
    it('keeps the first frozen order', () => {
        // Given a queue frozen on three items
        const {result} = renderFrozenQueue();

        // When the items arrive again in another order, as after a save changes them
        act(() => result.current.freeze([...ITEMS].reverse()));

        // Then the queue keeps the order it opened with
        expect(result.current.queue?.map(getItemID)).toEqual(['duplicateA', 'duplicateB', 'other']);
    });

    it('counts a skipped item', () => {
        // Given a queue frozen on three items
        const {result} = renderFrozenQueue();

        // When the user skips the first two and finishes the third
        act(() => result.current.advanceSkipped([]));
        act(() => result.current.advanceSkipped([]));
        act(() => result.current.advance([]));

        // Then both skipped items are counted
        expect(result.current.skippedCount).toBe(2);
    });

    it.each([
        // The other item was settled with nothing left to do, so nothing stays skipped
        {leaveAction: 'done', expectedSkippedCount: 0},
        // The other item kept something to do of its own and was skipped, so only it is counted
        {leaveAction: 'skipped', expectedSkippedCount: 1},
    ] as const)('stops counting a skipped item once a later card settles it and is $leaveAction', ({leaveAction, expectedSkippedCount}) => {
        // Given a queue frozen on a duplicate pair followed by another item
        const {result} = renderFrozenQueue();

        // When the user skips one item of the pair, settles the pair from the other one and moves past that card
        act(() => result.current.advanceSkipped([]));
        act(() => (leaveAction === 'done' ? result.current.advance(['duplicateA']) : result.current.advanceSkipped(['duplicateA'])));

        // Then the settled item no longer needs doing, so it isn't counted as skipped
        expect(result.current.skippedCount).toBe(expectedSkippedCount);
        expect(result.current.queue?.map(getItemID)).toEqual(['duplicateA', 'duplicateB', 'other']);
    });

    it('drops an upcoming item that a card settles', () => {
        // Given a queue frozen on a duplicate pair followed by another item
        const {result} = renderFrozenQueue();

        // When the user settles the pair from its first item
        act(() => result.current.advance(['duplicateB']));

        // Then the other item of the pair leaves the queue and the next card is the remaining item
        expect(result.current.queue?.map(getItemID)).toEqual(['duplicateA', 'other']);
        expect(result.current.queue?.at(result.current.currentIndex)?.id).toBe('other');
    });
});
