import type {VerticalBarEdge} from '@expensify/nitro-utils';

import {WindowBarsNitroModule} from '@expensify/nitro-utils';
import {useSyncExternalStore} from 'react';

const subscribe = (onChange: () => void) => WindowBarsNitroModule.addChangeListener(onChange);

const getVerticalBarEdge = () => WindowBarsNitroModule.verticalBarEdge;

/**
 * The side edge of the window's vertical bar: the column a foldable iPhone gives the status bar, the tab bar and the bar
 * items, folded or open in landscape. It is `unspecified` while the window's trait collection names no edge for it.
 */
function useVerticalBarEdge(): VerticalBarEdge {
    return useSyncExternalStore(subscribe, getVerticalBarEdge, getVerticalBarEdge);
}

export default useVerticalBarEdge;
