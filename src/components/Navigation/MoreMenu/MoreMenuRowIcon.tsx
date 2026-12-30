/**
 * The icon of a More menu row, with the dot the bar draws on its tab and the bar's selected color. It takes the row's
 * press and background from the row it sits in.
 */
import {useMenuItemConfig, useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';
import getTabIconFill from '@components/Navigation/NavigationTabBar/getTabIconFill';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';

import getButtonState from '@libs/getButtonState';
import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';

import MoreMenuItemIcon from './MoreMenuItemIcon';

type MoreMenuRowIconProps = {
    itemID: MoreMenuItemID;
    src: IconAsset;

    /** Whether the row opens the screen the user is on, which draws the icon in the bar's selected color */
    isActive: boolean;

    /** The status dot of the row's destination */
    indicatorColor?: string;

    testID?: string;
};

function MoreMenuRowIcon({itemID, src, isActive, indicatorColor, testID}: MoreMenuRowIconProps) {
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {isFocused} = useMenuItemConfig();
    const {isHovered, isPressed} = useMenuItemInteraction();
    // The ring around the dot takes the background Root paints for the row's state, so it reads as a gap cut out of the icon.
    // A row at rest shows its own background, the active highlight or the card.
    const {backgroundColor: stateBackgroundColor} = StyleUtils.getButtonBackgroundColorStyle(getButtonState({isActive: isFocused || isHovered, isPressed}), true);
    const restingBackgroundColor = isActive ? theme.activeComponentBG : theme.componentBG;

    return (
        <MoreMenuItemIcon
            itemID={itemID}
            src={src}
            fill={getTabIconFill(isActive, isPressed, theme)}
            indicatorColor={indicatorColor}
            backgroundColor={typeof stateBackgroundColor === 'string' ? stateBackgroundColor : restingBackgroundColor}
            testID={testID}
        />
    );
}

export default MoreMenuRowIcon;
