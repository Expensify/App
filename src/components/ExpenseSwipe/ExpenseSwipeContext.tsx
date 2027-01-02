// Connects the expense arrows in a report's header with the swipe over the content below it. The arrows know which expenses
// are next to the open one and how to open them, and they are not an ancestor of the content.
import type {ReactNode} from 'react';

import React, {createContext, useContext, useState} from 'react';

import type {ExpenseSwipeControls} from './types';

const ExpenseSwipeControlsContext = createContext<ExpenseSwipeControls | null>(null);
const ExpenseSwipeControlsRefContext = createContext<(controls: ExpenseSwipeControls | null) => void>(() => {});

type ExpenseSwipeProviderProps = {
    /** The screen that holds both the arrows and the expense */
    children: ReactNode;
};

function ExpenseSwipeProvider({children}: ExpenseSwipeProviderProps) {
    const [controls, setControls] = useState<ExpenseSwipeControls | null>(null);

    return (
        <ExpenseSwipeControlsRefContext value={setControls}>
            <ExpenseSwipeControlsContext value={controls}>{children}</ExpenseSwipeControlsContext>
        </ExpenseSwipeControlsRefContext>
    );
}

/** The controls of the arrows on this screen, or null while the screen shows no arrows */
function useExpenseSwipeControls() {
    return useContext(ExpenseSwipeControlsContext);
}

/** A callback ref for the arrows to hand over their controls with `useImperativeHandle` */
function useExpenseSwipeControlsRef() {
    return useContext(ExpenseSwipeControlsRefContext);
}

export default ExpenseSwipeProvider;
export {useExpenseSwipeControls, useExpenseSwipeControlsRef};
