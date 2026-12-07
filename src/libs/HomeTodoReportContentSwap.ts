import {easing} from '@components/Modal/ReanimatedModal/utils';

import CONST from '@src/CONST';

import {makeMutable, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

/**
 * Plays the light swap when the prev/next arrows of a Home to-do review page to another report. The RHP panel stays in
 * place, and everything inside it fades and shifts a little in the direction of the arrow, so the user can tell the
 * report changed even when it shows without a loading state.
 */

const {CONTENT_OFFSET, CONTENT_EXIT_DURATION, CONTENT_ENTER_DURATION, ENTER_FALLBACK_DELAY} = CONST.HOME_TODO_REVIEW_ANIMATION;

/** Opacity of the report content, lowered only while the arrows swap reports */
const homeTodoContentOpacity = makeMutable(1);

/** Horizontal offset of the report content, moved only while the arrows swap reports */
const homeTodoContentTranslateX = makeMutable(0);

/** The report screen whose swap is moving the content right now */
let activeRouteKey: string | undefined;
let isEnterPending = false;
/** Counts the swaps, so callbacks queued by an older swap leave a newer one alone */
let swapID = 0;
let enterFallbackTimeout: ReturnType<typeof setTimeout> | undefined;

const contentMovingListeners = new Set<() => void>();

/** Whether a swap is moving the content, so the report view applies the content values only then */
function isHomeTodoContentMoving() {
    return activeRouteKey !== undefined;
}

function subscribeToHomeTodoContentMoving(listener: () => void) {
    contentMovingListeners.add(listener);
    return () => {
        contentMovingListeners.delete(listener);
    };
}

function setActiveRouteKey(routeKey: string | undefined) {
    const wasMoving = isHomeTodoContentMoving();
    activeRouteKey = routeKey;
    if (wasMoving === isHomeTodoContentMoving()) {
        return;
    }
    for (const listener of contentMovingListeners) {
        listener();
    }
}

function finishContentSwap(finishedSwapID: number) {
    if (finishedSwapID !== swapID || isEnterPending) {
        return;
    }
    setActiveRouteKey(undefined);
}

/** Moves the next report in, once the report view renders it */
function playHomeTodoContentEnter() {
    if (!isEnterPending) {
        return;
    }
    isEnterPending = false;
    clearTimeout(enterFallbackTimeout);
    const enteringSwapID = swapID;
    homeTodoContentTranslateX.set(withTiming(0, {duration: CONTENT_ENTER_DURATION, easing}));
    homeTodoContentOpacity.set(
        withTiming(1, {duration: CONTENT_ENTER_DURATION, easing}, (finished) => {
            // A next arrow press cancels this one, and it now owns the content.
            if (!finished) {
                return;
            }
            scheduleOnRN(finishContentSwap, enteringSwapID);
        }),
    );
}

function showNextReportAfterExit(exitingSwapID: number, routeKey: string, enterOffset: number, showNextReport: () => void) {
    // A newer swap started, or the screen went away during the exit, so this one must not open another report.
    if (exitingSwapID !== swapID || activeRouteKey !== routeKey) {
        return;
    }
    homeTodoContentTranslateX.set(enterOffset);
    isEnterPending = true;
    clearTimeout(enterFallbackTimeout);
    // Shows the content again even if the report view never renders a new report, so it cannot stay hidden.
    enterFallbackTimeout = setTimeout(playHomeTodoContentEnter, ENTER_FALLBACK_DELAY);
    showNextReport();
}

/**
 * Fades the content of the report screen with `routeKey` out toward `direction`, shows the next report, then lets it
 * move in
 */
function playHomeTodoContentSwap(routeKey: string, direction: 1 | -1, showNextReport: () => void, isReduceMotionEnabled: boolean) {
    const offset = isReduceMotionEnabled ? 0 : CONTENT_OFFSET;
    swapID += 1;
    const exitingSwapID = swapID;
    isEnterPending = false;
    clearTimeout(enterFallbackTimeout);
    setActiveRouteKey(routeKey);
    homeTodoContentTranslateX.set(withTiming(-direction * offset, {duration: CONTENT_EXIT_DURATION, easing}));
    homeTodoContentOpacity.set(
        withTiming(0, {duration: CONTENT_EXIT_DURATION, easing}, (finished) => {
            // A next arrow press or the screen going away cancels this exit, and it now owns the content.
            if (!finished) {
                return;
            }
            scheduleOnRN(showNextReportAfterExit, exitingSwapID, routeKey, direction * offset, showNextReport);
        }),
    );
}

/** Puts the content back in view when the report screen with `routeKey` goes away mid-swap */
function resetHomeTodoContentSwap(routeKey: string) {
    if (activeRouteKey !== routeKey) {
        return;
    }
    isEnterPending = false;
    clearTimeout(enterFallbackTimeout);
    setActiveRouteKey(undefined);
    homeTodoContentOpacity.set(1);
    homeTodoContentTranslateX.set(0);
}

export {
    playHomeTodoContentSwap,
    playHomeTodoContentEnter,
    resetHomeTodoContentSwap,
    isHomeTodoContentMoving,
    subscribeToHomeTodoContentMoving,
    homeTodoContentOpacity,
    homeTodoContentTranslateX,
};
