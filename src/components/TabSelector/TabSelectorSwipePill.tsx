// The background of the selected tab in a row whose content can be swiped. It is one view behind all tabs, so it can slide
// from tab to tab on the UI thread together with the content, and it scrolls the row to the tab the swipe pulls in.
import useThemeStyles from '@hooks/useThemeStyles';

import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import Animated, {useAnimatedReaction, useAnimatedStyle} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {TabLayouts, TabSelectorBaseProps} from './types';

import {useTabSelectorActions} from './TabSelectorContext';

type TabSelectorSwipePillProps = {
    activeTabKey: string | undefined;
    swipeProgress: NonNullable<TabSelectorBaseProps['swipeProgress']>;
    tabLayouts: SharedValue<TabLayouts>;
};

function TabSelectorSwipePill({activeTabKey, swipeProgress, tabLayouts}: TabSelectorSwipePillProps) {
    const styles = useThemeStyles();
    const {scrollToTab} = useTabSelectorActions();

    const pillStyle = useAnimatedStyle(() => {
        const progress = swipeProgress.get();
        const layouts = tabLayouts.get();
        const from = layouts[progress?.from ?? activeTabKey ?? ''];
        if (!from) {
            return {opacity: 0, width: 0, transform: [{translateX: 0}]};
        }
        const to = layouts[progress?.to ?? ''] ?? from;
        const ratio = progress?.ratio ?? 0;
        return {opacity: 1, width: from.width + (to.width - from.width) * ratio, transform: [{translateX: from.x + (to.x - from.x) * ratio}]};
    });

    // A swipe that slides back returns to the tab it started from, so the row scrolls back with it.
    useAnimatedReaction(
        () => swipeProgress.get()?.to ?? swipeProgress.get()?.from,
        (tabKey, previousTabKey) => {
            if (!tabKey || !previousTabKey || tabKey === previousTabKey) {
                return;
            }
            scheduleOnRN(scrollToTab, tabKey);
        },
    );

    return (
        <Animated.View
            style={[styles.tabSelectorSwipePill, pillStyle]}
            pointerEvents="none"
        />
    );
}

export default TabSelectorSwipePill;
