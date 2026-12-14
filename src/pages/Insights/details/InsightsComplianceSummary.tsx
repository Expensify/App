/** Summary section of a Compliance chart's Details panel: the period's violations, the violation rate, and the item's average. */
import useLocalize from '@hooks/useLocalize';

import {format as formatNumber} from '@libs/NumberFormatUtils';
import {formatPercentOfTotal} from '@libs/PercentageUtils';

import CONST from '@src/CONST';
import type {InsightsDetailsSummary} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';
import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import InsightsSummary from './InsightsSummary';

type InsightsComplianceSummaryProps = {
    query: InsightsDetailsQuery;
    summary: InsightsDetailsSummary | undefined;
    state: InsightsDetailsSectionState;
    onRetry: () => void;
    children?: ReactNode;
};

function InsightsComplianceSummary({query, summary, state, onRetry, children}: InsightsComplianceSummaryProps) {
    const {translate, preferredLocale} = useLocalize();

    const getContent = (loadedSummary: InsightsDetailsSummary) => {
        const flaggedExpenseCount = translate('insightsPage.summary.flaggedExpenseCount', {count: loadedSummary.count, formattedCount: formatNumber(preferredLocale, loadedSummary.count)});
        const violationRate =
            loadedSummary.shareOfTotal === undefined
                ? undefined
                : translate('insightsPage.summary.violationRate', formatPercentOfTotal(loadedSummary.shareOfTotal, loadedSummary.total, preferredLocale));
        const getCaption = () => {
            if (!query.isTimeGrouped) {
                return violationRate;
            }
            return violationRate ? `${flaggedExpenseCount} ${CONST.DOT_SEPARATOR} ${violationRate}` : flaggedExpenseCount;
        };
        const caption = getCaption();
        const roundedAverage = Math.round((loadedSummary.average ?? 0) * 10) / 10;

        return (
            <>
                <InsightsSummary.PeriodLabel
                    query={query}
                    expenseCount={flaggedExpenseCount}
                />
                <InsightsSummary.Total
                    label={translate('common.violations')}
                    value={formatNumber(preferredLocale, loadedSummary.total)}
                >
                    {!!caption && <InsightsSummary.Caption>{caption}</InsightsSummary.Caption>}
                </InsightsSummary.Total>
                <InsightsSummary.Average
                    query={query}
                    summary={loadedSummary}
                    value={translate('insightsPage.headline.violationCount', {count: roundedAverage, formattedCount: formatNumber(preferredLocale, roundedAverage)})}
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
            {children}
        </InsightsSummary.Container>
    );
}

export default InsightsComplianceSummary;
