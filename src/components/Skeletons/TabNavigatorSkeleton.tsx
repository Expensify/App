import SkeletonLoader from '@components/SkeletonLoader';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

function TabNavigatorSkeleton() {
    const styles = useThemeStyles();
    const theme = useTheme();

    return (
        <View style={[styles.flexRow, styles.w100, styles.justifyContentBetween, styles.h10]}>
            <View style={[styles.flex1, styles.ml4, styles.button, styles.highlightBG, styles.alignItemsCenter, styles.justifyContentCenter]}>
                <SkeletonLoader
                    shouldAnimate
                    width="60%"
                    height="35%"
                    backgroundColor={theme.skeletonLHNIn}
                    foregroundColor={theme.skeletonLHNOut}
                >
                    <SkeletonLoader.Rect
                        width="100%"
                        height="100%"
                    />
                </SkeletonLoader>
            </View>
            <View style={[styles.flex1, styles.mr4, styles.button, styles.appBG, styles.alignItemsCenter, styles.justifyContentCenter]}>
                <SkeletonLoader
                    shouldAnimate
                    width="60%"
                    height="35%"
                    backgroundColor={theme.skeletonLHNIn}
                    foregroundColor={theme.skeletonLHNOut}
                >
                    <SkeletonLoader.Rect
                        width="100%"
                        height="100%"
                    />
                </SkeletonLoader>
            </View>
        </View>
    );
}

export default TabNavigatorSkeleton;
