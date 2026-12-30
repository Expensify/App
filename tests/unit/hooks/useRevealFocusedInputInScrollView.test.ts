import {renderHook} from '@testing-library/react-native';

import type ScrollView from '@components/ScrollView';

import useRevealFocusedInputInScrollView from '@hooks/useRevealFocusedInputInScrollView/index.native';

import type {VerticalSpan} from '@libs/getScrollDeltaToReveal';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {HostInstance} from 'react-native';

import {Dimensions, TextInput} from 'react-native';

import createMock from '../../utils/createMock';

const WINDOW_HEIGHT = 800;
const KEYBOARD_HEIGHT = 300;

/** The page's scroll view, from 100 to 540 on screen, so its last 40 are under the keyboard that starts at 500 */
const SCROLLER_RECT = createMock<DOMRect>({top: 100, height: 440});
const SCROLL_OFFSET = 200;

const mockKeyboardListeners: Record<string, Array<(event: {height: number}) => void>> = {};

jest.mock('react-native-keyboard-controller', () => ({
    KeyboardEvents: {
        addListener: jest.fn((event: string, handler: (event: {height: number}) => void) => {
            (mockKeyboardListeners[event] ??= []).push(handler);
            return {remove: jest.fn()};
        }),
    },
}));

const mockScrollTo = jest.fn();
const mockContains = jest.fn<boolean, [unknown]>();
const mockScroller = {
    contains: mockContains,
    getBoundingClientRect: () => SCROLLER_RECT,
    scrollTo: mockScrollTo,
};
let mockScrollOffset = SCROLL_OFFSET;
// The content starts above the scroll view by as much as the page is scrolled
const mockContent = {
    getBoundingClientRect: () => createMock<DOMRect>({top: SCROLLER_RECT.top - mockScrollOffset}),
    parentElement: mockScroller,
};

type ScrollViewInstance = ComponentRef<typeof ScrollView>;

const scrollViewRef = {
    current: createMock<ScrollViewInstance>({
        getNativeScrollRef: () => createMock<NonNullable<ReturnType<ScrollViewInstance['getNativeScrollRef']>>>(mockScroller),
        getInnerViewRef: () => createMock<HostInstance>(mockContent),
    }),
};

/** Focuses a fake input at the given place on screen. Its parent is the page's content unless a view around it is given. */
function focusInput(inputRect: VerticalSpan, parentRect?: VerticalSpan) {
    const parentElement = parentRect ? {getBoundingClientRect: () => createMock<DOMRect>(parentRect), parentElement: mockScroller} : mockScroller;
    const input = createMock<HostInstance>({getBoundingClientRect: () => createMock<DOMRect>(inputRect), parentElement});
    jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(input);
}

function emitKeyboardDidShow() {
    for (const handler of mockKeyboardListeners.keyboardDidShow ?? []) {
        handler({height: KEYBOARD_HEIGHT});
    }
}

function openKeyboardAndWaitForReveal() {
    emitKeyboardDidShow();
    jest.advanceTimersByTime(CONST.ANIMATION_IN_TIMING);
}

describe('useRevealFocusedInputInScrollView (native)', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        for (const key of Object.keys(mockKeyboardListeners)) {
            delete mockKeyboardListeners[key];
        }
        mockScrollTo.mockClear();
        mockContains.mockReset().mockReturnValue(true);
        mockScrollOffset = SCROLL_OFFSET;
        jest.spyOn(Dimensions, 'get').mockReturnValue({width: 400, height: WINDOW_HEIGHT, scale: 1, fontScale: 1});
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('leaves the page alone when the focused input is outside of it', () => {
        // Given the keyboard opening for an input that is not inside the page's scroll view
        mockContains.mockReturnValue(false);
        focusInput({top: 520, height: 40});
        renderHook(() => useRevealFocusedInputInScrollView(scrollViewRef));

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the page doesn't scroll, because that input isn't its to reveal
        expect(mockScrollTo).not.toHaveBeenCalled();
    });

    it('leaves the page alone when the focused input is already in sight', () => {
        // Given an input above the keyboard, with the group of fields around it reaching under the keyboard
        focusInput({top: 300, height: 40}, {top: 280, height: 300});
        renderHook(() => useRevealFocusedInputInScrollView(scrollViewRef));

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the page doesn't scroll, because moving an input the user can already see would only be a jump
        expect(mockScrollTo).not.toHaveBeenCalled();
    });

    it('scrolls to an input under the keyboard, even where the scroll view itself reaches under the keyboard', () => {
        // Given an input from 480 to 520, inside the scroll view's own area but 20 below where the keyboard starts
        focusInput({top: 480, height: 40});
        renderHook(() => useRevealFocusedInputInScrollView(scrollViewRef));

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the page moves its content up by those 20 plus the padding of 16, because what is in sight ends at the
        // keyboard and not at the scroll view's bottom edge
        expect(mockScrollTo).toHaveBeenCalledTimes(1);
        expect(mockScrollTo).toHaveBeenCalledWith({y: SCROLL_OFFSET + 36, animated: true});
    });

    it('reveals the view around the input, so its label, border and error are in sight too', () => {
        // Given an input under the keyboard, inside a field that starts above the keyboard and ends 60 below its top
        focusInput({top: 500, height: 40}, {top: 480, height: 80});
        renderHook(() => useRevealFocusedInputInScrollView(scrollViewRef));

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the page scrolls by what the whole field needs (60 plus the padding), not just the input
        expect(mockScrollTo).toHaveBeenCalledWith({y: SCROLL_OFFSET + 76, animated: true});
    });

    it('waits again when the keyboard moves before the page was scrolled', () => {
        // Given an input under the keyboard and a keyboard that has just opened
        focusInput({top: 480, height: 40});
        renderHook(() => useRevealFocusedInputInScrollView(scrollViewRef));
        emitKeyboardDidShow();
        jest.advanceTimersByTime(CONST.ANIMATION_IN_TIMING - 1);

        // When the keyboard settles a second time before the wait is over, like when it moves to another input
        emitKeyboardDidShow();
        jest.advanceTimersByTime(CONST.ANIMATION_IN_TIMING - 1);

        // Then the first wait is dropped, because the layout it waited for is still changing
        expect(mockScrollTo).not.toHaveBeenCalled();

        // When the second wait is over
        jest.advanceTimersByTime(1);

        // Then the page scrolls once, for where the input ended up
        expect(mockScrollTo).toHaveBeenCalledTimes(1);
    });
});
