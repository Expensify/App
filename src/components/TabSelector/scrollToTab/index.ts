import {NO_REACH} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';

import variables from '@styles/variables';

import type {ScrollToTabProps} from './types';

/** Scrolls the row just far enough to show a tab that is cut off, and returns the offset it scrolled to, or undefined when it left the row alone. */
function scrollToTab({containerX, tabX, tabWidth, animated = true, containerRef, containerWidth, safeAreaReach = NO_REACH}: ScrollToTabProps): number | undefined {
    if (!containerRef.current) {
        return undefined;
    }

    const visibleLeft = containerX + safeAreaReach.left;
    const visibleRight = containerX + containerWidth - safeAreaReach.right;
    const isTabLeftSideCut = visibleLeft > tabX;
    const isTabRightSideCut = tabX + tabWidth >= visibleRight - variables.tabSelectorScrollMarginInline;

    if (!isTabLeftSideCut && !isTabRightSideCut) {
        return undefined;
    }

    const tabCutLengthOnRight = tabX + tabWidth - visibleRight;
    const scrollX = isTabRightSideCut ? containerX + tabCutLengthOnRight + variables.tabSelectorScrollMarginInline : tabX - safeAreaReach.left - variables.tabSelectorScrollMarginInline;
    containerRef.current.scrollTo({x: scrollX, animated});
    return scrollX;
}

export default scrollToTab;
