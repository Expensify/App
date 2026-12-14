import useVerticalBarEdge from '@hooks/useVerticalBarEdge';

import {VERTICAL_BAR_EDGE} from '@expensify/nitro-utils';

/**
 * Whether the window has a vertical bar: the column a foldable iPhone gives the status bar, the tab bar and the bar items
 * along a side edge, folded or open in landscape, whenever the window's trait collection names an edge for it. Its width
 * is the side safe area inset of that edge.
 */
function useHasVerticalBar(): boolean {
    return useVerticalBarEdge() !== VERTICAL_BAR_EDGE.UNSPECIFIED;
}

export default useHasVerticalBar;
