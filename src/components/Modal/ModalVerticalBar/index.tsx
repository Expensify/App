import type ModalVerticalBarProps from './types';

/** Only iOS has a vertical bar, so elsewhere a modal shows just its content. */
function ModalVerticalBar({children}: ModalVerticalBarProps) {
    return children;
}

export default ModalVerticalBar;
