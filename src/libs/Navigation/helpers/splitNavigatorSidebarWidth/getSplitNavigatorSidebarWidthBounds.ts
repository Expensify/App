/** How narrow and how wide a split navigator's LHN can be dragged in a given window. */
import type {SplitNavigatorSidebarWidthLimits} from '@libs/Navigation/AppNavigator/getSplitNavigatorSidebarWidth';

import variables from '@styles/variables';

import type PaneWidthBounds from '@src/types/utils/PaneWidthBounds';

type SplitNavigatorSidebarLayout = {
    windowWidth: number;

    navigationBarWidth: number;

    /** The LHN's width before any drag, which differs between the Inbox and the other split navigators. */
    defaultWidth: number;

    /** The LHN's own drag range, which differs between the Inbox and the other split navigators. */
    limits: SplitNavigatorSidebarWidthLimits;

    /** 0 unless the side panel is docked. A floating panel overlays the page, so it takes no width from it. */
    dockedSidePanelWidth: number;
};

/**
 * Never outside the LHN's own limits, so menus never stretch across the page.
 * Lack of room never pushes the LHN below its default, which is the width it has without the handle. Only a user's drag takes it narrower.
 * Above the default, never so wide that the central pane, squeezed between the LHN and a docked side panel, drops below its minimum width.
 * The side panel keeps its width and the LHN gives way, so opening or widening the panel never pushes the central pane off its minimum.
 */
function getSplitNavigatorSidebarWidthBounds({windowWidth, navigationBarWidth, defaultWidth, limits, dockedSidePanelWidth}: SplitNavigatorSidebarLayout): PaneWidthBounds {
    const widthBesideCentralPane = windowWidth - navigationBarWidth - dockedSidePanelWidth - variables.centralPaneMinWidth;

    return {min: limits.min, max: Math.max(defaultWidth, Math.min(limits.max, widthBesideCentralPane))};
}

export default getSplitNavigatorSidebarWidthBounds;
