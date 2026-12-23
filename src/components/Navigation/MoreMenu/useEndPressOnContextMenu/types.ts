/** Calls onContextMenu when the browser opens its context menu, while isActive. */
type UseEndPressOnContextMenu = (isActive: boolean, onContextMenu: () => void) => void;

export default UseEndPressOnContextMenu;
