import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

import shouldShowBottomDockedModalAsCard from '@libs/shouldShowBottomDockedModalAsCard';

/**
 * Whether the feature training is shown at its own fixed width: a centered modal in a wide web window, or a bottom docked
 * card in a tablet or an unfolded foldable phone held sideways. Otherwise it is a sheet across the window, which its
 * content fills. A tablet held upright is wider than the mobile breakpoint too, but shows the sheet.
 */
function useHasFixedWidth(): boolean {
    // The modal sizes itself by isSmallScreenWidth (see BaseModal), so the same value decides here, not shouldUseNarrowLayout.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {onboardingIsMediumOrLargerScreenWidth, isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const {windowWidth, windowHeight} = useWindowDimensions();

    if (isSmallScreenWidth) {
        return shouldShowBottomDockedModalAsCard({windowWidth, windowHeight, isSmallScreenWidth, isInLandscapeMode});
    }
    return onboardingIsMediumOrLargerScreenWidth;
}

export default useHasFixedWidth;
