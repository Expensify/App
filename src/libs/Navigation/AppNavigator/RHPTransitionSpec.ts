import {isMobileSafari} from '@libs/Browser';

import CONST from '@src/CONST';

import type {StackNavigationOptions} from '@react-navigation/stack';

import {TransitionSpecs} from '@react-navigation/stack';

const RHP_WEB_TRANSITION_SPEC: StackNavigationOptions['transitionSpec'] = {
    open: {animation: 'timing', config: {duration: CONST.MODAL.ANIMATION_TIMING.RHP_DURATION_IN_WEB}},
    close: {animation: 'timing', config: {duration: CONST.MODAL.ANIMATION_TIMING.RHP_DURATION_OUT_WEB}},
};

// Safari finishes its own swipe-back transition before popstate reaches us, so animating the close re-reveals the dismissed screen.
const MOBILE_SAFARI_NARROW_TRANSITION_SPEC = {
    open: TransitionSpecs.TransitionIOSSpec,
    close: {animation: 'timing', config: {duration: 0}},
} satisfies StackNavigationOptions['transitionSpec'];

function getNarrowLayoutTransitionSpec(): StackNavigationOptions['transitionSpec'] {
    return isMobileSafari() ? MOBILE_SAFARI_NARROW_TRANSITION_SPEC : undefined;
}

export {getNarrowLayoutTransitionSpec};
export default RHP_WEB_TRANSITION_SPEC;
