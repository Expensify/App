import type {LottieViewProps as LottieViewNativeProps} from 'lottie-react-native';
import type {ForwardedRef} from 'react';

/** The playback controls <Lottie> and its consumers use, implemented on every platform */
type LottieViewRef = {
    /** Starts playback, jumping to `startFrame` first when one is given */
    play: (startFrame?: number) => void;
    pause: () => void;
};

/** The props <Lottie> and its consumers use. The web renderer ignores the rest of lottie-react-native's props, so they're left out here too */
type LottieViewProps = Pick<LottieViewNativeProps, 'source' | 'style' | 'webStyle' | 'testID' | 'autoPlay' | 'loop' | 'speed' | 'onAnimationLoaded' | 'onAnimationFailure'> & {
    ref?: ForwardedRef<LottieViewRef | null>;
};

export type {LottieViewProps, LottieViewRef};
