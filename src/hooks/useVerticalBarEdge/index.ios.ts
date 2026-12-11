import type {VerticalBarEdge} from '@expensify/nitro-utils';

import {WindowBarsNitroModule} from '@expensify/nitro-utils';
import {useSyncExternalStore} from 'react';

const subscribe = (onChange: () => void) => WindowBarsNitroModule.addChangeListener(onChange);

const getVerticalBarEdge = () => WindowBarsNitroModule.verticalBarEdge;

/** Edge of a foldable iPhone's vertical bar, or unspecified when there is none. The app is LTR, so leading = left. */
function useVerticalBarEdge(): VerticalBarEdge {
    return useSyncExternalStore(subscribe, getVerticalBarEdge, getVerticalBarEdge);
}

export default useVerticalBarEdge;
