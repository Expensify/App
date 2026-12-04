import {useEffect, useState, useSyncExternalStore} from 'react';
import {KeyboardController, KeyboardEvents} from 'react-native-keyboard-controller';

// The keyboard's visibility is read when a screen renders, not followed, so keyboard events do not re-render every mounted screen
const skipSubscribing = () => () => {};

/** Keeps a screen that lost focus with the keyboard open following the keyboard until it closes, so no keyboard padding is left behind. */
function useFollowKeyboardAfterBlur(isFocused: boolean): boolean {
    const isKeyboardVisible = useSyncExternalStore(skipSubscribing, KeyboardController.isVisible);
    const [isFollowingKeyboardAfterBlur, setIsFollowingKeyboardAfterBlur] = useState(false);
    const [prevIsFocused, setPrevIsFocused] = useState(isFocused);
    if (isFocused !== prevIsFocused) {
        setPrevIsFocused(isFocused);
        setIsFollowingKeyboardAfterBlur(!isFocused && isKeyboardVisible);
    }

    useEffect(() => {
        if (!isFollowingKeyboardAfterBlur) {
            return;
        }
        const subscription = KeyboardEvents.addListener('keyboardDidHide', (event) => {
            // A swipe that starts to dismiss the keyboard and is cancelled ends with the keyboard still open
            if (event.height !== 0) {
                return;
            }
            setIsFollowingKeyboardAfterBlur(false);
        });
        return () => subscription.remove();
    }, [isFollowingKeyboardAfterBlur]);

    return isFollowingKeyboardAfterBlur;
}

export default useFollowKeyboardAfterBlur;
