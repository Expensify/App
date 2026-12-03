import Skeleton from '@components/Skeleton';

import useTheme from '@hooks/useTheme';

import React from 'react';

type CardIconSkeletonProps = {
    width: number;
    height: number;
};

function CardIconSkeleton({width, height}: CardIconSkeletonProps) {
    const theme = useTheme();

    return (
        <Skeleton
            shouldAnimate
            height={height}
            width={width}
            backgroundColor={theme.skeletonLHNIn}
            foregroundColor={theme.skeletonLHNOut}
        >
            <Skeleton.Rect
                width={width}
                height={height}
            />
        </Skeleton>
    );
}

export default CardIconSkeleton;
