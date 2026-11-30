import type ReanimatedModalProps from '@components/Modal/ReanimatedModal/types';
import type {ContainerProps} from '@components/Modal/ReanimatedModal/types';
import {getModalInAnimation, getModalOutAnimation} from '@components/Modal/ReanimatedModal/utils';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';
import Animated, {Keyframe} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import GestureHandler from './GestureHandler';

function Container({
    style,
    animationInTiming = CONST.MODAL.ANIMATION_TIMING.DEFAULT_IN,
    animationOutTiming = CONST.MODAL.ANIMATION_TIMING.DEFAULT_OUT,
    onCloseCallBack,
    onOpenCallBack,
    animationIn,
    animationOut,
    type,
    onSwipeComplete,
    swipeDirection,
    swipeThreshold = 100,
    ...props
}: Partial<ReanimatedModalProps> & ContainerProps) {
    const styles = useThemeStyles();

    const AnimationIn = new Keyframe(getModalInAnimation(animationIn));
    const Entering = AnimationIn.duration(animationInTiming).withCallback(() => {
        'worklet';

        scheduleOnRN(onOpenCallBack);
    });

    const AnimationOut = new Keyframe(getModalOutAnimation(animationOut));
    const Exiting = AnimationOut.duration(animationOutTiming).withCallback(() => {
        'worklet';

        scheduleOnRN(onCloseCallBack);
    });

    return (
        <View
            style={style}
            {...props}
        >
            <GestureHandler
                swipeThreshold={swipeThreshold}
                swipeDirection={swipeDirection}
                onSwipeComplete={onSwipeComplete}
            >
                <Animated.View
                    // The wrapper spans the window, while a modal narrower than the window sits in it as a card. A tap beside
                    // the card passes through to the backdrop under it, so it closes the modal.
                    pointerEvents="box-none"
                    style={[styles.modalAnimatedContainer, type !== CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED && styles.flex1]}
                    entering={Entering}
                    exiting={Exiting}
                >
                    {props.children}
                </Animated.View>
            </GestureHandler>
        </View>
    );
}

export default Container;
