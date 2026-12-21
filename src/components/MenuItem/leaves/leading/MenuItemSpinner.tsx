import useIsCompactPopover from '@components/MenuItem/hooks/useIsCompactPopover';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import React from 'react';

import BaseMenuItemSpinner from './base/BaseMenuItemSpinner';

/** A spinner occupying the same slot as MenuItem.Icon, including its narrower slot in a compact popover. */
function MenuItemSpinner() {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const isCompactPopover = useIsCompactPopover();

    return <BaseMenuItemSpinner style={[styles.popoverMenuIcon, isCompactPopover && StyleUtils.getWidthStyle(variables.iconSizeNormal)]} />;
}

export default MenuItemSpinner;
