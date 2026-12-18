import {act, renderHook} from '@testing-library/react-native';

import useViolationFixerQueue from '@pages/ViolationFixer/useViolationFixerQueue';

const FLAGGED_EXPENSES = [
    {transactionID: 'duplicateA', reportID: 'report'},
    {transactionID: 'duplicateB', reportID: 'report'},
    {transactionID: 'other', reportID: 'report'},
];

jest.mock('@pages/home/ForYouSection/useReviewFlaggedExpenses', () => ({
    useFlaggedExpenses: () => FLAGGED_EXPENSES,
}));

describe('useViolationFixerQueue', () => {
    it('counts an ignored expense as skipped', () => {
        // Given the fixer opened on three flagged expenses
        const {result} = renderHook(() => useViolationFixerQueue());

        // When the user ignores the first two and saves the third
        act(() => result.current.advanceIgnored());
        act(() => result.current.advanceIgnored());
        act(() => result.current.advance([]));

        // Then both ignored expenses count as skipped
        expect(result.current.ignoredCount).toBe(2);
    });

    it('stops counting an ignored expense once a later save settles it', () => {
        // Given the fixer opened on a duplicate pair followed by another expense
        const {result} = renderHook(() => useViolationFixerQueue());

        // When the user ignores one expense of the pair and then resolves the pair from the other one
        act(() => result.current.advanceIgnored());
        act(() => result.current.advance(['duplicateA']));

        // Then the ignored expense no longer needs review, so it isn't counted as skipped
        expect(result.current.ignoredCount).toBe(0);
        expect(result.current.queue?.map(({transactionID}) => transactionID)).toEqual(['duplicateA', 'duplicateB', 'other']);
    });

    it('drops an upcoming expense that a save settles', () => {
        // Given the fixer opened on a duplicate pair followed by another expense
        const {result} = renderHook(() => useViolationFixerQueue());

        // When the user resolves the pair from its first expense
        act(() => result.current.advance(['duplicateB']));

        // Then the other expense of the pair leaves the queue and the next card is the remaining expense
        expect(result.current.queue?.map(({transactionID}) => transactionID)).toEqual(['duplicateA', 'other']);
        expect(result.current.queue?.at(result.current.currentIndex)?.transactionID).toBe('other');
    });
});
