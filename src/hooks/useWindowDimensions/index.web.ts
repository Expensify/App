import type {ResponsiveLayoutProperties} from '@components/VideoPlayerContexts/FullScreenContextProvider';
import {FullScreenActionsContext, FullScreenStateContext} from '@components/VideoPlayerContexts/FullScreenContextProvider';
import {applyFullScreenWindowLock, getLockedResponsiveLayoutResults} from '@components/VideoPlayerContexts/FullScreenContextProvider/applyFullScreenWindowLock';

import useDebouncedState from '@hooks/useDebouncedState';

import {isMobileWebKit} from '@libs/Browser';
import {isTextFieldElement} from '@libs/FormElementUtils';

import CONST from '@src/CONST';

import type {RefObject} from 'react';

import {useContext, useEffect, useRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import {Dimensions, useWindowDimensions} from 'react-native';

import type WindowDimensions from './types';

const initialViewportHeight = window.visualViewport?.height ?? window.innerHeight;

/**
 * A wrapper around React Native's useWindowDimensions hook.
 */
export default function (useCachedViewportHeight = false): WindowDimensions {
    const {isFullScreen, lockedWindowDimensionsRef} = useContext(FullScreenStateContext) ?? {
        isFullScreen: false,
        lockedWindowDimensionsRef: {current: null} as RefObject<ResponsiveLayoutProperties | null>,
    };
    const {lockWindowDimensions, unlockWindowDimensions} = useContext(FullScreenActionsContext) ?? {
        lockWindowDimensions: () => {},
        unlockWindowDimensions: () => {},
    };

    const isCachedViewportHeight = useCachedViewportHeight && isMobileWebKit();
    const cachedViewportHeightWithKeyboardRef = useRef(initialViewportHeight);
    const {width: windowWidth, height: windowHeight} = useWindowDimensions();

    const responsiveLayoutResults = getLockedResponsiveLayoutResults(windowWidth, windowHeight, Dimensions.get('screen').height);

    const [, cachedViewportHeight, setCachedViewportHeight] = useDebouncedState(windowHeight, CONST.TIMING.RESIZE_DEBOUNCE_TIME);

    const handleFocusIn = useRef((event: FocusEvent) => {
        const targetElement = event.target;
        if (isTextFieldElement(targetElement)) {
            setCachedViewportHeight(cachedViewportHeightWithKeyboardRef.current);
        }
    });

    useEffect(() => {
        if (!isCachedViewportHeight) {
            return;
        }

        const handleFocusInValue = handleFocusIn.current;
        window.addEventListener('focusin', handleFocusInValue);
        return () => {
            window.removeEventListener('focusin', handleFocusInValue);
        };
    }, [isCachedViewportHeight]);

    const handleFocusOut = useRef((event: FocusEvent) => {
        const targetElement = event.target;
        if (isTextFieldElement(targetElement)) {
            setCachedViewportHeight(initialViewportHeight);
        }
    });

    useEffect(() => {
        if (!isCachedViewportHeight) {
            return;
        }

        const handleFocusOutValue = handleFocusOut.current;
        window.addEventListener('focusout', handleFocusOutValue);
        return () => {
            window.removeEventListener('focusout', handleFocusOutValue);
        };
    }, [isCachedViewportHeight]);

    useEffect(() => {
        if (!isCachedViewportHeight) {
            return;
        }
        setCachedViewportHeight(windowHeight);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [windowHeight, isCachedViewportHeight]);

    useEffect(() => {
        if (!isCachedViewportHeight || !window.matchMedia('(orientation: portrait)').matches || windowHeight >= initialViewportHeight) {
            return;
        }
        cachedViewportHeightWithKeyboardRef.current = windowHeight;
    }, [isCachedViewportHeight, windowHeight]);

    const windowDimensions = {
        windowWidth,
        windowHeight: isCachedViewportHeight ? cachedViewportHeight : windowHeight,
        responsiveLayoutResults,
    };

    const lockedWindowDimensions = applyFullScreenWindowLock({
        windowDimensions,
        liveWindowHeight: windowHeight,
        isFullScreen,
        lockedWindowDimensions: lockedWindowDimensionsRef.current,
        lockWindowDimensions,
        unlockWindowDimensions,
    });
    if (!lockedWindowDimensions) {
        return windowDimensions;
    }

    // While locked, and once more on the render that releases the lock, return the locked size.
    return {windowWidth: lockedWindowDimensions.windowWidth, windowHeight: lockedWindowDimensions.windowHeight};
}
