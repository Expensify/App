import type {KeyboardEvent as ReactKeyboardEvent} from 'react';
import type {GestureResponderEvent} from 'react-native';

/** Native has no DOM, so no part of a web-only type exists here. */
type WebElement<T> = Extract<T, never>;

/** On native, `onPress` only receives touch events. */
type PressEvent = GestureResponderEvent;

/** react-native-key-command calls keyboard shortcut callbacks without an event. */
type KeyboardShortcutEvent = never;

/** Native fires no DOM keyboard events, but shared handlers that only web registers still compile here, so they get the fields they read. */
type WebKeyboardEvent = Pick<ReactKeyboardEvent, 'key' | 'code' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'getModifierState' | 'preventDefault' | 'stopPropagation'> & {
    target: EventTarget | null;
    stopImmediatePropagation: () => void;
};

export type {KeyboardShortcutEvent, PressEvent, WebElement, WebKeyboardEvent};
