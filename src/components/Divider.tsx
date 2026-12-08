/**
 * A 1px horizontal line in the border color that separates groups of content. It insets 20px from the sides and leaves
 * 12px above and below, so pass `style` to change that when the container already has its own padding.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type DividerProps = {
    /** Applied after the default line style */
    style?: StyleProp<ViewStyle>;
};

function Divider({style}: DividerProps) {
    const styles = useThemeStyles();

    return <View style={[styles.dividerLine, style]} />;
}

export default Divider;
export type {DividerProps};
