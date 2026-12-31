import {renderHook} from '@testing-library/react-native';

import type UseScrollToInviteMessage from '@pages/workspace/members/useScrollToInviteMessage/types';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import createMock from '../../utils/createMock';

const MESSAGE_TOP = 420;

const mockScrollWithKeyboard = jest.fn();
const mockContent = {};
let mockIsMobileSafari = false;
let mockVisibleHeight = 400;

jest.mock('@hooks/useKeyboardDrivenScroll', () => () => mockScrollWithKeyboard);
jest.mock('@libs/Browser', () => ({isMobileSafari: () => mockIsMobileSafari}));
jest.mock('react-native-reanimated', () => ({
    useAnimatedRef: () => ({
        current: {
            getInnerViewRef: () => mockContent,
            measure: (callback: (x: number, y: number, width: number, height: number) => void) => callback(0, 0, 350, mockVisibleHeight),
        },
    }),
}));

type HookModule = {default: UseScrollToInviteMessage};

function renderScrollHook(file: string) {
    const useScrollToInviteMessage = jest.requireActual<HookModule>(`@pages/workspace/members/useScrollToInviteMessage/${file}`).default;
    const {result} = renderHook(() => useScrollToInviteMessage());
    if (result.current.messageBoxRef) {
        result.current.messageBoxRef.current = createMock<ComponentRef<typeof View>>({
            measureLayout: (relativeTo: unknown, onSuccess: (x: number, y: number, width: number, height: number) => void) => {
                // The scroll offset is counted from the top of the scrolled content
                expect(relativeTo).toBe(mockContent);
                onSuccess(0, MESSAGE_TOP, 350, 70);
            },
        });
    }
    return result.current;
}

describe('useScrollToInviteMessage', () => {
    beforeEach(() => {
        mockScrollWithKeyboard.mockClear();
        mockIsMobileSafari = false;
        mockVisibleHeight = 400;
    });

    it('keeps the message above the keyboard in the iOS app only while it is focused', () => {
        // Given the iOS app, which doesn't scroll to a focused field by itself
        const {startScrolling, scrollToMessage, stopScrolling} = renderScrollHook('index.ts');

        // When the message gets its first size before it is focused
        scrollToMessage({shouldIgnoreEarlierDrag: true});

        // Then the form stays at its top, so all fields are in view when the page opens
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();

        // When it is focused, then grows by a line
        startScrolling();
        scrollToMessage({shouldIgnoreEarlierDrag: true});

        // Then the form scrolls to it both times, because the new line starts behind the keyboard
        expect(mockScrollWithKeyboard.mock.calls).toEqual([
            [MESSAGE_TOP, undefined],
            [MESSAGE_TOP, {shouldIgnoreEarlierDrag: true}],
        ]);

        // When it loses focus and its size changes
        mockScrollWithKeyboard.mockClear();
        stopScrolling();
        scrollToMessage({shouldIgnoreEarlierDrag: true});

        // Then the form stays where the user left it
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();
    });

    it('leaves the form where the user dragged it when the message is taller than the space above the keyboard', () => {
        // Given the iOS app in landscape, where the message doesn't fit above the keyboard
        mockVisibleHeight = 60;
        const {startScrolling, scrollToMessage} = renderScrollHook('index.ts');
        startScrolling();
        mockScrollWithKeyboard.mockClear();

        // When the user drags to the last line and types a letter, then a new line
        scrollToMessage({shouldScrollOnlyAfterDrag: true});
        scrollToMessage({shouldIgnoreEarlierDrag: true});

        // Then the form doesn't go back to the top of the message, which would hide the last line
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();
    });

    it.each([
        ['scrolls once in iOS Safari', true, 1],
        ['leaves other browsers to their own scroll', false, 0],
    ])('%s when the message is focused', (_name, isSafari, expectedScrolls) => {
        // Given a browser, which scrolls to the line being typed by itself. Only iOS Safari doesn't show the message until then
        mockIsMobileSafari = isSafari;
        const {startScrolling, scrollToMessage} = renderScrollHook('index.web.ts');

        // When the message is focused, then grows by a line
        startScrolling();
        scrollToMessage({shouldIgnoreEarlierDrag: true});

        // Then the form scrolls to it at most once, so it doesn't work against the browser while typing
        expect(mockScrollWithKeyboard).toHaveBeenCalledTimes(expectedScrolls);
    });
});
