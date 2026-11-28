import SkeletonLoader from '@components/SkeletonLoader';

import useTheme from '@hooks/useTheme';

import variables from '@styles/variables';

import React from 'react';

const ICON_CENTER = variables.iconSizeXLarge / 2;

function ReportHistoryItemSkeleton() {
    const theme = useTheme();

    return (
        <SkeletonLoader
            shouldAnimate
            height={variables.iconSizeXLarge}
            backgroundColor={theme.skeletonLHNIn}
            foregroundColor={theme.skeletonLHNOut}
        >
            <SkeletonLoader.Circle
                x={ICON_CENTER - variables.iconSizeSemiSmall / 2}
                y={ICON_CENTER - variables.iconSizeSemiSmall / 2}
                diameter={variables.iconSizeSemiSmall}
            />
            <SkeletonLoader.Rect
                x={variables.iconSizeXLarge + variables.reportHistoryLabelGap}
                y={ICON_CENTER - variables.reportHistorySkeletonLabelHeight / 2}
                width={variables.reportHistorySkeletonLabelWidth}
                height={variables.reportHistorySkeletonLabelHeight}
            />
        </SkeletonLoader>
    );
}

export default ReportHistoryItemSkeleton;
