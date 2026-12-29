import Accessibility from '@libs/Accessibility';
import ComposerFocusManager from '@libs/ComposerFocusManager';
import getPlatform from '@libs/getPlatform';
import {moveSelectionToEnd, scrollToBottom} from '@libs/InputUtils';
import isWindowReadyToFocus from '@libs/isWindowReadyToFocus';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {RootNavigatorParamList} from '@libs/Navigation/types';
import {shouldSkipAutoFocusDueToExistingFocus} from '@libs/NavigationFocusReturn';
import {Priorities, resetCycle, tryClaim} from '@libs/ScreenFocusArbiter';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {useSplashScreenState} from '@src/SplashScreenStateContext';

import type {ComponentRef, RefObject} from 'react';
import type {TextInput} from 'react-native';

import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {useCallback, useEffect, useRef, useState} from 'react';

import useIsInLandscapeMode from './useIsInLandscapeMode';
import useOnyx from './useOnyx';
import useSidePanelState from './useSidePanelState';

type UseAutoFocusInput = {
    inputCallbackRef: (ref: ComponentRef<typeof TextInput> | null) => void;
    inputRef: RefObject<ComponentRef<typeof TextInput> | null>;
    cancelAutoFocus: () => void;
};

type TransitionNavigation = Pick<PlatformStackNavigationProp<RootNavigatorParamList>, 'addListener'>;

/**
 * With shouldFocusOnce, autofocus is limited to the screen's first visit, even if the user leaves before focus is ready.
 * Pass the enclosing stack when it animates the panel independently of the input's screen.
 */
export default function useAutoFocusInput(isMultiline = false, shouldFocusOnce = false, transitionNavigation?: TransitionNavigation): UseAutoFocusInput {
    const [isInputInitialized, setIsInputInitialized] = useState(false);
    const [isScreenTransitionEnded, setIsScreenTransitionEnded] = useState(false);
    const [modal] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL);
    const isPopoverVisible = modal?.willAlertModalBecomeVisible && modal?.isPopover;
    const isInLandscapeMode = useIsInLandscapeMode();
    const isScreenReaderEnabled = Accessibility.useScreenReaderStatus();

    const {splashScreenState} = useSplashScreenState();
    const navigation = useNavigation<PlatformStackNavigationProp<RootNavigatorParamList>>();

    const inputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
    const transitionEndTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const isAutoFocusCancelledRef = useRef(false);
    const hasFinishedInitialFocusRef = useRef(false);

    useEffect(() => {
        if (!shouldFocusOnce) {
            return;
        }
        // Effect cleanup can run while the screen is still active, so only a navigation blur ends the visit.
        return navigation.addListener('blur', () => {
            hasFinishedInitialFocusRef.current = true;
        });
    }, [navigation, shouldFocusOnce]);

    const clearTransitionEndTimeout = () => {
        if (!transitionEndTimeoutRef.current) {
            return;
        }
        clearTimeout(transitionEndTimeoutRef.current);
        transitionEndTimeoutRef.current = null;
    };

    const cancelAutoFocus = () => {
        isAutoFocusCancelledRef.current = true;
        clearTransitionEndTimeout();
        setIsScreenTransitionEnded(false);
    };

    useEffect(() => {
        if (
            (shouldFocusOnce && hasFinishedInitialFocusRef.current) ||
            isScreenReaderEnabled ||
            !isScreenTransitionEnded ||
            !isInputInitialized ||
            !inputRef.current ||
            splashScreenState !== CONST.BOOT_SPLASH_STATE.HIDDEN ||
            isPopoverVisible ||
            isInLandscapeMode
        ) {
            return;
        }
        const focusTaskHandle = TransitionTracker.runAfterTransitions({
            callback: () => {
                if (inputRef.current && isMultiline) {
                    moveSelectionToEnd(inputRef.current);
                }
                isWindowReadyToFocus().then(() => {
                    // Null-ref claim would block fallbacks on the destination screen.
                    const input = inputRef.current;
                    if (!input || (shouldFocusOnce && hasFinishedInitialFocusRef.current)) {
                        return;
                    }
                    // The user may have selected a different field while the screen was opening.
                    if (shouldFocusOnce && ComposerFocusManager.getActiveInput()) {
                        hasFinishedInitialFocusRef.current = true;
                        return;
                    }
                    if (shouldSkipAutoFocusDueToExistingFocus()) {
                        return;
                    }
                    if (!tryClaim(Priorities.AUTO)) {
                        return;
                    }
                    // Silent no-op (RN-Web TextInput hidden/disabled) leaves AUTO claimed; release so INITIAL/RETURN aren't blocked for 2s.
                    const beforeActive = typeof document !== 'undefined' ? document.activeElement : null;
                    if (shouldFocusOnce) {
                        hasFinishedInitialFocusRef.current = true;
                    }
                    input.focus();
                    if (beforeActive !== null && document.activeElement === beforeActive) {
                        resetCycle();
                    }
                });
                setIsScreenTransitionEnded(false);
            },
        });

        return () => {
            focusTaskHandle.cancel();
        };
    }, [isScreenReaderEnabled, isMultiline, isScreenTransitionEnded, isInputInitialized, splashScreenState, isPopoverVisible, isInLandscapeMode, shouldFocusOnce]);

    useFocusEffect(
        useCallback(() => {
            if (shouldFocusOnce && hasFinishedInitialFocusRef.current) {
                return;
            }
            isAutoFocusCancelledRef.current = false;
            setIsScreenTransitionEnded(false);
            // On Android a slow screen can accept focus before it can open the keyboard, consuming the only focus attempt.
            if (!shouldFocusOnce || getPlatform() !== CONST.PLATFORM.ANDROID) {
                transitionEndTimeoutRef.current = setTimeout(() => {
                    if (isAutoFocusCancelledRef.current) {
                        return;
                    }
                    setIsScreenTransitionEnded(true);
                }, CONST.SCREEN_TRANSITION_END_TIMEOUT);
            }

            // A panel that is already open has no entry animation. Keep the fallback only until an opening starts.
            const unsubscribeTransitionStart = transitionNavigation?.addListener('transitionStart', (event) => {
                if (event?.data?.closing) {
                    return;
                }
                clearTransitionEndTimeout();
            });
            const unsubscribeTransitionEnd = (transitionNavigation ?? navigation).addListener?.('transitionEnd', (event) => {
                if (event?.data?.closing || isAutoFocusCancelledRef.current) {
                    return;
                }
                clearTransitionEndTimeout();
                setIsScreenTransitionEnded(true);
            });
            return () => {
                setIsScreenTransitionEnded(false);
                clearTransitionEndTimeout();
                unsubscribeTransitionStart?.();
                if (unsubscribeTransitionEnd) {
                    unsubscribeTransitionEnd();
                }
            };
        }, [clearTransitionEndTimeout, navigation, shouldFocusOnce, transitionNavigation]),
    );

    // Trigger focus when Side Panel transition ends
    const {isSidePanelTransitionEnded, shouldHideSidePanel} = useSidePanelState();
    const [wasSidePanelClosed, setWasSidePanelClosed] = useState(false);

    const [prevShouldHide, setPrevShouldHide] = useState(shouldHideSidePanel);
    if (prevShouldHide !== shouldHideSidePanel) {
        setPrevShouldHide(shouldHideSidePanel);
        if (shouldHideSidePanel) {
            setWasSidePanelClosed(true);
        }
    }

    const [prevSidePanelKey, setPrevSidePanelKey] = useState({isSidePanelTransitionEnded, wasSidePanelClosed});
    if (prevSidePanelKey.isSidePanelTransitionEnded !== isSidePanelTransitionEnded || prevSidePanelKey.wasSidePanelClosed !== wasSidePanelClosed) {
        setPrevSidePanelKey({isSidePanelTransitionEnded, wasSidePanelClosed});
        if (wasSidePanelClosed && isSidePanelTransitionEnded) {
            Promise.all([ComposerFocusManager.isReadyToFocus(), isWindowReadyToFocus()]).then(() => setIsScreenTransitionEnded(isSidePanelTransitionEnded));
        }
    }

    const inputCallbackRef = (ref: ComponentRef<typeof TextInput> | null) => {
        inputRef.current = ref;
        if (isInputInitialized) {
            return;
        }
        if (ref && isMultiline) {
            scrollToBottom(ref);
        }
        setIsInputInitialized(true);
    };

    return {inputCallbackRef, inputRef, cancelAutoFocus};
}
