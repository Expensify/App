import {act, renderHook} from '@testing-library/react-native';

import usePreMountDestination from '@hooks/usePreMountDestination';

import getPlatform from '@libs/getPlatform';
import {markFullscreenPreInsertedUnderRHP} from '@libs/Navigation/helpers/preMountBuffer';
import {submitWithDismissFirst} from '@libs/Navigation/helpers/submitWithDismissFirst';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {TransitionHandle} from '@libs/Navigation/TransitionTracker';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';

const REPORT_ID = '123';

// Longer than the few frames the revealed screen gets to paint, far shorter than MAX_TRANSITION_START_WAIT_MS
const PAINT_MS = 100;
const HOOK_OPEN_TRANSITION_WAIT_MS = 500;

jest.mock('@libs/getPlatform', () => jest.fn(() => 'web'));
jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        isReady: jest.fn(() => true),
        getRootState: jest.fn(),
        dispatch: jest.fn(),
        current: {dispatch: jest.fn()},
    },
}));
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => () => false);

// Covered by its own test. Its low priority task does not run under fake timers.
jest.mock('@libs/Navigation/helpers/runAfterClosingScreenUnmount', () => (callback: () => void) => setTimeout(callback, 32));
jest.mock('@libs/Scheduler', () => ({
    Scheduler: {
        scheduleWhenIdle: (callback: () => void) => {
            callback();
            return {cancel: () => {}};
        },
    },
}));
jest.mock('@libs/telemetry/submitFollowUpAction', () => ({
    startTracking: jest.fn(),
    setFastPath: jest.fn(),
    setPendingSubmitFollowUpAction: jest.fn(),
}));

/** Both ways to submit an expense over a pre-inserted route. TransitionTracker and Navigation.dismissModal are the real ones. */
const submitFlows = [
    {
        name: 'usePreMountDestination',
        submit: async (write: () => void) => {
            jest.spyOn(Navigation, 'preInsertFullscreenUnderRHP').mockImplementation(() => markFullscreenPreInsertedUnderRHP(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR));
            const {result} = renderHook(() => usePreMountDestination(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID)));
            await act(async () => {
                await jest.advanceTimersByTimeAsync(HOOK_OPEN_TRANSITION_WAIT_MS);
            });
            act(() => {
                result.current.reveal(write);
            });
        },
    },
    {
        name: 'submitWithDismissFirst',
        submit: (write: () => void) => {
            markFullscreenPreInsertedUnderRHP(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR);
            submitWithDismissFirst({
                executeWrite: write,
                destinationReportID: REPORT_ID,
                telemetryContext: {
                    scenario: CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.REQUEST_MONEY_MANUAL,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    requestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                    isFromGlobalCreate: true,
                    hasReceipt: false,
                },
            });
            return Promise.resolve();
        },
    },
];

describe.each(submitFlows)('dismissing the RHP over a pre-inserted route with $name', ({submit}) => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
    });

    afterEach(() => {
        // Ends every transition a test left open, since the tracker is shared by all tests in this file
        jest.runAllTimers();
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it('writes once the revealed screen is painted when no slide starts', async () => {
        // Given the web stack, which fires no transition events because the pre-insert turned the RHP slide off
        const write = jest.fn();

        // When the expense is submitted
        await submit(write);

        // Then the write lets the screen paint first, but does not wait out the limit for a slide that never starts
        expect(write).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(PAINT_MS);
        expect(write).toHaveBeenCalledTimes(1);

        // And it does not run again when that limit passes
        await jest.advanceTimersByTimeAsync(CONST.MAX_TRANSITION_START_WAIT_MS);
        expect(write).toHaveBeenCalledTimes(1);
    });

    it('releases a write barrier that was armed before the dismiss', async () => {
        // Given a barrier armed before the submit, as SubmitExpenseOrchestrator does
        const releaseBarrier = jest.fn();
        TransitionTracker.runAfterTransitions({callback: releaseBarrier, waitForUpcomingTransition: true});

        // When the expense is submitted and the revealed screen is painted
        await submit(jest.fn());
        expect(releaseBarrier).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(PAINT_MS);

        // Then the barrier opens together with the write
        expect(releaseBarrier).toHaveBeenCalledTimes(1);
    });

    it('waits for the end of a slide that does start', async () => {
        // Given an RHP that still slides out
        const slides: TransitionHandle[] = [];
        jest.spyOn(navigationRef, 'dispatch').mockImplementationOnce(() => {
            slides.push(TransitionTracker.startTransition('navigation'));
        });
        const write = jest.fn();

        // When the expense is submitted and the slide is longer than the time the screen gets to paint
        await submit(write);
        await jest.advanceTimersByTimeAsync(PAINT_MS * 3);

        // Then the write waits until the slide ends
        expect(write).not.toHaveBeenCalled();
        for (const slide of slides) {
            TransitionTracker.endTransition(slide);
        }
        expect(write).toHaveBeenCalledTimes(1);
    });

    it('still writes in a hidden tab, which gets no animation frames', async () => {
        // Given a tab in the background
        jest.spyOn(global, 'requestAnimationFrame').mockImplementation(() => 0);
        const write = jest.fn();

        // When the expense is submitted
        await submit(write);
        await jest.advanceTimersByTimeAsync(CONST.MAX_TRANSITION_DURATION_MS);

        // Then the write is not held back until the user returns to the tab
        expect(write).toHaveBeenCalledTimes(1);
    });

    it('waits for the transition that native reports itself', async () => {
        // Given a native stack, which fires transition events without a slide too
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
        const write = jest.fn();

        // When the expense is submitted and the native events come late
        await submit(write);
        await jest.advanceTimersByTimeAsync(PAINT_MS * 2);
        expect(write).not.toHaveBeenCalled();
        const nativeTransition = TransitionTracker.startTransition('navigation');
        await jest.advanceTimersByTimeAsync(PAINT_MS);
        expect(write).not.toHaveBeenCalled();
        TransitionTracker.endTransition(nativeTransition);

        // Then the write runs when they end
        expect(write).toHaveBeenCalledTimes(1);
    });
});
