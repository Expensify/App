// Lets a horizontal swipe over an open expense bring in the expense next to it. Only the native apps have it: a mobile browser
// uses the same swipe to go back and forward, so on web the expenses are opened with the arrows alone.
import type ChildrenProps from '@src/types/utils/ChildrenProps';

function ExpenseSwipe({children}: ChildrenProps) {
    return children;
}

export default ExpenseSwipe;
