import type {ExpenseSwipeControls} from '@components/ExpenseSwipe/types';

// Web has no swipe between expenses, so the arrows in a report's header have nothing to share with the content below it.
import type ChildrenProps from '@src/types/utils/ChildrenProps';

function ExpenseSwipeProvider({children}: ChildrenProps) {
    return children;
}

function useExpenseSwipeControls(): ExpenseSwipeControls | null {
    return null;
}

/** With a null ref `useImperativeHandle` does nothing, so the arrows never build their controls */
function useExpenseSwipeControlsRef(): ((controls: ExpenseSwipeControls | null) => void) | null {
    return null;
}

export default ExpenseSwipeProvider;
export {useExpenseSwipeControls, useExpenseSwipeControlsRef};
