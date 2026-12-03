// The .focus() method is not supported for Pressable component on mobile platforms.

const useSyncFocus = () => {};

/** Focus is never synced on mobile platforms, so no focus event comes from syncing it */
const isFocusSyncInProgress = () => false;

export default useSyncFocus;
export {isFocusSyncInProgress};
