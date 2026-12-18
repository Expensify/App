import useIsCompactPopover from '@components/MenuItem/hooks/useIsCompactPopover';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';

import type {MenuItemIconProps} from './base/BaseMenuItemIcon';

import BaseMenuItemIcon from './base/BaseMenuItemIcon';

/** An icon glyph, filled from the row's interaction state. In a compact popover the slot narrows to the glyph, as the rows there are tighter. */
function MenuItemIcon({src, isComplete}: MenuItemIconProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const isCompactPopover = useIsCompactPopover();

    return (
        <BaseMenuItemIcon
            src={src}
            isComplete={isComplete}
            style={[styles.popoverMenuIcon, isCompactPopover && StyleUtils.getWidthStyle(variables.iconSizeNormal)]}
        />
    );
}

export default MenuItemIcon;
