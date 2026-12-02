import {easing} from '@components/Modal/ReanimatedModal/utils';

import CONST from '@src/CONST';

import {makeMutable, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

/**
 * Plays the light swap when the prev/next arrows of a Home to-do review page to another report. The RHP and the report
 * header with the arrows stay in place, and only the report content below the header fades and shifts a little in the
 * direction of the arrow, so the user can tell the report changed even when it shows without a loading state.
 */

const {CONTENT_OFFSET, CONTENT_EXIT_DURATION, CONTENT_ENTER_DURATION, ENTER_FALLBACK_DELAY} = CONST.HOME_TODO_REVIEW_ANIMATION;

/** Opacity of the report content, lowered only while the arrows swap reports */
const homeTodoContentOpacity = makeMutable(1);

/** Horizontal offset of the report content, moved only while the arrows swap reports */
const homeTodoContentTranslateX = makeMutable(0);

/** 1 when the user pressed next, -1 when they pressed previous, undefined when no swap is playing */
let activeDirection: 1 | -1 | undefined;
let isEnterPending = false;
let enterFallbackTimeout: ReturnType<typeof setTimeout> | undefined;

const contentMovingListeners = new Set<() => void>();

/** Whether a swap is moving the content, so the report view applies the content values only then */
function isHomeTodoContentMoving() {
    return activeDirection !== undefined;
}

function subscribeToHomeTodoContentMoving(listener: () => void) {
    contentMovingListeners.add(listener);
    return () => {
        contentMovingListeners.delete(listener);
    };
}

function setActiveDirection(direction: 1 | -1 | undefined) {
    const wasMoving = isHomeTodoContentMoving();
    activeDirection = direction;
    if (wasMoving === isHomeTodoContentMoving()) {
        return;
    }
    for (const listener of contentMovingListeners) {
        listener();
    }
}

function finishContentSwap() {
    if (isEnterPending) {
        return;
    }
    setActiveDirection(undefined);
}

/** Moves the next report in, once the report view renders it */
function playHomeTodoContentEnter() {
    if (!isEnterPending) {
        return;
    }
    isEnterPending = false;
    clearTimeout(enterFallbackTimeout);
    homeTodoContentTranslateX.set(withTiming(0, {duration: CONTENT_ENTER_DURATION, easing}));
    homeTodoContentOpacity.set(
        withTiming(1, {duration: CONTENT_ENTER_DURATION, easing}, (finished) => {
            // A next arrow press cancels this one, and it now owns the content.
            if (!finished) {
                return;
            }
            scheduleOnRN(finishContentSwap);
        }),
    );
}

/** Fades the current report content out toward `direction`, shows the next report, then lets it move in */
function playHomeTodoContentSwap(direction: 1 | -1, showNextReport: () => void, isReduceMotionEnabled: boolean) {
    const offset = isReduceMotionEnabled ? 0 : CONTENT_OFFSET;
    isEnterPending = false;
    clearTimeout(enterFallbackTimeout);
    setActiveDirection(direction);
    homeTodoContentTranslateX.set(withTiming(-direction * offset, {duration: CONTENT_EXIT_DURATION, easing}));
    homeTodoContentOpacity.set(
        withTiming(0, {duration: CONTENT_EXIT_DURATION, easing}, () =>
            scheduleOnRN(() => {
                homeTodoContentTranslateX.set(direction * offset);
                isEnterPending = true;
                // Shows the content again even if the report view never renders a new report, so it cannot stay hidden.
                enterFallbackTimeout = setTimeout(playHomeTodoContentEnter, ENTER_FALLBACK_DELAY);
                showNextReport();
            }),
        ),
    );
}

export {playHomeTodoContentSwap, playHomeTodoContentEnter, isHomeTodoContentMoving, subscribeToHomeTodoContentMoving, homeTodoContentOpacity, homeTodoContentTranslateX};
