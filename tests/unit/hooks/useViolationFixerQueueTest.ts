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
    it('counts a skipped expense', () => {
        // Given the fixer opened on three flagged expenses
        const {result} = renderHook(() => useViolationFixerQueue());

        // When the user ignores the first two and saves the third
        act(() => result.current.advanceSkipped([]));
        act(() => result.current.advanceSkipped([]));
        act(() => result.current.advance([]));

        // Then both skipped expenses are counted
        expect(result.current.skippedCount).toBe(2);
    });

    it.each([
        // The other expense had no violation left after the merge, so it was saved and nothing stays skipped
        {leaveAction: 'saved', expectedSkippedCount: 0},
        // The other expense kept a violation of its own after the merge and was skipped, so only it is counted
        {leaveAction: 'skipped', expectedSkippedCount: 1},
    ] as const)('stops counting a skipped expense once a later card settles it and is $leaveAction', ({leaveAction, expectedSkippedCount}) => {
        // Given the fixer opened on a duplicate pair followed by another expense
        const {result} = renderHook(() => useViolationFixerQueue());

        // When the user skips one expense of the pair, resolves the pair from the other one and moves past that card
        act(() => result.current.advanceSkipped([]));
        act(() => (leaveAction === 'saved' ? result.current.advance(['duplicateA']) : result.current.advanceSkipped(['duplicateA'])));

        // Then the merged-away expense no longer needs review, so it isn't counted as skipped
        expect(result.current.skippedCount).toBe(expectedSkippedCount);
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
