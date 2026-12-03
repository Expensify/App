import type {ReactNode} from 'react';

type ModalVerticalBarProps = {
    /** The modal's backdrop and content, which the bar is laid over along the edge of the vertical bar */
    children: ReactNode;

    /** Whether the modal is on its way out: its content is gone, but the modal still covers the screen */
    isClosing?: boolean;
};

export default ModalVerticalBarProps;
