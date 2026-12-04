import {act, render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ChartReveal, {useReportChartLoading} from '@components/Charts/components/ChartReveal';
import SkiaWebChart from '@components/Charts/SkiaWebChart';
import getSkiaWebUnsupportedReason from '@components/Charts/SkiaWebChart/getSkiaWebUnsupportedReason';
import {getCartesianChartHeight} from '@components/Charts/utils/chartHeights';

import {markCanvasKitLoadStarted} from '@libs/telemetry/integrations/canvasKitNoiseFilter';

import type {ComponentType} from 'react';

import * as Sentry from '@sentry/react-native';
import React from 'react';
import {View} from 'react-native';
import {SkiaSurfaceUnavailableError} from 'react-native-skia/lib/module/skia/types/Errors';
import {LoadSkiaWeb} from 'react-native-skia/lib/module/web';

import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Charts/SkiaWebChart/getSkiaWebUnsupportedReason', () => jest.fn());

jest.mock('react-native-skia/lib/module/web', () => ({LoadSkiaWeb: jest.fn()}));

jest.mock('@libs/telemetry/integrations/canvasKitNoiseFilter', () => ({markCanvasKitLoadStarted: jest.fn()}));

jest.mock('@sentry/react-native', () => ({captureException: jest.fn(), setUser: jest.fn()}));

jest.mock('@libs/Log', () => ({warn: jest.fn(), info: jest.fn(), alert: jest.fn(), hmmm: jest.fn()}));

// Every style lookup returns an empty object so the real Text/View render without a ThemeProvider.
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));

jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({MonitorSyncNo: () => null})}));

jest.mock('@components/Icon', () => ({
    __esModule: true,
    default: () => null,
}));

const CHART_LOADING_HEIGHT = getCartesianChartHeight();

const mockGetSkiaWebUnsupportedReason = jest.mocked(getSkiaWebUnsupportedReason);
const mockLoadSkiaWeb = jest.mocked(LoadSkiaWeb);
const mockMarkCanvasKitLoadStarted = jest.mocked(markCanvasKitLoadStarted);
const mockCaptureException = jest.mocked(Sentry.captureException);

function LoadedChart() {
    return <View testID="loaded-chart" />;
}

function ReadyChart() {
    useReportChartLoading(false);
    return <View testID="ready-chart" />;
}

// SkiaWebChart keeps one lazy component per loader for the session, so each test makes its own loader to start uncached.
function createChartLoader(Chart: ComponentType = LoadedChart) {
    return jest.fn(() => Promise.resolve({default: Chart}));
}

// Holds the next CanvasKit load open until the test settles it.
function deferSkiaLoad() {
    let resolve = () => {};
    let reject: (error: Error) => void = () => {};
    mockLoadSkiaWeb.mockReturnValueOnce(
        new Promise<void>((resolvePromise, rejectPromise) => {
            resolve = resolvePromise;
            reject = rejectPromise;
        }),
    );
    return {resolve: () => resolve(), reject: (error: Error) => reject(error)};
}

describe('SkiaWebChart', () => {
    const renderRevealedChart = (getComponent: ReturnType<typeof createChartLoader>) => (
        <ChartReveal
            loadingHeight={CHART_LOADING_HEIGHT}
            isCardMeasured
        >
            <SkiaWebChart
                getComponent={getComponent}
                componentProps={{}}
            />
        </ChartReveal>
    );

    beforeEach(() => {
        mockLoadSkiaWeb.mockResolvedValue(undefined);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it.each(['common.webGLNotSupported', 'common.webAssemblyNotSupported'] as const)('should show the capability-specific empty state without mounting Skia: %s', (reason) => {
        // Given a browser missing one of the capabilities CanvasKit needs
        mockGetSkiaWebUnsupportedReason.mockReturnValue(reason);
        const getComponent = createChartLoader();

        // When the chart mounts
        render(
            <SkiaWebChart
                getComponent={getComponent}
                componentProps={{}}
            />,
        );

        // Then the empty state shows and neither CanvasKit nor the chart's code loads, because CanvasKit crashes when it
        // initializes without a GL surface
        expect(screen.getByText('common.unableToDisplayChart')).toBeTruthy();
        expect(screen.getByText(reason)).toBeTruthy();
        expect(mockLoadSkiaWeb).not.toHaveBeenCalled();
        expect(mockMarkCanvasKitLoadStarted).not.toHaveBeenCalled();
        expect(getComponent).not.toHaveBeenCalled();
    });

    it('should show the failed-to-load message under a reveal without holding its spinner', async () => {
        // Given a chart under a reveal whose spinner is up while Skia loads
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const skiaLoad = deferSkiaLoad();
        render(renderRevealedChart(createChartLoader()));

        // When CanvasKit fails to load. React logs caught render errors to console.error, so mock it to keep the test output clean.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        await act(async () => skiaLoad.reject(new Error('CanvasKit initialized without its bindings')));

        // Then the message replaces the spinner in the same render, because the hold waits for a Skia draw this state never makes
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(screen.getByText('common.unableToDisplayChart')).toBeTruthy();

        consoleErrorSpy.mockRestore();
    });

    it('should hold the reveal spinner when the chart was still loading Skia at mount', async () => {
        // Given a browser with WebGL where Skia has not loaded yet, so the chart shows its fallback under a reveal
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const skiaLoad = deferSkiaLoad();
        render(renderRevealedChart(createChartLoader(ReadyChart)));

        // When Skia loads and the chart reports it is ready
        await act(async () => skiaLoad.resolve());

        // Then the spinner the fallback put up stays for the hold, because taking it down before Skia draws would show an empty card
        expect(screen.getByTestId('ready-chart')).toBeTruthy();
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();
    });

    it('should mount the chart once Skia loads when WebGL is supported', async () => {
        // Given a browser with WebGL
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        mockLoadSkiaWeb.mockImplementationOnce(() => {
            expect(mockMarkCanvasKitLoadStarted).toHaveBeenCalledTimes(1);
            return Promise.resolve();
        });

        // When the chart mounts for the first time and its loads settle
        render(
            <SkiaWebChart
                getComponent={createChartLoader()}
                componentProps={{}}
            />,
        );

        await waitForBatchedUpdatesWithAct();

        // Then CanvasKit has loaded and the chart replaces the fallback, since the chart draws with Skia and cannot render
        // before CanvasKit is ready
        expect(screen.getByTestId('loaded-chart')).toBeTruthy();
        expect(mockLoadSkiaWeb).toHaveBeenCalled();
    });

    it('should render an already loaded chart without its fallback when it mounts again', async () => {
        // Given a chart whose code and CanvasKit finished loading on an earlier mount
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const getComponent = createChartLoader();
        const {unmount} = render(
            <SkiaWebChart
                getComponent={getComponent}
                componentProps={{}}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        unmount();

        // When the same chart mounts again, as it does when the Spend view switches back to that chart type
        render(
            <SkiaWebChart
                getComponent={getComponent}
                componentProps={{}}
            />,
        );

        // Then the chart is there on the first render and nothing loads again. A lazy component created per mount suspends
        // here instead, which production React shows as a spinner flash on every view switch.
        expect(screen.getByTestId('loaded-chart')).toBeTruthy();
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(getComponent).toHaveBeenCalledTimes(1);
        expect(mockMarkCanvasKitLoadStarted).toHaveBeenCalledTimes(1);
    });

    it('should load the chart again on the next mount after a load fails', async () => {
        // Given a chart whose first CanvasKit load failed, a result React would otherwise keep for the rest of the session.
        // React logs caught render errors to console.error, so mock it to keep the test output clean.
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        mockLoadSkiaWeb.mockRejectedValueOnce(new Error('Failed to fetch canvaskit.wasm'));
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const getComponent = createChartLoader();
        const {unmount} = render(
            <SkiaWebChart
                getComponent={getComponent}
                componentProps={{}}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('common.chartFailedToLoad')).toBeTruthy();
        unmount();

        // When the chart mounts again
        render(
            <SkiaWebChart
                getComponent={getComponent}
                componentProps={{}}
            />,
        );

        // Then it retries the load and shows the chart
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId('loaded-chart')).toBeTruthy();
        expect(mockLoadSkiaWeb).toHaveBeenCalledTimes(2);

        consoleErrorSpy.mockRestore();
    });

    it('should point CanvasKit at the versioned wasm URL emitted by the build', async () => {
        // Given a browser that supports WebGL
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);

        // When the chart mounts Skia
        render(
            <SkiaWebChart
                getComponent={createChartLoader()}
                componentProps={{}}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the glue is told to fetch `canvaskit.wasm` from the build-time `__CANVASKIT_WASM_URL__` define rather
        // than the unversioned `/canvaskit.wasm`, so this bundle's glue can never be paired with another release's
        // binary (https://github.com/Expensify/App/issues/102042). Any other file keeps its root-relative default.
        const opts = mockLoadSkiaWeb.mock.calls.at(0)?.[0];
        expect(opts?.locateFile?.('canvaskit.wasm')).toBe(__CANVASKIT_WASM_URL__);
        expect(opts?.locateFile?.('canvaskit.wasm')).not.toBe('/canvaskit.wasm');
        expect(opts?.locateFile?.('other.bin')).toBe('/other.bin');
    });

    it('should degrade to the failed-to-load empty state and report a warning when CanvasKit fails to load', async () => {
        // Given a browser that supports WebGL but where CanvasKit throws while loading, as it does when the
        // glue and wasm binary are from different releases or the 8 MB download fails
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const loadError = new Error('CanvasKit initialized without its bindings');
        mockLoadSkiaWeb.mockRejectedValueOnce(loadError);
        // React logs caught render errors to console.error. Mock it to keep the test output clean.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        // When the chart mounts
        render(
            <SkiaWebChart
                getComponent={createChartLoader()}
                componentProps={{}}
            />,
        );

        // Then the error boundary shows the "unable to display chart" state with the load-failure explanation
        // instead of the WebGL one, and the failure is reported to Sentry as a handled warning under a single
        // fingerprint so it stays visible without becoming a crash
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('common.chartFailedToLoad')).toBeTruthy();
        expect(screen.getByText('common.unableToDisplayChart')).toBeTruthy();
        expect(screen.queryByText('common.webGLNotSupported')).toBeNull();
        expect(mockCaptureException).toHaveBeenCalledWith(loadError, expect.objectContaining({level: 'warning', fingerprint: ['skia-web-chart-load-failure']}));

        consoleErrorSpy.mockRestore();
    });

    it.each([
        ['Could not create a WebGL context', 'webgl'],
        ['Could not create a graphics context', 'graphics'],
        ['Could not create a 2D context', '2d'],
    ] as const)('should show the WebGL empty state and report its own warning when the renderer throws "%s"', async (message, context) => {
        // Given a browser where the capability probe passed, but the renderer is refused a drawing surface
        // afterwards and throws the error react-native-skia has for it when the chart mounts
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const surfaceError = new SkiaSurfaceUnavailableError(message, context);
        function SurfaceUnavailableChart(): React.ReactNode {
            throw surfaceError;
        }
        // React logs caught render errors to console.error. Mock it to keep the test output clean.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        // When the chart mounts
        render(
            <SkiaWebChart
                getComponent={createChartLoader(SurfaceUnavailableChart)}
                componentProps={{}}
            />,
        );

        // Then the error boundary explains it as missing WebGL rather than a failed load, and the failure is
        // reported under a tag and fingerprint of its own so it does not look like a CanvasKit load failure in Sentry
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('common.unableToDisplayChart')).toBeTruthy();
        expect(screen.getByText('common.webGLNotSupported')).toBeTruthy();
        expect(screen.queryByText('common.chartFailedToLoad')).toBeNull();
        expect(mockCaptureException).toHaveBeenCalledWith(
            surfaceError,
            expect.objectContaining({level: 'warning', tags: {context: 'skia-web-chart-surface'}, fingerprint: ['skia-web-chart-surface-unavailable']}),
        );

        consoleErrorSpy.mockRestore();
    });

    it('should keep classifying a refused drawing surface when react-native-skia rewords its message', async () => {
        // Given a renderer that is refused a drawing surface and throws react-native-skia's error for it with
        // wording we have never matched, as a future release may do, because the class is the stable part
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const surfaceError = new SkiaSurfaceUnavailableError('WebGL is unavailable in this browser', 'webgl');
        function SurfaceUnavailableChart(): React.ReactNode {
            throw surfaceError;
        }
        // React logs caught render errors to console.error. Mock it to keep the test output clean.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        // When the chart mounts
        render(
            <SkiaWebChart
                getComponent={createChartLoader(SurfaceUnavailableChart)}
                componentProps={{}}
            />,
        );

        // Then it is still explained as missing WebGL and reported under the surface-unavailable fingerprint
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('common.webGLNotSupported')).toBeTruthy();
        expect(screen.queryByText('common.chartFailedToLoad')).toBeNull();
        expect(mockCaptureException).toHaveBeenCalledWith(
            surfaceError,
            expect.objectContaining({tags: {context: 'skia-web-chart-surface'}, fingerprint: ['skia-web-chart-surface-unavailable']}),
        );

        consoleErrorSpy.mockRestore();
    });

    it('should report an unrelated error as a load failure even when its message looks like a refused drawing surface', async () => {
        // Given a chart that throws a plain Error whose message matches react-native-skia's wording, so only
        // the message, not the class, says the surface was refused
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const unrelatedError = new Error('Could not create a WebGL context');
        function FailingChart(): React.ReactNode {
            throw unrelatedError;
        }
        // React logs caught render errors to console.error. Mock it to keep the test output clean.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        // When the chart mounts
        render(
            <SkiaWebChart
                getComponent={createChartLoader(FailingChart)}
                componentProps={{}}
            />,
        );

        // Then it keeps the generic failure handling, because the message alone no longer classifies an error
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('common.chartFailedToLoad')).toBeTruthy();
        expect(screen.queryByText('common.webGLNotSupported')).toBeNull();
        expect(mockCaptureException).toHaveBeenCalledWith(unrelatedError, expect.objectContaining({tags: {context: 'skia-web-chart-load'}, fingerprint: ['skia-web-chart-load-failure']}));

        consoleErrorSpy.mockRestore();
    });

    it('should keep reporting a CanvasKit binary mismatch as a load failure', async () => {
        // Given a browser that supports WebGL where react-native-skia rejects the wasm binary it downloaded
        mockGetSkiaWebUnsupportedReason.mockReturnValue(undefined);
        const mismatchError = new Error("[react-native-skia] The CanvasKit binary loaded from /canvaskit.wasm doesn't match the canvaskit.js bundled with react-native-skia");
        mockLoadSkiaWeb.mockRejectedValueOnce(mismatchError);
        // React logs caught render errors to console.error. Mock it to keep the test output clean.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        // When the chart mounts
        render(
            <SkiaWebChart
                getComponent={createChartLoader()}
                componentProps={{}}
            />,
        );

        // Then it is still explained and reported as a load failure, because WebGL is not what failed
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('common.chartFailedToLoad')).toBeTruthy();
        expect(mockCaptureException).toHaveBeenCalledWith(mismatchError, expect.objectContaining({tags: {context: 'skia-web-chart-load'}, fingerprint: ['skia-web-chart-load-failure']}));

        consoleErrorSpy.mockRestore();
    });
});
