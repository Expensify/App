import type {VerticalBarEdge} from '@expensify/nitro-utils';

import {WindowBarsNitroModule} from '@expensify/nitro-utils';
import {useSyncExternalStore} from 'react';

const subscribe = (onChange: () => void) => WindowBarsNitroModule.addChangeListener(onChange);

const getVerticalBarEdge = () => WindowBarsNitroModule.verticalBarEdge;

/**
 * The side edge of the vertical bar: the column a foldable iPhone gives the status bar, the tab bar and the bar items,
 * folded or open in landscape. It is unspecified whenever the window's trait collection names no edge for it. The app is
 * always laid out left to right, so the leading edge is the left one.
 */
function useVerticalBarEdge(): VerticalBarEdge {
    return useSyncExternalStore(subscribe, getVerticalBarEdge, getVerticalBarEdge);
}

export default useVerticalBarEdge;
