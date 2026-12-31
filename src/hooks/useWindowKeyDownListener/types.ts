import type {WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

/** Calls the handler for every key down on the page, before any listener on the document or an element gets the event. Does nothing on native. */
type UseWindowKeyDownListener = (onKeyDown: (event: WebKeyboardEvent) => void) => void;

export default UseWindowKeyDownListener;
