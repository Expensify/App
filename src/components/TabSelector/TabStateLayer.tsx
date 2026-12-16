// The selected or the unselected look of a tab's icon or label. Both looks are stacked and fade into each other,
// on the UI thread when the tab follows a swipe.
import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
// eslint-disable-next-line no-restricted-imports
import {Animated} from 'react-native';
import Reanimated, {useAnimatedStyle} from 'react-native-reanimated';

import type {TabSwipeState} from './types';

type TabStateLayerProps = {
    children: ReactNode;

    /** Whether this is the look of the selected tab */
    isSelectedLook: boolean;

    /** Opacity of the layer in a row that does not follow a swipe */
    opacity: number | Animated.AnimatedInterpolation<number>;

    swipe?: TabSwipeState;
    style?: StyleProp<ViewStyle>;
};

type SwipeTabStateLayerProps = Omit<TabStateLayerProps, 'opacity' | 'swipe'> & {
    swipe: TabSwipeState;
};

function SwipeTabStateLayer({children, isSelectedLook, swipe, style}: SwipeTabStateLayerProps) {
    const {progress: swipeProgress, tabKey, isActive} = swipe;

    const opacityStyle = useAnimatedStyle(() => {
        const progress = swipeProgress.get();
        let selectedRatio = isActive ? 1 : 0;
        if (progress) {
            selectedRatio = 0;
            if (progress.from === tabKey) {
                selectedRatio = 1 - progress.ratio;
            } else if (progress.to === tabKey) {
                selectedRatio = progress.ratio;
            }
        }
        return {opacity: isSelectedLook ? selectedRatio : 1 - selectedRatio};
    });

    return <Reanimated.View style={[style, opacityStyle]}>{children}</Reanimated.View>;
}

function TabStateLayer({children, isSelectedLook, opacity, swipe, style}: TabStateLayerProps) {
    if (swipe) {
        return (
            <SwipeTabStateLayer
                isSelectedLook={isSelectedLook}
                swipe={swipe}
                style={style}
            >
                {children}
            </SwipeTabStateLayer>
        );
    }
    return <Animated.View style={[style, {opacity}]}>{children}</Animated.View>;
}

export default TabStateLayer;
