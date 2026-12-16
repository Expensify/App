import Hoverable from '@components/Hoverable';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import getButtonState from '@libs/getButtonState';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

import type {MenuItemRowBaseProps} from './MenuItemRootBase';

import MenuItemRootBase from './MenuItemRootBase';

type MenuItemRootProps = MenuItemRowBaseProps & {
    /** Keeps the active row highlighted while a drag or keyboard interaction owns focus */
    isFocused?: boolean;

    /**
     * Styles layered on top of the row's own, e.g. to give it a bordered container. Applied
     * before the hover/press background so the row keeps its interaction feedback.
     */
    style?: StyleProp<ViewStyle>;
};

/** A menu item row that tracks its own hover and paints its own hover and press background */
function MenuItemRoot({isFocused = false, style, ...pressableProps}: MenuItemRootProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const isInteractive = !!pressableProps.onPress;
    const isDisabled = !!pressableProps.isDisabled;

    return (
        <Hoverable>
            {(isHovered) => (
                <MenuItemRootBase
                    {...pressableProps}
                    isHovered={isHovered}
                    style={({pressed}) => [
                        style,
                        StyleUtils.getButtonBackgroundColorStyle(getButtonState({isActive: isFocused || isHovered, isPressed: pressed, isDisabled, isInteractive}), true),
                        isHovered && isInteractive && !isFocused && !pressed && styles.hoveredComponentBG,
                    ]}
                />
            )}
        </Hoverable>
    );
}

export default MenuItemRoot;
export type {MenuItemRootProps};
