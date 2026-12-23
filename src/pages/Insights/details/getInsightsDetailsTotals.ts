/** Reads a Details response's summary and history as totals, with an Efficiency item's time in seconds as its total. */
import type {InsightsDetails, InsightsDetailsHistoryPeriod, InsightsDetailsSummary} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type InsightsDetailsTotals = {
    summary: InsightsDetailsSummary | undefined;
    recentHistory: InsightsDetailsHistoryPeriod[] | undefined;
};

/** Returns the panel's summary and history with every period's value as its total */
function getInsightsDetailsTotals(details: OnyxEntry<InsightsDetails>): InsightsDetailsTotals {
    const summary = details?.summary;
    const getSummary = (): InsightsDetailsSummary | undefined => {
        if (!summary || 'total' in summary) {
            return summary;
        }
        return {
            total: summary.averageDuration ?? 0,
            count: summary.count,
            // A period no report finished has no time to compare, so it shows no average
            average: summary.averageDuration === null ? null : summary.average,
            averagePeriodCount: summary.averagePeriodCount,
        };
    };

    return {
        summary: getSummary(),
        recentHistory: details?.recentHistory?.map((period) => ('total' in period ? period : {...period, total: period.averageDuration ?? 0})),
    };
}

export default getInsightsDetailsTotals;
