import type {ReactNode} from 'react';
import type {DimensionValue, StyleProp, ViewStyle} from 'react-native';

type SkeletonLoaderProps = {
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
    x?: number;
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

export type {SkeletonLoaderProps, SkeletonViewRectProps, SkeletonViewCircleProps};
