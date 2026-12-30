import type UseSyncFocus from './types';

// The .focus() method is not supported for Pressable component on mobile platforms.
const useSyncFocus: UseSyncFocus = () => {};

export default useSyncFocus;
