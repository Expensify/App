/** Uses the current viewport so resizing a desktop window also updates the navigation FABs. */
import variables from '@styles/variables';

import useResponsiveLayout from './useResponsiveLayout';
import useWindowDimensions from './useWindowDimensions';

function useIsCompactLeftNavigationTabBar(): boolean {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {windowHeight} = useWindowDimensions();

    return !shouldUseNarrowLayout && windowHeight < variables.leftNavigationTabBarCompactHeight;
}

export default useIsCompactLeftNavigationTabBar;
