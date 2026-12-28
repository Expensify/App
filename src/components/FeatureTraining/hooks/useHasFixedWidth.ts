import ModalContext from '@components/Modal/ModalContext';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldShowBottomDockedModalAsCard from '@hooks/useShouldShowBottomDockedModalAsCard';

import {useContext} from 'react';

/**
 * Whether the feature training keeps its own fixed width instead of filling a sheet across the window. In a narrow layout
 * FeatureTrainingModal shows a sheet, or a card on a tablet or an unfolded foldable phone held sideways. A screen that shows
 * it through CenteredModalLayout, like AutoSubmitModal, isn't in a Modal and shows a card whenever the window is wider than
 * the mobile breakpoint, except on a phone held sideways.
 */
function useHasFixedWidth(): boolean {
    // The modal sizes itself by isSmallScreenWidth (see BaseModal), so the same value decides here, not shouldUseNarrowLayout.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {onboardingIsMediumOrLargerScreenWidth, isSmallScreenWidth} = useResponsiveLayout();
    const isInModal = !useContext(ModalContext).default;
    const shouldShowBottomDockedModalAsCard = useShouldShowBottomDockedModalAsCard();

    if (isInModal && isSmallScreenWidth) {
        return shouldShowBottomDockedModalAsCard;
    }
    return onboardingIsMediumOrLargerScreenWidth;
}

export default useHasFixedWidth;
