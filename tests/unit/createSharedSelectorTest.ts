import createSharedSelector from '@libs/createSharedSelector';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';

type Item = {id: string; isActive: boolean};
type Items = Record<string, Item>;

function createActiveIDsSelector(options?: Parameters<typeof createSharedSelector>[1]) {
    const compute = jest.fn((items: Items, prefix: string) =>
        Object.values(items)
            .filter((item) => item.isActive)
            .map((item) => `${prefix}${item.id}`),
    );
    return {compute, selector: createSharedSelector(compute, options)};
}

describe('createSharedSelector', () => {
    it('should compute once for callers that pass the same source and params', () => {
        // Given a shared selector, as used by several hook instances that read the same Onyx value
        const {compute, selector} = createActiveIDsSelector();
        const items: Items = {a: {id: 'a', isActive: true}};

        // When several callers select from the same source
        const first = selector(items, 'x');
        const second = selector(items, 'x');

        // Then the work runs once and every caller gets the same reference
        expect(compute).toHaveBeenCalledTimes(1);
        expect(second).toBe(first);
    });

    it('should keep the previous reference when a new source gives an equal result', () => {
        // Given a result computed from one snapshot
        const {compute, selector} = createActiveIDsSelector();
        const first = selector({a: {id: 'a', isActive: true}}, 'x');

        // When a write replaces the snapshot without changing what the selector picks
        const second = selector({a: {id: 'a', isActive: true}, b: {id: 'b', isActive: false}}, 'x');

        // Then it recomputes but hands out the old reference, so consumers comparing by reference do not update
        expect(compute).toHaveBeenCalledTimes(2);
        expect(second).toBe(first);
    });

    it('should return the new result when isEqual is false', () => {
        // Given a selector whose result no consumer compares
        const {selector} = createActiveIDsSelector({isEqual: false});
        const first = selector({a: {id: 'a', isActive: true}}, 'x');

        // When the source changes but the result is equal
        const second = selector({a: {id: 'a', isActive: true}}, 'x');

        // Then the equality check is skipped and the fresh result is returned
        expect(second).not.toBe(first);
        expect(second).toEqual(first);
    });

    it('should keep one entry per params combination up to maxSize', () => {
        // Given a selector that keeps two params combinations
        const {compute, selector} = createActiveIDsSelector({maxSize: 2});
        const items: Items = {a: {id: 'a', isActive: true}};

        // When three combinations are used, then the least recently used one again
        selector(items, 'x');
        selector(items, 'y');
        selector(items, 'z');
        selector(items, 'x');

        // Then the evicted combination is computed again
        expect(compute).toHaveBeenCalledTimes(4);
        expect(selector(items, 'x')).toEqual(['xa']);
        expect(compute).toHaveBeenCalledTimes(4);
    });

    it('should drop cached results on sign-out', () => {
        // Given a cached result
        const {compute, selector} = createActiveIDsSelector();
        const items: Items = {a: {id: 'a', isActive: true}};
        selector(items, 'x');

        // When the session is cleaned up
        runSessionCleanupCallbacks();
        selector(items, 'x');

        // Then the next call computes again instead of reusing the previous account's result
        expect(compute).toHaveBeenCalledTimes(2);
    });
});
