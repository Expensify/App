/**
 * Whether a bottom docked modal is shown as a card in the middle of the window, for content that sizes itself by the
 * modal it sits in. See shouldShowBottomDockedModalAsCard for when that is.
 */
import shouldShowBottomDockedModalAsCard from '@libs/shouldShowBottomDockedModalAsCard';

import useResponsiveLayout from './useResponsiveLayout';
import useWindowDimensions from './useWindowDimensions';

function useShouldShowBottomDockedModalAsCard(): boolean {
    const {windowWidth, windowHeight} = useWindowDimensions();
    // The modal sizes itself by isSmallScreenWidth (see BaseModal), so the same value decides here, not shouldUseNarrowLayout.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();

    return shouldShowBottomDockedModalAsCard({windowWidth, windowHeight, isSmallScreenWidth, isInLandscapeMode});
}

export default useShouldShowBottomDockedModalAsCard;
