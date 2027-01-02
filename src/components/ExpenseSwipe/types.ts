/** 1 brings in the next expense, -1 the previous one */
type SwipeDirection = 1 | -1;

/** It holds only IDs, because the data of the expense is read when a swipe starts to show it */
type SiblingExpense = {
    transactionID: string;

    /** The report the expense is on */
    reportID: string | undefined;

    /** The action that created the expense on its report */
    reportActionID: string | undefined;

    /** The expense's own thread, if it has one already */
    threadReportID: string | undefined;

    /** Opens the expense the way its arrow does */
    open: () => void;
};

/** What the previous and next arrows in the header share with the swipe */
type ExpenseSwipeControls = {
    /** Undefined when a swipe can't open it, for example because its arrow is disabled */
    previousExpense: SiblingExpense | undefined;

    /** Undefined when a swipe can't open it, for example because its arrow is disabled */
    nextExpense: SiblingExpense | undefined;

    /** Drops an open that still waits for its data, so the expense can't open after the swipe has given up on it */
    cancelOpen: () => void;
};

export type {ExpenseSwipeControls, SiblingExpense, SwipeDirection};
