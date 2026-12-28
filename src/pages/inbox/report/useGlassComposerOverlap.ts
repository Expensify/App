/** Height of the message list covered by the Liquid Glass composer, so the list can scroll behind it. 0 when no glass composer floats over the list. */
import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useOnyx from '@hooks/useOnyx';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useShouldHideComposer from './useShouldHideComposer';

const GLASS_FOOTER_HEIGHT = variables.glassComposerHeight + CONST.CHAT_FOOTER_SECONDARY_ROW_HEIGHT + 2 * CONST.CHAT_FOOTER_SECONDARY_ROW_PADDING;

function useGlassComposerOverlap(reportID: string | undefined) {
    const shouldHideComposer = useShouldHideComposer(reportID);
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    const {shouldShowWelcome: shouldShowConciergeWelcome} = useConciergeAskState(reportID);
    const {paddingBottom: bottomSafeAreaPadding} = useSafeAreaPaddings();

    if (shouldHideComposer || isComposerFullSize || shouldShowConciergeWelcome) {
        return 0;
    }
    return GLASS_FOOTER_HEIGHT + bottomSafeAreaPadding;
}

export default isFloatingButtonGlassAvailable ? useGlassComposerOverlap : () => 0;
export {GLASS_FOOTER_HEIGHT};
