import Skeleton from '@components/Skeleton';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import CONST from '@src/CONST';

import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';

import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';

type ListItemSkeletonProps = {
    renderSkeletonItem: (args: {itemIndex: number}) => React.ReactNode;
    shouldAnimate?: boolean;
    fixedNumItems?: number;
    gradientOpacityEnabled?: boolean;
    itemViewStyle?: StyleProp<ViewStyle>;
    itemContainerStyle?: StyleProp<ViewStyle>;
    itemViewHeight?: number;
    speed?: number;
    style?: StyleProp<ViewStyle>;
    onLayout?: (event: LayoutChangeEvent) => void;
};

const getVerticalMargin = (style: StyleProp<ViewStyle>): number => {
    if (!style) {
        return 0;
    }

    const flattenStyle = StyleSheet.flatten(style);
    const marginTop = Number(flattenStyle?.marginTop ?? flattenStyle?.marginVertical ?? flattenStyle?.margin ?? 0);
    const marginBottom = Number(flattenStyle?.marginBottom ?? flattenStyle?.marginVertical ?? flattenStyle?.margin ?? 0);

    return marginTop + marginBottom;
};

const getContainerVerticalSize = (style: StyleProp<ViewStyle>): number => {
    if (!style) {
        return 0;
    }

    const flattenStyle = StyleSheet.flatten(style);
    const borderTop = flattenStyle?.borderTopWidth ?? flattenStyle?.borderWidth ?? 0;
    const borderBottom = flattenStyle?.borderBottomWidth ?? flattenStyle?.borderWidth ?? 0;
    const paddingTop = Number(flattenStyle?.paddingTop ?? flattenStyle?.paddingVertical ?? flattenStyle?.padding ?? 0);
    const paddingBottom = Number(flattenStyle?.paddingBottom ?? flattenStyle?.paddingVertical ?? flattenStyle?.padding ?? 0);

    return getVerticalMargin(style) + borderTop + borderBottom + paddingTop + paddingBottom;
};

function ItemListSkeletonView({
    shouldAnimate = true,
    renderSkeletonItem,
    fixedNumItems,
    gradientOpacityEnabled = false,
    itemViewStyle = {},
    itemContainerStyle,
    itemViewHeight = CONST.LHN_SKELETON_VIEW_ITEM_HEIGHT,
    speed,
    style,
    onLayout,
}: ListItemSkeletonProps) {
    const theme = useTheme();
    const themeStyles = useThemeStyles();
    const {windowHeight} = useWindowDimensions();

    const [numItems, setNumItems] = useState(fixedNumItems ?? 0);

    const totalItemHeight = itemViewHeight + getVerticalMargin(itemViewStyle) + getContainerVerticalSize(itemContainerStyle);

    const handleLayout = (event: LayoutChangeEvent) => {
        onLayout?.(event);

        if (fixedNumItems) {
            return;
        }

        const totalHeight = event.nativeEvent.layout.height;

        // In a parent that grows with its content, like a ScrollView, each new row would make the list taller and add another row
        const maxNumItems = Math.ceil(windowHeight / totalItemHeight);
        const newNumItems = Math.min(Math.ceil(totalHeight / totalItemHeight), maxNumItems);
        if (newNumItems !== numItems) {
            setNumItems(newNumItems);
        }
    };

    const items = [];
    for (let i = 0; i < numItems; i++) {
        const opacity = gradientOpacityEnabled && numItems > 1 ? 1 - i / (numItems - 1) : 1;
        const loader = (
            <Skeleton
                speed={speed}
                key={`skeletonContainer${i}`}
                shouldAnimate={shouldAnimate}
                height={itemViewHeight}
                backgroundColor={theme.skeletonLHNIn}
                foregroundColor={theme.skeletonLHNOut}
                style={[
                    themeStyles.mr5,
                    itemViewStyle,
                    {
                        opacity,
                    },
                    {
                        minHeight: itemViewHeight,
                    },
                ]}
            >
                {renderSkeletonItem({
                    itemIndex: i,
                })}
            </Skeleton>
        );
        if (itemContainerStyle) {
            const isLastItem = i === numItems - 1;
            items.push(
                <View
                    key={`skeletonContainer${i}`}
                    style={[
                        itemContainerStyle,
                        isLastItem && {
                            borderBottomWidth: 0,
                        },
                    ]}
                >
                    {loader}
                </View>,
            );
        } else {
            items.push(loader);
        }
    }
    const skeletonViewItems = items;

    return (
        <View
            style={[themeStyles.flex1, style]}
            onLayout={handleLayout}
        >
            {skeletonViewItems}
        </View>
    );
}

export default ItemListSkeletonView;
