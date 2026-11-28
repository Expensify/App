import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import React from 'react';

import SkeletonLoader from './SkeletonLoader';

type AvatarSkeletonProps = {
    size?: ValueOf<typeof CONST.AVATAR_SIZE>;
};

function AvatarSkeleton({size = CONST.AVATAR_SIZE.SMALL}: AvatarSkeletonProps) {
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const avatarSize = StyleUtils.getAvatarSize(size);

    return (
        <SkeletonLoader
            shouldAnimate
            height={avatarSize}
            width={avatarSize}
            backgroundColor={theme.skeletonLHNIn}
            foregroundColor={theme.skeletonLHNOut}
        >
            <SkeletonLoader.Circle diameter={avatarSize} />
        </SkeletonLoader>
    );
}

export default AvatarSkeleton;
