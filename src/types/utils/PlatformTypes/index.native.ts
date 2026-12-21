// eslint-disable-next-line no-restricted-imports
import type {GestureResponderEvent} from 'react-native';

/** Native has no DOM, so a web-only type is `never`. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type WebElement<T> = never;

/** On native, `onPress` only receives touch events. */
type PressEvent = GestureResponderEvent;

/** react-native-key-command calls keyboard shortcut callbacks without an event. */
type KeyboardShortcutEvent = never;

export type {KeyboardShortcutEvent, PressEvent, WebElement};
