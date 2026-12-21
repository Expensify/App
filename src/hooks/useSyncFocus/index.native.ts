import type useSyncFocusImplementation from './useSyncFocusImplementation';

// The .focus() method is not supported for Pressable component on mobile platforms.
const useSyncFocus: typeof useSyncFocusImplementation = () => {};

export default useSyncFocus;
