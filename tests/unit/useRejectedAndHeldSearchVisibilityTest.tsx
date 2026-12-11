import {act, renderHook} from '@testing-library/react-native';

import useHasHeldExpense from '@hooks/useHasHeldExpense';
import useHasRejectedExpense from '@hooks/useHasRejectedExpense';
import {useAppLoadSkeletonVisibility} from '@hooks/useInFlightRequests';
import useRejectedAndHeldSearchVisibility from '@hooks/useRejectedAndHeldSearchVisibility';

import {setHasSeenHeldSuggestedSearch} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@hooks/useHasHeldExpense');
jest.mock('@hooks/useHasRejectedExpense');
jest.mock('@hooks/useInFlightRequests', () => ({useAppLoadSkeletonVisibility: jest.fn()}));
jest.mock('@libs/actions/Search', () => {
    const actual = jest.requireActual<typeof SearchActions>('@libs/actions/Search');
    return {...actual, setHasSeenHeldSuggestedSearch: jest.fn(actual.setHasSeenHeldSuggestedSearch)};
});

const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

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

    it('waits for initial load before persisting visibility', async () => {
        // Given both expense types are present while the initial app load is still in progress
        jest.mocked(useHasRejectedExpense).mockReturnValue(true);
        jest.mocked(useHasHeldExpense).mockReturnValue(true);
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(true);
        const {rerender} = renderHook(() => useRejectedAndHeldSearchVisibility());
        await act(async () => {
            await waitForBatchedUpdates();
        });
        expect(writeSpy).not.toHaveBeenCalled();
        expect(useHasRejectedExpense).toHaveBeenLastCalledWith(false);
        expect(useHasHeldExpense).toHaveBeenLastCalledWith(false);

        // When initial loading completes, detection can persist both suggestions
        jest.mocked(useAppLoadSkeletonVisibility).mockReturnValue(false);
        rerender({});
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then each flag is persisted by this consumer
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

    it('does not persist Held visibility for a pending hold that rolls back', async () => {
        // Given the real detector sees the current user's first hold while its request is pending
        jest.mocked(useHasHeldExpense).mockImplementation(jest.requireActual<{default: typeof useHasHeldExpense}>('@hooks/useHasHeldExpense').default);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}123`, {...createRandomReport(1), reportID: '123', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 1});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}456`, {
            ...createRandomTransaction(1),
            transactionID: '456',
            reportID: '123',
            comment: {hold: '789'},
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        });

        // When the visibility hook mounts before server confirmation
        const {result} = renderHook(() => useRejectedAndHeldSearchVisibility());
        await act(async () => {
            await waitForBatchedUpdates();
        });
        expect(result.current.shouldShowHeldSuggestion).toBe(false);
        expect(setHasSeenHeldSuggestedSearch).not.toHaveBeenCalled();

        // Then a failed hold rolling back cannot leave the sticky suggestion enabled
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}456`, {pendingAction: null, comment: {hold: null}});
            await waitForBatchedUpdates();
        });
        expect(result.current.shouldShowHeldSuggestion).toBe(false);
        expect(setHasSeenHeldSuggestedSearch).not.toHaveBeenCalled();
    });
});
