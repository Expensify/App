import type SplitNavigatorSidebarResizeHandleProps from './types';

/** Native has no pointer to drag the LHN's edge with, so it keeps its default width. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- shares the web props, which nothing reads here
function SplitNavigatorSidebarResizeHandle(_props: SplitNavigatorSidebarResizeHandleProps) {
    return null;
}

export default SplitNavigatorSidebarResizeHandle;
