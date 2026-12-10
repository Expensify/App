/**
 * Calls onBlur when the screen that holds an open three-dots menu loses focus, so the caller can close the menu. Render
 * it only while the menu is open: a focus change then re-renders this component and not the menu or the row around it.
 */
import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';

type ThreeDotsMenuBlurListenerProps = {
    /** Called once the screen that holds the menu loses focus */
    onBlur: () => void;
};

function ThreeDotsMenuBlurListener({onBlur}: ThreeDotsMenuBlurListenerProps) {
    const isFocused = useIsFocused();

    const notifyBlur = useEffectEvent(onBlur);

    useEffect(() => {
        if (isFocused) {
            return;
        }
        notifyBlur();
    }, [isFocused]);

    return null;
}

export default ThreeDotsMenuBlurListener;
