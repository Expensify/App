type FlatNavSupportalItemProps = {
    /** Keeps only the icon, so the bar can narrow to an icon rail */
    isCollapsed: boolean;

    /** Whether the user may use the switcher at all */
    isSupportAgent: boolean;

    /** Whether the row shows. The row also stays while the switcher is on screen, so the switcher keeps its anchor and can hand focus back to it. */
    isRowVisible: boolean;

    isSwitcherVisible: boolean;

    showSwitcher: () => void;

    hideSwitcher: () => void;

    /** Called once the switcher has fully closed and its modal is gone from the screen */
    onSwitcherHidden?: () => void;
};

export default FlatNavSupportalItemProps;
