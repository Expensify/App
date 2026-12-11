import {renderHook} from '@testing-library/react-native';

import {search} from '@libs/actions/Search';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {buildCannedSearchQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import usePrefetchSubmitSearchDestination from '@pages/iou/request/step/IOURequestStepConfirmation/usePrefetchSubmitSearchDestination';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockCancelTransition = jest.fn();
const mockCancelIdleTask = jest.fn();
let mockShouldRunTransitionCallback = true;
let mockShouldRunIdleCallback = true;

jest.mock('@libs/actions/Search', () => ({
    search: jest.fn(),
}));
jest.mock('@libs/Navigation/TransitionTracker', () => ({
    runAfterTransitions: jest.fn(({callback}: {callback: () => void}) => {
        if (mockShouldRunTransitionCallback) {
            callback();
        }
        return {cancel: mockCancelTransition};
    }),
}));
jest.mock('@libs/Scheduler', () => ({
    Scheduler: {
        scheduleWhenIdle: jest.fn((callback: () => void) => {
            if (mockShouldRunIdleCallback) {
                callback();
            }
            return {cancel: mockCancelIdleTask};
        }),
    },
}));

const expenseQueryJSON = buildSearchQueryJSON(buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE}));
const expenseHash = expenseQueryJSON?.hash ?? CONST.DEFAULT_NUMBER_ID;

describe('usePrefetchSubmitSearchDestination', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockShouldRunTransitionCallback = true;
        mockShouldRunIdleCallback = true;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('requests the destination results when they are not cached', async () => {
        // Given no cached results for the Expenses search a submit lands on
        // When the confirmation page asks to prefetch them
        renderHook(() => usePrefetchSubmitSearchDestination(CONST.IOU.TYPE.SUBMIT, true));
        await waitForBatchedUpdates();

        // Then the destination search is requested once, without a loading state and without touching the remembered filters
        expect(search).toHaveBeenCalledTimes(1);
        expect(search).toHaveBeenCalledWith(expect.objectContaining({searchKey: undefined, offset: 0, isLoading: false, shouldShowLoading: false}));
        expect(jest.mocked(search).mock.calls.at(0)?.at(0)?.queryJSON.hash).toBe(expenseHash);
    });

    it('does not request results that are already cached', async () => {
        // Given the destination results are already cached, so Search can show them right after the submit
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseHash}`, {data: {}});
        await waitForBatchedUpdates();

        // When the confirmation page asks to prefetch them
        renderHook(() => usePrefetchSubmitSearchDestination(CONST.IOU.TYPE.SUBMIT, true));
        await waitForBatchedUpdates();

        // Then no extra request is sent
        expect(search).not.toHaveBeenCalled();
    });

    it('does not request anything when prefetching is turned off', async () => {
        // Given no cached results
        // When the caller turns prefetching off because the submit does not land on Search
        renderHook(() => usePrefetchSubmitSearchDestination(CONST.IOU.TYPE.SUBMIT, false));
        await waitForBatchedUpdates();

        // Then no request is sent for a page the user will not see
        expect(search).not.toHaveBeenCalled();
    });

    it('keeps one pending prefetch across re-renders of the confirmation page', async () => {
        // Given a prefetch still waiting for the transition to finish
        mockShouldRunTransitionCallback = false;
        const {rerender} = renderHook(() => usePrefetchSubmitSearchDestination(CONST.IOU.TYPE.SUBMIT, true));
        await waitForBatchedUpdates();

        // When the form re-renders with the same inputs, e.g. while the user types
        rerender({});
        await waitForBatchedUpdates();

        // Then the waiting prefetch is not cancelled and scheduled again, so typing cannot keep pushing it back
        expect(TransitionTracker.runAfterTransitions).toHaveBeenCalledTimes(1);
        expect(mockCancelTransition).not.toHaveBeenCalled();
    });

    it('drops the idle prefetch when the cached results show up before it runs', async () => {
        // Given the transition finished and the prefetch waits for idle time
        mockShouldRunIdleCallback = false;
        renderHook(() => usePrefetchSubmitSearchDestination(CONST.IOU.TYPE.SUBMIT, true));
        await waitForBatchedUpdates();

        // When the snapshot read finds the destination results first
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseHash}`, {data: {}});
        await waitForBatchedUpdates();

        // Then the idle task is cancelled, so no request goes out for results that are already there
        expect(mockCancelIdleTask).toHaveBeenCalled();
        expect(search).not.toHaveBeenCalled();
    });

    it('cancels the pending prefetch when the confirmation page closes', async () => {
        // Given a prefetch still waiting for the transition to finish
        mockShouldRunTransitionCallback = false;
        const {unmount} = renderHook(() => usePrefetchSubmitSearchDestination(CONST.IOU.TYPE.SUBMIT, true));
        await waitForBatchedUpdates();

        // When the page unmounts before it runs
        unmount();

        // Then the waiting work is cancelled and no request goes out
        expect(mockCancelTransition).toHaveBeenCalled();
        expect(search).not.toHaveBeenCalled();
    });
});
