/**
 * How the More menu card comes in above the native tab bar and goes back. Two values drive the card on the native driver:
 * the entry springs from 0 (hidden) to 1 (open) as the card grows out of the More item, and the exit runs from 0 to 1
 * (gone) as the card shrinks back. Each has its own fades, so the exit is not the entry played backwards, and the card
 * shows the two multiplied, so an exit that starts before the entry has settled goes on from where the card stands.
 */
import variables from '@styles/variables';

// Animated comes from 'react-native' for its native driver. A Reanimated shared value updates the view through a commit
// per frame, which Reanimated pauses while React commits, so the exit stalled while the tab a bar press opens rendered.
// eslint-disable-next-line no-restricted-imports
import {Easing, Animated as NativeDrivenAnimated} from 'react-native';

// The exit starts at full speed, so it answers the tap at once, and slows into the fade at its end.
const EXIT_EASING = Easing.out((progress) => Easing.cubic(progress));

type MoreMenuCardVisibility = {
    /** How far the card has come in, from 0 while hidden to 1 once open */
    entry: NativeDrivenAnimated.Value;

    /** How far the card has gone out, from 0 until the menu closes to 1 once gone */
    exit: NativeDrivenAnimated.Value;
};

function createMoreMenuCardVisibility(): MoreMenuCardVisibility {
    return {entry: new NativeDrivenAnimated.Value(0), exit: new NativeDrivenAnimated.Value(0)};
}

function startMoreMenuCardEntry({entry}: MoreMenuCardVisibility) {
    NativeDrivenAnimated.spring(entry, {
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

/**
 * Starts the exit within the call, so the native driver has it before the caller goes on to navigate. The exit runs on a
 * value of its own because only the native side knows where a running entry stands, and asking it answers on the JS
 * thread, which is busy rendering the tab a bar press opens.
 */
function startMoreMenuCardExit({entry, exit}: MoreMenuCardVisibility, onEnd: MoreMenuCardExitEndCallback) {
    entry.stopAnimation();
    NativeDrivenAnimated.timing(exit, {toValue: 1, duration: variables.moreMenuCardOutDuration, easing: EXIT_EASING, useNativeDriver: true}).start(onEnd);
}

/**
 * iOS hides the blur of liquid glass under a parent that is not fully opaque, so a fading glass card would show the screen's
 * rows through its own. The glass card grows from smaller and fades only at the very start of the entry and the end of the
 * exit, while its rows fade on their own as the glass is opaque. The card moves away from the bar as it comes in, which is
 * up from a bar under it and down from a bar above it.
 */
function getMoreMenuCardMotionStyles({entry, exit}: MoreMenuCardVisibility, isGlass: boolean, isBelowTabBar = false) {
    const hiddenOffset = isBelowTabBar ? -variables.moreMenuCardHiddenOffset : variables.moreMenuCardHiddenOffset;
    const hiddenScale = isGlass ? variables.moreMenuCardGlassHiddenScale : variables.moreMenuCardHiddenScale;
    const fadeShare = isGlass ? variables.moreMenuCardGlassFadeShare : variables.moreMenuCardFadeShare;
    const exitFadeStart = 1 - variables.moreMenuCardExitFadeShare;

    // The spring carries the entry past 1, so the move and the scale overshoot with it while the fades stay clamped.
    return {
        cardStyle: {
            opacity: NativeDrivenAnimated.multiply(
                entry.interpolate({inputRange: [0, fadeShare], outputRange: [0, 1], extrapolate: 'clamp'}),
                exit.interpolate({inputRange: [exitFadeStart, 1], outputRange: [1, 0], extrapolate: 'clamp'}),
            ),
            transform: [
                {
                    translateY: NativeDrivenAnimated.add(
                        entry.interpolate({inputRange: [0, 1], outputRange: [hiddenOffset, 0]}),
                        exit.interpolate({inputRange: [0, 1], outputRange: [0, hiddenOffset]}),
                    ),
                },
                {
                    scale: NativeDrivenAnimated.multiply(
                        entry.interpolate({inputRange: [0, 1], outputRange: [hiddenScale, 1]}),
                        exit.interpolate({inputRange: [0, 1], outputRange: [1, hiddenScale]}),
                    ),
                },
            ],
        },
        rowsStyle: isGlass
            ? {
                  opacity: NativeDrivenAnimated.multiply(
                      entry.interpolate({inputRange: [fadeShare, variables.moreMenuCardGlassRowsFadeShare], outputRange: [0, 1], extrapolate: 'clamp'}),
                      exit.interpolate({inputRange: [1 - variables.moreMenuCardGlassRowsExitFadeStart, exitFadeStart], outputRange: [1, 0], extrapolate: 'clamp'}),
                  ),
              }
            : undefined,
    };
}

export {createMoreMenuCardVisibility, startMoreMenuCardEntry, startMoreMenuCardExit, getMoreMenuCardMotionStyles};
export type {MoreMenuCardVisibility};
