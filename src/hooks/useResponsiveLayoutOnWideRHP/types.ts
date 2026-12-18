import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

type ResponsiveLayoutOnWideRHPResult = ResponsiveLayoutResult & {
    isWideRHPDisplayedOnWideLayout: boolean;
    isSuperWideRHPDisplayedOnWideLayout: boolean;
};

type UseIsDisplayedInWideRHP = (layout: Pick<ResponsiveLayoutResult, 'isSmallScreenWidth' | 'isInNarrowPaneModal'>) => boolean;

export default ResponsiveLayoutOnWideRHPResult;
export type {UseIsDisplayedInWideRHP};
