import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {DimensionValue} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import Skeleton from './Skeleton';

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
            <Skeleton
                testID="TransactionPreviewSkeletonView"
                shouldAnimate
                width={widthOfTheLeftSkeleton}
                height={height}
                backgroundColor={theme.skeletonLHNIn}
                foregroundColor={theme.skeletonLHNOut}
            >
                <Skeleton.Rect
                    y={4}
                    width={64}
                    height={8}
                />
                <Skeleton.Rect
                    y={24}
                    width={widthOfTheLeftSkeleton}
                    height={20}
                />
                <Skeleton.Rect
                    y={54.75}
                    width={80}
                    height={7}
                />
            </Skeleton>
            <View style={[styles.r0, styles.b0, styles.p4, styles.mtn1, styles.pAbsolute]}>
                <Skeleton
                    width={widthOfTheRightSkeleton}
                    height={height}
                    foregroundColor={theme.skeletonLHNOut}
                    backgroundColor={theme.skeletonLHNIn}
                >
                    <Skeleton.Rect
                        y={24}
                        width={widthOfTheRightSkeleton}
                        height={20}
                    />
                </Skeleton>
            </View>
        </View>
    );
}

export default TransactionPreviewSkeletonView;
