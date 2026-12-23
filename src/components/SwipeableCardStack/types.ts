import type CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';
import type {ValueOf} from 'type-fest';

type SwipeDirection = ValueOf<Pick<typeof CONST.SWIPE_DIRECTION, 'LEFT' | 'RIGHT'>>;

type SwipeableCardStackHandle = {
    /** Flies the top card off in the given direction, then runs that direction's handler */
    swipe: (direction: SwipeDirection) => void;
};

type SwipeableCard = {
    /** What the card shows, such as an expense's ID, which keeps the card mounted as it moves up the stack */
    id: string;

    content: ReactNode;
};

/** Measured content height of each card, by its place in the queue */
type CardHeights = Record<number, number>;

type StackLayout = {
    /** The queue place the stack has reached: the top card's place at rest, one more once the top card has left */
    progress: SharedValue<number>;

    cardHeights: SharedValue<CardHeights>;
};

export type {CardHeights, StackLayout, SwipeableCard, SwipeableCardStackHandle, SwipeDirection};
