import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import Skeleton from './Skeleton';

function MoneyReportHeaderStatusBarSkeleton() {
    const styles = useThemeStyles();
    const theme = useTheme();

    return (
        <View style={[styles.dFlex, styles.flexRow, styles.overflowHidden, styles.w100, {height: 28}]}>
            <Skeleton
                height={28}
                style={styles.flex1}
                backgroundColor={theme.skeletonLHNIn}
                foregroundColor={theme.skeletonLHNOut}
            >
                <Skeleton.Rect
                    y={12}
                    width={16}
                    height={8}
                />
                <Skeleton.Rect
                    x={24}
                    y={12}
                    width={120}
                    height={8}
                />
            </Skeleton>
        </View>
    );
}

export default MoneyReportHeaderStatusBarSkeleton;
