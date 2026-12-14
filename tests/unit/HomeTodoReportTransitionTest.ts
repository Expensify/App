import {
    homeTodoPanelOpacity,
    homeTodoPanelTranslateX,
    isHomeTodoPanelMoving,
    playHomeTodoReportExit,
    registerHomeTodoReportTransition,
    resetHomeTodoReportTransition,
    subscribeToHomeTodoPanelMoving,
} from '@libs/HomeTodoReportTransition';

const ROUTE_KEY = 'report-route';
const OTHER_ROUTE_KEY = 'other-report-route';

/** Registers a screen whose exit only finishes when the test calls the returned `finishExit` */
function registerScreen(routeKey: string) {
    let pendingExit: (() => void) | undefined;
    const unregister = registerHomeTodoReportTransition(routeKey, {
        playExit: (onFinished) => {
            pendingExit = onFinished;
        },
    });
    return {unregister, finishExit: () => pendingExit?.()};
}

describe('HomeTodoReportTransition', () => {
    afterEach(() => {
        resetHomeTodoReportTransition(ROUTE_KEY);
        resetHomeTodoReportTransition(OTHER_ROUTE_KEY);
    });

    it('does not run the exit callback once the screen has unmounted', () => {
        // Given the last report of a review playing its exit
        const screen = registerScreen(ROUTE_KEY);
        const onExited = jest.fn();
        playHomeTodoReportExit(ROUTE_KEY, onExited);

        // When the user dismisses the screen before the exit ends, which cancels the animation and still fires its callback
        screen.unregister();
        screen.finishExit();

        // Then the stale callback does not return Home, because that could close a screen opened afterwards
        expect(onExited).not.toHaveBeenCalled();
    });

    it('only lets the screen playing the exit put the panel back', () => {
        // Given the last report leaving, which has moved the panel out of view
        const screen = registerScreen(ROUTE_KEY);
        playHomeTodoReportExit(ROUTE_KEY, jest.fn());
        homeTodoPanelOpacity.set(0);
        homeTodoPanelTranslateX.set(-24);

        // When another report screen unmounts in the middle of it
        resetHomeTodoReportTransition(OTHER_ROUTE_KEY);

        // Then the panel stays where the exit put it, so the animation is not cut short
        expect(homeTodoPanelOpacity.get()).toBe(0);
        expect(homeTodoPanelTranslateX.get()).toBe(-24);

        // When the screen playing the exit unmounts
        resetHomeTodoReportTransition(ROUTE_KEY);

        // Then the panel is back in view, so it does not stay hidden for the next RHP screen
        expect(homeTodoPanelOpacity.get()).toBe(1);
        expect(homeTodoPanelTranslateX.get()).toBe(0);
        screen.unregister();
    });

    it('marks the panel as moving only while the last report leaves', () => {
        // Given an RHP frame listening for exits, so it applies the panel transform only during one
        const screen = registerScreen(ROUTE_KEY);
        const listener = jest.fn();
        const unsubscribe = subscribeToHomeTodoPanelMoving(listener);

        // When the last report starts leaving
        playHomeTodoReportExit(ROUTE_KEY, jest.fn());

        // Then the frame learns the panel is moving
        expect(isHomeTodoPanelMoving()).toBe(true);
        expect(listener).toHaveBeenCalledTimes(1);

        // When the screen unmounts once the RHP closes
        screen.unregister();
        resetHomeTodoReportTransition(ROUTE_KEY);

        // Then the frame drops the transform again, so `position: fixed` children of other RHP screens stay in place
        expect(isHomeTodoPanelMoving()).toBe(false);
        expect(listener).toHaveBeenCalledTimes(2);

        unsubscribe();
    });

    it('does not mark the panel as moving for a report hidden behind another screen', () => {
        // Given a report screen that is not focused
        const screen = registerScreen(ROUTE_KEY);

        // When the review ends on it
        playHomeTodoReportExit(ROUTE_KEY, jest.fn(), {isFocused: false});

        // Then the panel stays untouched, because the exit plays without an animation
        expect(isHomeTodoPanelMoving()).toBe(false);

        screen.unregister();
    });
});
