import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

type ResponsiveLayoutOnWideRHPResult = ResponsiveLayoutResult & {
    isWideRHPDisplayedOnWideLayout: boolean;
    isSuperWideRHPDisplayedOnWideLayout: boolean;
};

type UseResponsiveLayoutOnWideRHP = () => ResponsiveLayoutOnWideRHPResult;

type UseIsDisplayedInWideRHP = (responsiveLayout: Pick<ResponsiveLayoutResult, 'isSmallScreenWidth' | 'isInNarrowPaneModal'>) => boolean;

export default ResponsiveLayoutOnWideRHPResult;
export type {UseIsDisplayedInWideRHP, UseResponsiveLayoutOnWideRHP};
