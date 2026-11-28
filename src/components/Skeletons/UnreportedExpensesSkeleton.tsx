import SkeletonLoader from '@components/SkeletonLoader';

import useContainerWidth from '@hooks/useContainerWidth';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import ItemListSkeletonView from './ItemListSkeletonView';

function getMessageSkeletonWidth(index: number) {
    switch (index % 3) {
        case 0:
            return 120;
        case 1:
            return 90;
        case 2:
            return 70;
        default:
            return 100;
    }
}

function getExpenseAmountSkeletonWidth(index: number) {
    switch (index % 3) {
        case 0:
            return 45;
        case 1:
            return 36;
        case 2:
            return 24;
        default:
            return 24;
    }
}

type UnreportedExpensesSkeletonProps = {
    fixedNumberOfItems?: number;
};

function UnreportedExpensesSkeleton({fixedNumberOfItems}: UnreportedExpensesSkeletonProps) {
    const {onLayout, containerWidth: pageWidth} = useContainerWidth(40);
    const styles = useThemeStyles();
    // Passed only when the skeleton is the footer appended below rows that are already on screen, so it gets a top
    // divider joining it to the row above instead of rounding its own top corners.
    const isPaginationFooter = !!fixedNumberOfItems;

    const skeletonItem = (args: {itemIndex: number}) => {
        return (
            <>
                <SkeletonLoader.Rect
                    x={16}
                    y={26}
                    width={20}
                    height={20}
                />
                <SkeletonLoader.Rect
                    x={48}
                    y={16}
                    width={36}
                    height={40}
                />
                <SkeletonLoader.Rect
                    x={96}
                    y={18}
                    width={getMessageSkeletonWidth(args.itemIndex)}
                    height={12}
                />
                <SkeletonLoader.Rect
                    x={96}
                    y={42}
                    width={60}
                    height={8}
                />
                <SkeletonLoader.Rect
                    x={pageWidth - 16 - getExpenseAmountSkeletonWidth(args.itemIndex)}
                    y={18}
                    width={getExpenseAmountSkeletonWidth(args.itemIndex)}
                    height={12}
                />
                <SkeletonLoader.Rect
                    x={pageWidth - 16 - 32}
                    y={42}
                    width={32}
                    height={8}
                />
            </>
        );
    };

    return (
        <View
            style={styles.flex1}
            onLayout={onLayout}
        >
            <ItemListSkeletonView
                itemViewHeight={72}
                itemViewStyle={[styles.highlightBG, styles.mr0]}
                itemContainerStyle={styles.borderBottom}
                style={[styles.mh5, styles.overflowHidden, styles.tableBottomRadius, isPaginationFooter ? styles.borderTop : styles.tableTopRadius]}
                shouldAnimate
                fixedNumItems={fixedNumberOfItems}
                renderSkeletonItem={skeletonItem}
            />
        </View>
    );
}

export default UnreportedExpensesSkeleton;
