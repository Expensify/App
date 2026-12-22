import type {GestureResponderEvent} from 'react-native';

/** Native has no DOM, so no part of a web-only type exists here. */
type WebElement<T> = Extract<T, never>;

/** On native, `onPress` only receives touch events. */
type PressEvent = GestureResponderEvent;

/** react-native-key-command calls keyboard shortcut callbacks without an event. */
type KeyboardShortcutEvent = never;

export type {KeyboardShortcutEvent, PressEvent, WebElement};
