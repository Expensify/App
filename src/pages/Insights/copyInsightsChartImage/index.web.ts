/** Writes a chart PNG to the clipboard while the browser still recognizes the menu click. */
import {isMobile} from '@libs/Browser';

import {captureInsightsSections, encodeInsightsPNG} from '@pages/Insights/exportInsightsDashboard/captureInsightsSections.web';
import type {InsightsChartImageSource} from '@pages/Insights/exportInsightsDashboard/types';

import CONST from '@src/CONST';

function canCopyInsightsChartImage(): boolean {
    return !!globalThis.navigator?.clipboard?.write && !isMobile() && typeof ClipboardItem !== 'undefined' && (ClipboardItem.supports?.(CONST.IMAGE_FILE_FORMAT.PNG) ?? true);
}

async function captureChartImage(chartReady: Promise<InsightsChartImageSource>): Promise<Blob> {
    const {element: chart, backgroundColor, requiresCanvas} = await chartReady;
    if (!(chart instanceof HTMLElement) || !chart.isConnected) {
        throw new Error('Insights chart is not mounted');
    }
    if (requiresCanvas && !chart.querySelector('canvas')) {
        throw new Error('Insights chart could not draw for copy');
    }
    const {
        captures: [canvas],
    } = await captureInsightsSections([chart], backgroundColor);
    return encodeInsightsPNG(canvas);
}

async function copyInsightsChartImage(chartReady: Promise<InsightsChartImageSource>): Promise<void> {
    const image = captureChartImage(chartReady);
    // Capture may fail while the browser is still checking clipboard permission.
    const captureFinished = image.catch(() => {});
    try {
        // Safari needs the write to start before awaiting the image.
        await navigator.clipboard.write([new ClipboardItem({[CONST.IMAGE_FILE_FORMAT.PNG]: image})]);
    } finally {
        // A denied write can finish before capture. Keep capture mode active until both settle.
        await captureFinished;
    }
}

export {canCopyInsightsChartImage};
export default copyInsightsChartImage;
