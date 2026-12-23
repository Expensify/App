import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

/**
 * The inset, rounded hover shape of compact popover rows, for a popover row that keeps its full-size layout and so renders outside `CompactMenuContext`.
 * Small screens open these menus as full-width bottom sheets, where rows still highlight edge to edge.
 */
function useInsetPopoverMenuItemStyle() {
    const styles = useThemeStyles();
    // Same breakpoint as useIsCompactPopover, so these rows switch shape together with the compact rows next to them
    const {isSmallScreenWidth} = useResponsiveLayout(); // eslint-disable-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    return isSmallScreenWidth ? undefined : styles.insetPopoverMenuItem;
}

export default useInsetPopoverMenuItemStyle;
