import useResponsiveLayout from './useResponsiveLayout';
import {useIsDisplayedInWideRHP} from './useResponsiveLayoutOnWideRHP';

/**
 * Whether table cells can be edited in place. Inline editing needs the wide table layout, which a narrow pane only
 * gets when it is displayed as a wide RHP. Shared by EditableCell and table edit mode so the two can't disagree.
 */
function useIsInlineEditLayout() {
    const responsiveLayout = useResponsiveLayout();
    const {isLargeScreenWidth, shouldUseNarrowLayout} = responsiveLayout;
    const isDisplayedInWideRHP = useIsDisplayedInWideRHP(responsiveLayout);
    return isLargeScreenWidth && (!shouldUseNarrowLayout || isDisplayedInWideRHP);
}

export default useIsInlineEditLayout;
