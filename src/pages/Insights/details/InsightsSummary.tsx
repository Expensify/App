/** Summary section of the Details panel: the summarized period's spend, its share, and the item's average. */
import ChartOfflineState from '@components/Search/ChartOfflineState';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {format as formatNumber} from '@libs/NumberFormatUtils';
import {formatPercentOfTotal} from '@libs/PercentageUtils';

import InsightsChangeBadge from '@pages/Insights/InsightsChangeBadge';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {InsightsDetailsSummary, InsightsGraphKey} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';
import type {InsightsAverageComparison} from './getInsightsAverageComparison';
import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import getInsightsAverageComparison, {INSIGHTS_AVERAGE_COMPARISON} from './getInsightsAverageComparison';
import {getPeriodTitle} from './insightsDetailsItem';
import {INSIGHTS_DETAILS_SECTION_STATE} from './insightsDetailsSectionState';
import InsightsSummarySkeleton from './InsightsSummarySkeleton';

const SHARE_OF_PERIOD_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.shareOfDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.shareOfWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.shareOfMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.shareOfQuarter',
    [CONST.SEARCH.GROUP_BY.YEAR]: 'insightsPage.summary.shareOfYear',
} as const satisfies Record<InsightsTimeGroupBy, TranslationPaths>;

const AVERAGE_PERIOD_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.averageDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.averageWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.averageMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.averageQuarter',
} as const satisfies Record<Exclude<InsightsTimeGroupBy, typeof CONST.SEARCH.GROUP_BY.YEAR>, TranslationPaths>;

const COMPLIANCE_GRAPH_KEYS = new Set<InsightsGraphKey>([
    CONST.INSIGHTS.GRAPH.VIOLATIONS_OVER_TIME,
    CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS,
    CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER,
    CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_APPROVER,
]);

type InsightsSummaryProps = {
    query: InsightsDetailsQuery;
    graphKey: InsightsGraphKey;
    currency: string;
    summary: InsightsDetailsSummary | undefined;
    state: InsightsDetailsSectionState;
};

type SummaryAverageComparisonProps = {
    comparison: InsightsAverageComparison;
};

/** Chip comparing the period's spend to the average, and the text after it */
function SummaryAverageComparison({comparison}: SummaryAverageComparisonProps) {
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
                    suffix: translate(isIncrease ? 'insightsPage.summary.aboveAverage' : 'insightsPage.summary.belowAverage'),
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

function InsightsSummary({query, graphKey, currency, summary, state}: InsightsSummaryProps) {
    const styles = useThemeStyles();
    const {translate, preferredLocale, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {period, periodGroupBy, isPeriodItem, isPeriodInProgress} = query;
    const shouldShowPeriod = !isPeriodItem;
    const isCompliance = COMPLIANCE_GRAPH_KEYS.has(graphKey);
    const comparison = summary ? getInsightsAverageComparison(summary) : undefined;
    // The average covers the 12 months before the period, which never hold enough complete years to compare
    const averagePeriodGroupBy = periodGroupBy === CONST.SEARCH.GROUP_BY.YEAR ? undefined : periodGroupBy;
    const shouldShowAverage = !!averagePeriodGroupBy && !!comparison && comparison.type !== INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY;

    const periodTitle = getPeriodTitle(periodGroupBy, period, dateFnsLocale);

    const getExpenseCount = (count: number) => {
        const formattedCount = formatNumber(preferredLocale, count);
        return isCompliance ? translate('insightsPage.summary.flaggedExpenseCount', {count, formattedCount}) : translate('iou.expenseCount', {count, formattedCount});
    };

    const getLineUnderTotal = (totalSummary: InsightsDetailsSummary) => {
        if (!isCompliance) {
            const share = formatPercentOfTotal(totalSummary.shareOfTotal ?? 0, totalSummary.total, preferredLocale);
            return shouldShowPeriod ? translate(SHARE_OF_PERIOD_KEYS[periodGroupBy], share) : getExpenseCount(totalSummary.count);
        }
        const violationRate =
            totalSummary.shareOfTotal === undefined
                ? undefined
                : translate('insightsPage.summary.violationRate', formatPercentOfTotal(totalSummary.shareOfTotal, totalSummary.total, preferredLocale));
        if (shouldShowPeriod) {
            return violationRate;
        }
        return violationRate ? `${getExpenseCount(totalSummary.count)} ${CONST.DOT_SEPARATOR} ${violationRate}` : getExpenseCount(totalSummary.count);
    };

    const getAverageText = (average: number) => {
        if (!isCompliance) {
            return convertToDisplayString(average, currency);
        }
        // An average can be a fractional number of violations
        return translate('insightsPage.headline.violationCount', {count: average, formattedCount: formatNumber(preferredLocale, average, {maximumFractionDigits: 1})});
    };

    const lineUnderTotal = summary ? getLineUnderTotal(summary) : undefined;

    return (
        <View style={[styles.highlightBG, styles.borderRadiusComponentLarge, styles.overflowHidden]}>
            {state === INSIGHTS_DETAILS_SECTION_STATE.OFFLINE && <ChartOfflineState />}
            {state === INSIGHTS_DETAILS_SECTION_STATE.LOADING && <InsightsSummarySkeleton shouldShowPeriod={shouldShowPeriod} />}
            {state === INSIGHTS_DETAILS_SECTION_STATE.READY && !!summary && (
                <View style={[styles.p4, styles.gap5]}>
                    {shouldShowPeriod && (
                        <Text variant="labelStrong">
                            {`${isPeriodInProgress ? translate('search.periodSoFar', {period: periodTitle}) : periodTitle} ${CONST.DOT_SEPARATOR} ${getExpenseCount(summary.count)}`}
                        </Text>
                    )}
                    <View style={styles.gap1}>
                        <Text
                            variant="label"
                            style={styles.textSupporting}
                        >
                            {translate(isCompliance ? 'common.violations' : 'common.spend')}
                        </Text>
                        <Text variant="h1">{isCompliance ? formatNumber(preferredLocale, summary.total) : convertToDisplayString(summary.total, currency)}</Text>
                        {!!lineUnderTotal && (
                            <Text
                                variant="label"
                                style={styles.textSupporting}
                            >
                                {lineUnderTotal}
                            </Text>
                        )}
                    </View>
                    {shouldShowAverage && (
                        <View style={styles.gap1}>
                            <Text
                                variant="label"
                                style={styles.textSupporting}
                            >
                                {translate(AVERAGE_PERIOD_KEYS[averagePeriodGroupBy])}
                            </Text>
                            <Text>{getAverageText(summary.average ?? 0)}</Text>
                            <SummaryAverageComparison comparison={comparison} />
                        </View>
                    )}
                </View>
            )}
        </View>
    );
}

export default InsightsSummary;
