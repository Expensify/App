/** The color a `ListItemPressable` row shows, for parts that cover the row and must match it. */
import type {ColorValue, StyleProp, ViewStyle} from 'react-native';
import type {AnimatedStyle} from 'react-native-reanimated';

import {StyleSheet} from 'react-native';

/** The last plain `backgroundColor` in a style. Read without flattening, since the wrapper's style can be animated. */
function getLastBackgroundColor(style: unknown): ColorValue | undefined {
    if (Array.isArray(style)) {
        const items: unknown[] = style;
        let backgroundColor: ColorValue | undefined;
        for (const item of items) {
            backgroundColor = getLastBackgroundColor(item) ?? backgroundColor;
        }
        return backgroundColor;
    }
    return !!style && typeof style === 'object' && 'backgroundColor' in style && typeof style.backgroundColor === 'string' ? style.backgroundColor : undefined;
}

/**
 * @param pressableStyle The pressable's styles, in the order the pressable layers them.
 * @param wrapperStyle Its background shows through where the pressable's own is unset or transparent.
 */
function getListItemBackgroundColor(pressableStyle: StyleProp<ViewStyle>, wrapperStyle: StyleProp<AnimatedStyle<ViewStyle>>): ColorValue | undefined {
    const pressableBackgroundColor = StyleSheet.flatten(pressableStyle)?.backgroundColor;
    if (pressableBackgroundColor !== undefined && pressableBackgroundColor !== 'transparent') {
        return pressableBackgroundColor;
    }
    return getLastBackgroundColor(wrapperStyle);
}

export default getListItemBackgroundColor;
