import type {PropsWithChildren} from 'react';

type StackedCardContentProps = PropsWithChildren<{
    /** Whether the card is behind the top one, out of reach of the keyboard and the screen reader */
    inert: boolean;
}>;

export default StackedCardContentProps;
