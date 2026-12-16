import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

import isTabletSizedWindow from '@libs/isTablet/isTabletSizedWindow';

/**
 * Returns true if the buttons should be shown in a separate line (a phone in portrait mode)
 * Returns false if the buttons should be shown in the same row as other elements, for example header buttons in the header row (a phone in landscape mode, a tablet, an unfolded foldable phone)
 */
function useShouldDisplayButtonsInSeparateLine() {
    const {shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const {windowWidth, windowHeight} = useWindowDimensions();

    // A tablet or an unfolded foldable phone uses the narrow layout too, but its window has room for the buttons next to the
    // rest of the row. The window is checked rather than the device, because a foldable phone reports itself as a phone.
    return shouldUseNarrowLayout && !isInLandscapeMode && !isTabletSizedWindow(windowWidth, windowHeight);
}

export default useShouldDisplayButtonsInSeparateLine;
