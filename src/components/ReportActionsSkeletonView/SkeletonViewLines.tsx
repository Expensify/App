import SkeletonLoader from '@components/SkeletonLoader';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

type SkeletonViewLinesProps = {
    /** Number of rows to show in Skeleton UI block */
    numberOfRows: 1 | 2 | 3;
    shouldAnimate?: boolean;
};

function SkeletonViewLines({numberOfRows, shouldAnimate = true}: SkeletonViewLinesProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    return (
        <SkeletonLoader
            shouldAnimate={shouldAnimate}
            height={CONST.CHAT_SKELETON_VIEW.HEIGHT_FOR_ROW_COUNT[numberOfRows]}
            backgroundColor={theme.skeletonLHNIn}
            foregroundColor={theme.skeletonLHNOut}
            speed={CONST.TIMING.SKELETON_ANIMATION_SPEED}
            style={styles.mr5}
        >
            <SkeletonLoader.Circle
                x={20}
                y={6}
                diameter={40}
            />
            <SkeletonLoader.Rect
                x={72}
                y={11}
                width="20%"
                height={8}
            />
            <SkeletonLoader.Rect
                x={72}
                y={31}
                width="100%"
                height={8}
            />
            {numberOfRows > 1 && (
                <SkeletonLoader.Rect
                    x={72}
                    y={51}
                    width="50%"
                    height={8}
                />
            )}
            {numberOfRows > 2 && (
                <SkeletonLoader.Rect
                    x={72}
                    y={71}
                    width="50%"
                    height={8}
                />
            )}
        </SkeletonLoader>
    );
}

export default SkeletonViewLines;
