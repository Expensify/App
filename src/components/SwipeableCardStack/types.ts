import type {ReactNode} from 'react';

type SwipeDirection = 'left' | 'right';

type SwipeableCardStackHandle = {
    /** Flies the top card off in the given direction, then runs that direction's handler */
    swipe: (direction: SwipeDirection) => void;
};

type SwipeableCard = {
    /** What the card shows, such as an expense's ID, which keeps the card mounted as it moves up the stack */
    id: string;

    content: ReactNode;
};

export type {SwipeableCard, SwipeableCardStackHandle, SwipeDirection};
