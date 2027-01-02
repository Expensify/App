import navigationRef from '@libs/Navigation/navigationRef';

import NAVIGATORS from '@src/NAVIGATORS';

import {isFullScreenName} from './isNavigatorName';

/** Whether the side panel is open, also while a modal of its own, such as the receipt preview, covers it. */
function isSidePanelOpen(): boolean {
    const topmostRoute = navigationRef.getRootState()?.routes.findLast(({name}) => name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR || isFullScreenName(name));
    return topmostRoute?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
}

export default isSidePanelOpen;
