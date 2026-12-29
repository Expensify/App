/** Owns capture readiness and runs one dashboard or chart capture at a time. */
import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import {getErrorMessage} from '@libs/ErrorUtils';
import Growl from '@libs/Growl';
import Log from '@libs/Log';

import type {InsightsDashboardID} from '@src/types/onyx';

import {useRef, useState} from 'react';

import type ExportInsightsDashboard from './exportInsightsDashboard/types';
import type {CopyInsightsChart, InsightsCaptureRef} from './exportInsightsDashboard/types';
import type {InsightsFilters} from './insightsFilters';

import copyInsightsChartImage, {canCopyInsightsChartImage} from './copyInsightsChartImage';
import getInsightsExportFileName from './getInsightsExportFileName';

function waitForChartCapture(): Promise<void> {
    // Let React remove tooltips and hover indicators before taking a snapshot.
    return new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
}

type CaptureTarget = 'dashboard' | 'chart';

/** Runs the clean-up even when the task fails. Kept outside the hook because React Compiler doesn't compile `finally`. */
async function runWithCleanup(task: () => Promise<void>, cleanUp: () => void) {
    try {
        await task();
    } finally {
        cleanUp();
    }
}

/** Loads the exporter only when it is needed. Kept outside the hook because React Compiler doesn't compile `import()`. */
async function captureDashboard(params: Parameters<ExportInsightsDashboard>[0]) {
    await waitForChartCapture();
    const {default: exportInsightsDashboard} = await import('./exportInsightsDashboard');
    await exportInsightsDashboard(params);
}

function useInsightsExport(dashboardID: InsightsDashboardID, filters: InsightsFilters) {
    const {showConfirmModal} = useConfirmModal();
    const {translate} = useLocalize();
    const theme = useTheme();
    const headerRef: InsightsCaptureRef = useRef(null);
    const controlsRef: InsightsCaptureRef = useRef(null);
    const contentRef: InsightsCaptureRef = useRef(null);
    const [loadingCharts, setLoadingCharts] = useState<Set<string>>(() => new Set());
    const [captureTarget, setCaptureTarget] = useState<CaptureTarget | null>(null);
    const captureInFlight = useRef(false);

    const reportLoading = (id: string, isLoading: boolean) => {
        setLoadingCharts((current) => {
            if (current.has(id) === isLoading) {
                return current;
            }
            const next = new Set(current);
            if (isLoading) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    };
    const isCapturing = captureTarget !== null;
    // Every chart reads this context, so a new object would render all of them again
    const captureContext = {isCapturing, reportLoading};

    const runCapture = async (target: CaptureTarget, capture: () => Promise<void>) => {
        if (captureInFlight.current) {
            return;
        }
        captureInFlight.current = true;
        setCaptureTarget(target);
        await runWithCleanup(capture, () => {
            captureInFlight.current = false;
            setCaptureTarget(null);
        });
    };

    const exportDashboard = async () => {
        if (loadingCharts.size > 0) {
            return;
        }
        try {
            await runCapture('dashboard', () =>
                captureDashboard({headerRef, controlsRef, contentRef, backgroundColor: theme.appBG, fileName: getInsightsExportFileName(dashboardID, filters.date, translate)}),
            );
        } catch (error) {
            Log.warn('[Insights] Could not export dashboard', {error: getErrorMessage(error)});
            showConfirmModal({
                title: translate('genericErrorPage.title'),
                prompt: translate('common.genericErrorMessage'),
                confirmText: translate('common.ok'),
                shouldShowCancelButton: false,
            });
        }
    };

    const copyChartImage: CopyInsightsChart = async (prepareChart) => {
        try {
            await runCapture('chart', async () => {
                await copyInsightsChartImage(prepareChart());
                Growl.success({bodyText: translate('insightsPage.chartImageCopied')});
            });
        } catch (error) {
            Log.warn('[Insights] Could not copy chart image', {error: getErrorMessage(error)});
            Growl.error({bodyText: translate('insightsPage.copyChartImageError')});
        }
    };

    return {
        headerRef,
        controlsRef,
        contentRef,
        isExporting: captureTarget === 'dashboard',
        isLoading: loadingCharts.size > 0,
        exportDashboard,
        copyChartImage: canCopyInsightsChartImage() ? copyChartImage : undefined,
        captureContext,
    };
}

export default useInsightsExport;
