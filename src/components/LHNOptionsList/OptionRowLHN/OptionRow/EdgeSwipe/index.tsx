// Swiping a row is a touch gesture of the native apps, so on web the row is rendered as it is.
import type EdgeSwipeProps from './types';

function EdgeSwipe({children}: EdgeSwipeProps) {
    return children;
}

export default EdgeSwipe;
