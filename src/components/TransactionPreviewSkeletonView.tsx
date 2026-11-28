import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {DimensionValue} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import SkeletonLoader from './SkeletonLoader';

type TransactionPreviewSkeletonViewProps = {
    transactionPreviewWidth: DimensionValue;
};

function TransactionPreviewSkeletonView({transactionPreviewWidth}: TransactionPreviewSkeletonViewProps) {
    const theme = useTheme();
    const styles = useThemeStyles();

    const height = variables.transactionPreviewSkeletonHeight;
    const widthOfTheLeftSkeleton = 120;
    const widthOfTheRightSkeleton = 68;

    return (
        <View style={[styles.p4, styles.mtn1, styles.justifyContentBetween, {width: transactionPreviewWidth}]}>
            <SkeletonLoader
                testID="TransactionPreviewSkeletonView"
                shouldAnimate
                width={widthOfTheLeftSkeleton}
                height={height}
                backgroundColor={theme.skeletonLHNIn}
                foregroundColor={theme.skeletonLHNOut}
            >
                <SkeletonLoader.Rect
                    y={4}
                    width={64}
                    height={8}
                />
                <SkeletonLoader.Rect
                    y={24}
                    width={widthOfTheLeftSkeleton}
                    height={20}
                />
                <SkeletonLoader.Rect
                    y={54.75}
                    width={80}
                    height={7}
                />
            </SkeletonLoader>
            <View style={[styles.r0, styles.b0, styles.p4, styles.mtn1, styles.pAbsolute]}>
                <SkeletonLoader
                    width={widthOfTheRightSkeleton}
                    height={height}
                    foregroundColor={theme.skeletonLHNOut}
                    backgroundColor={theme.skeletonLHNIn}
                >
                    <SkeletonLoader.Rect
                        y={24}
                        width={widthOfTheRightSkeleton}
                        height={20}
                    />
                </SkeletonLoader>
            </View>
        </View>
    );
}

export default TransactionPreviewSkeletonView;
