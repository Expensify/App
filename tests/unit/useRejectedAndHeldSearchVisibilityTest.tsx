import {act, render, renderHook} from '@testing-library/react-native';

import useHasHeldExpense from '@hooks/useHasHeldExpense';
import useHasRejectedExpense from '@hooks/useHasRejectedExpense';
import {useAppLoadSkeletonVisibility} from '@hooks/useInFlightRequests';
import useRejectedAndHeldSearchVisibility from '@hooks/useRejectedAndHeldSearchVisibility';

import {setHasSeenHeldSuggestedSearch, setHasSeenRejectedSuggestedSearch} from '@libs/actions/Search';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@hooks/useHasHeldExpense');
jest.mock('@hooks/useHasRejectedExpense');
jest.mock('@hooks/useInFlightRequests', () => ({useAppLoadSkeletonVisibility: jest.fn()}));

const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

function VisibilityConsumer() {
    useRejectedAndHeldSearchVisibility();
    return null;
}

describe('useRejectedAndHeldSearchVisibility', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(false);
        jest.mocked(useHasHeldExpense).mockReturnValue(false);
        jest.mocked(useHasRejectedExpense).mockReturnValue(false);
        await Onyx.clear();
        await Onyx.multiSet({[ONYXKEYS.NVP_HAS_SEEN_REJECTED_SUGGESTED_SEARCH]: false, [ONYXKEYS.NVP_HAS_SEEN_HELD_SUGGESTED_SEARCH]: false});
        await waitForBatchedUpdates();
    });

    it('hides both suggestions before the first relevant expense', async () => {
        // Given neither an expense nor a previously synced visibility flag
        // When the visibility hook mounts
        const {result} = renderHook(() => useRejectedAndHeldSearchVisibility());
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then neither suggestion is visible or persisted
        expect(result.current).toEqual({shouldShowRejectedSuggestion: false, shouldShowHeldSuggestion: false});
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it.each([
        {kind: 'rejected', key: ONYXKEYS.NVP_HAS_SEEN_REJECTED_SUGGESTED_SEARCH, detection: useHasRejectedExpense},
        {kind: 'held', key: ONYXKEYS.NVP_HAS_SEEN_HELD_SUGGESTED_SEARCH, detection: useHasHeldExpense},
    ])('persists $kind visibility and retains it after resolution and remount', async ({key, detection, kind}) => {
        // Given the first relevant expense is detected
        jest.mocked(detection).mockReturnValue(true);
        const {result, rerender, unmount} = renderHook(() => useRejectedAndHeldSearchVisibility());
        await act(async () => {
            await waitForBatchedUpdates();
        });
        expect(writeSpy).toHaveBeenCalledTimes(1);
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, {name: key, value: true}, expect.anything());

        // When the persisted flag arrives and the expense is resolved
        await act(async () => {
            await Onyx.set(key, true);
            jest.mocked(detection).mockReturnValue(false);
            await waitForBatchedUpdates();
        });
        rerender({});
        const expected = {shouldShowRejectedSuggestion: kind === 'rejected', shouldShowHeldSuggestion: kind === 'held'};

        // Then visibility survives both resolution and a fresh mount without another write
        expect(result.current).toEqual(expected);
        unmount();
        const remounted = renderHook(() => useRejectedAndHeldSearchVisibility());
        await act(async () => {
            await waitForBatchedUpdates();
        });
        expect(remounted.result.current).toEqual(expected);
        expect(writeSpy).toHaveBeenCalledTimes(1);
    });

    it('waits for initial load and sends only one write per flag across two mounted copies', async () => {
        // Given two consumers see both expense types while the initial app load is still in progress
        jest.mocked(useHasRejectedExpense).mockReturnValue(true);
        jest.mocked(useHasHeldExpense).mockReturnValue(true);
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(true);
        const consumers = () => (
            <>
                <VisibilityConsumer />
                <VisibilityConsumer />
            </>
        );
        const {rerender} = render(consumers());
        await act(async () => {
            await waitForBatchedUpdates();
        });
        expect(writeSpy).not.toHaveBeenCalled();
        expect(useHasRejectedExpense).toHaveBeenLastCalledWith(false);
        expect(useHasHeldExpense).toHaveBeenLastCalledWith(false);

        // When initial loading completes, both mounted consumers can detect the same expenses
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(false);
        rerender(consumers());
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then the real Search actions reserve each flag before either optimistic merge can arrive
        expect(writeSpy).toHaveBeenCalledTimes(2);
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, {name: ONYXKEYS.NVP_HAS_SEEN_REJECTED_SUGGESTED_SEARCH, value: true}, expect.anything());
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, {name: ONYXKEYS.NVP_HAS_SEEN_HELD_SUGGESTED_SEARCH, value: true}, expect.anything());
    });

    it('skips detection and writes while unfocused or when the flags are already persisted', async () => {
        // Given expense detection would otherwise trigger persistence
        jest.mocked(useHasRejectedExpense).mockReturnValue(true);
        jest.mocked(useHasHeldExpense).mockReturnValue(true);
        const {rerender} = renderHook(({focused}) => useRejectedAndHeldSearchVisibility(focused), {initialProps: {focused: false}});
        await act(async () => {
            await waitForBatchedUpdates();
        });
        expect(writeSpy).not.toHaveBeenCalled();
        expect(useHasRejectedExpense).toHaveBeenLastCalledWith(false);
        expect(useHasHeldExpense).toHaveBeenLastCalledWith(false);

        // When persisted flags arrive before the screen is focused
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_HAS_SEEN_REJECTED_SUGGESTED_SEARCH, true);
            await Onyx.set(ONYXKEYS.NVP_HAS_SEEN_HELD_SUGGESTED_SEARCH, true);
            await waitForBatchedUpdates();
        });
        rerender({focused: true});

        // Then neither detector is enabled, and no redundant persistence write is sent
        expect(useHasRejectedExpense).toHaveBeenLastCalledWith(false);
        expect(useHasHeldExpense).toHaveBeenLastCalledWith(false);
        expect(writeSpy).not.toHaveBeenCalled();
    });

    it.each([
        {key: ONYXKEYS.NVP_HAS_SEEN_REJECTED_SUGGESTED_SEARCH, persist: setHasSeenRejectedSuggestedSearch},
        {key: ONYXKEYS.NVP_HAS_SEEN_HELD_SUGGESTED_SEARCH, persist: setHasSeenHeldSuggestedSearch},
    ])('releases the shared reservation for $key after rollback and account clearing', async ({key, persist}) => {
        // Given an optimistic flag is stored after two concurrent detections
        persist();
        persist();
        expect(writeSpy).toHaveBeenCalledTimes(1);
        await Onyx.set(key, true);
        await waitForBatchedUpdates();

        // When the failed request rolls its optimistic flag back
        await Onyx.set(key, false);
        await waitForBatchedUpdates();
        persist();
        persist();

        // Then a legitimate retry is allowed, but duplicate detections are still suppressed
        expect(writeSpy).toHaveBeenCalledTimes(2);
        await Onyx.set(key, true);
        await Onyx.clear();
        await waitForBatchedUpdates();

        // When account data is cleared, a new account can independently unlock the suggestion
        persist();
        persist();
        expect(writeSpy).toHaveBeenCalledTimes(3);
    });
});
