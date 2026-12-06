import type {LottieViewProps as LottieViewNativeProps} from 'lottie-react-native';
import type {ForwardedRef} from 'react';

/** The playback controls <Lottie> and its consumers use, implemented on every platform */
type LottieViewRef = {
    /** Starts playback, jumping to `startFrame` first when one is given */
    play: (startFrame?: number) => void;
    pause: () => void;
};

type LottieViewProps = LottieViewNativeProps & {
    ref?: ForwardedRef<LottieViewRef | null>;
};

export type {LottieViewProps, LottieViewRef};
