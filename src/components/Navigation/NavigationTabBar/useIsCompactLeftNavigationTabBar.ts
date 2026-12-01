import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

/** Whether the wide-layout LHB is too short to show every tab plus both FABs. */
function useIsCompactLeftNavigationTabBar(): boolean {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {windowHeight} = useWindowDimensions();

    return !shouldUseNarrowLayout && windowHeight < variables.leftNavigationTabBarCompactHeight;
}

export default useIsCompactLeftNavigationTabBar;
