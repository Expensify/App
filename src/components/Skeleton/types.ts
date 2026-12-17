import type {ReactNode} from 'react';
import type {DimensionValue, StyleProp, ViewStyle} from 'react-native';

type SkeletonProps = {
    /** Pure skeleton geometry, rendered once for each color layer. */
    children: ReactNode;
    width?: DimensionValue;
    height: DimensionValue;
    style?: StyleProp<ViewStyle>;
    backgroundColor: string;
    foregroundColor: string;
    shouldAnimate?: boolean;
    /** Duration of one pulse cycle, in seconds. */
    speed?: number;
    testID?: string;
};

type SkeletonViewRectProps = {
    /** Percentages resolve against the whole loader, for shapes that cannot wait for a measured width. */
    x?: number | `${number}%`;
    y?: number;
    /** Percentages resolve against the whole loader, before applying x/y offsets. */
    width: number | `${number}%`;
    /** Percentages resolve against the whole loader height. */
    height: number | `${number}%`;
    /** Defaults to 2 for heights up to 8, otherwise 4. */
    borderRadius?: number;
    testID?: string;
};

type SkeletonViewCircleProps = Pick<SkeletonViewRectProps, 'x' | 'y' | 'testID'> & {
    diameter: number;
};

export type {SkeletonProps, SkeletonViewRectProps, SkeletonViewCircleProps};
