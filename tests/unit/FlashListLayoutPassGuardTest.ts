import {LayoutPassGuard} from '@shopify/flash-list/dist/recyclerview/helpers/LayoutPassGuard';

const data = [1];

function countPasses(guard: LayoutPassGuard, times: number, rendered = 5) {
    for (let index = 0; index < times; index++) {
        guard.countPass(rendered, data);
    }
}

describe('FlashList LayoutPassGuard', () => {
    it('stops remeasurement but allows one final commit when rows stop being added', () => {
        // Given only passes without new rows should exhaust the budget
        const guard = new LayoutPassGuard();
        countPasses(guard, LayoutPassGuard.maxStalledPasses + 1);
        expect(guard.canMeasureAgain()).toBe(true);

        // When the next pass exceeds the budget
        countPasses(guard, 1);

        // Then one final commit can show the list without asking for another measurement
        expect(guard.canMeasureAgain()).toBe(false);
        expect(guard.canCommit()).toBe(true);
        countPasses(guard, 1);
        expect(guard.canCommit()).toBe(false);
    });

    it('does not limit passes that keep adding rows', () => {
        // Given progressive drawing can legitimately need many passes
        const guard = new LayoutPassGuard();

        // When every pass adds a row
        for (let rendered = 1; rendered <= 100; rendered++) {
            guard.countPass(rendered, data);
        }

        // Then the list can continue measuring until the viewport is filled
        expect(guard.canMeasureAgain()).toBe(true);
    });

    it('starts again when data changes in the same tick', () => {
        // Given an exhausted budget belongs to the previous data
        const guard = new LayoutPassGuard();
        countPasses(guard, LayoutPassGuard.maxStalledPasses + 5);
        expect(guard.canCommit()).toBe(false);

        // When different data needs layout before a microtask can reset the guard
        guard.countPass(5, [2]);

        // Then the previous loop does not block the new data
        expect(guard.canMeasureAgain()).toBe(true);
    });

    it('starts again after yielding even with fake timers', async () => {
        // Given the reset rides on a microtask, so tests that fake timers still see a stopped list recover
        jest.useFakeTimers();
        const guard = new LayoutPassGuard();
        countPasses(guard, LayoutPassGuard.maxStalledPasses + 5);
        expect(guard.canCommit()).toBe(false);

        // When the synchronous update chain yields without advancing timers
        await Promise.resolve();
        countPasses(guard, 1);

        // Then the same data can measure and commit again
        expect(guard.canMeasureAgain()).toBe(true);
        expect(guard.canCommit()).toBe(true);
        jest.useRealTimers();
    });
});
