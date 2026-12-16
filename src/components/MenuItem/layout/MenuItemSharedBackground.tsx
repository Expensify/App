/**
 * Tracks hover and paints the hover and press background for a `MenuItem.SharedBackgroundRoot` together with content under it,
 * e.g. a status message with its own button. The button can't go inside the row, because the row is a button itself.
 */
import Hoverable from '@components/Hoverable';
import {MenuItemSharedBackgroundContext} from '@components/MenuItem/MenuItemContext';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import getButtonState from '@libs/getButtonState';

import type {PropsWithChildren} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useState} from 'react';
import {View} from 'react-native';

type MenuItemSharedBackgroundProps = PropsWithChildren & {
    /** Styles of the block, which carries the hover and press background */
    style?: StyleProp<ViewStyle>;
};

function MenuItemSharedBackground({children, style}: MenuItemSharedBackgroundProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const [isRowPressed, setIsRowPressed] = useState(false);

    return (
        <Hoverable>
            {(isHovered) => (
                <View
                    style={[
                        style,
                        StyleUtils.getButtonBackgroundColorStyle(getButtonState({isActive: isHovered, isPressed: isRowPressed}), true),
                        isHovered && !isRowPressed && styles.hoveredComponentBG,
                    ]}
                >
                    <MenuItemSharedBackgroundContext.Provider value={{isHovered, reportPress: setIsRowPressed}}>{children}</MenuItemSharedBackgroundContext.Provider>
                </View>
            )}
        </Hoverable>
    );
}

export default MenuItemSharedBackground;
export type {MenuItemSharedBackgroundProps};
