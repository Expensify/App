/** Loading skeleton of the rows of Biggest changes or Breakdown */
import Skeleton from '@components/Skeleton';
import SkeletonTextLine from '@components/Skeletons/SkeletonTextLine';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {lineHeightScale} from '@styles/typography';
import variables from '@styles/variables';

import React from 'react';
import {View} from 'react-native';

const NAME_WIDTH = 120;
const AMOUNT_WIDTH = 80;
const CHANGE_WIDTH = 72;
const PERCENTAGE_WIDTH = 40;

type InsightsDetailsRowsSkeletonProps = {
    rowCount: number;

    /** Whether the rows end with a change and its percentage, rather than a share alone */
    hasChange?: boolean;
};

function InsightsDetailsRowsSkeleton({rowCount, hasChange = true}: InsightsDetailsRowsSkeletonProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();

    return Array.from({length: rowCount}, (_, index) => (
        <View
            key={index}
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.ph4, styles.pv3, index < rowCount - 1 && styles.borderBottom]}
        >
            <View
                style={[
                    StyleUtils.getWidthAndHeightStyle(variables.insightsDetailsRowIconFrameWidth, variables.insightsDetailsRowIconFrameHeight),
                    styles.alignItemsCenter,
                    styles.justifyContentCenter,
                ]}
            >
                <Skeleton
                    shouldAnimate
                    width={variables.avatarSizeSmall}
                    height={variables.avatarSizeSmall}
                    backgroundColor={theme.skeletonLHNIn}
                    foregroundColor={theme.skeletonLHNOut}
                >
                    <Skeleton.Circle diameter={variables.avatarSizeSmall} />
                </Skeleton>
            </View>
            <View style={[styles.flex1, styles.gap1]}>
                <SkeletonTextLine
                    lineHeight={lineHeightScale.text}
                    barWidth={NAME_WIDTH}
                />
                <SkeletonTextLine
                    lineHeight={lineHeightScale.label}
                    barWidth={AMOUNT_WIDTH}
                />
            </View>
            <View style={[styles.alignItemsEnd, styles.gap1]}>
                <View style={StyleUtils.getWidthStyle(hasChange ? CHANGE_WIDTH : PERCENTAGE_WIDTH)}>
                    <SkeletonTextLine
                        lineHeight={lineHeightScale.text}
                        barWidth={hasChange ? CHANGE_WIDTH : PERCENTAGE_WIDTH}
                    />
                </View>
                {hasChange && (
                    <View style={StyleUtils.getWidthStyle(PERCENTAGE_WIDTH)}>
                        <SkeletonTextLine
                            lineHeight={lineHeightScale.label}
                            barWidth={PERCENTAGE_WIDTH}
                        />
                    </View>
                )}
            </View>
        </View>
    ));
}

export default InsightsDetailsRowsSkeleton;
