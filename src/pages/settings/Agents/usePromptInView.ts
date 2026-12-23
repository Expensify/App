/** Keeps the line being edited in the Agents prompt above the keyboard, as the keyboard opens and after rotation */
import useIsLandscapeKeyboardOpen from '@hooks/useIsLandscapeKeyboardOpen';
import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';

import type {LayoutChangeEvent} from 'react-native';

import {useRef} from 'react';
import {useAnimatedRef} from 'react-native-reanimated';

import scrollToPromptInput from './scrollToPromptInput';

function usePromptInView() {
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const scrollWithKeyboard = useKeyboardDrivenScroll(scrollViewRef);
    const promptLayoutRef = useRef({y: 0, width: 0});
    const isPromptFocusedRef = useRef(false);
    // In phone landscape the screen runs behind the keyboard, where the bottom padding would leave a gap below the prompt
    const shouldIncludeSafeAreaPaddingBottom = !useIsLandscapeKeyboardOpen();

    const scrollToPrompt = () => {
        isPromptFocusedRef.current = true;
        scrollToPromptInput(scrollWithKeyboard, promptLayoutRef.current.y);
    };

    const stopFollowingPrompt = () => {
        isPromptFocusedRef.current = false;
    };

    // Rotation keeps focus, so the prompt is revealed again once its new layout is measured. Growing by a line only
    // changes the height, and scrolling to the prompt's top then would hide the caret line.
    const scrollToMovedPrompt = ({nativeEvent: {layout}}: LayoutChangeEvent) => {
        const hasMoved = layout.y !== promptLayoutRef.current.y || layout.width !== promptLayoutRef.current.width;
        promptLayoutRef.current = {y: layout.y, width: layout.width};
        if (isPromptFocusedRef.current && hasMoved) {
            scrollToPromptInput(scrollWithKeyboard, layout.y);
        }
    };

    return {scrollViewRef, shouldIncludeSafeAreaPaddingBottom, scrollToPrompt, stopFollowingPrompt, scrollToMovedPrompt};
}

export default usePromptInView;
