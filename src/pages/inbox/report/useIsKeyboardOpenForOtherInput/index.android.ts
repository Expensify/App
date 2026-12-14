/**
 * Tells whether the keyboard is open for an input other than the report composer, like an expense's inline amount.
 * The report list then gives up its place to the keyboard and its content moves up with it, so what holds the list in
 * position has to let go meanwhile. Only Android needs this: iOS scrolls the list itself in step with the keyboard,
 * which already takes the list out of the position it was held in.
 */
import {isComposerTag} from '@pages/inbox/report/composerTags';

import {useEffect, useState} from 'react';
import {KeyboardEvents} from 'react-native-keyboard-controller';

function useIsKeyboardOpenForOtherInput(): boolean {
    const [isKeyboardOpenForOtherInput, setIsKeyboardOpenForOtherInput] = useState(false);

    useEffect(() => {
        // The keyboard only names the input it opens for in its events, and this event comes before the keyboard moves.
        // It also comes when an open keyboard moves to another input.
        const showSubscription = KeyboardEvents.addListener('keyboardWillShow', (event) => {
            setIsKeyboardOpenForOtherInput(!isComposerTag(event.target));
        });
        // The list keeps resizing until the keyboard is all the way down. keyboardDidHide can also fire mid-gesture with
        // the keyboard still partly on screen, and only the zero-height event means it is actually gone.
        const hideSubscription = KeyboardEvents.addListener('keyboardDidHide', (event) => {
            if (event.height !== 0) {
                return;
            }
            setIsKeyboardOpenForOtherInput(false);
        });
        return () => {
            showSubscription.remove();
            hideSubscription.remove();
        };
    }, []);

    return isKeyboardOpenForOtherInput;
}

export default useIsKeyboardOpenForOtherInput;
