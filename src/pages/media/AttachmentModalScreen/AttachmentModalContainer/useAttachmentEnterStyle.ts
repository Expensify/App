/**
 * Moves the attachment in with the same animation as the `Modal` component. The stack starts the opening animation of a card only after the screen has rendered.
 * An attachment takes a moment to render on a slow phone, so its slide would end later than the one of a `Modal`, which starts as soon as the content mounts.
 */
import {getModalInAnimationStyle} from '@components/Modal/ReanimatedModal/utils';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelState from '@hooks/useSidePanelState';

import {easing} from '@libs/Animation/easing';

import CONST from '@src/CONST';

import {useEffect} from 'react';
import {ReduceMotion, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

const {CENTERED_DURATION_IN_WEB, NARROW_SLIDE_DURATION_IN_WEB} = CONST.MODAL.ANIMATION_TIMING;

function useAttachmentEnterStyle() {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {shouldHideSidePanel} = useSidePanelState();
    // On a narrow layout the open side panel fills the window, and the attachment takes its place without a slide (see `attachmentNarrowEnter` in useRootNavigatorScreenOptions)
    const progress = useSharedValue(shouldUseNarrowLayout && !shouldHideSidePanel ? 1 : 0);

    useEffect(() => {
        progress.set(
            withTiming(1, {
                duration: shouldUseNarrowLayout ? NARROW_SLIDE_DURATION_IN_WEB : CENTERED_DURATION_IN_WEB,
                easing,
                // The Modal component animates with the reduced motion setting on as well
                reduceMotion: ReduceMotion.Never,
            }),
        );
    }, [progress, shouldUseNarrowLayout]);

    return useAnimatedStyle(() => getModalInAnimationStyle(shouldUseNarrowLayout ? 'slideInRight' : 'fadeIn')(progress.get()), [progress, shouldUseNarrowLayout]);
}

export default useAttachmentEnterStyle;
