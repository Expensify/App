// The filter bar of one Spend tab. It belongs to the tab's results, so a swipe between tabs moves it along with them,
// but it floats right below the header and scrolls away together with it.
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';

import React from 'react';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';

type FloatingFiltersBarProps = {
    /** How far the header is scrolled away, 0 while all of it shows and negative above that */
    topBarOffset: SharedValue<number>;

    children: ReactNode;
};

function FloatingFiltersBar({topBarOffset, children}: FloatingFiltersBarProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const headerHeight = StyleUtils.getSearchNarrowHeaderHeight(false);
    const animatedStyle = useAnimatedStyle(() => ({transform: [{translateY: headerHeight + topBarOffset.get()}]}));

    return <Animated.View style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, styles.appBG, animatedStyle]}>{children}</Animated.View>;
}

export default FloatingFiltersBar;
