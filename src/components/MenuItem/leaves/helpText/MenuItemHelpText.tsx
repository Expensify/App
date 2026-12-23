import {MENU_ITEM_ACCESSIBILITY_ANNOUNCEMENT, useMenuItemAccessibilityAnnouncement} from '@components/MenuItem/MenuItemAccessibilityContext';
import {useMenuItemConfig} from '@components/MenuItem/MenuItemContext';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import type {MenuItemHelpTextProps} from './types';

import BaseMenuItemHelpText from './BaseMenuItemHelpText';

/** The help line of a `MenuItem.Root`, rendered under `MenuItem.Row` and inside the row's press target */
function MenuItemHelpText({message, isError = false, shouldReadErrorWithLabel = false, forwardedFSClass}: MenuItemHelpTextProps) {
    const styles = useThemeStyles();
    const {shouldAllowTextSelection} = useMenuItemConfig();
    useMenuItemAccessibilityAnnouncement(MENU_ITEM_ACCESSIBILITY_ANNOUNCEMENT.ERROR, shouldReadErrorWithLabel && isError && typeof message === 'string' ? message : undefined);

    return (
        <BaseMenuItemHelpText
            isError={isError}
            message={message}
            style={styles.menuItemError}
            messageStyle={shouldAllowTextSelection ? styles.userSelectNone : undefined}
            dataSet={shouldAllowTextSelection ? {[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true} : undefined}
            forwardedFSClass={forwardedFSClass}
        />
    );
}

export default MenuItemHelpText;
