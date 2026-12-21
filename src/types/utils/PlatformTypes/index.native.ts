import type {GestureResponderEvent} from 'react-native';

/** Native has no DOM, so a web-only type is `never`. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- T is unused on native; the signature matches the web WebElement<T>
type WebElement<T> = never;

/** On native, `onPress` only receives touch events. */
type PressEvent = GestureResponderEvent;

/** react-native-key-command calls keyboard shortcut callbacks without an event. */
type KeyboardShortcutEvent = never;

export type {KeyboardShortcutEvent, PressEvent, WebElement};
