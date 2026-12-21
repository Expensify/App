/** A split navigator LHN's committed width on a wide layout, clamped to the bounds the window and a docked side panel allow. */
import useNavigationBarWidth from '@components/Navigation/FlatNavigationBar/useNavigationBarWidth';

import getSplitNavigatorSidebarWidth, {getSplitNavigatorSidebarWidthLimits, getSplitNavigatorSidebarWidthOnyxKey} from '@libs/Navigation/AppNavigator/getSplitNavigatorSidebarWidth';
import getSplitNavigatorSidebarWidthBounds from '@libs/Navigation/helpers/splitNavigatorSidebarWidth/getSplitNavigatorSidebarWidthBounds';
import type SplitNavigatorSidebarWidthStyleParams from '@libs/Navigation/helpers/splitNavigatorSidebarWidth/types';

import type PaneWidthBounds from '@src/types/utils/PaneWidthBounds';

import lodashClamp from 'lodash/clamp';

import useOnyx from './useOnyx';
import useResponsiveLayout from './useResponsiveLayout';
import useSidePanelState from './useSidePanelState';
import useWindowDimensions from './useWindowDimensions';

type SplitNavigatorSidebarWidth = {
    width: number;
    bounds: PaneWidthBounds;
    defaultWidth: number;

    /** What the sidebar card and the central pane offset are styled from, so both always agree. */
    styleParams: SplitNavigatorSidebarWidthStyleParams;
};

/** Clamped rather than saved, so the dragged width comes back once the window grows or the side panel closes. */
function useSplitNavigatorSidebarWidth(sidebarScreenName?: string): SplitNavigatorSidebarWidth {
    const {windowWidth} = useWindowDimensions();
    const {isExtraLargeScreenWidth} = useResponsiveLayout();
    const {shouldHideSidePanel, sidePanelWidth} = useSidePanelState();
    const navigationBarWidth = useNavigationBarWidth();
    const defaultWidth = getSplitNavigatorSidebarWidth(sidebarScreenName);
    const [storedWidth] = useOnyx(getSplitNavigatorSidebarWidthOnyxKey(sidebarScreenName));

    // Only an extra large window docks the panel. A smaller one floats it over the page, which leaves the central pane its width.
    const dockedSidePanelWidth = isExtraLargeScreenWidth && !shouldHideSidePanel ? sidePanelWidth : 0;
    const limits = getSplitNavigatorSidebarWidthLimits(sidebarScreenName);
    const bounds = getSplitNavigatorSidebarWidthBounds({windowWidth, navigationBarWidth, defaultWidth, limits, dockedSidePanelWidth});
    const preferredWidth = storedWidth ?? defaultWidth;
    const width = lodashClamp(preferredWidth, bounds.min, bounds.max);

    return {width, bounds, defaultWidth, styleParams: {sidebarScreenName, width, preferredWidth, minWidth: bounds.min, defaultWidth, maxWidth: limits.max, navigationBarWidth, sidePanelWidth}};
}

export default useSplitNavigatorSidebarWidth;
