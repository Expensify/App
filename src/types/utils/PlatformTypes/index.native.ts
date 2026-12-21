import type {ClipboardEvent as ReactClipboardEvent, FocusEvent as ReactFocusEvent, KeyboardEvent as ReactKeyboardEvent, WheelEvent as ReactWheelEvent} from 'react';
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

/** Native fires no DOM focus events. Like `WebKeyboardEvent`, it holds the fields shared listeners read. */
type WebFocusEvent = Pick<ReactFocusEvent, 'target' | 'relatedTarget'>;

/** Native fires no DOM wheel events. Like `WebKeyboardEvent`, it holds the fields shared listeners read. */
type WebWheelEvent = Pick<ReactWheelEvent, 'stopPropagation'>;

/** Native has no DOM drag and drop. This holds the fields shared code reads from a dropped item. */
type WebDataTransferItem = {
    kind: string;
    webkitGetAsEntry: () => {isDirectory: boolean} | null;
};

/** The clipboard or drag data that `WebClipboardEvent` and `WebDragEvent` carry. */
type WebDataTransfer = {
    files: ArrayLike<File>;
    items: ArrayLike<WebDataTransferItem>;
    types: readonly string[];
    getData: (format: string) => string;
    setData: (format: string, data: string) => void;
    clearData: () => void;
};

/** Native fires no DOM clipboard events. Like `WebKeyboardEvent`, it holds the fields shared listeners read. */
type WebClipboardEvent = Pick<ReactClipboardEvent, 'defaultPrevented' | 'target' | 'preventDefault'> & {
    clipboardData: WebDataTransfer | null;
};

/** Native fires no DOM drag events. Like `WebKeyboardEvent`, it holds the fields shared listeners read. */
type WebDragEvent = {
    dataTransfer: WebDataTransfer | null;
};

export type {KeyboardShortcutEvent, PressEvent, WebClipboardEvent, WebDataTransferItem, WebDragEvent, WebElement, WebFocusEvent, WebKeyboardEvent, WebWheelEvent};
