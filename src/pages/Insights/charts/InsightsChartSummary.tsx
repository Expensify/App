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

/** A number in the summary and the sentence it sits in */
type SummaryNumber = {
    /** Function to build the translated sentence around the formatted number, which shows the number alone when left out */
    getSentence?: (formattedNumber: string) => string;

    /** The formatted number */
    text: string;

    /** The number `text` shows */
    value: number;
};

type InsightsChartSummaryChangeProps = {
    /** The formatted change */
    text: string;

    /** The number `text` shows */
    value: number;
    isIncrease: boolean;
};

/** Arrow and change against the previous period */
function InsightsChartSummaryChange({text, value, isIncrease}: InsightsChartSummaryChangeProps) {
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
                    text={text}
                    value={value}
                    variant="label"
                    color={StyleUtils.getSpendChangeTextColor(shownIsIncrease)}
                    delay={FOLLOW_UP_DELAY}
                    accessibilityLabel={translate('insightsPage.headline.vsPreviousPeriod', translate(isIncrease ? 'insightsPage.compare.increase' : 'insightsPage.compare.decrease', text))}
                />
            </View>
        </View>
    );
}

function InsightsChartSummary({summary, stages, currency, shouldShowChange}: InsightsChartSummaryProps) {
    const {translate, numberFormat} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {cardPaddingHorizontal, shouldUseNarrowLayout} = useLayoutSpacing();
    const {current, previous} = summary;
    const formatDuration = (value: number) => DateUtils.formatAverageDuration(value, translate, numberFormat);
    let headline: SummaryNumber;
    let breakdown: Array<SummaryNumber & {key: string}>;
    let value: number;
    let previousValue: number | undefined;
    let isDuration = false;
    if ('total' in current) {
        value = current.total;
        previousValue = previous && 'total' in previous ? previous.total : undefined;
        headline = {text: convertToDisplayString(value, currency), value};
        breakdown = [
            {
                key: 'expenseCount',
                getSentence: (formattedCount) => translate('iou.expenseCount', {count: current.expenseCount, formattedCount}),
                text: numberFormat(current.expenseCount),
                value: current.expenseCount,
            },
        ];
        if (current.expenseCount > 0) {
            const averageExpense = current.total / current.expenseCount;
            breakdown.push({
                key: 'averageExpense',
                getSentence: (amount) => translate('insightsPage.headline.averageExpense', amount),
                text: convertToDisplayString(averageExpense, currency),
                value: averageExpense,
            });
        }
    } else if ('violations' in current) {
        value = current.violations;
        previousValue = previous && 'violations' in previous ? previous.violations : undefined;
        headline = {
            getSentence: (formattedCount) => translate('insightsPage.headline.violationCount', {count: current.violations, formattedCount}),
            text: numberFormat(value),
            value,
        };
        breakdown = [
            {
                key: 'flaggedExpenses',
                getSentence: (formattedCount) => translate('insightsPage.headline.flaggedExpenses', {count: current.flaggedExpenses, formattedCount}),
                text: numberFormat(current.flaggedExpenses),
                value: current.flaggedExpenses,
            },
        ];
    } else {
        const currentStages = getEfficiencyHeadlineStages(current, stages);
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
        headline = {text: formatDuration(value), value};
        breakdown = currentStages.map(({workflowStage, duration}) => ({
            key: workflowStage,
            getSentence: (formattedDuration) => translate(stageLabels[workflowStage], formattedDuration),
            text: formatDuration(duration),
            value: duration,
        }));
    }

    const difference = previousValue === undefined ? 0 : value - previousValue;
    let change: Pick<SummaryNumber, 'text' | 'value'> | undefined;
    if (shouldShowChange && difference !== 0) {
        if (isDuration) {
            if (Math.round(Math.abs(difference) / CONST.DATE.SECONDS_PER_MINUTE) !== 0) {
                change = {text: formatDuration(Math.abs(difference)), value: Math.abs(difference)};
            }
        } else if (previousValue) {
            const ratio = Math.abs(difference / previousValue);
            if (Math.round(ratio * 100) !== 0) {
                change = {text: numberFormat(ratio, {style: 'percent', maximumFractionDigits: 0}), value: ratio};
            }
        }
    }

    return (
        <View style={[cardPaddingHorizontal, styles.mb3, styles.gap1]}>
            <View style={shouldUseNarrowLayout ? [styles.flexColumn, styles.alignItemsStart, styles.gap1] : [styles.flexRow, styles.flexWrap, styles.alignItemsCenter, styles.gap2]}>
                <View style={[styles.flexRow, styles.flexWrap, styles.flexShrink1]}>
                    <InsightsRollingSentence
                        getSentence={headline.getSentence}
                        text={headline.text}
                        value={headline.value}
                        variant="h1"
                    />
                </View>
                {!!change && (
                    <InsightsChartSummaryChange
                        text={change.text}
                        value={change.value}
                        isIncrease={difference > 0}
                    />
                )}
            </View>
            <View style={[styles.flexRow, styles.flexWrap]}>
                {breakdown.map((item, index) => (
                    <React.Fragment key={item.key}>
                        {index > 0 && (
                            <Text
                                variant="label"
                                color={theme.textSupporting}
                                aria-hidden
                                importantForAccessibility="no-hide-descendants"
                                accessibilityElementsHidden
                            >
                                {` ${CONST.DOT_SEPARATOR} `}
                            </Text>
                        )}
                        <InsightsRollingSentence
                            getSentence={item.getSentence}
                            text={item.text}
                            value={item.value}
                            variant="label"
                            color={theme.textSupporting}
                            delay={FOLLOW_UP_DELAY}
                        />
                    </React.Fragment>
                ))}
            </View>
        </View>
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
