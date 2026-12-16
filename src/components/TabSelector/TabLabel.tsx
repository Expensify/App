import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

// eslint-disable-next-line no-restricted-imports
import type {Animated, StyleProp, TextStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import type {TabSwipeState} from './types';

import TabStateLayer from './TabStateLayer';

type TabLabelProps = {
    title?: string;

    /** Animated opacity value while the label is in inactive state */
    inactiveOpacity?: number | Animated.AnimatedInterpolation<number>;

    /** Animated opacity value while the label is in active state */
    activeOpacity?: number | Animated.AnimatedInterpolation<number>;

    /** Whether an icon is present - used to conditionally apply margin */
    hasIcon?: boolean;

    textStyle?: StyleProp<TextStyle>;

    swipe?: TabSwipeState;
};

function TabLabel({title = '', activeOpacity = 0, inactiveOpacity = 1, hasIcon = false, textStyle, swipe}: TabLabelProps) {
    const styles = useThemeStyles();
    return (
        <View style={{maxWidth: variables.tabSelectorMaxTabLabelWidth}}>
            <TabStateLayer
                isSelectedLook
                opacity={activeOpacity}
                swipe={swipe}
            >
                <Text
                    numberOfLines={1}
                    style={[styles.tabText(true, hasIcon), textStyle]}
                >
                    {title}
                </Text>
            </TabStateLayer>
            <TabStateLayer
                isSelectedLook={false}
                opacity={inactiveOpacity}
                swipe={swipe}
                style={StyleSheet.absoluteFill}
            >
                <Text
                    numberOfLines={1}
                    style={[styles.tabText(false, hasIcon), textStyle]}
                >
                    {title}
                </Text>
            </TabStateLayer>
        </View>
    );
}

export default TabLabel;
