import {act, render, renderHook, screen, waitFor} from '@testing-library/react-native';

import {useSharedReceiptPDFSource} from '@components/PDFView/sharedReceiptPDF.web';
import type ReceiptPDFOverlayProps from '@components/ReportActionItem/ReceiptPDFOverlay/types';

import CONST from '@src/CONST';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

type MockThumbnailProps = {
    pageNumber: number;
    width: number;
    onRenderSuccess?: () => void;
    onRenderError?: () => void;
};

const mockRenderedThumbnails: MockThumbnailProps[] = [];
const mockLoadedDocument = {
    getData: jest.fn(async () => new Uint8Array([1, 2, 3])),
    numPages: 2,
};
// Page size the mocked PDF reports, as width and height in PDF points
const mockPageSize = {originalWidth: 300, originalHeight: 900};
let mockIsPasswordProtected = false;

jest.mock('@components/PDFThumbnail', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    const {Text: MockText} = jest.requireActual<{
        Text: ComponentType<{children: ReactNode}>;
    }>('react-native');
    function MockDocument({children, onLoadSuccess, onPassword}: {children: ReactNode; onLoadSuccess?: (document: typeof mockLoadedDocument) => void; onPassword?: () => void}) {
        useEffect(() => {
            if (mockIsPasswordProtected) {
                onPassword?.();
                return;
            }
            onLoadSuccess?.(mockLoadedDocument);
            // Report once, like a document that finished loading
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);
        return children;
    }
    function MockThumbnail({pageNumber, width, onRenderSuccess, onRenderError, onLoadSuccess}: MockThumbnailProps & {onLoadSuccess?: (page: typeof mockPageSize) => void}) {
        useEffect(() => {
            onLoadSuccess?.(mockPageSize);
            // Report the page size once, like a page that finished loading
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);
        mockRenderedThumbnails.push({
            pageNumber,
            width,
            onRenderSuccess,
            onRenderError,
        });
        return <MockText>{`page-${pageNumber}`}</MockText>;
    }
    return {Document: MockDocument, Thumbnail: MockThumbnail};
});

// usePDFWorkerTest covers the download.
const mockPDFWorker = {status: 'ready'};
jest.mock('@hooks/usePDFWorker', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    function useMockPDFWorker(_source: string, onLoadError?: () => void) {
        useEffect(() => {
            if (mockPDFWorker.status !== 'failed') {
                return;
            }
            onLoadError?.();
            // Report once, like a download that failed
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);
        return mockPDFWorker.status;
    }
    return {__esModule: true, default: useMockPDFWorker};
});

jest.mock('@userActions/CanvasSize', () => ({
    retrieveMaxCanvasArea: jest.fn(),
    retrieveMaxCanvasHeight: jest.fn(),
    retrieveMaxCanvasWidth: jest.fn(),
}));

// jest-expo resolves the native variant first, and this test covers the web implementation
const {default: ReceiptPDFOverlay} = jest.requireActual<{default: ComponentType<ReceiptPDFOverlayProps>}>('@components/ReportActionItem/ReceiptPDFOverlay/index.web.tsx');

const SOURCE_URL = 'https://example.com/receipt.pdf';
const OVERSAMPLE_WIDTH = 500;
const OVERSAMPLE_HEIGHT = 1000;

// Like the browser's, reports the observed element's size as soon as observing starts
class MockResizeObserver {
    private readonly callback: (entries: Array<{contentRect: {width: number; height: number}}>) => void;

    constructor(callback: (entries: Array<{contentRect: {width: number; height: number}}>) => void) {
        this.callback = callback;
    }

    observe() {
        this.callback([{contentRect: {width: OVERSAMPLE_WIDTH, height: OVERSAMPLE_HEIGHT}}]);
    }

    disconnect() {}
}

function renderOverlay(props: Omit<ReceiptPDFOverlayProps, 'sourceURL'>) {
    // createNodeMock gives the container's ref a node to observe, as the DOM would
    return render(
        <ReceiptPDFOverlay
            sourceURL={SOURCE_URL}
            isAuthTokenRequired={false}
            {...props}
        />,
        {createNodeMock: () => ({})},
    );
}

describe('ReceiptPDFOverlay', () => {
    beforeAll(() => {
        Object.defineProperty(global, 'ResizeObserver', {
            value: MockResizeObserver,
            writable: true,
        });
    });

    beforeEach(() => {
        mockRenderedThumbnails.length = 0;
        mockPDFWorker.status = 'ready';
        mockIsPasswordProtected = false;
        mockLoadedDocument.numPages = 2;
        mockPageSize.originalWidth = 300;
        mockPageSize.originalHeight = 900;
    });

    it('shows only the thumbnail underneath while the PDF.js worker is downloading', () => {
        // Given the worker is still downloading
        mockPDFWorker.status = 'loading';

        // When the overlay renders, with and without a page
        renderOverlay({});
        renderOverlay({page: 1});

        // Then it renders nothing
        expect(mockRenderedThumbnails).toHaveLength(0);
    });

    it('falls back to the thumbnail when the PDF.js worker cannot be downloaded', () => {
        // Given the worker download failed
        mockPDFWorker.status = 'failed';
        const onLoadFailure = jest.fn();

        // When the overlay renders
        renderOverlay({page: 1, onLoadFailure});

        // Then it renders nothing and reports the failure
        expect(mockRenderedThumbnails).toHaveLength(0);
        expect(onLoadFailure).toHaveBeenCalledTimes(1);
    });

    function getPageTop() {
        const pageContainers = screen.UNSAFE_root.findAll((node) => node.type === 'div' && typeof (node.props as {style?: {top?: unknown}}).style?.top === 'number');
        const style: unknown = pageContainers.at(-1)?.props.style;
        return style && typeof style === 'object' && 'top' in style ? style.top : undefined;
    }

    it('centers a single page shorter than the frame, like PDFPreviewer did', () => {
        // Given a single-page landscape receipt, three times wider than tall
        mockLoadedDocument.numPages = 1;
        mockPageSize.originalWidth = 900;
        mockPageSize.originalHeight = 300;

        // When the overlay draws it
        renderOverlay({});

        // Then the page sits in the vertical middle of the frame, with the same border PDFPreviewer adds around it
        const pageWidth = OVERSAMPLE_WIDTH + CONST.RECEIPT.PDF_PAGE_BORDER * 2;
        const framedPageHeight = pageWidth / 3 + CONST.RECEIPT.PDF_PAGE_BORDER * 2;
        expect(getPageTop()).toBeCloseTo((OVERSAMPLE_HEIGHT - framedPageHeight) / 2 + CONST.RECEIPT.PDF_PAGE_BORDER);
    });

    it('keeps tall pages and multi-page receipts at the top of the frame', () => {
        // Given a tall single-page receipt, and then a multi-page receipt with a short first page
        mockLoadedDocument.numPages = 1;
        const tallPage = renderOverlay({});

        // Then a page taller than the frame starts at the top border instead of being cut off above it
        expect(getPageTop()).toBe(CONST.RECEIPT.PDF_PAGE_BORDER);
        tallPage.unmount();

        mockLoadedDocument.numPages = 2;
        mockPageSize.originalWidth = 900;
        mockPageSize.originalHeight = 300;
        renderOverlay({page: 1});

        // And pages of a multi-page receipt stay at the top too, as PDFPreviewer lists them from the top
        expect(getPageTop()).toBe(CONST.RECEIPT.PDF_PAGE_BORDER);
    });

    it.each([
        ['single-page', 1, undefined],
        ['multi-page', 2, 2],
    ])('keeps the drawn page of a %s receipt out of the keyboard tab order', (_, numPages, page) => {
        // Given a receipt with the given number of pages
        mockLoadedDocument.numPages = numPages;

        // When the overlay draws a page (react-pdf wraps each one in an unnamed link)
        renderOverlay({page});

        // Then the drawn page sits inside an inert wrapper, so Tab skips the unnamed link and reaches the next real control
        const drawnPage = screen.getByText(`page-${page ?? 1}`);
        let node = drawnPage.parent;
        while (node && !(node.type === 'div' && (node.props as {inert?: boolean}).inert)) {
            node = node.parent;
        }
        expect(node).not.toBeNull();
    });

    it('keeps the thumbnail instead of prompting for the password of a protected PDF', () => {
        // Given a password-protected receipt
        mockIsPasswordProtected = true;
        const onLoadFailure = jest.fn();

        // When the overlay loads it
        renderOverlay({onLoadFailure});

        // Then it gives up quietly so the thumbnail stays, and the full-screen viewer asks for the password instead
        expect(onLoadFailure).toHaveBeenCalledTimes(1);
        expect(screen.queryByText('page-1')).toBeNull();
    });

    it('draws the first page when no page is requested', () => {
        // Given a receipt whose preview has no page navigation (e.g. a single-page PDF)
        const onLoadSuccess = jest.fn();

        // When the overlay renders with no `page` prop
        renderOverlay({onLoadSuccess});

        // Then it draws the first page through the same document it can share with the full-screen viewer,
        // framed like the page-by-page view, and reports the load
        expect(screen.getByText('page-1')).toBeTruthy();
        expect(mockRenderedThumbnails.at(-1)?.width).toBe(OVERSAMPLE_WIDTH + CONST.RECEIPT.PDF_PAGE_BORDER * 2);
        expect(onLoadSuccess).toHaveBeenCalledTimes(1);
    });

    it('renders only the requested page, sized like PDFPreviewer, and reports the load', () => {
        // Given a multi-page receipt with page navigation on
        const onLoadSuccess = jest.fn();

        // When the overlay renders with a page requested
        renderOverlay({page: 1, onLoadSuccess});

        // Then it draws only that page, sized to match PDFPreviewer's framing, and tells the caller the PDF is ready
        // so the pill's buttons can enable
        expect(screen.getByText('page-1')).toBeTruthy();
        expect(onLoadSuccess).toHaveBeenCalledTimes(1);
        expect(mockRenderedThumbnails.at(-1)?.width).toBe(OVERSAMPLE_WIDTH + CONST.RECEIPT.PDF_PAGE_BORDER * 2);
    });

    it('keeps the previous page on screen until the next one has rendered', () => {
        // Given page 1 is already drawn
        const {rerender} = renderOverlay({page: 1});

        // When the user clicks next, before page 2 has finished drawing
        rerender(
            <ReceiptPDFOverlay
                sourceURL={SOURCE_URL}
                isAuthTokenRequired={false}
                page={2}
            />,
        );

        // Then page 1 stays on screen alongside page 2, so the thumbnail underneath never flashes through
        expect(screen.getByText('page-1')).toBeTruthy();
        expect(screen.getByText('page-2')).toBeTruthy();

        act(() => {
            mockRenderedThumbnails.findLast((thumbnail) => thumbnail.pageNumber === 2)?.onRenderSuccess?.();
        });

        // Then, once page 2 finishes drawing, page 1 is dropped
        expect(screen.queryByText('page-1')).toBeNull();
        expect(screen.getByText('page-2')).toBeTruthy();
    });

    it('does not carry the last drawn page over to a replaced receipt', () => {
        // Given the user is on page 2 of one receipt
        const {rerender} = renderOverlay({page: 2});

        // When that receipt is replaced by a different file (a new source URL) showing its own page 1
        rerender(
            <ReceiptPDFOverlay
                sourceURL="https://example.com/replaced-receipt.pdf"
                isAuthTokenRequired={false}
                page={1}
            />,
        );

        // Then page 2 of the old file is not left on screen under the new file's page 1
        expect(screen.queryByText('page-2')).toBeNull();
        expect(screen.getByText('page-1')).toBeTruthy();
    });

    it('falls back to the thumbnail when a page fails to render', () => {
        // Given a page is being drawn
        const onLoadFailure = jest.fn();
        renderOverlay({page: 1, onLoadFailure});

        // When that page fails to render (e.g. a corrupt page), rather than erroring silently
        act(() => {
            mockRenderedThumbnails.at(-1)?.onRenderError?.();
        });

        // Then the overlay removes itself and tells the caller, so the static thumbnail underneath shows instead
        expect(screen.queryByText('page-1')).toBeNull();
        expect(onLoadFailure).toHaveBeenCalledTimes(1);
    });

    it('loads the page when navigation switches on after mount, without any hover or layout event', () => {
        // Given the overlay mounted before page navigation turned on (it only turns on after the receipt loads)
        const {rerender} = renderOverlay({});

        // When page navigation switches on later, with no further hover or layout event to prompt a measurement
        rerender(
            <ReceiptPDFOverlay
                sourceURL={SOURCE_URL}
                isAuthTokenRequired={false}
                page={1}
            />,
        );

        // Then the page still loads, because the width is measured by a ResizeObserver, not a layout event
        expect(screen.getByText('page-1')).toBeTruthy();
    });

    it('lends the loaded receipt to the full-screen viewer only while it is mounted', async () => {
        // Given the inline overlay has loaded a receipt
        const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
        const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
        const revokeObjectURL = jest.fn();
        const originalResponse = Object.getOwnPropertyDescriptor(global, 'Response');
        // The jest environment's Blob polyfill can't hold binary data, unlike a browser, and only the object URL matters here
        Object.defineProperty(global, 'Response', {value: jest.fn(() => ({blob: () => Promise.resolve({})})), configurable: true, writable: true});
        Object.defineProperty(URL, 'createObjectURL', {
            value: jest.fn(() => 'blob:receipt'),
            configurable: true,
            writable: true,
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
            value: revokeObjectURL,
            configurable: true,
            writable: true,
        });
        const {unmount} = renderOverlay({});

        // When the full-screen viewer opens the same receipt
        const viewer = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));
        // Then it reads the overlay's bytes instead of downloading the URL again
        await waitFor(() => expect(viewer.result.current).toBe('blob:receipt'));

        // When the overlay unmounts and the viewer opens the receipt again
        unmount();
        const nextViewer = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));

        // Then the viewer downloads it normally, because nothing is kept after the preview is gone
        expect(nextViewer.result.current).toBe(SOURCE_URL);
        viewer.unmount();
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:receipt');
        if (originalResponse) {
            Object.defineProperty(global, 'Response', originalResponse);
        }
        for (const [name, descriptor] of [
            ['createObjectURL', originalCreateObjectURL],
            ['revokeObjectURL', originalRevokeObjectURL],
        ] as const) {
            if (descriptor) {
                Object.defineProperty(URL, name, descriptor);
            } else {
                Reflect.deleteProperty(URL, name);
            }
        }
    });
});
