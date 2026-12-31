/**
 * iOS doesn't scroll to a focused field by itself, so the form scrolls until the message is at the top or the form is at
 * its end. Either way the whole message is above the keyboard, and so is the line being typed.
 */
import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {useRef} from 'react';
import {useAnimatedRef} from 'react-native-reanimated';

import type UseScrollToInviteMessage from './types';

const useScrollToInviteMessage: UseScrollToInviteMessage = () => {
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const scrollWithKeyboard = useKeyboardDrivenScroll(scrollViewRef);
    const messageBoxRef = useRef<ComponentRef<typeof View>>(null);
    const isFocusedRef = useRef(false);

    const scrollToMessage: ReturnType<UseScrollToInviteMessage>['scrollToMessage'] = (options) => {
        const content = scrollViewRef.current?.getInnerViewRef?.();
        if (!isFocusedRef.current || !content) {
            return;
        }
        messageBoxRef.current?.measureLayout(content, (_x, y, _width, messageHeight) => {
            scrollViewRef.current?.measure((_scrollX, _scrollY, _scrollWidth, visibleHeight) => {
                // In landscape the message can be taller than the space above the keyboard. Going back to its top would then hide the last line, so the user's own scroll stays.
                if (options && messageHeight > visibleHeight) {
                    return;
                }
                scrollWithKeyboard(y, options);
            });
        });
    };

    const startScrolling = () => {
        isFocusedRef.current = true;
        scrollToMessage();
    };

    const stopScrolling = () => {
        isFocusedRef.current = false;
    };

    return {scrollViewRef, messageBoxRef, startScrolling, stopScrolling, scrollToMessage};
};

export default useScrollToInviteMessage;
