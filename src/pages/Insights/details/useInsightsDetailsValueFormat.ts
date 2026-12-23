/** Reads and formats the values a Details panel lists: spend on Spend, violations on Compliance and times on Efficiency. */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';
import type {InsightsDashboardID, InsightsDetailsBiggestChange} from '@src/types/onyx';

type InsightsDetailsValueFormat = {
    /** Returns a Biggest changes item's value in the period, or null for a time no report finished */
    getChangeValue: (change: InsightsDetailsBiggestChange) => number | null;

    /** Formats a value. An Efficiency period without reports reads No reports. */
    formatValue: (value: number, count?: number) => string;

    /** Formats how far a value moved from its average */
    formatDifference: (difference: number) => string;
};

function useInsightsDetailsValueFormat(dashboardID: InsightsDashboardID, currency: string | undefined): InsightsDetailsValueFormat {
    const {translate, numberFormat} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();

    switch (dashboardID) {
        case CONST.INSIGHTS.DASHBOARD.COMPLIANCE:
            return {
                getChangeValue: (change) => change.count,
                formatValue: (value) => translate('insightsPage.headline.violationCount', {count: value, formattedCount: numberFormat(value)}),
                formatDifference: (difference) => numberFormat(difference, {maximumFractionDigits: 1}),
            };
        case CONST.INSIGHTS.DASHBOARD.EFFICIENCY: {
            const formatTime = (value: number) => DateUtils.formatHandlingTime(value, translate, numberFormat);
            return {
                getChangeValue: (change) => change.averageDuration ?? null,
                formatValue: (value, count) => (count === 0 ? translate('insightsPage.efficiencyDetails.noReports') : formatTime(value)),
                formatDifference: formatTime,
            };
        }
        default: {
            const formatAmount = (value: number) => convertToDisplayString(value, currency);
            return {
                getChangeValue: (change) => change.total ?? 0,
                formatValue: formatAmount,
                formatDifference: formatAmount,
            };
        }
    }
}

export default useInsightsDetailsValueFormat;
