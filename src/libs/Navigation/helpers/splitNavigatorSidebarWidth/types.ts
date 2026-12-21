/** What the LHN's width and the central pane's offset are styled from. Web clamps the preferred width in CSS, native renders the committed width. */
type SplitNavigatorSidebarWidthStyleParams = {
    /** The split navigator's sidebar screen, which picks the live width variable. */
    sidebarScreenName?: string;

    /** The committed width, already clamped to the bounds. */
    width: number;

    /** The saved width, or the default when none is saved, before clamping. */
    preferredWidth: number;

    minWidth: number;

    /** The width the LHN keeps when the window leaves no room for a wider one. */
    defaultWidth: number;

    /** The LHN's own cap, before the window and a docked side panel narrow it. */
    maxWidth: number;

    navigationBarWidth: number;

    /** The side panel's committed width, whether or not it's docked. */
    sidePanelWidth: number;
};

export default SplitNavigatorSidebarWidthStyleParams;
