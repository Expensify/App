import {act, renderHook} from '@testing-library/react-native';

import useCollapseComposerBehindKeyboard from '@pages/inbox/report/useCollapseComposerBehindKeyboard/index.native';

import type {LayoutChangeEvent} from 'react-native';
import type {KeyboardEventData, KeyboardHandler, NativeEvent} from 'react-native-keyboard-controller';

import {PixelRatio} from 'react-native';

import createMock from '../../utils/createMock';

type CollapseStyleUpdater = () => {marginBottom: number; top: number};
type CollapseReaction = {prepare: () => boolean; react: (isCovered: boolean, wasCovered: boolean | null) => void};

const COMPOSER_TAG = 1;
const INLINE_FIELD_TAG = 2;
const FOOTER_HEIGHT = 50;

// The composers the UI thread was told about. It learns of a composer later than the JS thread does.
let mockTagsKnownOnUIThread: number[] = [];
const mockSyncComposerTags = jest.fn();

jest.mock('@pages/inbox/report/composerTags', () => ({
    isComposerTag: (tag: number) => tag === COMPOSER_TAG,
    isSyncedComposerTag: (tag: number) => mockTagsKnownOnUIThread.includes(tag),
    syncComposerTags: () => {
        mockSyncComposerTags();
    },
}));

let mockKeyboardHandlers: KeyboardHandler = {};
let mockKeyboardWillShowListeners: Array<(event: KeyboardEventData) => void> = [];

jest.mock('react-native-keyboard-controller', () => ({
    KeyboardEvents: {
        addListener: jest.fn((event: string, listener: (event: KeyboardEventData) => void) => {
            if (event === 'keyboardWillShow') {
                mockKeyboardWillShowListeners.push(listener);
            }
            return {remove: jest.fn()};
        }),
    },
    useKeyboardHandler: (handlers: KeyboardHandler) => {
        mockKeyboardHandlers = handlers;
    },
}));

let mockCollapseStyleUpdater: CollapseStyleUpdater | undefined;
let mockCollapseReaction: CollapseReaction | undefined;
let mockWasCovered: boolean | null = null;

jest.mock('react-native-reanimated', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock'),
    // The mock's clamp does nothing
    clamp: (value: number, min: number, max: number) => Math.min(Math.max(value, min), max),
    // The mock works the style out once per render, while the UI thread does on every frame, so tests run the updater themselves
    useAnimatedStyle: (updater: CollapseStyleUpdater) => {
        mockCollapseStyleUpdater = updater;
        return {};
    },
    // The mock never runs reactions, so the hook's only one is kept and runs after each keyboard frame
    useAnimatedReaction: (prepare: CollapseReaction['prepare'], react: CollapseReaction['react']) => {
        mockCollapseReaction = {prepare, react};
    },
}));

// A call back to the JS thread runs right away, without flushing microtasks
jest.mock('react-native-worklets', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-worklets/src/mock'),
    scheduleOnRN: (callback: (...args: unknown[]) => void, ...args: unknown[]) => callback(...args),
}));

/** Runs what the UI thread runs after the shared values changed */
function runCollapseReaction() {
    if (!mockCollapseReaction) {
        return;
    }
    const isCovered = mockCollapseReaction.prepare();
    mockCollapseReaction.react(isCovered, mockWasCovered);
    mockWasCovered = isCovered;
}

function playKeyboardFrame(phase: 'onStart' | 'onMove' | 'onEnd', progress: number, target: number) {
    const frame: NativeEvent = {progress, height: progress * 300, duration: 250, target};
    act(() => {
        mockKeyboardHandlers[phase]?.(frame);
        runCollapseReaction();
    });
}

/** The keyboard event as it reaches the JS thread, a frame or two after the UI thread decided */
function emitKeyboardWillShow(target: number) {
    const event: KeyboardEventData = {height: 300, duration: 250, timestamp: 0, target, type: 'default', appearance: 'light'};
    act(() => {
        for (const listener of mockKeyboardWillShowListeners) {
            listener(event);
        }
        runCollapseReaction();
    });
}

/** Renders the hook with the footer measured, as it is before any keyboard opens */
function renderCollapse(bottomInset = 0, listOverlap = 0) {
    const {result} = renderHook(() => useCollapseComposerBehindKeyboard(bottomInset, listOverlap));
    const layFooterOut = (height: number) => result.current.storeFooterHeight?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 400, height}}}));
    layFooterOut(FOOTER_HEIGHT);
    return {
        getMarginBottom: () => mockCollapseStyleUpdater?.().marginBottom,
        getTop: () => mockCollapseStyleUpdater?.().top,
        isCollapsed: () => result.current.isCollapsed,
        layFooterOut,
    };
}

describe('useCollapseComposerBehindKeyboard (native)', () => {
    beforeEach(() => {
        mockTagsKnownOnUIThread = [COMPOSER_TAG];
        mockKeyboardHandlers = {};
        mockKeyboardWillShowListeners = [];
        mockCollapseStyleUpdater = undefined;
        mockCollapseReaction = undefined;
        mockWasCovered = null;
        mockSyncComposerTags.mockClear();
    });

    it('slides the composer down by its height, in step with a keyboard that opens for another input', () => {
        // Given a report whose composer the UI thread knows
        const footer = renderCollapse();

        // When the keyboard starts to open for an expense's inline field
        playKeyboardFrame('onStart', 1, INLINE_FIELD_TAG);
        playKeyboardFrame('onMove', 0.5, INLINE_FIELD_TAG);

        // Then the composer is halfway down with the keyboard halfway up, so the list's bottom edge never moves back
        expect(footer.getMarginBottom()).toBe(-FOOTER_HEIGHT / 2);
        // And screen readers still reach the composer, because part of it is in sight
        expect(footer.isCollapsed()).toBe(false);

        // When the keyboard finishes opening
        playKeyboardFrame('onEnd', 1, INLINE_FIELD_TAG);

        // Then the composer is fully behind the keyboard and screen readers skip it
        expect(footer.getMarginBottom()).toBe(-FOOTER_HEIGHT);
        expect(footer.isCollapsed()).toBe(true);
    });

    it('gives the list back the space it had under the composer', () => {
        // Given a composer that floats over the end of the list, as it does with Liquid Glass
        const bottomInset = 10;
        const listOverlap = 30;
        const footer = renderCollapse(bottomInset, listOverlap);
        expect(footer.getTop()).toBe(0);

        // When the keyboard opens for an expense's inline field
        playKeyboardFrame('onStart', 1, INLINE_FIELD_TAG);
        playKeyboardFrame('onEnd', 1, INLINE_FIELD_TAG);

        // Then the list ends at the keyboard instead of behind it, because the field is centered in the list's height
        expect(footer.getMarginBottom()).toBe(bottomInset + listOverlap - FOOTER_HEIGHT);
        // And the composer still slides fully behind the keyboard
        expect(footer.getTop()).toBe(listOverlap);
    });

    it('leaves the composer in place when the keyboard opens for the composer itself', () => {
        // Given a report whose composer the UI thread knows
        const footer = renderCollapse();

        // When the keyboard opens for that composer
        playKeyboardFrame('onStart', 1, COMPOSER_TAG);
        playKeyboardFrame('onMove', 0.5, COMPOSER_TAG);
        playKeyboardFrame('onEnd', 1, COMPOSER_TAG);

        // Then the composer doesn't move, because it's the input being typed in
        expect(footer.getMarginBottom()).toBe(0);
        expect(footer.isCollapsed()).toBe(false);
    });

    it('brings the composer back once the keyboard event shows the UI thread decided with stale tags', () => {
        // Given a composer the UI thread hasn't been told about yet, as when it takes focus while it mounts
        mockTagsKnownOnUIThread = [];
        const footer = renderCollapse();

        // When the keyboard opens for it
        playKeyboardFrame('onStart', 1, COMPOSER_TAG);
        playKeyboardFrame('onMove', 0.2, COMPOSER_TAG);

        // Then the UI thread takes it for another input and starts sliding the composer away
        expect(footer.getMarginBottom()).toBeCloseTo(-FOOTER_HEIGHT * 0.2);

        // When the keyboard event reaches the JS thread, which reads the composers as they are now
        emitKeyboardWillShow(COMPOSER_TAG);

        // Then the tags are shared again and the composer is back before the keyboard got far
        expect(mockSyncComposerTags).toHaveBeenCalledTimes(1);
        expect(footer.getMarginBottom()).toBe(0);
    });

    it('follows the keyboard back up while it closes and stops collapsing once it is hidden', () => {
        // Given the composer behind a keyboard that is open for an inline field
        const footer = renderCollapse();
        playKeyboardFrame('onStart', 1, INLINE_FIELD_TAG);
        playKeyboardFrame('onEnd', 1, INLINE_FIELD_TAG);
        expect(footer.isCollapsed()).toBe(true);

        // When the keyboard starts to close
        playKeyboardFrame('onStart', 0, INLINE_FIELD_TAG);
        playKeyboardFrame('onMove', 0.4, INLINE_FIELD_TAG);

        // Then the composer comes back up with it and screen readers reach it again
        expect(footer.getMarginBottom()).toBe(-FOOTER_HEIGHT * 0.4);
        expect(footer.isCollapsed()).toBe(false);

        // When the keyboard is hidden
        playKeyboardFrame('onEnd', 0, INLINE_FIELD_TAG);

        // Then the composer is in place, and it stays there even if a late frame reports the keyboard as open
        expect(footer.getMarginBottom()).toBe(0);
        playKeyboardFrame('onMove', 1, INLINE_FIELD_TAG);
        expect(footer.getMarginBottom()).toBe(0);
    });

    it('moves the composer at once when an open keyboard goes from one input to another', () => {
        // Given the keyboard fully open for the composer
        const footer = renderCollapse();
        playKeyboardFrame('onStart', 1, COMPOSER_TAG);
        playKeyboardFrame('onEnd', 1, COMPOSER_TAG);

        // When it moves to an inline field, which only changes its height
        playKeyboardFrame('onStart', 1, INLINE_FIELD_TAG);

        // Then the composer is behind the keyboard right away, because the keyboard never left the screen
        expect(footer.getMarginBottom()).toBe(-FOOTER_HEIGHT);

        // When iOS reports the keyboard's position against its new height, which isn't how far it has opened
        playKeyboardFrame('onMove', 0.8, INLINE_FIELD_TAG);

        // Then the composer doesn't follow that number
        expect(footer.getMarginBottom()).toBe(-FOOTER_HEIGHT);

        // When the keyboard moves back to the composer
        playKeyboardFrame('onEnd', 1, INLINE_FIELD_TAG);
        playKeyboardFrame('onStart', 1, COMPOSER_TAG);

        // Then the composer is back at once too
        expect(footer.getMarginBottom()).toBe(0);
    });

    it('ignores a footer height that differs by one device pixel', () => {
        // Given the composer behind a keyboard that is open for an inline field
        const footer = renderCollapse();
        playKeyboardFrame('onStart', 1, INLINE_FIELD_TAG);
        playKeyboardFrame('onEnd', 1, INLINE_FIELD_TAG);

        // When the footer is laid out one device pixel taller, which Yoga reports for the same content once the margin moved it
        footer.layFooterOut(FOOTER_HEIGHT + 1 / PixelRatio.get());

        // Then the composer doesn't move again, or its own move would keep laying it out
        expect(footer.getMarginBottom()).toBe(-FOOTER_HEIGHT);

        // When the composer really grows, like with a second line of text
        footer.layFooterOut(FOOTER_HEIGHT + 20);

        // Then it slides by its new height
        expect(footer.getMarginBottom()).toBe(-(FOOTER_HEIGHT + 20));
    });
});
