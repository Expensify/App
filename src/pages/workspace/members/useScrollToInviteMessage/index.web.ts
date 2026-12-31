/**
 * Browsers scroll to the line being typed by themselves, but iOS Safari leaves the message behind the keyboard until the
 * first key is pressed. So there, the form scrolls to the message once, when it gets focus.
 */
import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';

import {isMobileSafari} from '@libs/Browser';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {useRef} from 'react';
import {useAnimatedRef} from 'react-native-reanimated';

import type UseScrollToInviteMessage from './types';

const noop = () => {};

const useScrollToInviteMessage: UseScrollToInviteMessage = () => {
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const scrollWithKeyboard = useKeyboardDrivenScroll(scrollViewRef);
    const messageBoxRef = useRef<ComponentRef<typeof View>>(null);

    const startScrolling = () => {
        const content = scrollViewRef.current?.getInnerViewRef?.();
        if (!isMobileSafari() || !content) {
            return;
        }
        messageBoxRef.current?.measureLayout(content, (_x, y) => scrollWithKeyboard(y));
    };

    return {scrollViewRef, messageBoxRef, startScrolling, stopScrolling: noop, scrollToMessage: noop};
};

export default useScrollToInviteMessage;
