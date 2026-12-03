import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import type TabBarAccessibilityContainerProps from './types';

/** The container takes over the content style, so the tabs keep their position and their measured x stays relative to the scroll content. */
const SHOULD_TAKE_CONTENT_STYLE = true;

/**
 * VoiceOver reads the tab role and position of each item only when its direct container has the tab bar trait, which React Native sets for the tabbar role alone.
 * The tabs can't take it from the ScrollView, because iOS mounts them inside the scroll view's own content view.
 */
function TabBarAccessibilityContainer({children, isTabList, style}: TabBarAccessibilityContainerProps) {
    const styles = useThemeStyles();

    if (!isTabList) {
        return children;
    }

    return (
        <View
            // Otherwise React Native removes this view and its tabbar role with it
            collapsable={false}
            accessibilityRole="tabbar"
            style={[styles.flexRow, style]}
        >
            {children}
        </View>
    );
}

export default TabBarAccessibilityContainer;
export {SHOULD_TAKE_CONTENT_STYLE};
