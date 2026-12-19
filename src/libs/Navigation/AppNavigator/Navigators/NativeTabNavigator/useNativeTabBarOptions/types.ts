type NativeTabBarOptionsParams = {
    shouldShowNativeTabBar: boolean;
    /** Whether the bar is laid out as a column along the side of the screen, as UIKit does on a foldable iPhone. */
    isTabBarVertical: boolean;
    dotColors: Record<string, string | undefined>;
    tabLabels: Record<string, string>;
};

type TabBarHorizontalInsetParams = {
    windowWidth: number;
    isInLandscapeMode: boolean;
    isTabBarVertical: boolean;
    /** Width of the icon of each item in the bar, in the order the bar shows them. */
    itemIconWidths: number[];
};

/** Distance from each side of the window to the side of the bar. */
type GetTabBarHorizontalInset = (params: TabBarHorizontalInsetParams) => number;

type TopTabBarFrameParams = {
    windowWidth: number;
    topInset: number;
    itemCount: number;
};

type TopTabBarFrame = {
    /** Distance from the left side of the window to the left side of the bar. */
    left: number;

    /** Distance from the right side of the window to the right side of the bar. */
    right: number;

    /** Distance from the top of the window to the bottom edge of the bar. */
    bottom: number;
};

/** Where a bar drawn at the top of the window is. A bar at the bottom or along a side has no such frame. */
type GetTopTabBarFrame = (params: TopTabBarFrameParams) => TopTabBarFrame | undefined;

export default NativeTabBarOptionsParams;
export type {GetTabBarHorizontalInset, GetTopTabBarFrame};
