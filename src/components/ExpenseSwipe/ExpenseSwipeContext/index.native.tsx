import type {ExpenseSwipeControls} from '@components/ExpenseSwipe/types';

// Connects the expense arrows in a report's header with the swipe over the content below it. The arrows know which expenses
// are next to the open one and how to open them, and they are not an ancestor of the content.
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {createContext, useContext, useState} from 'react';

const ExpenseSwipeControlsContext = createContext<ExpenseSwipeControls | null>(null);
const ExpenseSwipeControlsRefContext = createContext<(controls: ExpenseSwipeControls | null) => void>(() => {});

function ExpenseSwipeProvider({children}: ChildrenProps) {
    const [controls, setControls] = useState<ExpenseSwipeControls | null>(null);

    return (
        <ExpenseSwipeControlsRefContext value={setControls}>
            <ExpenseSwipeControlsContext value={controls}>{children}</ExpenseSwipeControlsContext>
        </ExpenseSwipeControlsRefContext>
    );
}

/** Null while the arrows are not mounted. When they are mounted but hidden, both expenses are undefined. */
function useExpenseSwipeControls() {
    return useContext(ExpenseSwipeControlsContext);
}

/** A callback ref for the arrows to hand over their controls with `useImperativeHandle` */
function useExpenseSwipeControlsRef() {
    return useContext(ExpenseSwipeControlsRefContext);
}

export default ExpenseSwipeProvider;
export {useExpenseSwipeControls, useExpenseSwipeControlsRef};
