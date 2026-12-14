import {easing} from '@components/Modal/ReanimatedModal/utils';

import CONST from '@src/CONST';

import {makeMutable, withDelay, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

/**
 * Plays the light swap when a Home to-do review moves to another report, either with the prev/next arrows or on its own
 * after the user acts on a report, and when the arrows page to another expense in the Home "Review expenses" flow. The
 * RHP panel stays in place, and everything inside it fades and shifts a little in the direction of travel, so the user
 * can tell the report changed even when it shows without a loading state.
 */

const {CONTENT_OFFSET, CONTENT_EXIT_DURATION, CONTENT_ENTER_DURATION, ENTER_FALLBACK_DELAY} = CONST.HOME_TODO_REVIEW_ANIMATION;

/** Opacity of the report content, lowered only while the arrows swap reports */
const homeTodoContentOpacity = makeMutable(1);

/** Horizontal offset of the report content, moved only while the arrows swap reports */
const homeTodoContentTranslateX = makeMutable(0);

/** The report screen whose swap is moving the content right now */
let activeRouteKey: string | undefined;
/** Whether the review is moving on by itself after an action, so the arrows can't page away mid-swap */
let isAutoAdvancing = false;
let isEnterPending = false;
/** Counts the swaps, so callbacks queued by an older swap leave a newer one alone */
let swapID = 0;
let enterFallbackTimeout: ReturnType<typeof setTimeout> | undefined;

const contentMovingListeners = new Set<() => void>();

/** The report screen whose content a swap is moving, so only that screen applies the content values */
function getHomeTodoContentRouteKey() {
    return activeRouteKey;
}

function isHomeTodoAutoAdvancing() {
    return isAutoAdvancing;
}

function subscribeToHomeTodoContentMoving(listener: () => void) {
    contentMovingListeners.add(listener);
    return () => {
        contentMovingListeners.delete(listener);
    };
}

function setActiveSwap(routeKey: string | undefined, isAutomatic = false) {
    if (activeRouteKey === routeKey && isAutoAdvancing === isAutomatic) {
        return;
    }
    activeRouteKey = routeKey;
    isAutoAdvancing = isAutomatic;
    for (const listener of contentMovingListeners) {
        listener();
    }
}

function finishContentSwap(finishedSwapID: number) {
    if (finishedSwapID !== swapID || isEnterPending) {
        return;
    }
    setActiveSwap(undefined);
}

/**
 * Moves the next report in, once the report screen with `routeKey` renders it. Without `routeKey` it moves in whatever
 * screen is swapping, so the content cannot stay hidden.
 */
function playHomeTodoContentEnter(routeKey?: string) {
    if (!isEnterPending || (routeKey !== undefined && routeKey !== activeRouteKey)) {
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
    enterFallbackTimeout = setTimeout(() => playHomeTodoContentEnter(), ENTER_FALLBACK_DELAY);
    showNextReport();
}

type HomeTodoContentSwapOptions = {
    /** Keeps the current report on screen this many ms first, so the user sees the result of their action */
    holdDuration?: number;

    /** Whether the review moves on by itself after an action, which locks the arrows until the next report is in */
    isAutomatic?: boolean;
};

/**
 * Fades the content of the report screen with `routeKey` out toward `direction`, shows the next report, then lets it
 * move in
 */
function playHomeTodoContentSwap(
    routeKey: string,
    direction: 1 | -1,
    showNextReport: () => void,
    isReduceMotionEnabled: boolean,
    {holdDuration = 0, isAutomatic = false}: HomeTodoContentSwapOptions = {},
) {
    const offset = isReduceMotionEnabled ? 0 : CONTENT_OFFSET;
    swapID += 1;
    const exitingSwapID = swapID;
    isEnterPending = false;
    clearTimeout(enterFallbackTimeout);
    setActiveSwap(routeKey, isAutomatic);
    homeTodoContentTranslateX.set(withDelay(holdDuration, withTiming(-direction * offset, {duration: CONTENT_EXIT_DURATION, easing})));
    homeTodoContentOpacity.set(
        withDelay(
            holdDuration,
            withTiming(0, {duration: CONTENT_EXIT_DURATION, easing}, (finished) => {
                // A next arrow press or the screen going away cancels this exit, and it now owns the content.
                if (!finished) {
                    return;
                }
                scheduleOnRN(showNextReportAfterExit, exitingSwapID, routeKey, direction * offset, showNextReport);
            }),
        ),
    );
}

/** Puts the content back in view when the report screen with `routeKey` goes away mid-swap */
function resetHomeTodoContentSwap(routeKey: string) {
    if (activeRouteKey !== routeKey) {
        return;
    }
    isEnterPending = false;
    clearTimeout(enterFallbackTimeout);
    setActiveSwap(undefined);
    homeTodoContentOpacity.set(1);
    homeTodoContentTranslateX.set(0);
}

/** How many mounted views show the content of each report screen */
const mountedContentCounts = new Map<string, number>();

/**
 * Registers a view that shows the content of the report screen with `routeKey`, and returns the cleanup that puts the
 * content back in view once no view of that screen is left. Some screens remount for every report the arrows open,
 * so the check waits until the replacement view had the chance to mount.
 */
function registerHomeTodoContentView(routeKey: string) {
    mountedContentCounts.set(routeKey, (mountedContentCounts.get(routeKey) ?? 0) + 1);
    return () => {
        const count = (mountedContentCounts.get(routeKey) ?? 1) - 1;
        if (count > 0) {
            mountedContentCounts.set(routeKey, count);
            return;
        }
        mountedContentCounts.delete(routeKey);
        setTimeout(() => {
            if (mountedContentCounts.has(routeKey)) {
                return;
            }
            resetHomeTodoContentSwap(routeKey);
        }, 0);
    };
}

export {
    playHomeTodoContentSwap,
    playHomeTodoContentEnter,
    resetHomeTodoContentSwap,
    registerHomeTodoContentView,
    getHomeTodoContentRouteKey,
    isHomeTodoAutoAdvancing,
    subscribeToHomeTodoContentMoving,
    homeTodoContentOpacity,
    homeTodoContentTranslateX,
};
export type {HomeTodoContentSwapOptions};
