import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useOnyx from '@hooks/useOnyx';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import variables from '@styles/variables';

import ONYXKEYS from '@src/ONYXKEYS';

import useShouldHideComposer from './useShouldHideComposer';

function getGlassComposerOverlap(bottomSafeAreaPadding: number) {
    return variables.chatFooterGlassOverlap + bottomSafeAreaPadding;
}

function useGlassComposerOverlap(reportID: string | undefined) {
    const shouldHideComposer = useShouldHideComposer(reportID);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    const {shouldShowWelcome: shouldShowConciergeWelcome} = useConciergeAskState(reportID);
    const {paddingBottom: bottomSafeAreaPadding} = useSafeAreaPaddings();

    if (!isFloatingButtonGlassAvailable || shouldHideComposer || isComposerFullSize || shouldShowConciergeWelcome) {
        return 0;
    }
    return getGlassComposerOverlap(bottomSafeAreaPadding);
}

export default useGlassComposerOverlap;
export {getGlassComposerOverlap};
