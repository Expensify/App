import {getHomeTodoContentRouteKey, homeTodoContentOpacity, playHomeTodoContentEnter, playHomeTodoContentSwap, resetHomeTodoContentSwap} from '@libs/HomeTodoReportContentSwap';

type TimingCallback = (finished: boolean) => void;

const mockTimingCallbacks: TimingCallback[] = [];

jest.mock('react-native-reanimated', () => ({
    makeMutable: (initial: number) => {
        let value = initial;
        return {
            get: () => value,
            set: (next: number) => {
                value = next;
            },
        };
    },
    withTiming: (toValue: number, _config: unknown, callback?: TimingCallback) => {
        if (callback) {
            mockTimingCallbacks.push(callback);
        }
        return toValue;
    },
}));

jest.mock('@components/Modal/ReanimatedModal/utils', () => ({easing: undefined}));

jest.mock('react-native-worklets', () => ({
    scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));

const ROUTE_KEY = 'report-route';
const CURRENT_REPORT_ID = '1';
const NEXT_REPORT_ID = '2';
const OTHER_REPORT_ID = '3';

describe('HomeTodoReportContentSwap', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockTimingCallbacks.length = 0;
    });

    afterEach(() => {
        resetHomeTodoContentSwap(ROUTE_KEY);
        jest.useRealTimers();
    });

    it('opens the next report once when a second arrow press cancels the first exit', () => {
        // Given two quick arrow presses, so the second one cancels the exit of the first
        const firstShowNextReport = jest.fn();
        const secondShowNextReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, firstShowNextReport, false);
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, secondShowNextReport, false);

        // When the cancelled exit reports it did not finish and the second exit ends
        mockTimingCallbacks.at(0)?.(false);
        mockTimingCallbacks.at(1)?.(true);

        // Then only the press that owns the content navigates, so the report is not swapped twice
        expect(firstShowNextReport).not.toHaveBeenCalled();
        expect(secondShowNextReport).toHaveBeenCalledTimes(1);
    });

    it('keeps the latest arrow press when the enter of the previous one finishes after it starts', () => {
        // Given an arrow press whose next report is moving in
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, jest.fn(), false);
        mockTimingCallbacks.at(0)?.(true);
        playHomeTodoContentEnter();
        const staleEnterCallback = mockTimingCallbacks.at(1);

        // When another arrow press starts before the queued completion of that enter runs
        const latestShowNextReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, latestShowNextReport, false);
        staleEnterCallback?.(true);
        mockTimingCallbacks.at(2)?.(true);

        // Then the stale completion does not take ownership away, so the latest press still opens its report
        expect(getHomeTodoContentRouteKey()).toBe(ROUTE_KEY);
        expect(latestShowNextReport).toHaveBeenCalledTimes(1);
    });

    it('does not open the next report once the screen went away during the exit', () => {
        // Given an arrow press playing its exit
        const showNextReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, showNextReport, false);

        // When the screen unmounts before the exit ends
        resetHomeTodoContentSwap(ROUTE_KEY);
        mockTimingCallbacks.at(0)?.(true);

        // Then nothing navigates, because another screen may be on top by now, and the content is visible for the next screen
        expect(showNextReport).not.toHaveBeenCalled();
        expect(getHomeTodoContentRouteKey()).toBeUndefined();
        expect(homeTodoContentOpacity.get()).toBe(1);
    });

    it('moves the next report in only on the screen that started the swap', () => {
        // Given an arrow press on one report screen whose exit ended, so its next report waits to move in
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, jest.fn(), false);
        mockTimingCallbacks.at(0)?.(true);

        // When another report screen, such as one under the RHP, renders a new report first
        playHomeTodoContentEnter('other-route', NEXT_REPORT_ID);

        // Then the content stays hidden for the swapping screen, because its next report has not rendered yet
        expect(homeTodoContentOpacity.get()).toBe(0);

        // When the swapping screen renders its next report
        playHomeTodoContentEnter(ROUTE_KEY, NEXT_REPORT_ID);

        // Then its content moves in, and only that screen applies the content values
        expect(homeTodoContentOpacity.get()).toBe(1);
        expect(getHomeTodoContentRouteKey()).toBe(ROUTE_KEY);
    });

    it('does not move the previous report in when it finishes loading before the next one renders', () => {
        // Given an arrow press whose exit ended, so the screen is about to render the next report
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, jest.fn(), false);
        mockTimingCallbacks.at(0)?.(true);

        // When the report that is still shown becomes ready before the navigation commits
        playHomeTodoContentEnter(ROUTE_KEY, CURRENT_REPORT_ID);

        // Then the content stays hidden, so the next report still moves in instead of popping in without the animation
        expect(homeTodoContentOpacity.get()).toBe(0);

        // When the next report renders
        playHomeTodoContentEnter(ROUTE_KEY, NEXT_REPORT_ID);

        // Then it moves in
        expect(homeTodoContentOpacity.get()).toBe(1);
    });

    it('ignores an arrow press to the report the screen is already opening', () => {
        // Given an arrow press whose exit ended, before the screen rendered the next report
        const firstShowNextReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, firstShowNextReport, false);
        mockTimingCallbacks.at(0)?.(true);

        // When a second press, still computed from the old report, targets the same next report
        const secondShowNextReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, secondShowNextReport, false);

        // Then it starts no new exit, so the pending enter is kept and no second navigation that changes nothing is made
        expect(mockTimingCallbacks).toHaveLength(1);
        expect(secondShowNextReport).not.toHaveBeenCalled();

        // When the next report renders
        playHomeTodoContentEnter(ROUTE_KEY, NEXT_REPORT_ID);

        // Then it moves in right away instead of waiting for the fallback
        expect(homeTodoContentOpacity.get()).toBe(1);
        expect(firstShowNextReport).toHaveBeenCalledTimes(1);
    });

    it('still swaps when a press during a pending enter targets another report', () => {
        // Given an arrow press whose next report has not rendered yet
        playHomeTodoContentSwap(ROUTE_KEY, 1, NEXT_REPORT_ID, jest.fn(), false);
        mockTimingCallbacks.at(0)?.(true);

        // When the user presses toward a different report
        const showOtherReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, -1, OTHER_REPORT_ID, showOtherReport, false);
        mockTimingCallbacks.at(1)?.(true);

        // Then the new press opens its report, so only presses that change nothing are ignored
        expect(showOtherReport).toHaveBeenCalledTimes(1);
    });
});
