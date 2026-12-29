/**
 * Contracts asserted:
 *   - the hook returns today's date
 *   - a screen that stays mounted across midnight gets the new day without any other re-render
 *   - the day keeps its value between midnights, so the queries built from it keep their identity
 */
import {act, renderHook} from '@testing-library/react-native';

import useInsightsLastDay from '@pages/Insights/useInsightsLastDay';

const LATE_EVENING = new Date(2026, 2, 10, 23, 59, 30);
const MS_PAST_MIDNIGHT = 31 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;

describe('useInsightsLastDay', () => {
    beforeEach(() => {
        jest.useFakeTimers({now: LATE_EVENING});
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('moves to the next day at midnight while the screen stays mounted', () => {
        // Given an Insights screen mounted half a minute before midnight
        const {result} = renderHook(() => useInsightsLastDay());
        expect(result.current).toBe('2026-03-10');

        // When the clock passes midnight with nothing else re-rendering the screen
        act(() => {
            jest.advanceTimersByTime(MS_PAST_MIDNIGHT);
        });

        // Then the screen gets the new day, so its charts move to the new day's range
        expect(result.current).toBe('2026-03-11');
    });

    it('keeps the same day between midnights', () => {
        // Given an Insights screen that has already moved to the new day
        const {result, rerender} = renderHook(() => useInsightsLastDay());
        act(() => {
            jest.advanceTimersByTime(MS_PAST_MIDNIGHT);
        });

        // When hours pass and the screen re-renders on the same day
        act(() => {
            jest.advanceTimersByTime(MS_PER_HOUR);
        });
        rerender({});

        // Then the day is unchanged, and it still moves again at the following midnight
        expect(result.current).toBe('2026-03-11');
        act(() => {
            jest.advanceTimersByTime(24 * MS_PER_HOUR);
        });
        expect(result.current).toBe('2026-03-12');
    });
});
