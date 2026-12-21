import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type {UseIsDisplayedInWideRHP, UseResponsiveLayoutOnWideRHP} from './types';

// Super Wide and Wide RHPs are not displayed on native platforms.
const useResponsiveLayoutOnWideRHP: UseResponsiveLayoutOnWideRHP = () => {
    const responsiveLayoutValues = useResponsiveLayout();

    return {
        ...responsiveLayoutValues,
        isWideRHPDisplayedOnWideLayout: false,
        isSuperWideRHPDisplayedOnWideLayout: false,
    };
};

export default useResponsiveLayoutOnWideRHP;

const useIsDisplayedInWideRHP: UseIsDisplayedInWideRHP = () => false;

export {useIsDisplayedInWideRHP};
