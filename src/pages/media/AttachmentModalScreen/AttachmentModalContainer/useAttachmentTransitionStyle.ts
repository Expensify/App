/**
 * Moves the attachment in and out with the animations of the `Modal` component, instead of the animation of its screen.
 * The stack starts the opening of a screen only after the screen has rendered. An attachment takes a moment to render on a slow phone, so its slide would end later than the one of a `Modal`.
 * The stack also doesn't tell the screen's animation about a close until the opening has ended, so an attachment that is closed early would stay in place until it disappears.
 */
import {getModalInAnimationStyle} from '@components/Modal/ReanimatedModal/utils';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelState from '@hooks/useSidePanelState';

import {easing} from '@libs/Animation/easing';

import CONST from '@src/CONST';

import type {ParamListBase} from '@react-navigation/native';
import type {StackNavigationProp} from '@react-navigation/stack';

import {useNavigation} from '@react-navigation/native';
import {useEffect} from 'react';
import {ReduceMotion, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

const {CENTERED_DURATION_IN_WEB, CENTERED_DURATION_OUT_WEB, NARROW_SLIDE_DURATION_IN_WEB, NARROW_SLIDE_DURATION_OUT_WEB} = CONST.MODAL.ANIMATION_TIMING;

function useAttachmentTransitionStyle() {
    const navigation = useNavigation<StackNavigationProp<ParamListBase>>();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {shouldHideSidePanel} = useSidePanelState();
    // On a narrow layout the side panel fills the window and hides as soon as an attachment opens. Without a slide the attachment
    // takes its place at once, instead of showing the page behind the panel until the slide ends.
    const progress = useSharedValue(shouldUseNarrowLayout && !shouldHideSidePanel ? 1 : 0);

    useEffect(() => {
        const openingDuration = shouldUseNarrowLayout ? NARROW_SLIDE_DURATION_IN_WEB : CENTERED_DURATION_IN_WEB;
        const closingDuration = shouldUseNarrowLayout ? NARROW_SLIDE_DURATION_OUT_WEB : CENTERED_DURATION_OUT_WEB;
        const animate = (isClosing: boolean) =>
            progress.set(
                withTiming(isClosing ? 0 : 1, {
                    duration: isClosing ? closingDuration : openingDuration,
                    easing,
                    // The Modal component animates with the reduced motion setting on as well
                    reduceMotion: ReduceMotion.Never,
                }),
            );

        let isClosing = false;
        animate(isClosing);

        return navigation.addListener('transitionStart', (event) => {
            // The stack reports its own opening too, but by then the attachment is already on its way
            if (event.data.closing === isClosing) {
                return;
            }
            isClosing = event.data.closing;
            animate(isClosing);
        });
    }, [navigation, progress, shouldUseNarrowLayout]);

    return useAnimatedStyle(() => getModalInAnimationStyle(shouldUseNarrowLayout ? 'slideInRight' : 'fadeIn')(progress.get()), [progress, shouldUseNarrowLayout]);
}

export default useAttachmentTransitionStyle;
