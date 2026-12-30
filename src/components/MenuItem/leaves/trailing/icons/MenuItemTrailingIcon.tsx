/** A full-opacity trailing icon that follows the row's interaction and completion colors. */
import Icon from '@components/Icon';
import {useMenuItemConfig, useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import getButtonState from '@libs/getButtonState';

import variables from '@styles/variables';

import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';
import {View} from 'react-native';

type MenuItemTrailingIconProps = {
    src: IconAsset;

    /** Uses the success color while the row is enabled and interactive. */
    isComplete?: boolean;
};

function MenuItemTrailingIcon({src, isComplete}: MenuItemTrailingIconProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {isDisabled, isInteractive} = useMenuItemConfig();
    const {isHovered, isPressed} = useMenuItemInteraction();

    return (
        <View style={[styles.menuItemTrailingIcon, isDisabled && styles.cursorDisabled]}>
            <Icon
                src={src}
                fill={StyleUtils.getIconFillColor({buttonState: getButtonState({isActive: isHovered, isPressed, isComplete, isDisabled, isInteractive})})}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
        </View>
    );
}

export default MenuItemTrailingIcon;
