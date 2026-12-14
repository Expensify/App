import type {ReactNode} from 'react';

type TabSwipeDirection = 1 | -1;

type TabSwipeAreaProps = {
    children: ReactNode;

    isEnabled: boolean;

    /** Changes when the area shows the content of another tab */
    contentKey: string | number;

    /** Whether there is a tab after (1) or before (-1) the active one */
    hasAdjacentTab: (direction: TabSwipeDirection) => boolean;

    /** Opens the tab after (1) or before (-1) the active one, the same way a tap on it would */
    onSwipe: (direction: TabSwipeDirection) => void;
};

export type {TabSwipeAreaProps, TabSwipeDirection};
