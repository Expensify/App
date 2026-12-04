import Skeleton from '@components/Skeleton';

import useTheme from '@hooks/useTheme';

import variables from '@styles/variables';

import React from 'react';

const ICON_CENTER = variables.iconSizeXLarge / 2;

function ReportHistoryItemSkeleton() {
    const theme = useTheme();

    return (
        <Skeleton
            shouldAnimate
            height={variables.iconSizeXLarge}
            backgroundColor={theme.skeletonLHNIn}
            foregroundColor={theme.skeletonLHNOut}
        >
            <Skeleton.Circle
                x={ICON_CENTER - variables.iconSizeSemiSmall / 2}
                y={ICON_CENTER - variables.iconSizeSemiSmall / 2}
                diameter={variables.iconSizeSemiSmall}
            />
            <Skeleton.Rect
                x={variables.iconSizeXLarge + variables.reportHistoryLabelGap}
                y={ICON_CENTER - variables.reportHistorySkeletonLabelHeight / 2}
                width={variables.reportHistorySkeletonLabelWidth}
                height={variables.reportHistorySkeletonLabelHeight}
            />
        </Skeleton>
    );
}

export default ReportHistoryItemSkeleton;
