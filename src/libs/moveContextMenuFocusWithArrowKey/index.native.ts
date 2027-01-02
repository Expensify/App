import type {MoveFocusWithArrowKey} from './types';

// The arrow keys only move focus after Tab navigation, which native doesn't track.
const moveMiniToolbarFocusWithArrowKey: MoveFocusWithArrowKey = () => {};
const moveFullContextMenuFocusWithArrowKey: MoveFocusWithArrowKey = () => {};

export default moveMiniToolbarFocusWithArrowKey;
export {moveFullContextMenuFocusWithArrowKey};
