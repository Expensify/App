import {act, renderHook} from '@testing-library/react-native';

import useTodoStackQueue from '@pages/TodoStack/useTodoStackQueue';

const ITEMS = ['first', 'second', 'third'];

/** Renders the queue frozen on three items */
function renderFrozenQueue() {
    const rendered = renderHook(() => useTodoStackQueue<string>());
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
        expect(result.current.queue).toEqual(['first', 'second', 'third']);
    });

    it('counts the skipped items and moves past every card', () => {
        // Given a queue frozen on three items
        const {result} = renderFrozenQueue();

        // When the user skips the first two and finishes the third
        act(() => result.current.advanceSkipped());
        act(() => result.current.advanceSkipped());
        act(() => result.current.advance());

        // Then both skipped items are counted and no card is left on top
        expect(result.current.skippedCount).toBe(2);
        expect(result.current.currentIndex).toBe(ITEMS.length);
    });
});
