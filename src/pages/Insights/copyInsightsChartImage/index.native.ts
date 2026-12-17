import type {InsightsCaptureElement} from '@pages/Insights/exportInsightsDashboard/types';

function canCopyInsightsChartImage(): boolean {
    return false;
}

const copyInsightsChartImage: (chart: InsightsCaptureElement | null, backgroundColor: string, captureReady: Promise<void>) => Promise<void> = () =>
    Promise.reject(new Error('Copying Insights chart images is unavailable'));

export {canCopyInsightsChartImage};
export default copyInsightsChartImage;
