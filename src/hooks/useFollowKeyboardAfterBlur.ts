import {useEffect, useState} from 'react';
import {KeyboardController, KeyboardEvents} from 'react-native-keyboard-controller';

/** Keeps a screen that lost focus with the keyboard open following the keyboard until it closes, so no keyboard padding is left behind. */
function useFollowKeyboardAfterBlur(isFocused: boolean): boolean {
    const [isFollowingKeyboardAfterBlur, setIsFollowingKeyboardAfterBlur] = useState(false);
    const [prevIsFocused, setPrevIsFocused] = useState(isFocused);
    if (isFocused !== prevIsFocused) {
        setPrevIsFocused(isFocused);
        setIsFollowingKeyboardAfterBlur(!isFocused && KeyboardController.isVisible());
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
