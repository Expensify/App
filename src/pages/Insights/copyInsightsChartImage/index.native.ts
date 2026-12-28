import type {InsightsChartImageSource} from '@pages/Insights/exportInsightsDashboard/types';

function canCopyInsightsChartImage(): boolean {
    return false;
}

const copyInsightsChartImage: (chartReady: Promise<InsightsChartImageSource>) => Promise<void> = () => Promise.reject(new Error('Copying Insights chart images is unavailable'));

export {canCopyInsightsChartImage};
export default copyInsightsChartImage;
