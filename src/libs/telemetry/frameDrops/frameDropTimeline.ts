import CONST from '@src/CONST';

import type {Interaction, Operation, ScreenChange, Timeline} from './types';

import {isUserFlowName, sanitizePressLabel} from './staticLabels';

/**
 * Records what the app is doing, so frame drops measured natively can later be attributed to it.
 *
 * Recording only pushes an entry on context transitions (screen change, press, typing, scroll start/end, operation start/end).
 * Nothing runs per frame and nothing crosses the bridge here: the timeline is matched against the native frame delay
 * store in batches, when the app is idle (see frameDropMonitor).
 */

let isRecording = false;
let nextID = 0;

const screens: ScreenChange[] = [];
const interactions: Interaction[] = [];
const operations: Operation[] = [];
const flows: Operation[] = [];
const modals: Operation[] = [];
let activeScroll: Interaction | undefined;
let activeTyping: Interaction | undefined;
// Several lists can report scrolling at once, so the scroll interaction lasts until the last of them stops.
let scrollingListCount = 0;
// Kept while not recording too (e.g. the app became inactive for a permission prompt during navigation), so the
// screen is known again as soon as recording resumes.
let currentScreen: string | undefined;
// When the last navigation action was dispatched. The new route is only known once the navigation state has updated,
// after the new screen mounted, so the screen change is backdated to this moment (see recordScreen).
let navigationStartTime: number | undefined;

function truncate(label: string): string {
    return label.length > CONST.TELEMETRY.FRAME_DROPS.MAX_LABEL_LENGTH ? label.slice(0, CONST.TELEMETRY.FRAME_DROPS.MAX_LABEL_LENGTH) : label;
}

function hasRoom(): boolean {
    return interactions.length + operations.length + flows.length + modals.length < CONST.TELEMETRY.FRAME_DROPS.MAX_EVENTS;
}

/** Screens have their own cap: a burst of operations must not make a navigation get lost. */
function pushScreen(screen: string, time = performance.now()) {
    const lastScreen = screens.at(-1);
    if (lastScreen?.screen === screen || screens.length >= CONST.TELEMETRY.FRAME_DROPS.MAX_EVENTS) {
        return;
    }
    // Screens must stay in time order, so a backdated change never goes before the previous one.
    screens.push({time: Math.max(time, lastScreen?.time ?? time), screen});
}

/** Called when a navigation action is dispatched, before the new screen mounts. */
function recordNavigationStart() {
    if (!isRecording) {
        return;
    }
    navigationStartTime = performance.now();
}

function setRecording(enabled: boolean) {
    isRecording = enabled;
    if (enabled && currentScreen) {
        pushScreen(currentScreen);
    }
}

/** False in sessions that aren't sampled, so hot callers (e.g. scroll handlers) can skip their own bookkeeping. */
function isRecordingEnabled(): boolean {
    return isRecording;
}

function recordScreen(screen: string | undefined) {
    if (!screen) {
        return;
    }
    currentScreen = truncate(screen);
    const startTime = navigationStartTime;
    navigationStartTime = undefined;
    if (!isRecording) {
        return;
    }
    // The new screen owns its own mount and enter animation, which run between the navigation action and this call.
    const now = performance.now();
    const isRecentNavigation = startTime !== undefined && now - startTime <= CONST.TELEMETRY.FRAME_DROPS.MAX_NAVIGATION_START_AGE_MS;
    pushScreen(currentScreen, isRecentNavigation ? startTime : now);
}

/**
 * Records a modal, popover or action sheet that became visible, so frames drawn while it is shown count as a separate
 * screen on top of the current one. Only the static modal type is recorded. Returns an id to pass to endModal.
 */
function startModal(type: string | undefined): number | undefined {
    if (!isRecording || !hasRoom()) {
        return undefined;
    }
    const id = nextID++;
    modals.push({id, name: truncate(type ?? CONST.TELEMETRY.FRAME_DROPS.MODAL), start: performance.now()});
    return id;
}

function endModal(id: number | undefined) {
    if (id === undefined) {
        return;
    }
    const modal = modals.find((entry) => entry.id === id);
    if (modal && modal.end === undefined) {
        modal.end = performance.now();
    }
}

function recordPress(label: string | undefined) {
    if (!isRecording || !hasRoom()) {
        return;
    }
    const start = performance.now();
    interactions.push({id: nextID++, label: sanitizePressLabel(label), start, end: start + CONST.TELEMETRY.FRAME_DROPS.PRESS_WINDOW_MS});
}

/**
 * Records a text change. A change before the current typing interaction ends extends it instead of adding a new one,
 * unless another interaction started in the meantime, because the latest started interaction owns the frames.
 */
function recordTyping() {
    if (!isRecording) {
        return;
    }
    const now = performance.now();
    if (activeTyping?.end !== undefined && activeTyping.end > now && interactions.at(-1) === activeTyping) {
        activeTyping.end = now + CONST.TELEMETRY.FRAME_DROPS.TYPING_WINDOW_MS;
        return;
    }
    if (!hasRoom()) {
        return;
    }
    activeTyping = {id: nextID++, label: CONST.TELEMETRY.FRAME_DROPS.INTERACTION_TYPING, start: now, end: now + CONST.TELEMETRY.FRAME_DROPS.TYPING_WINDOW_MS};
    interactions.push(activeTyping);
}

function endScroll() {
    scrollingListCount = 0;
    if (!activeScroll) {
        return;
    }
    activeScroll.end = performance.now();
    activeScroll = undefined;
}

function recordScroll(isScrolling: boolean) {
    if (!isScrolling) {
        scrollingListCount = Math.max(0, scrollingListCount - 1);
        if (scrollingListCount === 0) {
            endScroll();
        }
        return;
    }
    scrollingListCount++;
    if (!isRecording || activeScroll || !hasRoom()) {
        return;
    }
    activeScroll = {id: nextID++, label: CONST.TELEMETRY.FRAME_DROPS.INTERACTION_SCROLL, start: performance.now()};
    interactions.push(activeScroll);
}

/** Whether the user is interacting right now, so native queries (which hop to the UI thread on iOS) can wait. */
function isInteractionActive(time: number): boolean {
    return !!activeScroll || interactions.some((interaction) => interaction.end !== undefined && interaction.end > time);
}

/** Returns an id to pass to endOperation, or undefined when not recording. */
function startOperation(name: string): number | undefined {
    if (!isRecording || !hasRoom()) {
        return undefined;
    }
    const id = nextID++;
    operations.push({id, name: truncate(name), start: performance.now()});
    return id;
}

function endOperation(id: number | undefined) {
    if (id === undefined) {
        return;
    }
    const operation = operations.find((entry) => entry.id === id);
    if (operation && operation.end === undefined) {
        operation.end = performance.now();
    }
}

/** Starts an interval for a telemetry span from a fixed list (see isUserFlowName). Returns an id to pass to endFlow, or undefined when not recording or the span isn't on the list. */
function startFlow(name: string): number | undefined {
    if (!isRecording || !hasRoom() || !isUserFlowName(name)) {
        return undefined;
    }
    const id = nextID++;
    flows.push({id, name: truncate(name), start: performance.now()});
    return id;
}

function endFlow(id: number | undefined) {
    if (id === undefined) {
        return;
    }
    const flow = flows.find((entry) => entry.id === id);
    if (flow && flow.end === undefined) {
        flow.end = performance.now();
    }
}

function keepWhere<T>(list: T[], predicate: (item: T) => boolean) {
    list.splice(0, list.length, ...list.filter(predicate));
}

/**
 * Drops everything that ended before `time`, keeping the screen that was current at `time`.
 * Intervals that were never closed (e.g. a lost scroll end event) are dropped once they get too old, so they can't own frames forever.
 * Modals are the exception: they are always closed when the modal unmounts, and one can stay open for minutes.
 */
function pruneBefore(time: number) {
    const lastScreenBefore = screens.findLastIndex((change) => change.time <= time);
    if (lastScreenBefore > 0) {
        screens.splice(0, lastScreenBefore);
    }
    const staleStart = time - CONST.TELEMETRY.FRAME_DROPS.MAX_OPEN_INTERVAL_MS;
    const isKept = (interval: Interaction | Operation) => (interval.end === undefined ? interval.start >= staleStart : interval.end > time);
    keepWhere(interactions, isKept);
    keepWhere(operations, isKept);
    keepWhere(flows, isKept);
    keepWhere(modals, (modal) => modal.end === undefined || modal.end > time);
    if (activeScroll && !interactions.includes(activeScroll)) {
        activeScroll = undefined;
        scrollingListCount = 0;
    }
}

function endTyping() {
    const now = performance.now();
    if (activeTyping?.end !== undefined && activeTyping.end > now) {
        activeTyping.end = now;
    }
    activeTyping = undefined;
}

/** Ends the open scroll and typing and stops recording, e.g. when the app leaves the foreground. */
function pauseRecording() {
    endScroll();
    endTyping();
    isRecording = false;
}

function clear() {
    screens.length = 0;
    interactions.length = 0;
    operations.length = 0;
    flows.length = 0;
    modals.length = 0;
    navigationStartTime = undefined;
    activeScroll = undefined;
    activeTyping = undefined;
    scrollingListCount = 0;
    currentScreen = undefined;
}

function getTimeline(): Timeline {
    return {screens, interactions, operations, flows, modals};
}

export {
    clear,
    endFlow,
    endModal,
    endOperation,
    getTimeline,
    isInteractionActive,
    isRecordingEnabled,
    pauseRecording,
    pruneBefore,
    recordNavigationStart,
    recordPress,
    recordScreen,
    recordScroll,
    recordTyping,
    setRecording,
    startFlow,
    startModal,
    startOperation,
};
