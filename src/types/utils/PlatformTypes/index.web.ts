import type {GestureResponderEvent} from 'react-native';

/** A DOM type that only exists on web, such as the element behind a ref. `never` on native. */
type WebElement<T> = T;

/** The event a Pressable `onPress` receives: react-native-web passes a DOM event for clicks and Enter or Space. */
type PressEvent = GestureResponderEvent | KeyboardEvent;

/** The event a keyboard shortcut callback receives. */
type KeyboardShortcutEvent = KeyboardEvent;

/** The event a DOM keyboard listener receives, from `document`, `window` or `addKeyDownPressListener`. */
type WebKeyboardEvent = KeyboardEvent;

/** The event a DOM `focusin` or `focusout` listener receives. */
type WebFocusEvent = FocusEvent;

/** The event a DOM `wheel` listener receives. */
type WebWheelEvent = WheelEvent;

/** The event a DOM `copy` or `paste` listener receives. */
type WebClipboardEvent = ClipboardEvent;

/** The event a DOM drag-and-drop listener receives. */
type WebDragEvent = DragEvent;

/** One dragged or dropped item, from `dataTransfer.items`. */
type WebDataTransferItem = DataTransferItem;

export type {KeyboardShortcutEvent, PressEvent, WebClipboardEvent, WebDataTransferItem, WebDragEvent, WebElement, WebFocusEvent, WebKeyboardEvent, WebWheelEvent};
