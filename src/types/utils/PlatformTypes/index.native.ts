import type {ClipboardEvent as ReactClipboardEvent, FocusEvent as ReactFocusEvent, KeyboardEvent as ReactKeyboardEvent, WheelEvent as ReactWheelEvent} from 'react';
import type {GestureResponderEvent} from 'react-native';

/** Native has no DOM, so no part of a web-only type exists here. */
type WebElement<T> = Extract<T, never>;

/** On native, `onPress` only receives touch events. */
type PressEvent = GestureResponderEvent;

/** react-native-key-command calls keyboard shortcut callbacks without an event. */
type KeyboardShortcutEvent = never;

/** Native has no DOM events, but shared handlers that only web registers still compile here. Each Web* event type lists only the fields those handlers read. */
type WebKeyboardEvent = Pick<ReactKeyboardEvent, 'key' | 'code' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'getModifierState' | 'preventDefault' | 'stopPropagation'> & {
    target: EventTarget | null;
    stopImmediatePropagation: () => void;
};

/** The fields shared `focusin` and `focusout` listeners read. */
type WebFocusEvent = Pick<ReactFocusEvent, 'target' | 'relatedTarget'>;

/** The fields shared `wheel` listeners read. */
type WebWheelEvent = Pick<ReactWheelEvent, 'stopPropagation'>;

/** The fields shared code reads from a dropped item. */
type WebDataTransferItem = {
    kind: string;
    webkitGetAsEntry: () => {isDirectory: boolean} | null;
};

/** The clipboard or drag data in `WebClipboardEvent` and `WebDragEvent`. */
type WebDataTransfer = {
    files: ArrayLike<File>;
    items: ArrayLike<WebDataTransferItem>;
    types: readonly string[];
    getData: (format: string) => string;
    setData: (format: string, data: string) => void;
    clearData: () => void;
};

/** The fields shared `copy` and `paste` listeners read. */
type WebClipboardEvent = Pick<ReactClipboardEvent, 'defaultPrevented' | 'target' | 'preventDefault'> & {
    clipboardData: WebDataTransfer | null;
};

/** The fields shared drop handlers read. */
type WebDragEvent = {
    dataTransfer: WebDataTransfer | null;
};

export type {KeyboardShortcutEvent, PressEvent, WebClipboardEvent, WebDataTransferItem, WebDragEvent, WebElement, WebFocusEvent, WebKeyboardEvent, WebWheelEvent};
