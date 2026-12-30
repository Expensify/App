import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import type {InsightsDashboardChart} from '@pages/Insights/resolveDashboardState';
import {shouldShowAIRow} from '@pages/Insights/resolveDashboardState';

import type {AIInsight} from '@src/types/onyx';

import {useState} from 'react';

/** Tracks whether the AI row shows, keeping it as it was while the charts load. */
function useIsAIRowShown(charts: InsightsDashboardChart[], filters: InsightsFilters, aiRowContent: AIInsight[] | undefined): boolean {
    const [wasShown, setWasShown] = useState(false);
    const isShown = aiRowContent?.length !== 0 && shouldShowAIRow(charts, filters, wasShown);
    if (isShown !== wasShown) {
        setWasShown(isShown);
    }
    return isShown;
}

export default useIsAIRowShown;
