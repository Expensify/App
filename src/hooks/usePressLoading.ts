import Log from '@libs/Log';

import {NavigationContext} from '@react-navigation/core';
import {useContext, useEffect, useRef, useState} from 'react';

/**
 * How long the work waits for a frame that may never come, because browsers draw nothing while the tab is hidden.
 * A slow phone can need a few hundred milliseconds to draw the spinner (the wait reached 366 ms with the CPU slowed down 10 times),
 * and a shorter wait would start the work before that.
 */
const MAX_FRAME_WAIT_MS = 1000;

type UsePressLoadingOptions = {
    /** External loading flag (e.g. driven by Onyx). Defaults to false. */
    isLoading?: boolean;
    /** Reset the pressed state when the screen regains navigation focus. Defaults to true. */
    resetOnFocus?: boolean;
};

/**
 * Paints the loading state, then runs `runAfterPaint` right after the next frame, so a JS-blocking handler still gives
 * immediate feedback. The promise it gives back resolves once the work settles.
 */
type StartWithLoading = (runAfterPaint: () => void | Promise<void>) => Promise<void>;

type UsePressLoadingReturn = {
    /** True while the button press is pending or the external loading flag is set, so the spinner stays visible. */
    isLoading: boolean;
    /** Call instead of a bare press handler to show the spinner immediately on press. */
    startWithLoading: StartWithLoading;
};

type Press = {
    isWaitingForFrame: boolean;
    /** Ends the wait for the frame early. Does nothing once the wait is over. */
    startNow: () => void;
};

/** Resolves once the next frame is drawn, or after `MAX_FRAME_WAIT_MS` when the browser draws none. */
function waitForNextPaint(): Promise<void> {
    return new Promise((resolve) => {
        // Safari can run a zero timeout before it draws the spinner, so the wait starts from the next frame
        requestAnimationFrame(() => setTimeout(resolve, 0));
        // In a hidden tab the work can't wait for the user to come back, because they may close it
        setTimeout(resolve, MAX_FRAME_WAIT_MS);
    });
}

/** Shows a spinner the moment a button is pressed, before the real work runs. */
function usePressLoading({isLoading = false, resetOnFocus = true}: UsePressLoadingOptions = {}): UsePressLoadingReturn {
    const [isPressed, setIsPressed] = useState(false);
    // The press in flight, set synchronously so a second press before React commits isPressed is ignored
    const activePressRef = useRef<Press | null>(null);
    const navigationContext = useContext(NavigationContext);

    // Hands the loading state over from the pressed flag to the external isLoading once it turns true
    if (isPressed && isLoading) {
        setIsPressed(false);
    }

    const release = (press: Press, shouldClear: boolean) => {
        if (activePressRef.current !== press) {
            return;
        }
        activePressRef.current = null;
        if (shouldClear) {
            setIsPressed(false);
        }
    };

    // Defer the work until the frame with the spinner is drawn, because the consumer code may block the JS thread.
    const startWithLoading: StartWithLoading = async (runAfterPaint) => {
        if (activePressRef.current) {
            return;
        }
        const {promise: leavePromise, resolve: startNow} = Promise.withResolvers<void>();
        const press: Press = {isWaitingForFrame: true, startNow};
        activePressRef.current = press;
        setIsPressed(true);
        // Once the user leaves the screen nobody sees the spinner, and what they do next must find the work done
        const unsubscribeBlur = navigationContext?.addListener('blur', () => startNow());
        await Promise.race([waitForNextPaint(), leavePromise]);
        unsubscribeBlur?.();
        press.isWaitingForFrame = false;
        try {
            await runAfterPaint();
        } catch (error) {
            release(press, true);
            Log.alert('[usePressLoading] Press handler failed', {error: String(error)});
            return;
        }
        requestAnimationFrame(() => release(press, navigationContext?.isFocused() ?? true));
    };

    // A closed panel takes its screens away without a blur event, and a button can go away by itself
    useEffect(() => () => activePressRef.current?.startNow(), []);

    useEffect(() => {
        if (!resetOnFocus || !isPressed || !navigationContext) {
            return;
        }
        return navigationContext.addListener('focus', () => {
            // The work of this press is still going to run, so a second press would run it twice
            if (activePressRef.current?.isWaitingForFrame) {
                return;
            }
            activePressRef.current = null;
            setIsPressed(false);
        });
    }, [resetOnFocus, isPressed, navigationContext]);

    return {isLoading: isPressed || isLoading, startWithLoading};
}

export default usePressLoading;
export type {StartWithLoading};
