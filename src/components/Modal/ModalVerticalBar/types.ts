import type {ReactNode} from 'react';

type ModalVerticalBarProps = {
    /** What the modal shows: its backdrop and content, or only its content */
    children: ReactNode;

    /** Whether the modal is closing: content gone, modal still covers the screen */
    isClosing?: boolean;
};

export default ModalVerticalBarProps;
