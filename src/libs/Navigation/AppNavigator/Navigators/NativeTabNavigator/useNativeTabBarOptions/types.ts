type NativeTabBarOptionsParams = {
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

/** Distance from the bottom of the window to the top edge of the bar. Only iOS lays the bar out as a column, and only the JS bar of narrow web changes height with the orientation. */
type GetTabBarTop = (bottomInset: number, isTabBarVertical?: boolean, isInLandscapeMode?: boolean) => number;

export default NativeTabBarOptionsParams;
export type {GetTabBarHorizontalInset, GetTabBarTop};
