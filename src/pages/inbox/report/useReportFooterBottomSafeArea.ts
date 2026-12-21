import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import {useContext} from 'react';

function useReportFooterBottomSafeArea() {
    const {paddingBottom: bottomSafeAreaPadding} = useSafeAreaPaddings();
    const isSafeAreaBottomPaddingApplied = useContext(ScreenWrapperStatusContext)?.isSafeAreaBottomPaddingApplied ?? false;
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const shouldAddBottomSafeAreaPadding = isFloatingButtonGlassAvailable && !isSafeAreaBottomPaddingApplied;
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: shouldAddBottomSafeAreaPadding,
        addOfflineIndicatorBottomSafeAreaPadding: shouldAddBottomSafeAreaPadding && isSmallScreenWidth,
    });

    return {bottomSafeAreaPadding, bottomSafeAreaPaddingStyle};
}

export default useReportFooterBottomSafeArea;
