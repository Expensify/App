import SkeletonLoader from '@components/SkeletonLoader';

import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

const DEFAULT_CONTAINER_WIDTH = 84;
const DEFAULT_PILL_WIDTH = 60;
const PILL_WIDTH_RATIO = DEFAULT_PILL_WIDTH / DEFAULT_CONTAINER_WIDTH;

const DEFAULT_CONTAINER_HEIGHT = 28;
const DEFAULT_PILL_HEIGHT = 8;
const PILL_HEIGHT_RATIO = DEFAULT_PILL_HEIGHT / DEFAULT_CONTAINER_HEIGHT;
const PILL_SPACING = 90;

type SearchFiltersSkeletonProps = {
    shouldAnimate?: boolean;
    itemCount?: number;
    width?: number;
    height?: number;
};

function SearchFiltersSkeleton({shouldAnimate = true, itemCount = 5, width = 84, height = 28}: SearchFiltersSkeletonProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    const skeletonCount = new Array(itemCount).fill(0);
    const fullRowWidth = itemCount === 0 ? 0 : (itemCount - 1) * PILL_SPACING + width;

    return (
        <View style={StyleUtils.getWidthStyle(fullRowWidth)}>
            <SkeletonLoader
                shouldAnimate={shouldAnimate}
                width={fullRowWidth}
                height={height}
                backgroundColor={theme.skeletonLHNIn}
                foregroundColor={theme.skeletonLHNOut}
            >
                {skeletonCount.map((_, index) => (
                    <SkeletonLoader.Rect
                        // eslint-disable-next-line react/no-array-index-key
                        key={index}
                        x={index * PILL_SPACING}
                        borderRadius={14}
                        width={width}
                        height={height}
                    />
                ))}
            </SkeletonLoader>

            <View style={[styles.pAbsolute, styles.w100]}>
                <SkeletonLoader
                    shouldAnimate={shouldAnimate}
                    height={28}
                    backgroundColor={theme.hoverComponentBG}
                    foregroundColor={theme.buttonHoveredBG}
                >
                    {skeletonCount.map((_, index) => (
                        <SkeletonLoader.Rect
                            // eslint-disable-next-line react/no-array-index-key
                            key={index}
                            x={12 + index * PILL_SPACING}
                            y={10}
                            width={width * PILL_WIDTH_RATIO}
                            height={height * PILL_HEIGHT_RATIO}
                        />
                    ))}
                </SkeletonLoader>
            </View>
        </View>
    );
}

export default SearchFiltersSkeleton;
