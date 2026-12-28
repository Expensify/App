/** Bottom inset the report footer adds itself when the screen runs edge to edge behind the glass composer. It adds nothing when the screen already pads the bottom. */
import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import {useContext} from 'react';

function useReportFooterBottomSafeArea() {
    const {paddingBottom} = useSafeAreaPaddings();
    const isBottomPaddingAppliedByScreen = useContext(ScreenWrapperStatusContext)?.isSafeAreaBottomPaddingApplied ?? false;
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: isFloatingButtonGlassAvailable && !isBottomPaddingAppliedByScreen,
    });

    return {bottomSafeAreaPadding: isFloatingButtonGlassAvailable ? paddingBottom : 0, bottomSafeAreaPaddingStyle};
}

export default useReportFooterBottomSafeArea;
