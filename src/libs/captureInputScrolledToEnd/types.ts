import type {HostInstance} from 'react-native';

/**
 * Checks whether the input inside `content` shows the end of its text. A validation error can shrink it after it loses focus.
 * Returns a function that scrolls it back to the end after a resize, or undefined when there is nothing to keep.
 */
type CaptureInputScrolledToEnd = (content: HostInstance | null, shouldIncludeUnfocusedInput?: boolean) => (() => void) | undefined;

export default CaptureInputScrolledToEnd;
