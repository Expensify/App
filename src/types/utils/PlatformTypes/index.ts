import type {GestureResponderEvent} from 'react-native';

/** A DOM type that only exists on web, such as the element behind a ref. `never` on native. */
type WebElement<T> = T;

/** The event a Pressable `onPress` receives: react-native-web passes a DOM event for clicks and Enter or Space. */
type PressEvent = GestureResponderEvent | KeyboardEvent;

/** The event a keyboard shortcut callback receives. */
type KeyboardShortcutEvent = KeyboardEvent;

/** The event a DOM keyboard listener receives, from `document`, `window` or `addKeyDownPressListener`. */
type WebKeyboardEvent = KeyboardEvent;

export type {KeyboardShortcutEvent, PressEvent, WebElement, WebKeyboardEvent};
