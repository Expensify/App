/**
 * Wraps a `MenuItem.Root` together with content rendered next to it, such as a status message with its own
 * button, so the row and that content hover and press as one block. The group paints the background, and the
 * row inside it stops painting its own, so both always show the same color.
 */
import Hoverable from '@components/Hoverable';
import {MenuItemGroupContext} from '@components/MenuItem/MenuItemContext';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import getButtonState from '@libs/getButtonState';

import type {PropsWithChildren} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useState} from 'react';
import {View} from 'react-native';

type MenuItemGroupProps = PropsWithChildren<{
    /** Layout styles for the block, applied under the hover and press background */
    style?: StyleProp<ViewStyle>;
}>;

function MenuItemGroup({children, style}: MenuItemGroupProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const [isPressed, setIsPressed] = useState(false);

    return (
        <Hoverable>
            {(isHovered) => (
                <View
                    accessible={false}
                    style={[style, StyleUtils.getButtonBackgroundColorStyle(getButtonState({isActive: isHovered, isPressed}), true), isHovered && !isPressed && styles.hoveredComponentBG]}
                >
                    <MenuItemGroupContext.Provider value={{isHovered, setIsPressed}}>{children}</MenuItemGroupContext.Provider>
                </View>
            )}
        </Hoverable>
    );
}

export default MenuItemGroup;
export type {MenuItemGroupProps};
