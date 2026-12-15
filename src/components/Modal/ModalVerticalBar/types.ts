import type {ReactNode} from 'react';

type ModalVerticalBarProps = {
    /** The modal's backdrop and content */
    children: ReactNode;

    /** Whether the modal is closing: content gone, modal still covers the screen */
    isClosing?: boolean;
};

export default ModalVerticalBarProps;
