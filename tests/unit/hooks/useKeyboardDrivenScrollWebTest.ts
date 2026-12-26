import {renderHook} from '@testing-library/react-native';

import type {KeyboardScrollable, UseKeyboardDrivenScroll} from '@hooks/useKeyboardDrivenScroll/types';

import {resetForTests, setupHadTabNavigation, teardownHadTabNavigation} from '@libs/hadTabNavigation';

import CONST from '@src/CONST';

import type {AnimatedRef} from 'react-native-reanimated';

let mockIsMobileSafari = true;
jest.mock('@libs/Browser', () => ({isMobileSafari: () => mockIsMobileSafari}));

let mockCanUseTouchScreen = true;
jest.mock('@libs/DeviceCapabilities', () => ({canUseTouchScreen: () => mockCanUseTouchScreen}));

let mockIsKeyboardVisible = false;
jest.mock('@src/utils/keyboard', () => ({
    __esModule: true,
    default: {isKeyboardVisible: () => mockIsKeyboardVisible},
}));

type HookModule = {default: UseKeyboardDrivenScroll};

const useKeyboardDrivenScroll = jest.requireActual<HookModule>('@hooks/useKeyboardDrivenScroll/index.web.ts').default;

const KEYBOARD_HEIGHT = 300;
const CONTENT_HEIGHT = 900;
const SCROLL_VIEW_HEIGHT = 700;
const TARGET = 200;
const OTHER_TARGET = 100;

/** Below the input, like the Next button, so the scroll stops at the end of the content. */
const TARGET_PAST_END = 800;

/** Smaller than the banner threshold the hook ignores. */
const SMALL_SHRINK = 20;

/** How long the hook waits for the page to get shorter before it scrolls anyway. */
const PAGE_SHRINK_TIMEOUT_MS = 1000;

let resizeObserverCallback: (() => void) | undefined;
let disconnectCount = 0;
let scrollTop: number;
let clientHeight: number;

const node = document.createElement('div');
const input = document.createElement('textarea');
node.appendChild(input);
document.body.appendChild(node);

// jsdom has no layout, so the test sets the sizes and clamps the scroll like a browser
Object.defineProperties(node, {
    scrollTop: {
        get: () => scrollTop,
        set: (value: number) => {
            scrollTop = Math.max(Math.min(value, CONTENT_HEIGHT - clientHeight), 0);
        },
    },
    clientHeight: {get: () => clientHeight},
});

// jsdom has no ResizeObserver
Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: jest.fn((callback: () => void) => {
        resizeObserverCallback = callback;
        return {
            observe: () => {},
            disconnect: () => {
                disconnectCount++;
                resizeObserverCallback = undefined;
            },
        };
    }),
});

const scrollViewScrollTo = jest.fn();
// The hook reads only the node and scrollTo of the scroll view
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- see the comment above
const scrollable = {getScrollableNode: () => node, scrollTo: scrollViewScrollTo} as unknown as KeyboardScrollable;
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the hook reads only current
const scrollableRef = {current: scrollable} as unknown as AnimatedRef<KeyboardScrollable>;

/** Focuses the input and calls the hook like its onFocus handler does. */
function focusAndScroll() {
    const {result, unmount} = renderHook(() => useKeyboardDrivenScroll(scrollableRef));
    input.focus();
    result.current(TARGET);
    return {unmount};
}

/** The open keyboard makes the page, and with it the scroll view, shorter. */
function shrinkScrollView() {
    clientHeight = SCROLL_VIEW_HEIGHT - KEYBOARD_HEIGHT;
    resizeObserverCallback?.();
}

describe('useKeyboardDrivenScroll on web', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        resetForTests();
        setupHadTabNavigation();
        mockIsMobileSafari = true;
        mockCanUseTouchScreen = true;
        mockIsKeyboardVisible = false;
        scrollTop = 0;
        clientHeight = SCROLL_VIEW_HEIGHT;
        resizeObserverCallback = undefined;
        disconnectCount = 0;
        scrollViewScrollTo.mockClear();
        input.blur();
    });

    afterEach(() => {
        teardownHadTabNavigation();
        jest.useRealTimers();
    });

    it('starts the animated scroll immediately when tabbing into a desktop input', () => {
        // Given a non-touch browser with no keyboard transition
        mockIsMobileSafari = false;
        mockCanUseTouchScreen = false;

        // When keyboard focus reaches the input above the submit button
        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));
        focusAndScroll();

        // Then the form animates without jumping or scrolling again after the keyboard delay
        expect(scrollTop).toBe(0);
        expect(scrollViewScrollTo).toHaveBeenCalledWith({y: TARGET, animated: true});
        jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);
        expect(scrollViewScrollTo).toHaveBeenCalledTimes(1);
    });

    it('keeps the input under the pointer during a desktop click', () => {
        // Given a desktop user who was navigating the form with Tab
        mockIsMobileSafari = false;
        mockCanUseTouchScreen = false;
        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));

        // When a mouse press focuses the input instead
        input.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
        focusAndScroll();

        // Then the page stays put until the normal delayed scroll
        expect(scrollTop).toBe(0);
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
        jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);
        expect(scrollViewScrollTo).toHaveBeenCalledWith({y: TARGET, animated: true});
    });

    it('waits for the keyboard transition on touch devices outside iOS Safari', () => {
        // Given a touch browser other than iOS Safari, even with a physical keyboard
        mockIsMobileSafari = false;
        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));

        // When the input gets focus
        focusAndScroll();

        // Then it scrolls only after the transition, animated
        jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION - 1);
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
        jest.advanceTimersByTime(1);
        expect(scrollViewScrollTo).toHaveBeenCalledWith({y: TARGET, animated: true});
    });

    it('scrolls once the transition is over when the keyboard is already open, as the page does not get shorter', () => {
        // Given iOS Safari with the keyboard already open for another input
        mockIsKeyboardVisible = true;

        // When the input gets focus
        focusAndScroll();
        jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);

        // Then it scrolls after the transition, animated
        expect(scrollViewScrollTo).toHaveBeenCalledWith({y: TARGET, animated: true});
    });

    it('does not scroll after the caller unmounts', () => {
        // Given a browser other than iOS Safari and a pending scroll
        mockIsMobileSafari = false;
        const {unmount} = focusAndScroll();

        // When the caller unmounts before the transition is over
        unmount();
        jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);

        // Then the pending scroll is dropped
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
    });

    it('scrolls in iOS Safari in the frame where the page gets shorter, so the input appears above the keyboard in one step', () => {
        // Given iOS Safari with the keyboard closed and the input focused
        focusAndScroll();

        // When the keyboard makes the scroll view shorter
        shrinkScrollView();

        // Then the scroll view is at the input at once, without an animation, and no animated scroll follows
        expect(scrollTop).toBe(TARGET);
        jest.advanceTimersByTime(PAGE_SHRINK_TIMEOUT_MS);
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
    });

    it('does not scroll in iOS Safari before the page gets shorter, as there is no room to scroll yet', () => {
        // Given iOS Safari with the input focused
        focusAndScroll();

        // When the scroll view is measured again before the keyboard has made it shorter
        resizeObserverCallback?.();

        // Then nothing scrolls yet
        expect(scrollTop).toBe(0);
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
    });

    it('scrolls animated in iOS Safari when the page does not get shorter in time, and still follows a later shrink', () => {
        // Given iOS Safari with the input focused, e.g. with a hardware keyboard or a busy device
        focusAndScroll();

        // When the page hasn't got shorter by the timeout
        jest.advanceTimersByTime(PAGE_SHRINK_TIMEOUT_MS);

        // Then it scrolls animated like other browsers
        expect(scrollViewScrollTo).toHaveBeenCalledWith({y: TARGET, animated: true});

        // When the page then gets shorter after all
        shrinkScrollView();

        // Then the scroll view still ends at the input
        expect(scrollTop).toBe(TARGET);
    });

    it('stops waiting for the page to get shorter in iOS Safari once the input loses focus', () => {
        // Given iOS Safari with the input focused
        focusAndScroll();

        // When the input loses focus before the keyboard has opened, and the page then gets shorter
        input.blur();
        shrinkScrollView();
        jest.advanceTimersByTime(PAGE_SHRINK_TIMEOUT_MS);

        // Then nothing scrolls, as the user has left the input
        expect(scrollTop).toBe(0);
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
    });

    it('waits for the keyboard in iOS Safari when the page first gets a little shorter, as that is not the keyboard', () => {
        // Given iOS Safari with the input focused
        focusAndScroll();

        // When something like a banner makes the scroll view a little shorter
        clientHeight = SCROLL_VIEW_HEIGHT - SMALL_SHRINK;
        resizeObserverCallback?.();

        // Then nothing scrolls yet
        expect(scrollTop).toBe(0);

        // When the keyboard then makes the scroll view shorter
        shrinkScrollView();

        // Then the scroll view is at the input
        expect(scrollTop).toBe(TARGET);
    });

    it('stops waiting for the page to get shorter in iOS Safari after the caller unmounts', () => {
        // Given iOS Safari with the input focused and a pending scroll
        const {unmount} = focusAndScroll();

        // When the caller unmounts before the keyboard has opened, and the page then gets shorter
        unmount();
        shrinkScrollView();
        jest.advanceTimersByTime(PAGE_SHRINK_TIMEOUT_MS);

        // Then nothing scrolls, and the scroll view is no longer watched
        expect(scrollTop).toBe(0);
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
        expect(disconnectCount).toBe(1);
    });

    it('replaces a pending scroll in iOS Safari when it is called again, so only the latest target is used', () => {
        // Given iOS Safari with a pending scroll to the input
        const {result} = renderHook(() => useKeyboardDrivenScroll(scrollableRef));
        input.focus();
        result.current(TARGET);

        // When it is called again with another target before the keyboard has opened, and the page then gets shorter
        result.current(OTHER_TARGET);
        shrinkScrollView();
        jest.advanceTimersByTime(PAGE_SHRINK_TIMEOUT_MS);

        // Then the first wait was stopped, and the scroll view is at the new target without an animated scroll
        expect(disconnectCount).toBe(1);
        expect(scrollTop).toBe(OTHER_TARGET);
        expect(scrollViewScrollTo).not.toHaveBeenCalled();
    });

    it('scrolls after the transition in iOS Safari when nothing has focus, as no blur would end the wait', () => {
        // Given iOS Safari with nothing focused
        const {result} = renderHook(() => useKeyboardDrivenScroll(scrollableRef));

        // When it is called
        result.current(TARGET);
        jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);

        // Then it scrolls animated and doesn't watch the scroll view
        expect(scrollViewScrollTo).toHaveBeenCalledWith({y: TARGET, animated: true});
        expect(resizeObserverCallback).toBeUndefined();
    });

    it('scrolls again in iOS Safari when the page gets shorter in steps, so the end of the form stays above the keyboard', () => {
        // Given iOS Safari with the input focused and a target past the end of the content
        const {result} = renderHook(() => useKeyboardDrivenScroll(scrollableRef));
        input.focus();
        result.current(TARGET_PAST_END);

        // When the scroll view gets shorter in two steps, the first just more than a banner
        clientHeight = SCROLL_VIEW_HEIGHT - CONST.SMART_BANNER_HEIGHT - 1;
        resizeObserverCallback?.();
        clientHeight = SCROLL_VIEW_HEIGHT - KEYBOARD_HEIGHT;
        resizeObserverCallback?.();

        // Then the scroll view is at the end of the shortest page, not of the first step
        expect(scrollTop).toBe(CONTENT_HEIGHT - clientHeight);
    });
});
