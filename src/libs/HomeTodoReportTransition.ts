import {makeMutable} from 'react-native-reanimated';

/**
 * Plays the exit of the last report of a Home to-do review. The whole RHP panel fades and slides out before it closes,
 * so the user sees the review end. Moving between reports swaps only the panel content instead. The report screen
 * registers how to play the exit, and the RHP frame reads the panel values below.
 */

/** Opacity of the RHP panel, lowered only while the last report leaves */
const homeTodoPanelOpacity = makeMutable(1);

/** Horizontal offset of the RHP panel, moved only while the last report leaves */
const homeTodoPanelTranslateX = makeMutable(0);

type HomeTodoReportTransitionHandler = {
    /** Moves the current report out after `delay` ms and calls `onFinished` once it is gone */
    playExit: (onFinished: () => void, delay: number) => void;
};

const handlers = new Map<string, HomeTodoReportTransitionHandler>();

/** The report screen whose exit is moving the panel right now. Only it may put the panel back when it unmounts. */
let activeRouteKey: string | undefined;

const panelMovingListeners = new Set<() => void>();

/** Whether an exit is moving the panel, so the RHP frame applies the panel values only then */
function isHomeTodoPanelMoving() {
    return activeRouteKey !== undefined;
}

function subscribeToHomeTodoPanelMoving(listener: () => void) {
    panelMovingListeners.add(listener);
    return () => {
        panelMovingListeners.delete(listener);
    };
}

function setActiveRouteKey(routeKey: string | undefined) {
    const wasMoving = isHomeTodoPanelMoving();
    activeRouteKey = routeKey;
    if (wasMoving === isHomeTodoPanelMoving()) {
        return;
    }
    for (const listener of panelMovingListeners) {
        listener();
    }
}

function registerHomeTodoReportTransition(routeKey: string, handler: HomeTodoReportTransitionHandler) {
    handlers.set(routeKey, handler);
    return () => {
        if (handlers.get(routeKey) !== handler) {
            return;
        }
        handlers.delete(routeKey);
    };
}

/**
 * Moves the report screen with `routeKey` out without bringing another report in, for the last report of the review.
 * The panel stays out of view until the screen unmounts, so `onExited` should close it.
 */
function playHomeTodoReportExit(routeKey: string, onExited: () => void, {isFocused = true, holdDuration = 0}: {isFocused?: boolean; holdDuration?: number} = {}) {
    const handler = handlers.get(routeKey);
    if (!handler || !isFocused) {
        onExited();
        return;
    }

    setActiveRouteKey(routeKey);
    handler.playExit(() => {
        // The exit also ends when the screen unmounts, and a screen that is gone must not close whatever is open now.
        if (!handlers.has(routeKey)) {
            return;
        }
        onExited();
    }, holdDuration);
}

/**
 * Puts the panel back in view when the report screen with `routeKey` goes away, or mid-exit. Other screens leave it
 * alone, so a report screen unmounting elsewhere does not cut into an exit that is still playing.
 */
function resetHomeTodoReportTransition(routeKey: string) {
    if (activeRouteKey !== routeKey) {
        return;
    }
    setActiveRouteKey(undefined);
    homeTodoPanelOpacity.set(1);
    homeTodoPanelTranslateX.set(0);
}

export {
    registerHomeTodoReportTransition,
    playHomeTodoReportExit,
    resetHomeTodoReportTransition,
    isHomeTodoPanelMoving,
    subscribeToHomeTodoPanelMoving,
    homeTodoPanelOpacity,
    homeTodoPanelTranslateX,
};
