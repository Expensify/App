/**
 * On the glass card the ring around the status dot cannot take the color behind the icon, because glass has no single
 * color, so the dot is cut out of the icon the way the native bar under the card cuts it out of its tab icons.
 */
import {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';

import useStyleUtils from '@hooks/useStyleUtils';

import {MORE_TAB_ITEM_GLYPH_NAMES} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/getNativeTabIconGlyphs';
import {getTabIcon} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {TabIconLayout} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import useTabIcons from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useTabIcons';

import variables from '@styles/variables';

import React from 'react';
import {Image} from 'react-native';

import type MoreMenuItemIconProps from './types';

import BaseMoreMenuItemIcon from './BaseMoreMenuItemIcon';

const ICON_LAYOUT: TabIconLayout = {
    glyphSize: variables.iconSizeNormal,
    iconBoxSize: variables.iconSizeNormal,
    direction: 'stacked',
};

function MoreMenuItemIcon({itemID, src, fill, indicatorColor, backgroundColor, testID}: MoreMenuItemIconProps) {
    const StyleUtils = useStyleUtils();
    const tabIcons = useTabIcons();
    const icon =
        isFloatingButtonGlassAvailable && indicatorColor ? getTabIcon(tabIcons, ICON_LAYOUT, {name: MORE_TAB_ITEM_GLYPH_NAMES[itemID], color: fill, dotColor: indicatorColor}) : undefined;

    if (icon?.type !== 'image') {
        return (
            <BaseMoreMenuItemIcon
                itemID={itemID}
                src={src}
                fill={fill}
                indicatorColor={indicatorColor}
                backgroundColor={backgroundColor}
                testID={testID}
            />
        );
    }

    return (
        <Image
            testID={testID}
            source={icon.source}
            accessibilityIgnoresInvertColors={false}
            style={StyleUtils.getWidthAndHeightStyle(variables.iconSizeNormal)}
        />
    );
}

export default MoreMenuItemIcon;
