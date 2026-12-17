/** Loading skeleton of the Summary section's content */
import SkeletonTextLine from '@components/Skeletons/SkeletonTextLine';

import useThemeStyles from '@hooks/useThemeStyles';

import {lineHeightScale} from '@styles/typography';

import React from 'react';
import {View} from 'react-native';

const SHORT_WIDTH = 64;
const MEDIUM_WIDTH = 96;
const LONG_WIDTH = 128;

type InsightsSummarySkeletonProps = {
    shouldShowPeriod: boolean;
};

function InsightsSummarySkeleton({shouldShowPeriod}: InsightsSummarySkeletonProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.p4, styles.gap5]}>
            {shouldShowPeriod && (
                <SkeletonTextLine
                    lineHeight={lineHeightScale.label}
                    barWidth={LONG_WIDTH}
                />
            )}
            <View style={styles.gap1}>
                <SkeletonTextLine
                    lineHeight={lineHeightScale.label}
                    barWidth={SHORT_WIDTH}
                />
                <SkeletonTextLine
                    lineHeight={lineHeightScale.h1}
                    barWidth={LONG_WIDTH}
                />
                <SkeletonTextLine
                    lineHeight={lineHeightScale.label}
                    barWidth={LONG_WIDTH}
                />
            </View>
            <View style={styles.gap1}>
                <SkeletonTextLine
                    lineHeight={lineHeightScale.label}
                    barWidth={MEDIUM_WIDTH}
                />
                <SkeletonTextLine
                    lineHeight={lineHeightScale.text}
                    barWidth={SHORT_WIDTH}
                />
                <SkeletonTextLine
                    lineHeight={styles.defaultBadge.minHeight}
                    barWidth={LONG_WIDTH}
                />
            </View>
        </View>
    );
}

export default InsightsSummarySkeleton;
