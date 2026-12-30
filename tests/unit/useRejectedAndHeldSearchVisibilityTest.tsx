import {renderHook} from '@testing-library/react-native';

import useHasHeldExpense from '@hooks/useHasHeldExpense';
import useHasRejectedExpense from '@hooks/useHasRejectedExpense';
import {useAppLoadSkeletonVisibility} from '@hooks/useInFlightRequests';
import useRejectedAndHeldSearchVisibility from '@hooks/useRejectedAndHeldSearchVisibility';

jest.mock('@hooks/useHasHeldExpense');
jest.mock('@hooks/useHasRejectedExpense');
jest.mock('@hooks/useInFlightRequests', () => ({useAppLoadSkeletonVisibility: jest.fn()}));

const HIDDEN = {shouldShowRejectedSuggestion: false, shouldShowHeldSuggestion: false};
const SHOWN = {shouldShowRejectedSuggestion: true, shouldShowHeldSuggestion: true};

describe('useRejectedAndHeldSearchVisibility', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(false);
        jest.mocked(useHasHeldExpense).mockReturnValue(false);
        jest.mocked(useHasRejectedExpense).mockReturnValue(false);
    });

    it('hides both suggestions when no expense matches them', () => {
        // Given the user has no rejected or held expense
        // When the visibility hook mounts
        const {result} = renderHook(() => useRejectedAndHeldSearchVisibility());

        // Then neither suggestion is visible
        expect(result.current).toEqual(HIDDEN);
    });

    it.each([
        {kind: 'rejected', detection: useHasRejectedExpense},
        {kind: 'held', detection: useHasHeldExpense},
    ])('shows the $kind suggestion only while a matching expense exists', ({kind, detection}) => {
        // Given the user has a matching expense
        jest.mocked(detection).mockReturnValue(true);
        const {result, rerender} = renderHook(() => useRejectedAndHeldSearchVisibility());

        // Then only its suggestion is visible
        expect(result.current).toEqual({shouldShowRejectedSuggestion: kind === 'rejected', shouldShowHeldSuggestion: kind === 'held'});

        // When the expense is resolved, so nothing matches the search anymore
        jest.mocked(detection).mockReturnValue(false);
        rerender({});

        // Then the suggestion is hidden again, because an empty search has nothing to show
        expect(result.current).toEqual(HIDDEN);
    });

    it('waits for the initial load before checking for matching expenses', () => {
        // Given matching expenses while the initial app load is still in progress
        jest.mocked(useHasRejectedExpense).mockReturnValue(true);
        jest.mocked(useHasHeldExpense).mockReturnValue(true);
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(true);
        const {result, rerender} = renderHook(() => useRejectedAndHeldSearchVisibility());

        // Then the checks stay off, so they don't run on every write of the initial load
        expect(useHasRejectedExpense).toHaveBeenLastCalledWith(false);
        expect(useHasHeldExpense).toHaveBeenLastCalledWith(false);
        expect(result.current).toEqual(HIDDEN);

        // When the initial load completes
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(false);
        rerender({});

        // Then both suggestions show
        expect(useHasRejectedExpense).toHaveBeenLastCalledWith(true);
        expect(useHasHeldExpense).toHaveBeenLastCalledWith(true);
        expect(result.current).toEqual(SHOWN);
    });

    it('keeps the last result while the screen is unfocused', () => {
        // Given both suggestions show on a focused screen
        jest.mocked(useHasRejectedExpense).mockReturnValue(true);
        jest.mocked(useHasHeldExpense).mockReturnValue(true);
        const {result, rerender} = renderHook(({focused}) => useRejectedAndHeldSearchVisibility(focused), {initialProps: {focused: true}});
        expect(result.current).toEqual(SHOWN);

        // When the screen loses focus, which turns the checks off
        jest.mocked(useHasRejectedExpense).mockReturnValue(false);
        jest.mocked(useHasHeldExpense).mockReturnValue(false);
        rerender({focused: false});

        // Then the checks stop watching but the suggestions stay, because a stopped check returns false
        expect(useHasRejectedExpense).toHaveBeenLastCalledWith(false);
        expect(useHasHeldExpense).toHaveBeenLastCalledWith(false);
        expect(result.current).toEqual(SHOWN);
    });
});
