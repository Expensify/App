import {easing} from '@components/Modal/ReanimatedModal/utils';

import CONST from '@src/CONST';

import {makeMutable, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

/**
 * Plays the light swap when the prev/next arrows of a Home to-do review page to another report, or to another expense
 * in the Home "Review expenses" flow. The RHP panel stays in place, and everything inside it fades and shifts a little
 * in the direction of the arrow, so the user can tell the report changed even when it shows without a loading state.
 */

const {CONTENT_OFFSET, CONTENT_EXIT_DURATION, CONTENT_ENTER_DURATION, ENTER_FALLBACK_DELAY} = CONST.HOME_TODO_REVIEW_ANIMATION;

/** Opacity of the report content, lowered only while the arrows swap reports */
const homeTodoContentOpacity = makeMutable(1);

/** Horizontal offset of the report content, moved only while the arrows swap reports */
const homeTodoContentTranslateX = makeMutable(0);

/** The report screen whose swap is moving the content right now */
let activeRouteKey: string | undefined;
let isEnterPending = false;
/** The report the swap opened, so only that report moves in, not the one that was shown before it */
let pendingEnterReportID: string | undefined;
/** Counts the swaps, so callbacks queued by an older swap leave a newer one alone */
let swapID = 0;
let enterFallbackTimeout: ReturnType<typeof setTimeout> | undefined;

const contentMovingListeners = new Set<() => void>();

/** The report screen whose content a swap is moving, so only that screen applies the content values */
function getHomeTodoContentRouteKey() {
    return activeRouteKey;
}

function subscribeToHomeTodoContentMoving(listener: () => void) {
    contentMovingListeners.add(listener);
    return () => {
        contentMovingListeners.delete(listener);
    };
}

function setActiveRouteKey(routeKey: string | undefined) {
    if (activeRouteKey === routeKey) {
        return;
    }
    activeRouteKey = routeKey;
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

/**
 * Moves the next report in, once the report screen with `routeKey` renders the report the swap opened. Without
 * `routeKey` it moves in whatever screen is swapping, so the content cannot stay hidden.
 */
function playHomeTodoContentEnter(routeKey?: string, reportID?: string) {
    if (!isEnterPending || (routeKey !== undefined && (routeKey !== activeRouteKey || reportID !== pendingEnterReportID))) {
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

function showNextReportAfterExit(exitingSwapID: number, routeKey: string, nextReportID: string, enterOffset: number, showNextReport: () => void) {
    // A newer swap started, or the screen went away during the exit, so this one must not open another report.
    if (exitingSwapID !== swapID || activeRouteKey !== routeKey) {
        return;
    }
    homeTodoContentTranslateX.set(enterOffset);
    isEnterPending = true;
    pendingEnterReportID = nextReportID;
    clearTimeout(enterFallbackTimeout);
    // Shows the content again even if the report view never renders a new report, so it cannot stay hidden.
    enterFallbackTimeout = setTimeout(() => playHomeTodoContentEnter(), ENTER_FALLBACK_DELAY);
    showNextReport();
}

/**
 * Fades the content of the report screen with `routeKey` out toward `direction`, shows the report with `nextReportID`,
 * then lets it move in
 */
function playHomeTodoContentSwap(routeKey: string, direction: 1 | -1, nextReportID: string, showNextReport: () => void, isReduceMotionEnabled: boolean) {
    // The screen has not rendered the report it is opening yet, so the arrows still point at the same report. Swapping
    // to it again would not change the report, and the content would stay hidden until the fallback.
    if (isEnterPending && routeKey === activeRouteKey && nextReportID === pendingEnterReportID) {
        return;
    }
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
            scheduleOnRN(showNextReportAfterExit, exitingSwapID, routeKey, nextReportID, direction * offset, showNextReport);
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
    subscribeToHomeTodoContentMoving,
    homeTodoContentOpacity,
    homeTodoContentTranslateX,
};
