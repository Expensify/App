import variables from '@styles/variables';

import type GetContextMenuItemStyle from './types';

/** Caps the width of a context menu row on wide screens. The row draws its own popover padding, so this only adds the width constraint */
const getContextMenuItemStyles: GetContextMenuItemStyle = (styles, windowWidth) => {
    if (windowWidth && windowWidth > variables.mobileResponsiveWidthBreakpoint) {
        return [styles.contextMenuItemPopoverMaxWidth];
    }
    return [];
};

export default getContextMenuItemStyles;
