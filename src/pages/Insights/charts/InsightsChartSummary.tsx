/** Displays the headline chart's whole-range values and previous-period change. */
import Icon from '@components/Icon';
import SkeletonTextLine from '@components/Skeletons/SkeletonTextLine';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import DateUtils from '@libs/DateUtils';

import type {InsightsChartStage} from '@pages/Insights/dashboardSpecs';

import {lineHeightScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {InsightsHeadlineSummary} from '@src/types/onyx/InsightsDashboard';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import {getEfficiencyHeadlineAverage, getEfficiencyHeadlineStages} from './insightsHeadlineValues';
import InsightsRollingSentence from './InsightsRollingSentence';

const SKELETON_HEADLINE_WIDTH = 136;
const SKELETON_BREAKDOWN_WIDTH = 220;

/** How long after the headline the change and breakdown start to move */
const FOLLOW_UP_DELAY = 80;

const stageLabels = {
    [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'insightsPage.headline.timeToSubmit',
    [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'insightsPage.headline.timeToApprove',
    [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'insightsPage.headline.timeToPay',
} as const;

type InsightsChartSummaryProps = {
    summary: InsightsHeadlineSummary;
    stages?: readonly InsightsChartStage[];
    currency?: string;
    shouldShowChange: boolean;
};

type SummaryNumber = {
    getSentence?: (formattedNumber: string) => string;
    formattedValue: string;
    value: number;
};

type InsightsChartSummaryChangeProps = {
    formattedValue: string;
    value: number;
    isIncrease: boolean;
};

function InsightsChartSummaryChange({formattedValue, value, isIncrease}: InsightsChartSummaryChangeProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpLong', 'ArrowDownLong']);
    const isReducedMotionEnabled = Accessibility.useReducedMotion();
    const [shownIsIncrease, setShownIsIncrease] = useState(isIncrease);

    // Flips the arrow and color together with the change's number, which starts moving after the headline's
    useEffect(() => {
        if (shownIsIncrease === isIncrease) {
            return;
        }
        const timeoutID = setTimeout(() => setShownIsIncrease(isIncrease), isReducedMotionEnabled ? 0 : FOLLOW_UP_DELAY);
        return () => clearTimeout(timeoutID);
    }, [isIncrease, shownIsIncrease, isReducedMotionEnabled]);

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1, styles.flexShrink1]}>
            <Icon
                src={shownIsIncrease ? icons.ArrowUpLong : icons.ArrowDownLong}
                fill={StyleUtils.getSpendChangeIconColor(shownIsIncrease)}
                width={variables.iconSizeXXSmall}
                height={variables.iconSizeXXSmall}
            />
            <View style={[styles.flexRow, styles.flexWrap, styles.flexShrink1]}>
                <InsightsRollingSentence
                    getSentence={(change) => translate('insightsPage.headline.vsPreviousPeriod', change)}
                    formattedValue={formattedValue}
                    value={value}
                    variant="label"
                    color={StyleUtils.getSpendChangeTextColor(shownIsIncrease)}
                    delay={FOLLOW_UP_DELAY}
                    accessibilityLabel={translate(
                        'insightsPage.headline.vsPreviousPeriod',
                        translate(isIncrease ? 'insightsPage.compare.increase' : 'insightsPage.compare.decrease', formattedValue),
                    )}
                />
            </View>
        </View>
    );
}

function InsightsChartSummary({summary, stages, currency, shouldShowChange}: InsightsChartSummaryProps) {
    const {translate, numberFormat} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const {cardPaddingHorizontal, shouldUseNarrowLayout} = useLayoutSpacing();
    const {current, previous} = summary;
    const formatDuration = (value: number) => DateUtils.formatAverageDuration(value, translate, numberFormat);
    let headline: SummaryNumber;
    let value: number;
    let previousValue: number | undefined;
    let isDuration = false;
    let currentStages: ReturnType<typeof getEfficiencyHeadlineStages> = [];
    if ('total' in current) {
        value = current.total;
        previousValue = previous && 'total' in previous ? previous.total : undefined;
        headline = {formattedValue: convertToDisplayString(value, currency), value};
    } else if ('violations' in current) {
        value = current.violations;
        previousValue = previous && 'violations' in previous ? previous.violations : undefined;
        headline = {
            getSentence: (formattedCount) => translate('insightsPage.headline.violationCount', {count: current.violations, formattedCount}),
            formattedValue: numberFormat(value),
            value,
        };
    } else {
        currentStages = getEfficiencyHeadlineStages(current, stages);
        const average = getEfficiencyHeadlineAverage(currentStages);
        if (average === undefined) {
            return null;
        }
        value = average;
        const previousStages = getEfficiencyHeadlineStages(previous, stages);
        // Missing stages are not zero-length stages, so only compare totals for the same stages.
        if (currentStages.length === previousStages.length && currentStages.every(({workflowStage}, index) => workflowStage === previousStages.at(index)?.workflowStage)) {
            previousValue = getEfficiencyHeadlineAverage(previousStages);
        }
        isDuration = true;
        headline = {formattedValue: formatDuration(value), value};
    }

    const difference = previousValue === undefined ? 0 : value - previousValue;
    let change: Pick<SummaryNumber, 'formattedValue' | 'value'> | undefined;
    if (shouldShowChange && difference !== 0) {
        if (isDuration) {
            if (Math.round(Math.abs(difference) / CONST.DATE.SECONDS_PER_MINUTE) !== 0) {
                change = {formattedValue: formatDuration(Math.abs(difference)), value: Math.abs(difference)};
            }
        } else if (previousValue) {
            const ratio = Math.abs(difference / previousValue);
            if (Math.round(ratio * 100) !== 0) {
                change = {formattedValue: numberFormat(ratio, {style: 'percent', maximumFractionDigits: 0}), value: ratio};
            }
        }
    }

    return (
        <View style={[cardPaddingHorizontal, styles.mb3, styles.gap1]}>
            <View style={shouldUseNarrowLayout ? [styles.flexColumn, styles.alignItemsStart, styles.gap1] : [styles.flexRow, styles.flexWrap, styles.alignItemsCenter, styles.gap2]}>
                <View style={[styles.flexRow, styles.flexWrap, styles.flexShrink1]}>
                    <InsightsRollingSentence
                        getSentence={headline.getSentence}
                        formattedValue={headline.formattedValue}
                        value={headline.value}
                        variant="h1"
                    />
                </View>
                {!!change && (
                    <InsightsChartSummaryChange
                        formattedValue={change.formattedValue}
                        value={change.value}
                        isIncrease={difference > 0}
                    />
                )}
            </View>
            <View style={[styles.flexRow, styles.flexWrap]}>
                {'total' in current && (
                    <>
                        <InsightsChartSummaryBreakdownItem
                            getSentence={(formattedCount) => translate('iou.expenseCount', {count: current.expenseCount, formattedCount})}
                            formattedValue={numberFormat(current.expenseCount)}
                            value={current.expenseCount}
                        />
                        {current.expenseCount > 0 && (
                            <>
                                <InsightsChartSummarySeparator />
                                <InsightsChartSummaryBreakdownItem
                                    getSentence={(amount) => translate('insightsPage.headline.averageExpense', amount)}
                                    formattedValue={convertToDisplayString(current.total / current.expenseCount, currency)}
                                    value={current.total / current.expenseCount}
                                />
                            </>
                        )}
                    </>
                )}
                {'violations' in current && (
                    <InsightsChartSummaryBreakdownItem
                        getSentence={(formattedCount) => translate('insightsPage.headline.flaggedExpenses', {count: current.flaggedExpenses, formattedCount})}
                        formattedValue={numberFormat(current.flaggedExpenses)}
                        value={current.flaggedExpenses}
                    />
                )}
                {currentStages.map(({workflowStage, duration}, index) => (
                    <React.Fragment key={workflowStage}>
                        {index > 0 && <InsightsChartSummarySeparator />}
                        <InsightsChartSummaryBreakdownItem
                            getSentence={(formattedDuration) => translate(stageLabels[workflowStage], formattedDuration)}
                            formattedValue={formatDuration(duration)}
                            value={duration}
                        />
                    </React.Fragment>
                ))}
            </View>
        </View>
    );
}

/** Number in the breakdown under the headline */
function InsightsChartSummaryBreakdownItem({getSentence, formattedValue, value}: SummaryNumber) {
    const theme = useTheme();
    return (
        <InsightsRollingSentence
            getSentence={getSentence}
            formattedValue={formattedValue}
            value={value}
            variant="label"
            color={theme.textSupporting}
            delay={FOLLOW_UP_DELAY}
        />
    );
}

/** Dot between two numbers of the breakdown */
function InsightsChartSummarySeparator() {
    const theme = useTheme();
    return (
        <Text
            variant="label"
            color={theme.textSupporting}
            aria-hidden
        >
            {` ${CONST.DOT_SEPARATOR} `}
        </Text>
    );
}

function InsightsChartSummarySkeleton() {
    const styles = useThemeStyles();
    const {cardPaddingHorizontal} = useLayoutSpacing();
    return (
        <View style={[cardPaddingHorizontal, styles.mb3, styles.gap1]}>
            <SkeletonTextLine
                lineHeight={lineHeightScale.h1}
                barWidth={SKELETON_HEADLINE_WIDTH}
            />
            <SkeletonTextLine
                lineHeight={lineHeightScale.label}
                barWidth={SKELETON_BREAKDOWN_WIDTH}
            />
        </View>
    );
}

export default InsightsChartSummary;
export {InsightsChartSummarySkeleton};
