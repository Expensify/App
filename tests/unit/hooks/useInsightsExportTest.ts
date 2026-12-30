import {act, render, renderHook, screen} from '@testing-library/react-native';

import {ChartCaptureContext, useReportChartCaptureLoading} from '@components/Charts/context/ChartCaptureContext';

import Growl from '@libs/Growl';
import Log from '@libs/Log';

import copyInsightsChartImage from '@pages/Insights/copyInsightsChartImage/index.native';
import exportInsightsDashboard from '@pages/Insights/exportInsightsDashboard/index.native';
import type {InsightsChartImageSource} from '@pages/Insights/exportInsightsDashboard/types';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';
import useInsightsExport from '@pages/Insights/useInsightsExport';

import CONST from '@src/CONST';

import {createElement} from 'react';
import {View} from 'react-native';

import type * as MockUseConfirmModalUtil from '../../utils/mockUseConfirmModal';

import {mockShowConfirmModal, resetMockConfirmModal} from '../../utils/mockUseConfirmModal';

jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useTheme', () => () => ({appBG: '#ffffff'}));
jest.mock('@libs/Growl', () => ({success: jest.fn(), error: jest.fn()}));
jest.mock('@libs/Log', () => ({warn: jest.fn()}));
jest.mock('@pages/Insights/copyInsightsChartImage/index.native', () => ({__esModule: true, default: jest.fn(), canCopyInsightsChartImage: () => true}));
jest.mock('@pages/Insights/exportInsightsDashboard/index.native', () => jest.fn());
jest.mock('@pages/Insights/getInsightsExportFileName', () => () => 'Insights.png');

const filters: InsightsFilters = {date: {preset: CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE}, policyIDs: [], groupBy: CONST.SEARCH.GROUP_BY.MONTH, groupCurrency: 'USD'};

function LoadingChart({isLoading}: {isLoading: boolean}) {
    useReportChartCaptureLoading(isLoading);
    return null;
}

function Dashboard({isLoading, showChart = true}: {isLoading: boolean; showChart?: boolean}) {
    const {captureContext, isLoading: isChartLoading} = useInsightsExport(CONST.INSIGHTS.DASHBOARD.SPEND, filters);
    return createElement(
        ChartCaptureContext.Provider,
        {value: captureContext},
        createElement(View, {accessibilityLabel: isChartLoading ? 'loading' : 'ready'}),
        showChart && createElement(LoadingChart, {isLoading}),
    );
}

describe('useInsightsExport', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        resetMockConfirmModal();
        jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
            callback(0);
            return 0;
        });
        jest.mocked(exportInsightsDashboard).mockResolvedValue(undefined);
        jest.mocked(copyInsightsChartImage).mockResolvedValue(undefined);
    });

    afterEach(() => jest.restoreAllMocks());

    it('keeps chart loading registration stable across dashboard renders', () => {
        // Given a dashboard whose mounted chart reports loading through its capture context
        const {rerender} = render(createElement(Dashboard, {isLoading: true}));

        // When the dashboard rerenders while the chart is still loading
        rerender(createElement(Dashboard, {isLoading: true}));

        // Then registration settles without a render loop and export remains blocked
        expect(screen.getByLabelText('loading')).toBeTruthy();

        // When the chart finishes rendering
        rerender(createElement(Dashboard, {isLoading: false}));

        // Then it no longer blocks export
        expect(screen.getByLabelText('ready')).toBeTruthy();

        // When the chart starts loading again and is then removed
        rerender(createElement(Dashboard, {isLoading: true}));
        expect(screen.getByLabelText('loading')).toBeTruthy();
        rerender(createElement(Dashboard, {isLoading: true, showChart: false}));

        // Then cleanup removes its pending loading registration
        expect(screen.getByLabelText('ready')).toBeTruthy();
    });

    it('keeps the capture context through renders that change no capture', () => {
        // Given a dashboard whose charts all read the capture context
        const {result, rerender} = renderHook(() => useInsightsExport(CONST.INSIGHTS.DASHBOARD.SPEND, filters));
        const {captureContext} = result.current;

        // When the dashboard renders again and a chart reports that it is loading
        rerender({});
        act(() => result.current.captureContext.reportLoading('data', true));

        // Then the context is the same object, because a new one would render every chart again
        expect(result.current.captureContext).toBe(captureContext);
    });

    it('waits for every chart and removes unmounted loading charts', async () => {
        // Given two charts still loading their data or renderer
        const {result} = renderHook(() => useInsightsExport(CONST.INSIGHTS.DASHBOARD.SPEND, filters));
        act(() => {
            result.current.captureContext.reportLoading('data', true);
            result.current.captureContext.reportLoading('renderer', true);
        });

        // When only the data is ready
        act(() => result.current.captureContext.reportLoading('data', false));
        await act(async () => result.current.exportDashboard());

        // Then the remaining renderer still blocks export
        expect(result.current.isLoading).toBe(true);
        expect(exportInsightsDashboard).not.toHaveBeenCalled();

        // When the renderer becomes ready or its chart unmounts
        act(() => result.current.captureContext.reportLoading('renderer', false));
        await act(async () => result.current.exportDashboard());

        // Then export is allowed and uses the current theme and filename
        expect(exportInsightsDashboard).toHaveBeenCalledWith(expect.objectContaining({headerRef: result.current.headerRef, backgroundColor: '#ffffff', fileName: 'Insights.png'}));
        expect(result.current.isExporting).toBe(false);
    });

    it('keeps only one export in flight and restores the button after failure', async () => {
        // Given a ready dashboard whose capture has not finished
        const {result} = renderHook(() => useInsightsExport(CONST.INSIGHTS.DASHBOARD.SPEND, filters));
        const logWarning = jest.spyOn(Log, 'warn');
        let rejectCapture: (error: Error) => void = () => {};
        jest.mocked(exportInsightsDashboard).mockImplementationOnce(
            () =>
                new Promise((resolve, reject) => {
                    rejectCapture = reject;
                }),
        );
        let firstExport: Promise<void>;
        await act(async () => {
            firstExport = result.current.exportDashboard();
            await Promise.resolve();
        });

        // When Export is pressed again before capture finishes
        await act(async () => result.current.exportDashboard());

        // Then no second image is created and transient chart interactions remain hidden
        expect(exportInsightsDashboard).toHaveBeenCalledTimes(1);
        expect(result.current.captureContext.isCapturing).toBe(true);

        // When capture fails
        await act(async () => {
            rejectCapture(new Error('Capture failed'));
            await firstExport;
        });

        // Then the button recovers, a cross-platform error modal opens, and retry can succeed
        expect(result.current.isExporting).toBe(false);
        expect(logWarning).toHaveBeenCalledWith('[Insights] Could not export dashboard', {error: 'Capture failed'});
        expect(mockShowConfirmModal).toHaveBeenCalledWith({
            title: 'genericErrorPage.title',
            prompt: 'common.genericErrorMessage',
            confirmText: 'common.ok',
            shouldShowCancelButton: false,
        });
        await act(async () => result.current.exportDashboard());
        expect(exportInsightsDashboard).toHaveBeenCalledTimes(2);
    });

    it('confirms the image was copied after the clipboard write succeeds', async () => {
        // Given a browser that supports writing an image to the clipboard
        const {result} = renderHook(() => useInsightsExport(CONST.INSIGHTS.DASHBOARD.SPEND, filters));
        const {promise: chartReady} = Promise.withResolvers<InsightsChartImageSource>();

        // When copying the chart succeeds
        await act(async () => result.current.copyChartImage?.(() => chartReady));

        // Then the user sees a success message and can start another capture
        expect(copyInsightsChartImage).toHaveBeenCalledWith(chartReady);
        expect(Growl.success).toHaveBeenCalledWith({bodyText: 'insightsPage.chartImageCopied'});
        expect(Growl.error).not.toHaveBeenCalled();
        expect(result.current.captureContext.isCapturing).toBe(false);
    });

    it('shows an image copy error and releases capture mode if the clipboard write fails', async () => {
        // Given a browser that refuses the clipboard write
        const {result} = renderHook(() => useInsightsExport(CONST.INSIGHTS.DASHBOARD.SPEND, filters));
        const {promise: chartReady} = Promise.withResolvers<InsightsChartImageSource>();
        jest.mocked(copyInsightsChartImage).mockRejectedValueOnce(new Error('Clipboard write denied'));

        // When the user tries to copy a card
        await act(async () => result.current.copyChartImage?.(() => chartReady));

        // Then the user sees the copy error and can retry
        expect(Growl.error).toHaveBeenCalledWith({bodyText: 'insightsPage.copyChartImageError'});
        expect(Growl.success).not.toHaveBeenCalled();
        expect(result.current.captureContext.isCapturing).toBe(false);
    });

    it.each([
        ['copy', 'export'],
        ['export', 'copy'],
    ] as const)('blocks %s from overlapping with %s', async (first, second) => {
        // Given a capture that has started but has not finished
        const {result} = renderHook(() => useInsightsExport(CONST.INSIGHTS.DASHBOARD.SPEND, filters));
        const {promise: chartReady} = Promise.withResolvers<InsightsChartImageSource>();
        const prepareChart = jest.fn(() => chartReady);
        const operations = {
            copy: {start: () => result.current.copyChartImage?.(prepareChart), capture: jest.mocked(copyInsightsChartImage)},
            export: {start: () => result.current.exportDashboard(), capture: jest.mocked(exportInsightsDashboard)},
        };
        const capture = Promise.withResolvers<void>();
        operations[first].capture.mockReturnValueOnce(capture.promise);
        let firstCapture: Promise<void> | undefined;
        await act(async () => {
            firstCapture = operations[first].start();
        });
        expect(operations[first].capture).toHaveBeenCalledTimes(1);

        // When the other action is picked
        await act(async () => operations[second].start());

        // Then it cannot start until the first capture finishes
        expect(operations[second].capture).not.toHaveBeenCalled();
        if (second === 'copy') {
            expect(prepareChart).not.toHaveBeenCalled();
        }
        expect(result.current.captureContext.isCapturing).toBe(true);
        await act(async () => {
            capture.resolve();
            await firstCapture;
        });
        await act(async () => operations[second].start());
        expect(operations[second].capture).toHaveBeenCalledTimes(1);
    });
});
