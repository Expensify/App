import {
    clear,
    endModal,
    getTimeline,
    pauseRecording,
    pruneBefore,
    recordNavigationStart,
    recordPress,
    recordScreen,
    recordScroll,
    recordTyping,
    setRecording,
    startModal,
} from '@libs/telemetry/frameDrops/frameDropTimeline';

import CONST from '@src/CONST';

let now = 0;

beforeEach(() => {
    now = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    clear();
});

afterEach(() => {
    setRecording(false);
    clear();
    jest.restoreAllMocks();
});

describe('frameDropTimeline', () => {
    it('restores the screen that was opened while recording was paused', () => {
        // Given a navigation that happened while the app was inactive, e.g. behind a permission prompt
        setRecording(false);
        recordScreen('Home');

        // When recording resumes
        now = 500;
        setRecording(true);

        // Then frames after resuming are attributed to that screen instead of to no screen at all
        expect(getTimeline().screens).toEqual([{time: 500, screen: 'Home'}]);
    });

    it('keeps the scroll going until the last scrolling list stops', () => {
        // Given two lists that scroll at the same time
        setRecording(true);
        recordScroll(true);
        now = 100;
        recordScroll(true);

        // When the first one stops
        now = 200;
        recordScroll(false);

        // Then the scroll is still open, and it ends only when the second one stops too
        expect(getTimeline().interactions.at(0)?.end).toBeUndefined();
        now = 300;
        recordScroll(false);
        expect(getTimeline().interactions.at(0)?.end).toBe(300);
    });

    it('gives the new screen the frames from the navigation action on, including its mount and enter animation', () => {
        // Given a recorded screen, and a navigation action dispatched at 1000ms
        setRecording(true);
        recordScreen('Home');
        now = 1_000;
        recordNavigationStart();

        // When the navigation state updates after the new screen mounted
        now = 1_400;
        recordScreen('Report');

        // Then the screen change is backdated to the navigation action
        expect(getTimeline().screens.at(-1)).toEqual({time: 1_000, screen: 'Report'});
    });

    it('does not backdate a screen change to a navigation action that is too old', () => {
        // Given a navigation action long before the next screen change, e.g. one that didn't change the screen
        setRecording(true);
        recordScreen('Home');
        now = 1_000;
        recordNavigationStart();

        // When a screen change is recorded much later
        now = 10_000;
        recordScreen('Report');

        // Then it is recorded at the time it happened
        expect(getTimeline().screens.at(-1)).toEqual({time: 10_000, screen: 'Report'});
    });

    it('records a modal while it is shown', () => {
        // Given recording is on
        setRecording(true);

        // When a popover is shown and hidden
        now = 100;
        const modalID = startModal('popover');
        now = 400;
        endModal(modalID);

        // Then its interval is on the timeline
        expect(getTimeline().modals).toEqual([{id: modalID, name: 'popover', start: 100, end: 400}]);
    });

    it('does not record presses while recording is paused', () => {
        // Given paused recording
        setRecording(false);

        // When the user presses something
        recordPress('FAB');

        // Then there is nothing to attribute frames to later
        expect(getTimeline().interactions).toEqual([]);
    });

    it('counts quick text changes as one typing interaction and starts a new one after a pause', () => {
        // Given the user typing two characters quickly
        setRecording(true);
        recordTyping();
        now = 300;
        recordTyping();

        // When they stop for longer than the typing window and type again
        now = 300 + CONST.TELEMETRY.FRAME_DROPS.TYPING_WINDOW_MS + 500;
        recordTyping();

        // Then the first two changes are one interaction that ends a window after the last of them, and the next one starts a new interaction
        const {TYPING_WINDOW_MS, INTERACTION_TYPING} = CONST.TELEMETRY.FRAME_DROPS;
        expect(getTimeline().interactions).toMatchObject([
            {label: INTERACTION_TYPING, start: 0, end: 300 + TYPING_WINDOW_MS},
            {label: INTERACTION_TYPING, start: now, end: now + TYPING_WINDOW_MS},
        ]);
    });

    it('starts new typing after a press in the middle of typing, so frame drops from the next keystrokes are not attributed to the press', () => {
        // Given the user typing and then pressing something, e.g. a mention suggestion
        setRecording(true);
        recordTyping();
        now = 200;
        recordPress(undefined);

        // When they keep typing within the typing window
        now = 400;
        recordTyping();

        // Then the new keystrokes start a new typing interaction that started after the press
        const {TYPING_WINDOW_MS, INTERACTION_TYPING, INTERACTION_UNLABELED_PRESS, PRESS_WINDOW_MS} = CONST.TELEMETRY.FRAME_DROPS;
        expect(getTimeline().interactions).toMatchObject([
            {label: INTERACTION_TYPING, start: 0, end: TYPING_WINDOW_MS},
            {label: INTERACTION_UNLABELED_PRESS, start: 200, end: 200 + PRESS_WINDOW_MS},
            {label: INTERACTION_TYPING, start: 400, end: 400 + TYPING_WINDOW_MS},
        ]);
    });

    it('ends typing when recording pauses, so the last flush counts it and typing after resuming is a new interaction', () => {
        // Given the user typing right before the app leaves the foreground
        setRecording(true);
        recordTyping();
        now = 300;
        pauseRecording();

        // When they come back and type again within the typing window
        now = 500;
        setRecording(true);
        recordTyping();

        // Then the first typing ended at the pause, and the new keystrokes start a new interaction
        const {TYPING_WINDOW_MS, INTERACTION_TYPING} = CONST.TELEMETRY.FRAME_DROPS;
        expect(getTimeline().interactions).toMatchObject([
            {label: INTERACTION_TYPING, start: 0, end: 300},
            {label: INTERACTION_TYPING, start: 500, end: 500 + TYPING_WINDOW_MS},
        ]);
    });

    it('does not extend typing that was cleared from the timeline', () => {
        // Given typing that is still within its window when the timeline is cleared
        setRecording(true);
        recordTyping();
        clear();

        // When the user types again
        now = 100;
        recordTyping();

        // Then a new interaction is recorded instead of extending one that is no longer on the timeline
        expect(getTimeline().interactions).toMatchObject([{label: CONST.TELEMETRY.FRAME_DROPS.INTERACTION_TYPING, start: 100, end: 100 + CONST.TELEMETRY.FRAME_DROPS.TYPING_WINDOW_MS}]);
    });

    it('keeps a modal on the timeline for as long as it stays open', () => {
        // Given a modal that is still open
        setRecording(true);
        const modalID = startModal('centered');

        // When the timeline is pruned long after the modal opened
        now = 2 * CONST.TELEMETRY.FRAME_DROPS.MAX_OPEN_INTERVAL_MS;
        pruneBefore(now);

        // Then the modal is still there, so it keeps owning its frames
        expect(getTimeline().modals).toEqual([{id: modalID, name: 'centered', start: 0}]);
    });

    it('drops a scroll whose end event never arrived once it is too old', () => {
        // Given a scroll whose end event never arrived
        setRecording(true);
        recordScroll(true);

        // When the timeline is pruned long after the scroll started
        now = 2 * CONST.TELEMETRY.FRAME_DROPS.MAX_OPEN_INTERVAL_MS;
        pruneBefore(now);

        // Then the scroll is gone, so it can't own frames forever
        expect(getTimeline().interactions).toEqual([]);
    });
});
