/**
 * Times the closing of the attachment screens on web like the `Modal` component, instead of the slower default of the stack.
 * The opening only dims the page behind the attachment, because the attachment moves in by itself (see useAttachmentEnterStyle).
 */
import {isMobileSafari} from '@libs/Browser';

import CONST from '@src/CONST';

import type {StackNavigationOptions} from '@react-navigation/stack';

const {CENTERED_DURATION_IN_WEB, CENTERED_DURATION_OUT_WEB, NARROW_SLIDE_DURATION_IN_WEB, NARROW_SLIDE_DURATION_OUT_WEB} = CONST.MODAL.ANIMATION_TIMING;

function getAttachmentTransitionSpec(shouldUseNarrowLayout: boolean): StackNavigationOptions['transitionSpec'] {
    if (!shouldUseNarrowLayout) {
        return {
            open: {animation: 'timing', config: {duration: CENTERED_DURATION_IN_WEB}},
            close: {animation: 'timing', config: {duration: CENTERED_DURATION_OUT_WEB}},
        };
    }

    return {
        open: {animation: 'timing', config: {duration: NARROW_SLIDE_DURATION_IN_WEB}},
        // Safari finishes its own swipe-back transition before popstate reaches us, so animating the close would show the dismissed attachment again.
        close: {animation: 'timing', config: {duration: isMobileSafari() ? 0 : NARROW_SLIDE_DURATION_OUT_WEB}},
    };
}

export default getAttachmentTransitionSpec;
