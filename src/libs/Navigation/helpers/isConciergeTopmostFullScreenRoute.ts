import NAVIGATORS from '@src/NAVIGATORS';

import getTopmostFullScreenRoute from './getTopmostFullScreenRoute';

/** Whether the Concierge page is the screen the user is on, with any modal opened over it */
function isConciergeTopmostFullScreenRoute(): boolean {
    return getTopmostFullScreenRoute()?.name === NAVIGATORS.CONCIERGE_SPLIT_NAVIGATOR;
}

export default isConciergeTopmostFullScreenRoute;
