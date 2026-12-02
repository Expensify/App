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
    children: ReactNode;
};

/** Scrolls the LHB tabs on short windows and fades the edges where more tabs are hidden. */
function LeftNavigationTabBarScrollView({children}: LeftNavigationTabBarScrollViewProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    // The measurements change on every scroll frame, so they live in a ref and only the fade visibility is state
    const scrollMetricsRef = useRef({offset: 0, viewportHeight: 0, contentHeight: 0});
    const [canScrollUp, setCanScrollUp] = useState(false);
    const [canScrollDown, setCanScrollDown] = useState(false);

    const updateScrollFade = (metrics: Partial<typeof scrollMetricsRef.current>) => {
        const {offset, viewportHeight, contentHeight} = {...scrollMetricsRef.current, ...metrics};
        scrollMetricsRef.current = {offset, viewportHeight, contentHeight};
        setCanScrollUp(offset > 1);
        setCanScrollDown(offset + viewportHeight < contentHeight - 1);
    };

    const fadeStyle = [styles.pAbsolute, styles.l0, styles.r0, StyleUtils.getHeight(variables.leftNavigationTabBarScrollFadeHeight)];

    return (
        <View style={styles.flex1}>
            <ScrollView
                style={styles.flex1}
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
                onLayout={(e) => updateScrollFade({viewportHeight: e.nativeEvent.layout.height})}
                onContentSizeChange={(_contentWidth, contentHeight) => updateScrollFade({contentHeight})}
                onScroll={(e) => updateScrollFade({offset: e.nativeEvent.contentOffset.y})}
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
