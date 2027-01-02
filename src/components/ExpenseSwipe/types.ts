import type {ReactNode} from 'react';

type SwipeDirection = 1 | -1;

/** An expense next to the open one. It holds only IDs, because its data is read when the swipe starts to show it. */
type SiblingExpense = {
    transactionID: string;

    /** The report the expense is on */
    reportID: string | undefined;

    /** The action that created the expense on its report */
    reportActionID: string | undefined;

    /** The expense's own thread, if it has one already */
    threadReportID: string | undefined;
};

/** What the previous and next arrows in the header share with the swipe, so both open the same expense in the same way */
type ExpenseSwipeControls = {
    /** Undefined when the previous arrow is disabled */
    previousExpense: SiblingExpense | undefined;

    /** Undefined when the next arrow is disabled */
    nextExpense: SiblingExpense | undefined;

    openPreviousExpense: () => void;
    openNextExpense: () => void;
};

type ExpenseSwipeProps = {
    /** The content of the open expense. The component has to get a new key with each expense, so every swipe starts from rest. */
    children: ReactNode;
};

export type {ExpenseSwipeControls, ExpenseSwipeProps, SiblingExpense, SwipeDirection};
