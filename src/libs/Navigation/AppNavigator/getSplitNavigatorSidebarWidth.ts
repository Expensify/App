import variables from '@styles/variables';

import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

/**
 * Sidebar screens whose LHN is wider than the default. The Inbox needs the extra room for message previews.
 * Both the sidebar card and the central pane offset read their width from here, so the two always agree.
 */
const WIDTH_BY_SIDEBAR_SCREEN: Record<string, number> = {
    [SCREENS.INBOX]: variables.inboxSideBarWidth,
};

function getSplitNavigatorSidebarWidth(sidebarScreenName?: string): number {
    return WIDTH_BY_SIDEBAR_SCREEN[sidebarScreenName ?? ''] ?? variables.sideBarWithLHBWidth;
}

type SplitNavigatorSidebarWidthLimits = {
    min: number;
    max: number;
};

/**
 * How far an LHN can be dragged either way from its default, before the window or a docked side panel narrows it further.
 * A hard cap keeps menus from stretching across the page, and the minimum lets a user give the central pane some room back.
 */
const WIDTH_LIMITS_BY_SIDEBAR_SCREEN: Record<string, SplitNavigatorSidebarWidthLimits> = {
    [SCREENS.INBOX]: {min: variables.inboxSideBarMinWidth, max: variables.inboxSideBarMaxWidth},
};

const DEFAULT_WIDTH_LIMITS: SplitNavigatorSidebarWidthLimits = {min: variables.sideBarWithLHBMinWidth, max: variables.sideBarWithLHBMaxWidth};

function getSplitNavigatorSidebarWidthLimits(sidebarScreenName?: string): SplitNavigatorSidebarWidthLimits {
    return WIDTH_LIMITS_BY_SIDEBAR_SCREEN[sidebarScreenName ?? ''] ?? DEFAULT_WIDTH_LIMITS;
}

/**
 * The Inbox LHN keeps its own dragged width, because its default differs from the other split navigators' and it holds different content.
 * The other LHNs are all menus on the same default, so they share one width and stay aligned when switching between them.
 */
function getSplitNavigatorSidebarWidthOnyxKey(sidebarScreenName?: string): typeof ONYXKEYS.INBOX_LHN_WIDTH | typeof ONYXKEYS.MENU_LHN_WIDTH {
    return sidebarScreenName === SCREENS.INBOX ? ONYXKEYS.INBOX_LHN_WIDTH : ONYXKEYS.MENU_LHN_WIDTH;
}

/** The widest default LHN any split navigator shows, so a layout sized against it fits beside every LHN that hasn't been dragged wider. */
const WIDEST_SPLIT_NAVIGATOR_SIDEBAR_WIDTH = Math.max(variables.sideBarWithLHBWidth, ...Object.values(WIDTH_BY_SIDEBAR_SCREEN));

export default getSplitNavigatorSidebarWidth;
export {getSplitNavigatorSidebarWidthLimits, getSplitNavigatorSidebarWidthOnyxKey, WIDEST_SPLIT_NAVIGATOR_SIDEBAR_WIDTH};
export type {SplitNavigatorSidebarWidthLimits};
