/** Owns capture readiness and runs one dashboard or chart capture at a time. */
import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';

import {getErrorMessage} from '@libs/ErrorUtils';
import Growl from '@libs/Growl';
import Log from '@libs/Log';

import type {InsightsDashboardID} from '@src/types/onyx';

import {useCallback, useRef, useState} from 'react';

import type {InsightsCaptureElement, InsightsCaptureRef} from './exportInsightsDashboard/types';
import type {InsightsFilters} from './insightsFilters';

import copyInsightsChartImage, {canCopyInsightsChartImage} from './copyInsightsChartImage';
import getInsightsExportFileName from './getInsightsExportFileName';

function waitForChartCapture(): Promise<void> {
    // Let React remove tooltips and hover indicators before taking a snapshot.
    return new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
}

function useInsightsExport(dashboardID: InsightsDashboardID, filters: InsightsFilters) {
    const {showConfirmModal} = useConfirmModal();
    const {translate} = useLocalize();
    const theme = useTheme();
    const headerRef: InsightsCaptureRef = useRef(null);
    const controlsRef: InsightsCaptureRef = useRef(null);
    const contentRef: InsightsCaptureRef = useRef(null);
    const [loadingCharts, setLoadingCharts] = useState<Set<string>>(() => new Set());
    const [captureTarget, setCaptureTarget] = useState<'dashboard' | 'chart' | null>(null);
    const captureInFlight = useRef(false);

    const reportLoading = useCallback((id: string, isLoading: boolean) => {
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
    }, []);

    const runCapture = async (target: NonNullable<typeof captureTarget>, capture: () => Promise<void>) => {
        if (captureInFlight.current) {
            return;
        }
        captureInFlight.current = true;
        setCaptureTarget(target);
        try {
            await capture();
        } finally {
            captureInFlight.current = false;
            setCaptureTarget(null);
        }
    };

    const exportDashboard = async () => {
        if (loadingCharts.size > 0) {
            return;
        }
        try {
            await runCapture('dashboard', async () => {
                await waitForChartCapture();
                const {default: exportInsightsDashboard} = await import('./exportInsightsDashboard');
                await exportInsightsDashboard({headerRef, controlsRef, contentRef, backgroundColor: theme.appBG, fileName: getInsightsExportFileName(dashboardID, filters.date, translate)});
            });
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

    const copyChartImage = async (chart: InsightsCaptureElement | null) => {
        try {
            await runCapture('chart', async () => {
                await copyInsightsChartImage(chart, theme.appBG, waitForChartCapture());
                Growl.success({bodyText: translate('common.copied')});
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
        captureContext: {isCapturing: captureTarget !== null, reportLoading},
    };
}

export default useInsightsExport;
