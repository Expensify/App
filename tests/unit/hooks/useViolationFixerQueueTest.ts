import {renderHook} from '@testing-library/react-native';

import type {FlaggedExpense} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';
import useViolationFixerQueue from '@pages/ViolationFixer/useViolationFixerQueue';

// The flagged expenses the scan returns, undefined while Onyx loads, and whether it was asked to scan.
let mockFlaggedExpenses: FlaggedExpense[] | undefined;
const mockUseFlaggedExpenses = jest.fn<FlaggedExpense[] | undefined, [boolean]>(() => mockFlaggedExpenses);
jest.mock('@pages/home/ForYouSection/useReviewFlaggedExpenses', () => ({
    __esModule: true,
    useFlaggedExpenses: (shouldScan: boolean) => mockUseFlaggedExpenses(shouldScan),
}));

let mockIsFocused = true;
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => mockIsFocused,
}));

const expenseA: FlaggedExpense = {transactionID: 'a', reportID: '1'};
const expenseB: FlaggedExpense = {transactionID: 'b', reportID: '1'};
const expenseC: FlaggedExpense = {transactionID: 'c', reportID: '2'};

describe('useViolationFixerQueue', () => {
    afterEach(() => {
        jest.clearAllMocks();
        mockIsFocused = true;
    });

    it.each([
        // Undefined keeps the page loading
        {name: 'is undefined while the flagged expenses load', flaggedExpenses: undefined, expectedQueue: undefined},
        // An empty queue shows the done page
        {name: 'is empty when nothing is flagged', flaggedExpenses: [], expectedQueue: []},
        {name: 'holds the flagged expenses in order', flaggedExpenses: [expenseA, expenseB], expectedQueue: [expenseA, expenseB]},
    ])('$name', ({flaggedExpenses, expectedQueue}) => {
        // Given the flagged expenses the scan returns
        mockFlaggedExpenses = flaggedExpenses;

        // When the fixer opens
        const {result} = renderHook(() => useViolationFixerQueue(true));

        // Then the queue reflects them
        expect(result.current.queue).toEqual(expectedQueue);
    });

    it('keeps the queue it opened with and stops scanning once it holds expenses', () => {
        // Given the fixer opened on two flagged expenses
        mockFlaggedExpenses = [expenseA, expenseB];
        const {result, rerender} = renderHook(() => useViolationFixerQueue(true));

        // When the flagged expenses change, as saving or ignoring a card changes them
        mockFlaggedExpenses = [expenseC];
        rerender({});

        // Then the cards don't reorder under the user, and the scan no longer runs on every write
        expect(result.current.queue).toEqual([expenseA, expenseB]);
        expect(mockUseFlaggedExpenses).toHaveBeenLastCalledWith(false);
    });

    it.each([
        {name: 'without the beta', isEnabled: false, isFocused: true},
        {name: 'while another screen covers the fixer', isEnabled: true, isFocused: false},
    ])("doesn't scan $name", ({isEnabled, isFocused}) => {
        // Given a fixer the user can't use, or one under another screen
        mockIsFocused = isFocused;

        // When the fixer renders
        renderHook(() => useViolationFixerQueue(isEnabled));

        // Then the scan doesn't run on every write
        expect(mockUseFlaggedExpenses).toHaveBeenLastCalledWith(false);
    });
});
