import type {LottieViewProps} from '@components/Lottie/LottieView/types';

/** The styles <Lottie> lays the animation out with: style on native, webStyle on web */
type LottiePlaceholderProps = Pick<LottieViewProps, 'style' | 'webStyle'>;

export default LottiePlaceholderProps;
