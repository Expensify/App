import {homeTodoContentOpacity, isHomeTodoContentMoving, playHomeTodoContentEnter, playHomeTodoContentSwap, resetHomeTodoContentSwap} from '@libs/HomeTodoReportContentSwap';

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
        playHomeTodoContentSwap(ROUTE_KEY, 1, firstShowNextReport, false);
        playHomeTodoContentSwap(ROUTE_KEY, 1, secondShowNextReport, false);

        // When the cancelled exit reports it did not finish and the second exit ends
        mockTimingCallbacks.at(0)?.(false);
        mockTimingCallbacks.at(1)?.(true);

        // Then only the press that owns the content navigates, so the report is not swapped twice
        expect(firstShowNextReport).not.toHaveBeenCalled();
        expect(secondShowNextReport).toHaveBeenCalledTimes(1);
    });

    it('keeps the latest arrow press when the enter of the previous one finishes after it starts', () => {
        // Given an arrow press whose next report is moving in
        playHomeTodoContentSwap(ROUTE_KEY, 1, jest.fn(), false);
        mockTimingCallbacks.at(0)?.(true);
        playHomeTodoContentEnter();
        const staleEnterCallback = mockTimingCallbacks.at(1);

        // When another arrow press starts before the queued completion of that enter runs
        const latestShowNextReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, 1, latestShowNextReport, false);
        staleEnterCallback?.(true);
        mockTimingCallbacks.at(2)?.(true);

        // Then the stale completion does not take ownership away, so the latest press still opens its report
        expect(isHomeTodoContentMoving()).toBe(true);
        expect(latestShowNextReport).toHaveBeenCalledTimes(1);
    });

    it('does not open the next report once the screen went away during the exit', () => {
        // Given an arrow press playing its exit
        const showNextReport = jest.fn();
        playHomeTodoContentSwap(ROUTE_KEY, 1, showNextReport, false);

        // When the screen unmounts before the exit ends
        resetHomeTodoContentSwap(ROUTE_KEY);
        mockTimingCallbacks.at(0)?.(true);

        // Then nothing navigates, because another screen may be on top by now, and the content is visible for the next screen
        expect(showNextReport).not.toHaveBeenCalled();
        expect(isHomeTodoContentMoving()).toBe(false);
        expect(homeTodoContentOpacity.get()).toBe(1);
    });
});
