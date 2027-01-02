import createDownloadLink from '@libs/fileDownload/createDownloadLink.web';

import type * as CopyInsightsChartImageModule from '@pages/Insights/copyInsightsChartImage/index.web';
import exportInsightsDashboardNative from '@pages/Insights/exportInsightsDashboard/index.native';
import type ExportInsightsDashboard from '@pages/Insights/exportInsightsDashboard/types';
import type {InsightsCaptureRef, InsightsChartImageSource} from '@pages/Insights/exportInsightsDashboard/types';

import type {Options} from 'modern-screenshot';
import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {domToCanvas} from 'modern-screenshot';
import {PixelRatio, Platform} from 'react-native';
import Share from 'react-native-share';
import {Skia} from 'react-native-skia';
import {captureRef, releaseCapture} from 'react-native-view-shot';

import createMock from '../utils/createMock';

const mockDrawImage = jest.fn();
const mockClear = jest.fn();
const mockImageDispose = jest.fn();
const mockSurfaceDispose = jest.fn();
const mockPaintDispose = jest.fn();
const mockEncode = jest.fn(() => Promise.resolve('png-base64'));

jest.mock('@libs/fileDownload/createDownloadLink.web', () => jest.fn());
jest.mock('modern-screenshot', () => ({domToCanvas: jest.fn()}));
jest.mock('react-native-view-shot', () => ({captureRef: jest.fn(), releaseCapture: jest.fn()}));
jest.mock('react-native-share', () => ({open: jest.fn()}));
const mockWriteFile = jest.fn<Promise<number>, [string, string, string]>();
const mockUnlink = jest.fn<Promise<void>, [string]>();
jest.mock('react-native-blob-util', () => ({
    fs: {
        dirs: {CacheDir: '/cache'},
        writeFile: (...args: [string, string, string]) => mockWriteFile(...args),
        unlink: (path: string) => mockUnlink(path),
    },
}));
jest.mock('react-native-skia', () => ({
    Skia: {
        Surface: {
            MakeOffscreen: jest.fn(() => ({
                getCanvas: () => ({clear: mockClear, drawImage: mockDrawImage}),
                flush: jest.fn(),
                makeImageSnapshot: () => ({encodeToBase64: mockEncode, dispose: mockImageDispose}),
                dispose: mockSurfaceDispose,
            })),
        },
        Data: {fromURI: jest.fn(() => Promise.resolve({dispose: jest.fn()}))},
        Image: {MakeFromEncoded: jest.fn(() => ({dispose: mockImageDispose}))},
        Paint: () => ({dispose: mockPaintDispose}),
        Color: (color: string) => color,
    },
}));

const fileName = 'Insights - Spend - This year - 2026-10-16.png';
const backgroundColor = '#101010';
const captureNode = jest.mocked<(node: Node, options?: Options) => Promise<HTMLCanvasElement>>(domToCanvas);
const exportInsightsDashboard = jest.requireActual<{default: ExportInsightsDashboard}>('@pages/Insights/exportInsightsDashboard/index.web.ts').default;
const {default: copyInsightsChartImage} = jest.requireActual<typeof CopyInsightsChartImageModule>('@pages/Insights/copyInsightsChartImage/index.web.ts');

type MockClipboardItems = Array<{data: Record<string, Promise<Blob>>}>;

function mockImageClipboard(write: (items: MockClipboardItems) => Promise<void>) {
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    const clipboardItem = Object.getOwnPropertyDescriptor(globalThis, 'ClipboardItem');
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {write}});
    Object.defineProperty(globalThis, 'ClipboardItem', {
        configurable: true,
        value: class ClipboardItem {
            constructor(readonly data: Record<string, Promise<Blob>>) {}
        },
    });
    return () => {
        if (clipboard) {
            Object.defineProperty(navigator, 'clipboard', clipboard);
        } else {
            Reflect.deleteProperty(navigator, 'clipboard');
        }
        if (clipboardItem) {
            Object.defineProperty(globalThis, 'ClipboardItem', clipboardItem);
        } else {
            Reflect.deleteProperty(globalThis, 'ClipboardItem');
        }
    };
}

describe('exportInsightsDashboard on web', () => {
    const fillRect = jest.fn();
    const drawImage = jest.fn();
    const context = createMock<CanvasRenderingContext2D>({fillStyle: '', fillRect, drawImage});
    function getContext(contextId: '2d'): CanvasRenderingContext2D | null;
    function getContext(contextId: 'bitmaprenderer'): ImageBitmapRenderingContext | null;
    function getContext(contextId: 'webgl'): WebGLRenderingContext | null;
    function getContext(contextId: 'webgl2'): WebGL2RenderingContext | null;
    function getContext(contextId: Parameters<HTMLCanvasElement['getContext']>[0]): GPUCanvasContext | null;
    function getContext(contextId: string): RenderingContext | null;
    function getContext(contextId: string): RenderingContext | GPUCanvasContext | null {
        return contextId === '2d' ? context : null;
    }

    beforeEach(() => {
        jest.clearAllMocks();
        Object.defineProperty(document, 'fonts', {configurable: true, value: {ready: Promise.resolve()}});
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(getContext);
        jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(new Blob(['png'], {type: 'image/png'})));
        jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:insights');
    });

    afterEach(() => jest.restoreAllMocks());

    it('captures the full content at 2x and downloads the exact PNG filename', async () => {
        // Given a page header and filter row above an inset dashboard taller than the viewport
        const header = document.createElement('div');
        const controls = document.createElement('div');
        const content = document.createElement('div');
        jest.spyOn(header, 'getBoundingClientRect').mockReturnValue(createMock<DOMRect>({left: 0}));
        jest.spyOn(controls, 'getBoundingClientRect').mockReturnValue(createMock<DOMRect>({left: 100}));
        jest.spyOn(content, 'getBoundingClientRect').mockReturnValue(createMock<DOMRect>({left: 20}));
        const headerImage = document.createElement('canvas');
        headerImage.width = 1000;
        headerImage.height = 128;
        const controlsImage = document.createElement('canvas');
        controlsImage.width = 400;
        controlsImage.height = 60;
        const contentImage = document.createElement('canvas');
        contentImage.width = 800;
        contentImage.height = 2400;
        captureNode.mockResolvedValueOnce(headerImage).mockResolvedValueOnce(controlsImage).mockResolvedValueOnce(contentImage);

        // When the dashboard is exported
        await exportInsightsDashboard({headerRef: {current: header}, controlsRef: {current: controls}, contentRef: {current: content}, fileName, backgroundColor});

        // Then the header, page margins, bottom padding, and content below the fold are retained
        expect(domToCanvas).toHaveBeenNthCalledWith(1, header, expect.objectContaining({scale: 2, backgroundColor}));
        expect(domToCanvas).toHaveBeenNthCalledWith(2, controls, expect.objectContaining({scale: 2, backgroundColor}));
        expect(domToCanvas).toHaveBeenNthCalledWith(3, content, expect.objectContaining({scale: 2, backgroundColor}));
        expect(fillRect).toHaveBeenCalledWith(0, 0, 1000, 2708);
        expect(drawImage).toHaveBeenCalledWith(headerImage, 0, 0);
        expect(drawImage).toHaveBeenCalledWith(controlsImage, 200, 168);
        expect(drawImage).toHaveBeenCalledWith(contentImage, 40, 268);
        expect(createDownloadLink).toHaveBeenCalledWith('blob:insights', fileName);
    });

    it('propagates a PNG encoding failure instead of downloading an empty file', async () => {
        // Given sections that captured successfully but cannot be encoded
        const element = document.createElement('div');
        captureNode.mockResolvedValue(document.createElement('canvas'));
        jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(null));

        // When the dashboard is exported
        const capture = exportInsightsDashboard({headerRef: {current: element}, controlsRef: {current: element}, contentRef: {current: element}, fileName, backgroundColor});

        // Then the caller can restore the button and show its retry error
        await expect(capture).rejects.toThrow('Could not encode Insights image');
        expect(createDownloadLink).not.toHaveBeenCalled();
    });

    it.each([
        {cardType: 'chart', requiresCanvas: true},
        {cardType: 'table', requiresCanvas: false},
    ])('starts the clipboard write before capturing only the selected $cardType', async ({requiresCanvas}) => {
        // Given a dashboard with multiple cards and a selected card waiting to render in light mode
        const dashboard = document.body.appendChild(document.createElement('div'));
        const chart = dashboard.appendChild(document.createElement('div'));
        if (requiresCanvas) {
            const plot = chart.appendChild(document.createElement('canvas'));
            jest.spyOn(plot, 'toDataURL').mockReturnValue('data:image/png;base64,plot');
        } else {
            chart.appendChild(document.createElement('table'));
        }
        dashboard.appendChild(document.createElement('div'));
        const captureReady = Promise.withResolvers<InsightsChartImageSource>();
        const write = jest.fn(async ([item]: MockClipboardItems) => {
            await expect(item.data['image/png']).resolves.toMatchObject({type: 'image/png'});
        });
        const restoreClipboard = mockImageClipboard(write);
        captureNode.mockResolvedValueOnce(document.createElement('canvas'));

        try {
            // When the menu click requests a copy, the browser receives the write before any async capture work
            const copy = copyInsightsChartImage(captureReady.promise);
            expect(write).toHaveBeenCalledTimes(1);
            expect(captureNode).not.toHaveBeenCalled();
            captureReady.resolve({element: chart, backgroundColor, requiresCanvas});
            await copy;

            // Then only the selected card is rendered into the clipboard PNG
            expect(captureNode).toHaveBeenCalledTimes(1);
            expect(captureNode).toHaveBeenCalledWith(chart, expect.objectContaining({scale: 2, backgroundColor}));
            expect(createDownloadLink).not.toHaveBeenCalled();
        } finally {
            dashboard.remove();
            restoreClipboard();
        }
    });

    it('handles a failed capture while the browser is still checking clipboard permission', async () => {
        // Given a browser that waits for permission before reading the clipboard item
        const permissionCheck = Promise.withResolvers<void>();
        const restoreClipboard = mockImageClipboard(async ([item]) => {
            await permissionCheck.promise;
            await item.data['image/png'];
        });
        const captureReady = Promise.withResolvers<InsightsChartImageSource>();
        try {
            // When the chart fails before the browser reads the image
            const copy = copyInsightsChartImage(captureReady.promise);
            captureReady.reject(new Error('Chart did not render'));
            await new Promise<void>((resolve) => {
                setTimeout(resolve, 0);
            });
            permissionCheck.resolve();

            // Then the failure reaches the caller without an unhandled rejection
            await expect(copy).rejects.toThrow('Chart did not render');
        } finally {
            restoreClipboard();
        }
    });

    it('copies WebGL buffers after redraw and preserves each canvas CSS size in the clone', async () => {
        // Given an avatar before a chart whose discarded drawing buffer is twice its CSS size
        const header = document.createElement('div');
        const controls = document.createElement('div');
        const content = document.createElement('div');
        const avatar = document.createElement('img');
        avatar.src = 'https://example.com/avatar.jpg';
        content.appendChild(avatar);
        const chart = document.createElement('canvas');
        chart.width = 600;
        chart.height = 300;
        content.appendChild(chart);
        jest.spyOn(chart, 'getBoundingClientRect').mockReturnValue(createMock<DOMRect>({width: 300, height: 150}));
        let isRedrawn = false;
        const globals = globalThis as typeof globalThis & {SkiaViewApi?: {views: Record<string, {redraw: () => void}>}};
        const originalSkia = globals.SkiaViewApi;
        const redraw = jest.fn(() =>
            queueMicrotask(() => {
                isRedrawn = true;
            }),
        );
        globals.SkiaViewApi = {views: {chart: {redraw}}};
        jest.spyOn(chart, 'toDataURL').mockImplementation(() => {
            expect(isRedrawn).toBe(true);
            return 'data:image/png;base64,chart';
        });
        captureNode.mockResolvedValue(document.createElement('canvas'));

        try {
            // When the renderer clones the avatar and turns the chart canvas into an image
            await exportInsightsDashboard({headerRef: {current: header}, controlsRef: {current: controls}, contentRef: {current: content}, fileName, backgroundColor});
            const clone = document.createElement('div');
            clone.appendChild(avatar.cloneNode());
            clone.appendChild(document.createElement('img'));
            const [, options] = captureNode.mock.calls.at(2) ?? [];
            await options?.onCloneNode?.(clone);

            // Then the chart snapshot keeps its CSS size without replacing or dropping the avatar
            expect(redraw).toHaveBeenCalledTimes(1);
            expect(clone.querySelector('canvas')).toBeNull();
            expect(clone.querySelector('img')?.src).toBe(avatar.src);
            expect(clone.querySelectorAll('img').item(1).src).toBe('data:image/png;base64,chart');
            expect(clone.querySelectorAll('img').item(1).style.width).toBe('300px');
            expect(clone.querySelectorAll('img').item(1).style.height).toBe('150px');
        } finally {
            globals.SkiaViewApi = originalSkia;
        }
    });
});

describe('exportInsightsDashboard on native', () => {
    function makeRef(height: number, x = 0, width = 400): InsightsCaptureRef {
        return {current: createMock<ComponentRef<typeof View>>({measureInWindow: (callback) => callback(x, 0, width, height)})};
    }

    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(captureRef).mockResolvedValueOnce('file:///header.png').mockResolvedValueOnce('file:///controls.png').mockResolvedValueOnce('file:///content.png');
        mockWriteFile.mockResolvedValue(0);
        mockUnlink.mockResolvedValue(undefined);
        jest.mocked(Share.open).mockResolvedValue({success: false, message: ''});
    });

    afterEach(() => jest.restoreAllMocks());

    it.each([
        {platform: 'iOS', os: 'ios' as const, prefix: '', capturePixelRatio: 3},
        {platform: 'Android', os: 'android' as const, prefix: 'file://', capturePixelRatio: 1},
    ])('shares a named temporary PNG and cleans up dismissed sharing on $platform', async ({os, prefix, capturePixelRatio}) => {
        // Given a 3x native screen and a dashboard taller than the viewport
        jest.replaceProperty(Platform, 'OS', os);
        jest.spyOn(PixelRatio, 'get').mockReturnValue(3);
        const loadCapture = jest.spyOn(Skia.Data, 'fromURI');
        jest.mocked(captureRef).mockReset().mockResolvedValueOnce(`${prefix}/header.png`).mockResolvedValueOnce(`${prefix}/controls.png`).mockResolvedValueOnce(`${prefix}/content.png`);
        const headerRef = makeRef(64, 0, 500);
        const controlsRef = makeRef(30, 100, 280);
        const contentRef = makeRef(1200, 20);

        // When the dashboard is exported and the user cancels sharing
        await exportInsightsDashboardNative({headerRef, controlsRef, contentRef, fileName, backgroundColor});

        // Then capture produces 2x pixels on either platform and cleanup retains the original paths
        expect(loadCapture).toHaveBeenNthCalledWith(1, 'file:///header.png');
        expect(loadCapture).toHaveBeenNthCalledWith(2, 'file:///controls.png');
        expect(loadCapture).toHaveBeenNthCalledWith(3, 'file:///content.png');
        expect(captureRef).toHaveBeenNthCalledWith(
            3,
            contentRef,
            expect.objectContaining({width: 800 / capturePixelRatio, height: 2400 / capturePixelRatio, handleGLSurfaceViewOnAndroid: true}),
        );
        expect(Skia.Surface.MakeOffscreen).toHaveBeenCalledWith(1000, 2708);
        expect(mockClear).toHaveBeenCalledWith(backgroundColor);
        expect(mockDrawImage).toHaveBeenNthCalledWith(2, expect.anything(), 200, 168, expect.anything());
        expect(mockDrawImage).toHaveBeenNthCalledWith(3, expect.anything(), 40, 268, expect.anything());
        expect(mockWriteFile).toHaveBeenCalledWith(`/cache/${fileName}`, 'png-base64', 'base64');
        expect(Share.open).toHaveBeenCalledWith({url: `file:///cache/${fileName}`, type: 'image/png', failOnCancel: false});
        expect(mockUnlink).toHaveBeenCalledWith(`/cache/${fileName}`);
        expect(releaseCapture).toHaveBeenCalledTimes(3);
        expect(releaseCapture).toHaveBeenNthCalledWith(1, `${prefix}/header.png`);
        expect(releaseCapture).toHaveBeenNthCalledWith(2, `${prefix}/controls.png`);
        expect(releaseCapture).toHaveBeenNthCalledWith(3, `${prefix}/content.png`);
        expect(mockSurfaceDispose).toHaveBeenCalledTimes(1);
    });

    it('releases a partial capture when the next section fails', async () => {
        // Given a successful header capture followed by a failed filter capture
        jest.mocked(captureRef).mockReset().mockResolvedValueOnce('file:///header.png').mockRejectedValueOnce(new Error('Capture failed'));

        // When the dashboard is exported
        const capture = exportInsightsDashboardNative({headerRef: makeRef(64), controlsRef: makeRef(30), contentRef: makeRef(1200), fileName, backgroundColor});

        // Then the failure reaches the retry handler without leaking the first capture or sharing an incomplete image
        await expect(capture).rejects.toThrow('Capture failed');
        expect(releaseCapture).toHaveBeenCalledWith('file:///header.png');
        expect(mockImageDispose).toHaveBeenCalledTimes(1);
        expect(mockSurfaceDispose).toHaveBeenCalledTimes(1);
        expect(Share.open).not.toHaveBeenCalled();
    });

    it('releases the native images when the assembled one cannot be encoded', async () => {
        // Given three captured sections and a GPU that is lost before the image is encoded
        mockEncode.mockRejectedValueOnce(new Error('The GPU device was lost'));

        // When the dashboard is exported
        const capture = exportInsightsDashboardNative({headerRef: makeRef(64), controlsRef: makeRef(30), contentRef: makeRef(1200), fileName, backgroundColor});

        // Then the failure reaches the retry handler, and the sections, the assembled image, the paint and the surface are all
        // released, since together they hold several full-page bitmaps
        await expect(capture).rejects.toThrow('The GPU device was lost');
        expect(mockImageDispose).toHaveBeenCalledTimes(4);
        expect(mockPaintDispose).toHaveBeenCalledTimes(1);
        expect(mockSurfaceDispose).toHaveBeenCalledTimes(1);
        expect(Share.open).not.toHaveBeenCalled();
    });
});
