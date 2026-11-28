import SkeletonLoader from '@components/SkeletonLoader';

import useTheme from '@hooks/useTheme';

import React from 'react';

type CardIconSkeletonProps = {
    width: number;
    height: number;
};

function CardIconSkeleton({width, height}: CardIconSkeletonProps) {
    const theme = useTheme();

    return (
        <SkeletonLoader
            shouldAnimate
            height={height}
            width={width}
            backgroundColor={theme.skeletonLHNIn}
            foregroundColor={theme.skeletonLHNOut}
        >
            <SkeletonLoader.Rect
                width={width}
                height={height}
            />
        </SkeletonLoader>
    );
}

export default CardIconSkeleton;
