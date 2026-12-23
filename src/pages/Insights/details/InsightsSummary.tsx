/** Parts of the Details panel's Summary section: its card, period label, total and average. */
import ChartOfflineState from '@components/Search/ChartOfflineState';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {format as formatNumber} from '@libs/NumberFormatUtils';

import InsightsChangeBadge from '@pages/Insights/InsightsChangeBadge';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {InsightsDetailsSummary} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';
import type {InsightsAverageComparison} from './getInsightsAverageComparison';
import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import getInsightsAverageComparison, {INSIGHTS_AVERAGE_COMPARISON} from './getInsightsAverageComparison';
import {getPeriodTitle} from './insightsDetailsItem';
import {INSIGHTS_DETAILS_SECTION_STATE} from './insightsDetailsSectionState';
import InsightsSummarySkeleton from './InsightsSummarySkeleton';

const AVERAGE_PERIOD_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.averageDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.averageWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.averageMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.averageQuarter',
} as const satisfies Record<Exclude<InsightsTimeGroupBy, typeof CONST.SEARCH.GROUP_BY.YEAR>, TranslationPaths>;

type InsightsSummaryComparisonSuffixKeys = {
    above: TranslationPaths;
    below: TranslationPaths;
};

const DEFAULT_COMPARISON_SUFFIX_KEYS: InsightsSummaryComparisonSuffixKeys = {
    above: 'insightsPage.summary.aboveAverage',
    below: 'insightsPage.summary.belowAverage',
};

type InsightsSummaryContainerProps = {
    children: ReactNode;
};

/** Card of the Summary section */
function InsightsSummaryContainer({children}: InsightsSummaryContainerProps) {
    const styles = useThemeStyles();

    return <View style={[styles.highlightBG, styles.borderRadiusComponentLarge, styles.overflowHidden]}>{children}</View>;
}

type InsightsSummaryContentProps = {
    query: InsightsDetailsQuery;
    state: InsightsDetailsSectionState;
    children: ReactNode;
};

/** Summary's content, showing its loading and offline states until it's ready */
function InsightsSummaryContent({query, state, children}: InsightsSummaryContentProps) {
    const styles = useThemeStyles();

    return (
        <>
            {state === INSIGHTS_DETAILS_SECTION_STATE.OFFLINE && <ChartOfflineState />}
            {state === INSIGHTS_DETAILS_SECTION_STATE.LOADING && <InsightsSummarySkeleton shouldShowPeriod={!query.isTimeGrouped} />}
            {state === INSIGHTS_DETAILS_SECTION_STATE.READY && <View style={[styles.p4, styles.gap5]}>{children}</View>}
        </>
    );
}

type InsightsSummaryPeriodLabelProps = {
    query: InsightsDetailsQuery;

    /** Shown after the period */
    expenseCount?: string;
};

/** Label naming the summarized period and its number of expenses, left out on time-grouped charts */
function InsightsSummaryPeriodLabel({query, expenseCount}: InsightsSummaryPeriodLabelProps) {
    const {translate, dateFnsLocale} = useLocalize();

    if (query.isTimeGrouped) {
        return null;
    }

    const periodTitle = getPeriodTitle(query.periodGroupBy, query.period, dateFnsLocale);
    const periodLabel = query.isPeriodInProgress ? translate('search.periodSoFar', {period: periodTitle}) : periodTitle;
    return <Text variant="labelStrong">{expenseCount ? `${periodLabel} ${CONST.DOT_SEPARATOR} ${expenseCount}` : periodLabel}</Text>;
}

type InsightsSummaryTotalProps = {
    label: string;
    value: string;
    children?: ReactNode;
};

/** The period's total under its label */
function InsightsSummaryTotal({label, value, children}: InsightsSummaryTotalProps) {
    const styles = useThemeStyles();

    return (
        <View style={styles.gap1}>
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {label}
            </Text>
            <Text variant="h1">{value}</Text>
            {children}
        </View>
    );
}

type InsightsSummaryCaptionProps = {
    children: string;
};

/** Line under a total's number */
function InsightsSummaryCaption({children}: InsightsSummaryCaptionProps) {
    const styles = useThemeStyles();

    return (
        <Text
            variant="label"
            style={styles.textSupporting}
        >
            {children}
        </Text>
    );
}

type InsightsSummaryAverageComparisonProps = {
    comparison: InsightsAverageComparison;

    /** Text after the percentage above or below the average */
    comparisonSuffixKeys?: InsightsSummaryComparisonSuffixKeys;
};

/** Chip comparing the period's total to the average, and the text after it */
function InsightsSummaryAverageComparison({comparison, comparisonSuffixKeys = DEFAULT_COMPARISON_SUFFIX_KEYS}: InsightsSummaryAverageComparisonProps) {
    const styles = useThemeStyles();
    const {translate, preferredLocale} = useLocalize();

    const getChipContent = () => {
        switch (comparison.type) {
            case INSIGHTS_AVERAGE_COMPARISON.IN_LINE:
                return {
                    chip: <InsightsChangeBadge text={translate('insightsPage.summary.inLine')} />,
                    suffix: translate('insightsPage.summary.withAverage'),
                };
            case INSIGHTS_AVERAGE_COMPARISON.FAR_ABOVE:
            case INSIGHTS_AVERAGE_COMPARISON.FAR_BELOW: {
                const isIncrease = comparison.type === INSIGHTS_AVERAGE_COMPARISON.FAR_ABOVE;
                const text = translate(isIncrease ? 'insightsPage.summary.farAbove' : 'insightsPage.summary.farBelow');
                return {
                    chip: (
                        <InsightsChangeBadge
                            text={text}
                            isIncrease={isIncrease}
                            accessibilityLabel={text}
                        />
                    ),
                    suffix: translate('insightsPage.summary.average'),
                };
            }
            case INSIGHTS_AVERAGE_COMPARISON.ABOVE:
            case INSIGHTS_AVERAGE_COMPARISON.BELOW: {
                const isIncrease = comparison.type === INSIGHTS_AVERAGE_COMPARISON.ABOVE;
                return {
                    chip: (
                        <InsightsChangeBadge
                            text={formatNumber(preferredLocale, comparison.percentage / 100, {style: 'percent', maximumFractionDigits: 1})}
                            isIncrease={isIncrease}
                        />
                    ),
                    suffix: translate(isIncrease ? comparisonSuffixKeys.above : comparisonSuffixKeys.below),
                };
            }
            default:
                return undefined;
        }
    };

    const content = getChipContent();
    if (!content) {
        return null;
    }

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
            {content.chip}
            <Text
                variant="label"
                style={[styles.flex1, styles.textSupporting]}
            >
                {content.suffix}
            </Text>
        </View>
    );
}

type InsightsSummaryAverageProps = {
    query: InsightsDetailsQuery;
    summary: InsightsDetailsSummary;

    /** The formatted average */
    value: string;

    comparisonSuffixKeys?: InsightsSummaryComparisonSuffixKeys;
};

/** The item's average per period and how the summarized period compares to it, left out for years and when there isn't enough history */
function InsightsSummaryAverage({query, summary, value, comparisonSuffixKeys}: InsightsSummaryAverageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const comparison = getInsightsAverageComparison(summary);

    // The average covers the 12 months before the period, which never hold enough complete years to compare
    if (query.periodGroupBy === CONST.SEARCH.GROUP_BY.YEAR || comparison.type === INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY) {
        return null;
    }

    return (
        <View style={styles.gap1}>
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {translate(AVERAGE_PERIOD_KEYS[query.periodGroupBy])}
            </Text>
            <Text>{value}</Text>
            <InsightsSummaryAverageComparison
                comparison={comparison}
                comparisonSuffixKeys={comparisonSuffixKeys}
            />
        </View>
    );
}

const InsightsSummary = {
    Container: InsightsSummaryContainer,
    Content: InsightsSummaryContent,
    PeriodLabel: InsightsSummaryPeriodLabel,
    Total: InsightsSummaryTotal,
    Caption: InsightsSummaryCaption,
    Average: InsightsSummaryAverage,
};

export default InsightsSummary;
