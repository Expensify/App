import type {ReactNode} from 'react';

type WideRHPOverlayWrapperProps = {
    children: ReactNode;

    /** Whether to render the secondary overlay under the narrower RHP. Defaults to true. Ignored on small screens and on native, where nothing is overlaid */
    shouldWrap?: boolean;
};

export default WideRHPOverlayWrapperProps;
