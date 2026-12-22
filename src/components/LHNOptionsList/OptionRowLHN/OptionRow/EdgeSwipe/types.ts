import type {ReactNode} from 'react';

type EdgeSwipeProps = {
    /** The chat the row stands for */
    reportID: string | undefined;

    isPinned: boolean;

    isUnread: boolean;

    /** The row itself */
    children: ReactNode;
};

export default EdgeSwipeProps;
