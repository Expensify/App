import type {PressEvent} from '@src/types/utils/PlatformTypes';
import type {ViewKeyDownEvent} from '@src/types/utils/ReactNativeCompat';

/** Returns the DOM keyboard event behind a key down. React Native's own key events are not DOM events, so on native there is none. */
type GetDOMKeyboardEvent = (event: ViewKeyDownEvent) => PressEvent | undefined;

export default GetDOMKeyboardEvent;
