/** Summary section of a Spend chart's Details panel: the period's spend, its share or expense count, and the item's average. */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';

import {format as formatNumber} from '@libs/NumberFormatUtils';
import {formatPercentOfTotal} from '@libs/PercentageUtils';

import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {InsightsDetailsSummary} from '@src/types/onyx';

import React from 'react';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';
import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import InsightsSummary from './InsightsSummary';

const SHARE_OF_PERIOD_KEYS = {
    [CONST.SEARCH.GROUP_BY.DAY]: 'insightsPage.summary.shareOfDay',
    [CONST.SEARCH.GROUP_BY.WEEK]: 'insightsPage.summary.shareOfWeek',
    [CONST.SEARCH.GROUP_BY.MONTH]: 'insightsPage.summary.shareOfMonth',
    [CONST.SEARCH.GROUP_BY.QUARTER]: 'insightsPage.summary.shareOfQuarter',
    [CONST.SEARCH.GROUP_BY.YEAR]: 'insightsPage.summary.shareOfYear',
} as const satisfies Record<InsightsTimeGroupBy, TranslationPaths>;

type InsightsSpendSummaryProps = {
    query: InsightsDetailsQuery;
    currency: string;
    summary: InsightsDetailsSummary | undefined;
    state: InsightsDetailsSectionState;
    onRetry: () => void;
};

function InsightsSpendSummary({query, currency, summary, state, onRetry}: InsightsSpendSummaryProps) {
    const {translate, preferredLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();

    const getContent = (loadedSummary: InsightsDetailsSummary) => {
        const expenseCount = translate('iou.expenseCount', {count: loadedSummary.count, formattedCount: formatNumber(preferredLocale, loadedSummary.count)});
        const share = formatPercentOfTotal(loadedSummary.shareOfTotal ?? 0, loadedSummary.total, preferredLocale);

        return (
            <>
                <InsightsSummary.PeriodLabel
                    query={query}
                    expenseCount={expenseCount}
                />
                <InsightsSummary.Total
                    label={translate('common.spend')}
                    value={convertToDisplayString(loadedSummary.total, currency)}
                >
                    <InsightsSummary.Caption>{query.isTimeGrouped ? expenseCount : translate(SHARE_OF_PERIOD_KEYS[query.periodGroupBy], share)}</InsightsSummary.Caption>
                </InsightsSummary.Total>
                <InsightsSummary.Average
                    query={query}
                    summary={loadedSummary}
                    value={convertToDisplayString(loadedSummary.average ?? 0, currency)}
                />
            </>
        );
    };

    return (
        <InsightsSummary.Container>
            <InsightsSummary.Content
                query={query}
                state={state}
                onRetry={onRetry}
            >
                {!!summary && getContent(summary)}
            </InsightsSummary.Content>
        </InsightsSummary.Container>
    );
}

export default InsightsSpendSummary;
