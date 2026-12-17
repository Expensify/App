/** Writes a chart PNG to the clipboard while the browser still recognizes the menu click. */
import {isMobile} from '@libs/Browser';

import {captureInsightsSections, encodeInsightsPNG} from '@pages/Insights/exportInsightsDashboard/captureInsightsSections.web';
import type {InsightsCaptureElement} from '@pages/Insights/exportInsightsDashboard/types';

import CONST from '@src/CONST';

function canCopyInsightsChartImage(): boolean {
    return !!globalThis.navigator?.clipboard?.write && !isMobile() && typeof ClipboardItem !== 'undefined' && (ClipboardItem.supports?.(CONST.IMAGE_FILE_FORMAT.PNG) ?? true);
}

async function captureChartImage(chart: InsightsCaptureElement | null, backgroundColor: string, captureReady: Promise<void>): Promise<Blob> {
    await captureReady;
    if (!(chart instanceof HTMLElement) || !chart.isConnected) {
        throw new Error('Insights chart is not mounted');
    }
    const {
        captures: [canvas],
    } = await captureInsightsSections([chart], backgroundColor);
    return encodeInsightsPNG(canvas);
}

async function copyInsightsChartImage(chart: InsightsCaptureElement | null, backgroundColor: string, captureReady: Promise<void>): Promise<void> {
    const image = captureChartImage(chart, backgroundColor, captureReady);
    try {
        // Safari needs the write to start before awaiting the image.
        await navigator.clipboard.write([new ClipboardItem({[CONST.IMAGE_FILE_FORMAT.PNG]: image})]);
    } finally {
        // A denied write can finish before capture. Keep capture mode active until both settle.
        await image.catch(() => {});
    }
}

export {canCopyInsightsChartImage};
export default copyInsightsChartImage;
