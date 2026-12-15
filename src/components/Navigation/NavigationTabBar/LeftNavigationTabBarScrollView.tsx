/** Keeps navigation reachable on short windows, with fades to hint at tabs beyond each edge. */
import EdgeFade from '@components/EdgeFade';
import ScrollView from '@components/ScrollView';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

type LeftNavigationTabBarScrollViewProps = {
    /** Scrollable navigation tabs; keep the fixed logo and FAB footer outside this region. */
    children: ReactNode;
};

function LeftNavigationTabBarScrollView({children}: LeftNavigationTabBarScrollViewProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    // Only fade visibility needs to trigger a render, not every scroll offset.
    const scrollMetrics = useRef({offset: 0, viewportHeight: 0, contentHeight: 0});
    const [canScrollUp, setCanScrollUp] = useState(false);
    const [canScrollDown, setCanScrollDown] = useState(false);

    const updateScrollFades = (metrics: Partial<typeof scrollMetrics.current>) => {
        const {offset, viewportHeight, contentHeight} = {...scrollMetrics.current, ...metrics};
        // Resizing can remove overflow before the next scroll event arrives.
        const clampedOffset = Math.max(0, Math.min(offset, contentHeight - viewportHeight));
        scrollMetrics.current = {offset: clampedOffset, viewportHeight, contentHeight};
        setCanScrollUp(clampedOffset > 1);
        setCanScrollDown(clampedOffset + viewportHeight < contentHeight - 1);
    };

    const fadeStyle = [styles.pAbsolute, styles.l0, styles.r0, StyleUtils.getHeight(variables.leftNavigationTabBarScrollFadeHeight)];

    return (
        <View style={[styles.flex1, styles.overflowHidden]}>
            <ScrollView
                testID="LeftNavigationTabBarScrollView"
                style={styles.flex1}
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
                onLayout={(event) => updateScrollFades({viewportHeight: event.nativeEvent.layout.height})}
                onContentSizeChange={(_width, contentHeight) => updateScrollFades({contentHeight})}
                onScroll={(event) => updateScrollFades({offset: event.nativeEvent.contentOffset.y})}
            >
                {children}
            </ScrollView>
            {canScrollUp && (
                <View
                    pointerEvents="none"
                    style={[fadeStyle, styles.t0]}
                >
                    <EdgeFade side="top" />
                </View>
            )}
            {canScrollDown && (
                <View
                    pointerEvents="none"
                    style={[fadeStyle, styles.b0]}
                >
                    <EdgeFade side="bottom" />
                </View>
            )}
        </View>
    );
}

export default LeftNavigationTabBarScrollView;
