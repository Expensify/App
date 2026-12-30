import type {GestureResponderEvent} from 'react-native';

/** Reads where a context menu was requested: the pointer position and the pressed DOM element, which native doesn't report. */
type GetContextMenuPointer = (event: GestureResponderEvent | MouseEvent) => {
    pageX: number | undefined;
    pageY: number | undefined;
    target: Element | null;
};

export default GetContextMenuPointer;
