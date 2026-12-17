// One tab's content inside TabSwipeArea. It places itself from its slot and the shared position, so the swipe moves
// all panes on the UI thread and a pane that becomes the active one does not have to move or mount again.
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import {StyleSheet} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';

type TabPaneProps = {
    children: ReactNode;
    slot: number;

    /** The slot at the left edge of the area. It is a fraction while the content is between two panes. */
    position: SharedValue<number>;

    /** Whether the pane shows the tab the user is on, and not one that peeks in during a swipe */
    isCurrent: boolean;

    isTouchable: boolean;
};

function TabPane({children, slot, position, isCurrent, isTouchable}: TabPaneProps) {
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const paneStyle = useAnimatedStyle(() => ({transform: [{translateX: (slot - position.get()) * windowWidth}]}));

    return (
        <Animated.View
            style={[StyleSheet.absoluteFill, styles.appBG, paneStyle]}
            pointerEvents={isTouchable ? 'auto' : 'none'}
            accessibilityElementsHidden={!isCurrent}
            importantForAccessibility={isCurrent ? 'auto' : 'no-hide-descendants'}
            collapsable={false}
        >
            {children}
        </Animated.View>
    );
}

export default TabPane;
