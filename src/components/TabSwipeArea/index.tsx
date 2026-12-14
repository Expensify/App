// Swiping between tabs is a touch gesture of the native apps, so on web the area only renders its children.
import type {TabSwipeAreaProps} from './types';

function TabSwipeArea({children}: TabSwipeAreaProps) {
    return children;
}

export default TabSwipeArea;
