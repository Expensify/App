import ActivityIndicator from '@components/ActivityIndicator';
import {getCartesianChartHeight} from '@components/Charts/utils/chartHeights';
import Skeleton from '@components/Skeleton';
import ItemListSkeletonView from '@components/Skeletons/ItemListSkeletonView';
import SkeletonTextLine, {BAR_HEIGHT} from '@components/Skeletons/SkeletonTextLine';
import WidgetContainer from '@components/WidgetContainer';

import useContainerWidth from '@hooks/useContainerWidth';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {lineHeightScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import {ICON_SLOT_SIZE, useWidgetSkeletonRowGeometry, WidgetSkeletonRowIcon} from './common/widgetSkeletonRow';
import useInsightChartPaddingStyle from './InsightsSection/useInsightChartPaddingStyle';
import SpendStat from './YourSpendSection/SpendStat';

// The stacked pair of text lines the two-bar rows stand in for: a merchant line over a muted label line.
const FIRST_LINE_HEIGHT = lineHeightScale.text;
const SECOND_LINE_HEIGHT = lineHeightScale.label;
const TITLE_LINE_HEIGHT = variables.widgetHeaderTitleLineHeight;
const TRAILING_BAR_WIDTH = 68;
const TRAILING_SUB_BAR_WIDTH = 40;
const CARD_TITLE_WIDTH = 120;
const SUBTITLE_LINE_HEIGHT = lineHeightScale.label;
const CARD_SUBTITLE_WIDTH = 90;
const LOWER_BAR_WIDTH = 80;

// Home's first insight, spend over time, is a line chart, which holds its loading spinner at this height.
const SPINNER_CARD_HEIGHT = getCartesianChartHeight();
// Reimbursements most often shows its two totals, "Awaiting approval" and "Repaid last 30 days".
const STATS_PER_SPEND_CARD = 2;
const ROWS_PER_TABLE_CARD = CONST.HOME.SECTION_VISIBLE_LIMIT;

const CARD_TEST_ID = 'homePageSkeletonCard';
const SPINNER_TEST_ID = 'homePageSkeletonSpinner';
const SPEND_STAT_TEST_ID = 'homePageSkeletonSpendStat';

const TWO_BAR_ROW_BAR_WIDTHS = [140, 110] as const;

type SkeletonRowArgs = {
    itemIndex: number;
    horizontalPadding: number;
    rowHeight: number;
    iconTextGap: number;
    textLineGap: number;
};

type TrailingSkeletonRowArgs = SkeletonRowArgs & {
    /** Measured width of the card's row area, which the trailing bars are right-aligned against */
    width: number;
};

function getStackedBarOffsets(rowHeight: number, textLineGap: number) {
    const blockTop = (rowHeight - (FIRST_LINE_HEIGHT + textLineGap + SECOND_LINE_HEIGHT)) / 2;

    return {
        upperBarY: blockTop + (FIRST_LINE_HEIGHT - BAR_HEIGHT) / 2,
        lowerBarY: blockTop + FIRST_LINE_HEIGHT + textLineGap + (SECOND_LINE_HEIGHT - BAR_HEIGHT) / 2,
    };
}

function renderIconTwoBarRow({itemIndex, horizontalPadding, rowHeight, iconTextGap, textLineGap}: SkeletonRowArgs) {
    const textX = horizontalPadding + ICON_SLOT_SIZE + iconTextGap;
    const {upperBarY, lowerBarY} = getStackedBarOffsets(rowHeight, textLineGap);

    return (
        <>
            <WidgetSkeletonRowIcon
                horizontalPadding={horizontalPadding}
                rowHeight={rowHeight}
            />
            <Skeleton.Rect
                x={textX}
                y={upperBarY}
                width={TWO_BAR_ROW_BAR_WIDTHS[itemIndex % TWO_BAR_ROW_BAR_WIDTHS.length]}
                height={BAR_HEIGHT}
            />
            <Skeleton.Rect
                x={textX}
                y={lowerBarY}
                width={LOWER_BAR_WIDTH}
                height={BAR_HEIGHT}
            />
        </>
    );
}

function renderIconTwoBarWithTrailingRow(args: TrailingSkeletonRowArgs) {
    const {width, horizontalPadding, rowHeight, textLineGap} = args;
    const {upperBarY, lowerBarY} = getStackedBarOffsets(rowHeight, textLineGap);

    return (
        <>
            {renderIconTwoBarRow(args)}
            <Skeleton.Rect
                x={width - horizontalPadding - TRAILING_BAR_WIDTH}
                y={upperBarY}
                width={TRAILING_BAR_WIDTH}
                height={BAR_HEIGHT}
            />
            <Skeleton.Rect
                x={width - horizontalPadding - TRAILING_SUB_BAR_WIDTH}
                y={lowerBarY}
                width={TRAILING_SUB_BAR_WIDTH}
                height={BAR_HEIGHT}
            />
        </>
    );
}

type HomePageSkeletonCardProps = {
    children: React.ReactNode;
    hasBottomPadding?: boolean;
    subtitle?: React.ReactNode;
};

function HomePageSkeletonCard({children, hasBottomPadding = true, subtitle}: HomePageSkeletonCardProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    return (
        <View testID={CARD_TEST_ID}>
            <WidgetContainer
                titleContent={
                    <>
                        <SkeletonTextLine
                            lineHeight={TITLE_LINE_HEIGHT}
                            barWidth={CARD_TITLE_WIDTH}
                        />
                        {subtitle}
                    </>
                }
                containerStyles={hasBottomPadding && styles.getWidgetContainerBottomPaddingStyle(shouldUseNarrowLayout)}
            >
                {children}
            </WidgetContainer>
        </View>
    );
}

// Stands in for the spend section, a row of stats each showing a label above an amount.
function HomePageSkeletonSpendCard() {
    const styles = useThemeStyles();
    const {cardPaddingHorizontal} = useLayoutSpacing();

    return (
        <HomePageSkeletonCard>
            <View style={cardPaddingHorizontal}>
                {/* Stats pad their hover fill, so the row pulls out by the same amount, as the real section does. */}
                <View style={[styles.mhn2, styles.flexRow]}>
                    {Array.from({length: STATS_PER_SPEND_CARD}, (_, index) => (
                        <View
                            key={index}
                            style={styles.flex1}
                        >
                            <SpendStat.Skeleton testID={SPEND_STAT_TEST_ID} />
                        </View>
                    ))}
                </View>
            </View>
        </HomePageSkeletonCard>
    );
}

function HomePageSkeletonTableCard() {
    const styles = useThemeStyles();
    const {onLayout, containerWidth} = useContainerWidth();
    const {iconTextGap, rowHeight, horizontalPadding} = useWidgetSkeletonRowGeometry();
    const textLineGap = styles.gap1.gap;

    return (
        <HomePageSkeletonCard>
            <ItemListSkeletonView
                shouldAnimate
                fixedNumItems={ROWS_PER_TABLE_CARD}
                itemViewHeight={rowHeight}
                // The default `mr5` on each row would shrink the canvas below the card width and pull the right-aligned bars inward.
                itemViewStyle={styles.mr0}
                // The rows this stands in for are separated.
                itemContainerStyle={styles.borderBottom}
                renderSkeletonItem={({itemIndex}) => renderIconTwoBarWithTrailingRow({itemIndex, width: containerWidth, horizontalPadding, rowHeight, iconTextGap, textLineGap})}
                onLayout={onLayout}
            />
        </HomePageSkeletonCard>
    );
}

// The card this stands in for has no bar-representable rows, so a skeleton stand-in would invent a row structure the real card does not have.
function HomePageSkeletonSpinnerCard() {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const chartPaddingStyle = useInsightChartPaddingStyle();

    return (
        <HomePageSkeletonCard
            hasBottomPadding={false}
            subtitle={
                <SkeletonTextLine
                    lineHeight={SUBTITLE_LINE_HEIGHT}
                    barWidth={CARD_SUBTITLE_WIDTH}
                />
            }
        >
            <View style={chartPaddingStyle}>
                <View style={[styles.alignItemsCenter, styles.justifyContentCenter, StyleUtils.getHeight(SPINNER_CARD_HEIGHT)]}>
                    <ActivityIndicator
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        testID={SPINNER_TEST_ID}
                    />
                </View>
            </View>
        </HomePageSkeletonCard>
    );
}

function HomePageSkeletonRowCards() {
    return (
        <>
            <HomePageSkeletonSpendCard />
            <HomePageSkeletonTableCard />
        </>
    );
}

export {HomePageSkeletonSpinnerCard, HomePageSkeletonRowCards, CARD_TEST_ID, SPINNER_TEST_ID, SPEND_STAT_TEST_ID};
