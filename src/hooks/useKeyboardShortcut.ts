import KeyboardShortcut from '@libs/KeyboardShortcut';
import type {Shortcut as DocumentedShortcut} from '@libs/KeyboardShortcut';

import {useScreenFreezeContext} from '@navigation/PlatformStackNavigation/createPlatformStackNavigatorComponent/ScreenFreezeWrapper/ScreenFreezeContext';

import CONST from '@src/CONST';
import type {PressEvent, WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

import type {ValueOf} from 'type-fest';

import {useEffect} from 'react';

type Shortcut = ValueOf<typeof CONST.KEYBOARD_SHORTCUTS> | Pick<DocumentedShortcut, 'shortcutKey' | 'descriptionKey' | 'modifiers'>;
type KeyboardShortcutConfig = {
    /* Should we capture the event on inputs too? */
    captureOnInputs?: boolean;
    /* Should we bubble the event? */
    shouldBubble?: boolean;
    /* The position the callback should take in the stack. 0 means top priority, and 1 means less priority than the most recently added. */
    priority?: number;
    /* Should call event.preventDefault after callback? */
    shouldPreventDefault?: boolean;
    /* Do not capture key events targeting excluded nodes (i.e. do not prevent default and let the event bubble) */
    excludedNodes?: readonly string[];
    /* Is keyboard shortcut is already active */
    isActive?: boolean;
    /* Should stop propagation? */
    shouldStopPropagation?: boolean;
    /** Return false to leave the event to the remaining shortcut handlers. */
    shouldHandleEvent?: (event: WebKeyboardEvent | undefined) => boolean;
};

/**
 * Register a keyboard shortcut handler.
 * Recommendation: To ensure stability, wrap the `callback` function with the useCallback hook before using it with this hook.
 */
export default function useKeyboardShortcut(shortcut: Shortcut, callback: (e?: PressEvent) => void, config: KeyboardShortcutConfig = {}) {
    const {
        captureOnInputs = true,
        shouldBubble = false,
        priority = 0,
        shouldPreventDefault = true,

        // The "excludedNodes" array needs to be stable to prevent the "useEffect" hook from being recreated unnecessarily.
        // Hence the use of CONST.EMPTY_ARRAY.
        excludedNodes = CONST.EMPTY_ARRAY,
        isActive = true,

        // This flag is used to prevent auto submit form when press enter key on selection modal.
        shouldStopPropagation = false,
        shouldHandleEvent,
    } = config;

    const {registerFreezeDefer} = useScreenFreezeContext();
    const modifiersKey = shortcut.modifiers?.join();

    useEffect(() => {
        if (!isActive) {
            return () => {};
        }

        const unregisterFreezeDefer = registerFreezeDefer();
        const unsubscribe = KeyboardShortcut.subscribe(
            shortcut.shortcutKey,
            callback,
            shortcut.descriptionKey ?? '',
            shortcut.modifiers,
            captureOnInputs,
            shouldBubble,
            priority,
            shouldPreventDefault,
            excludedNodes,
            {shouldStopPropagation, shouldHandleEvent},
        );

        return () => {
            unsubscribe();
            unregisterFreezeDefer();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        isActive,
        callback,
        captureOnInputs,
        excludedNodes,
        priority,
        shortcut.descriptionKey,
        modifiersKey,
        shortcut.shortcutKey,
        shouldBubble,
        shouldPreventDefault,
        shouldStopPropagation,
        shouldHandleEvent,
    ]);
}
