/**
 * How the More menu card comes in above the native tab bar and goes back. One value drives the card: the native driver
 * springs it from 0 (hidden) to 1 (open) as the card grows out of the More item, and runs it back on its negative side,
 * from minus where the card stood to 0, as the card shrinks back. Each side has its own fades, so the exit is not the
 * entry played backwards.
 */
import variables from '@styles/variables';

// Animated comes from 'react-native' for its native driver. A Reanimated shared value updates the view through a commit
// per frame, which Reanimated pauses while React commits, so the exit stalled while the tab a bar press opens rendered.
// eslint-disable-next-line no-restricted-imports
import {Easing, Animated as NativeDrivenAnimated} from 'react-native';

// The exit starts at full speed, so it answers the tap at once, and slows into the fade at its end.
const EXIT_EASING = Easing.out((progress) => Easing.cubic(progress));

// The pose the exit ends in sits just short of 0, so the exit and the entry each keep their own pose at 0.
const EXIT_END = 0.001;

function startMoreMenuCardEntry(visibility: NativeDrivenAnimated.Value) {
    NativeDrivenAnimated.spring(visibility, {
        toValue: 1,
        stiffness: variables.moreMenuCardSpringStiffness,
        damping: variables.moreMenuCardSpringDamping,
        mass: 1,
        restDisplacementThreshold: 0.001,
        restSpeedThreshold: 0.001,
        useNativeDriver: true,
    }).start();
}

type MoreMenuCardExitEndCallback = Parameters<NativeDrivenAnimated.CompositeAnimation['start']>[0];

function startMoreMenuCardExit(visibility: NativeDrivenAnimated.Value, onEnd: MoreMenuCardExitEndCallback) {
    // The native driver reports where the entry stopped, which is short of 1 when the menu closes as it opens.
    visibility.stopAnimation((value) => {
        visibility.setValue(-Math.abs(value));
        NativeDrivenAnimated.timing(visibility, {toValue: 0, duration: variables.moreMenuCardOutDuration, easing: EXIT_EASING, useNativeDriver: true}).start(onEnd);
    });
}

/**
 * iOS hides the blur of liquid glass under a parent that is not fully opaque, so a fading glass card would show the screen's
 * rows through its own. The glass card grows from smaller and fades only at the very start of the entry and the end of the
 * exit, while its rows fade on their own as the glass is opaque.
 */
function getMoreMenuCardMotionStyles(visibility: NativeDrivenAnimated.Value, isGlass: boolean) {
    const hiddenScale = isGlass ? variables.moreMenuCardGlassHiddenScale : variables.moreMenuCardHiddenScale;
    const fadeShare = isGlass ? variables.moreMenuCardGlassFadeShare : variables.moreMenuCardFadeShare;
    const exitFadeShare = variables.moreMenuCardExitFadeShare;
    const transformInputRange = [-1, -EXIT_END, 0, 1];

    // The spring carries the value past 1, so the move and the scale overshoot with it while the fades stay clamped.
    return {
        cardStyle: {
            opacity: visibility.interpolate({inputRange: [-1, -exitFadeShare, 0, fadeShare, 1], outputRange: [1, 1, 0, 1, 1], extrapolate: 'clamp'}),
            transform: [
                {translateY: visibility.interpolate({inputRange: transformInputRange, outputRange: [0, variables.moreMenuCardHiddenOffset, variables.moreMenuCardHiddenOffset, 0]})},
                {scale: visibility.interpolate({inputRange: transformInputRange, outputRange: [1, hiddenScale, hiddenScale, 1]})},
            ],
        },
        rowsStyle: isGlass
            ? {
                  opacity: visibility.interpolate({
                      inputRange: [-1, -variables.moreMenuCardGlassRowsExitFadeStart, -exitFadeShare, 0, fadeShare, variables.moreMenuCardGlassRowsFadeShare, 1],
                      outputRange: [1, 1, 0, 0, 0, 1, 1],
                      extrapolate: 'clamp',
                  }),
              }
            : undefined,
    };
}

export {startMoreMenuCardEntry, startMoreMenuCardExit, getMoreMenuCardMotionStyles};
