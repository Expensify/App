// Swiping between tabs is a touch gesture of the native apps, so on web the area only renders the active tab.
import type {TabSwipeAreaProps} from './types';

function TabSwipeArea<TTab extends string | undefined>({activeTab, renderTab}: TabSwipeAreaProps<TTab>) {
    return renderTab(activeTab, true);
}

export default TabSwipeArea;
