import {renderHook} from '@testing-library/react-native';

import type {VerticalSpan} from '@libs/getScrollDeltaToReveal';

import useRevealFocusedInputInList from '@pages/inbox/report/ReportActionsList/useRevealFocusedInputInList/index.android';

import CONST from '@src/CONST';

import type {HostInstance} from 'react-native';

import {TextInput} from 'react-native';

import createMock from '../../utils/createMock';

/** The list's visible area once the keyboard is up, from 100 to 500 on screen */
const VISIBLE_AREA = createMock<DOMRect>({top: 100, height: 400});
const SCROLL_OFFSET = 200;

const mockKeyboardListeners: Record<string, Array<() => void>> = {};

jest.mock('react-native-keyboard-controller', () => ({
    KeyboardEvents: {
        addListener: jest.fn((event: string, handler: () => void) => {
            (mockKeyboardListeners[event] ??= []).push(handler);
            return {remove: jest.fn()};
        }),
    },
}));

const mockScrollToOffset = jest.fn();
const mockContains = jest.fn<boolean, [unknown]>();
const mockScroller = {
    contains: mockContains,
    getBoundingClientRect: () => VISIBLE_AREA,
    scrollTo: jest.fn(),
};
let mockScrollOffset = SCROLL_OFFSET;

jest.mock('@pages/inbox/ActionListContext', () => ({
    useActionListContext: () => ({
        getListRef: () => ({
            current: {
                getNativeScrollRef: () => mockScroller,
                getState: () => ({scroll: mockScrollOffset}),
                scrollToOffset: mockScrollToOffset,
            },
        }),
    }),
}));

/** Focuses a fake input at the given place on screen. Its parent is the scroller unless a view around it is given. */
function focusInput(inputRect: VerticalSpan, parentRect?: VerticalSpan) {
    const parentElement = parentRect ? {getBoundingClientRect: () => createMock<DOMRect>(parentRect), parentElement: mockScroller} : mockScroller;
    const input = createMock<HostInstance>({getBoundingClientRect: () => createMock<DOMRect>(inputRect), parentElement});
    jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(input);
}

function emitKeyboardDidShow() {
    for (const handler of mockKeyboardListeners.keyboardDidShow ?? []) {
        handler();
    }
}

function openKeyboardAndWaitForReveal() {
    emitKeyboardDidShow();
    jest.advanceTimersByTime(CONST.ANIMATION_IN_TIMING);
}

describe('useRevealFocusedInputInList (Android)', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        for (const key of Object.keys(mockKeyboardListeners)) {
            delete mockKeyboardListeners[key];
        }
        mockScrollToOffset.mockClear();
        mockContains.mockReset().mockReturnValue(true);
        mockScrollOffset = SCROLL_OFFSET;
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('leaves the list alone when the focused input is outside of it', () => {
        // Given the keyboard opening for the composer, which sits below the list rather than inside it
        mockContains.mockReturnValue(false);
        focusInput({top: 520, height: 40});
        renderHook(() => useRevealFocusedInputInList());

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the list doesn't scroll, because the composer isn't its to reveal
        expect(mockScrollToOffset).not.toHaveBeenCalled();
    });

    it('leaves the list alone when the focused input is already in sight', () => {
        // Given an input in the middle of the list's visible area, with the view around it cut off at the bottom
        focusInput({top: 300, height: 40}, {top: 280, height: 300});
        renderHook(() => useRevealFocusedInputInList());

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the list doesn't scroll, because moving an input the user can already see would only be a jump
        expect(mockScrollToOffset).not.toHaveBeenCalled();
    });

    it('scrolls the list to an input the keyboard left below the visible area', () => {
        // Given an input that ends 60 below the visible area's bottom edge
        focusInput({top: 520, height: 40});
        renderHook(() => useRevealFocusedInputInList());

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the list moves its content up by those 60 plus the padding of 16, which in a list running from the oldest action down is a larger offset
        expect(mockScrollToOffset).toHaveBeenCalledTimes(1);
        expect(mockScrollToOffset).toHaveBeenCalledWith({offset: SCROLL_OFFSET + 76, animated: true});
    });

    it('reveals the view around the input, so its label and border are in sight too', () => {
        // Given an input below the visible area, inside a field that starts above it and ends below it
        focusInput({top: 520, height: 40}, {top: 500, height: 80});
        renderHook(() => useRevealFocusedInputInList());

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the list scrolls by what the whole field needs (80 below the edge plus the padding), not just the input
        expect(mockScrollToOffset).toHaveBeenCalledWith({offset: SCROLL_OFFSET + 96, animated: true});
    });

    it('does not scroll past the oldest end of the list', () => {
        // Given an input above the visible area in a list that is closer to its oldest end than the input is to the visible area
        mockScrollOffset = 50;
        focusInput({top: 40, height: 40});
        renderHook(() => useRevealFocusedInputInList());

        // When the keyboard has opened
        openKeyboardAndWaitForReveal();

        // Then the list stops at its end, because a negative offset isn't a position it can hold
        expect(mockScrollToOffset).toHaveBeenCalledWith({offset: 0, animated: true});
    });

    it('waits again when the keyboard moves before the list was scrolled', () => {
        // Given an input below the visible area and a keyboard that has just opened
        focusInput({top: 520, height: 40});
        renderHook(() => useRevealFocusedInputInList());
        emitKeyboardDidShow();
        jest.advanceTimersByTime(CONST.ANIMATION_IN_TIMING - 1);

        // When the keyboard settles a second time before the wait is over, like when it moves to another input
        emitKeyboardDidShow();
        jest.advanceTimersByTime(CONST.ANIMATION_IN_TIMING - 1);

        // Then the first wait is dropped, because the layout it waited for is still changing
        expect(mockScrollToOffset).not.toHaveBeenCalled();

        // When the second wait is over
        jest.advanceTimersByTime(1);

        // Then the list scrolls once, for where the input ended up
        expect(mockScrollToOffset).toHaveBeenCalledTimes(1);
    });
});
