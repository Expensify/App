import {useMenuItemSharedBackground} from '@components/MenuItem/MenuItemContext';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

import type {MenuItemRowBaseProps} from './MenuItemRootBase';

import MenuItemRootBase from './MenuItemRootBase';

type MenuItemSharedBackgroundRootProps = MenuItemRowBaseProps & {
    /** Styles layered on top of the row's own. The `MenuItem.SharedBackground` around it paints the background. */
    style?: StyleProp<ViewStyle>;
};

/** The pressable row inside a `MenuItem.SharedBackground`, which tracks its hover and paints its background together with the content under it */
function MenuItemSharedBackgroundRoot(props: MenuItemSharedBackgroundRootProps) {
    const {isHovered, reportPress} = useMenuItemSharedBackground();

    return (
        <MenuItemRootBase
            {...props}
            isHovered={isHovered}
            onPressChange={reportPress}
        />
    );
}

export default MenuItemSharedBackgroundRoot;
export type {MenuItemSharedBackgroundRootProps};
