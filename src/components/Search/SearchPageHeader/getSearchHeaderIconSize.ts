import type IconSize from '@components/Icon/types';

import CONST from '@src/CONST';

/** Returns the icon size of the Filters and Display icon buttons. */
function getSearchHeaderIconSize(isMediumScreenWidth: boolean, shouldUseNarrowLayout: boolean): IconSize | undefined {
    // A narrow pane on a medium screen uses the narrow button, so check the narrow layout first
    if (shouldUseNarrowLayout) {
        return CONST.ICON_SIZE.SMALL;
    }
    if (isMediumScreenWidth) {
        return CONST.ICON_SIZE.EXTRA_SMALL;
    }
    return undefined;
}

export default getSearchHeaderIconSize;
