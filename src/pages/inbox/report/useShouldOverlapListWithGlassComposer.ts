import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useOnyx from '@hooks/useOnyx';

import ONYXKEYS from '@src/ONYXKEYS';

import useShouldHideComposer from './useShouldHideComposer';

function useShouldOverlapListWithGlassComposer(reportID: string | undefined) {
    const shouldHideComposer = useShouldHideComposer(reportID);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    const {shouldShowWelcome: shouldShowConciergeWelcome} = useConciergeAskState(reportID);
    return isFloatingButtonGlassAvailable && !shouldHideComposer && !isComposerFullSize && !shouldShowConciergeWelcome;
}

export default useShouldOverlapListWithGlassComposer;
