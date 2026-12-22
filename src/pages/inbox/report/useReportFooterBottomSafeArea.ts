import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

function useReportFooterBottomSafeArea() {
    const {paddingBottom} = useSafeAreaPaddings();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: isFloatingButtonGlassAvailable,
        addOfflineIndicatorBottomSafeAreaPadding: isFloatingButtonGlassAvailable && isSmallScreenWidth,
    });

    return {bottomSafeAreaPadding: isFloatingButtonGlassAvailable ? paddingBottom : 0, bottomSafeAreaPaddingStyle};
}

export default useReportFooterBottomSafeArea;
