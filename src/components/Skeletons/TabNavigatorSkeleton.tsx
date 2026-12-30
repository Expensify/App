import Skeleton from '@components/Skeleton';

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
                <Skeleton
                    shouldAnimate
                    width="60%"
                    height="35%"
                    backgroundColor={theme.skeletonLHNIn}
                    foregroundColor={theme.skeletonLHNOut}
                >
                    <Skeleton.Rect
                        width="100%"
                        height="100%"
                    />
                </Skeleton>
            </View>
            <View style={[styles.flex1, styles.mr4, styles.button, styles.appBG, styles.alignItemsCenter, styles.justifyContentCenter]}>
                <Skeleton
                    shouldAnimate
                    width="60%"
                    height="35%"
                    backgroundColor={theme.skeletonLHNIn}
                    foregroundColor={theme.skeletonLHNOut}
                >
                    <Skeleton.Rect
                        width="100%"
                        height="100%"
                    />
                </Skeleton>
            </View>
        </View>
    );
}

export default TabNavigatorSkeleton;
