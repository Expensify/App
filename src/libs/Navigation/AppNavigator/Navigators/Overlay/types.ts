import type {BaseOverlayProps} from './BaseOverlay';

type OverlayProps = Omit<BaseOverlayProps, 'shouldUseNativeStyles'>;

export default OverlayProps;
