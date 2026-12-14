import type UseVerticalScrollbarWidth from './types';

// Shared so the ref callback keeps its identity across renders; a new one would make lists detach and reattach their ref every render.
const NO_SCROLLBAR = {scrollbarWidth: 0, measureScrollbarRef: () => {}};

/**
 * Native scroll indicators float above the content and never take width from it.
 */
const useVerticalScrollbarWidth: UseVerticalScrollbarWidth = () => NO_SCROLLBAR;

export default useVerticalScrollbarWidth;
