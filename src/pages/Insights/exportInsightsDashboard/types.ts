import type {WebElement} from '@src/types/utils/PlatformTypes';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type InsightsCaptureElement = ComponentRef<typeof View> | WebElement<HTMLElement>;
type InsightsCaptureRef = RefObject<InsightsCaptureElement | null>;

type InsightsChartImageSource = {
    element: InsightsCaptureElement;
    backgroundColor: string;
    requiresCanvas: boolean;
};

type CopyInsightsChart = (prepareChart: () => Promise<InsightsChartImageSource>) => Promise<void>;

type ExportInsightsDashboard = (params: {
    headerRef: InsightsCaptureRef;
    controlsRef: InsightsCaptureRef;
    contentRef: InsightsCaptureRef;
    backgroundColor: string;
    fileName: string;
}) => Promise<void>;

// Matches the page's section spacing and bottom padding (pb5), including after scrolling.
const INSIGHTS_EXPORT_PADDING = 20;
const INSIGHTS_EXPORT_SCALE = 2;

export {INSIGHTS_EXPORT_PADDING, INSIGHTS_EXPORT_SCALE};
export type {InsightsCaptureRef, InsightsChartImageSource, CopyInsightsChart};
export default ExportInsightsDashboard;
