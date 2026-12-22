import useShouldUseFlatNavigationBar from '@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar';

/**
 * Whether the Spend tab is hidden because the user navigates with flat navigation, so copy should point to Reports instead of Spend > Reports.
 * Unlike `useShouldUseFlatNavigationBar`, which decides whether the flat navigation bar is drawn, this also covers native, where the tab bar goes flat with the beta alone.
 * Narrow web keeps the old tab bar, so on web it follows the wide flat navigation bar.
 */
function useIsSpendTabHidden() {
    return useShouldUseFlatNavigationBar();
}

export default useIsSpendTabHidden;
