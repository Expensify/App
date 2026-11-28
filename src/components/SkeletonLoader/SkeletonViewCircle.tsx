/** Circular skeleton geometry positioned by its top-left corner inside SkeletonLoader. */
import React from 'react';

import type {SkeletonViewCircleProps} from './types';

import SkeletonViewRect from './SkeletonViewRect';

function SkeletonViewCircle({x, y, diameter, testID}: SkeletonViewCircleProps) {
    return (
        <SkeletonViewRect
            x={x}
            y={y}
            width={diameter}
            height={diameter}
            borderRadius={diameter / 2}
            testID={testID}
        />
    );
}

export default SkeletonViewCircle;
