import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import SkeletonLoader from './SkeletonLoader';

function MoneyReportHeaderStatusBarSkeleton() {
    const styles = useThemeStyles();
    const theme = useTheme();

    return (
        <View style={[styles.dFlex, styles.flexRow, styles.overflowHidden, styles.w100, {height: 28}]}>
            <SkeletonLoader
                height={28}
                style={styles.flex1}
                backgroundColor={theme.skeletonLHNIn}
                foregroundColor={theme.skeletonLHNOut}
            >
                <SkeletonLoader.Rect
                    y={12}
                    width={16}
                    height={8}
                />
                <SkeletonLoader.Rect
                    x={24}
                    y={12}
                    width={120}
                    height={8}
                />
            </SkeletonLoader>
        </View>
    );
}

export default MoneyReportHeaderStatusBarSkeleton;
