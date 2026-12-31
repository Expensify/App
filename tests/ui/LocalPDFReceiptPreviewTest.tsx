/**
 * Local PDF receipt preparation and the events reported while loading the preview.
 */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type {PDFDocumentProxy} from '@components/PDFThumbnail';
import PDF_DOCUMENT_OPTIONS from '@components/PDFThumbnail/pdfDocumentOptions';
import type * as LocalPDFReceiptPreviewModule from '@components/ReportActionItem/LocalPDFReceiptPreview/index';

import usePDFCanvasLimits from '@hooks/usePDFCanvasLimits';

import CONST from '@src/CONST';

import React from 'react';

type DocumentProps = {
    children?: React.ReactNode;
    options?: typeof PDF_DOCUMENT_OPTIONS;
    onLoadError: () => void;
    onPassword?: () => void;
    onLoadSuccess?: (pdf: PDFDocumentProxy) => void;
};

// Capture the props of the react-pdf Document so the test can play the renderer's role.
let latestDocumentProps: DocumentProps | undefined;
const mockThumbnail = jest.fn<null, [{pageIndex: number; width: number}]>(() => null);
jest.mock('@components/PDFThumbnail', () => ({
    __esModule: true,
    Document: (props: DocumentProps) => {
        latestDocumentProps = props;
        return props.children;
    },
    Thumbnail: (props: {pageIndex: number; width: number}) => mockThumbnail(props),
}));

jest.mock('@components/LoadingIndicator', () => ({__esModule: true, default: () => null}));
jest.mock('@hooks/usePDFCanvasLimits', () => jest.fn());

// Jest resolves the native variant by default; this test covers the web one, which renders react-pdf.
const {default: LocalPDFReceiptPreview, PreparePDFViewer} = jest.requireActual<typeof LocalPDFReceiptPreviewModule>('@components/ReportActionItem/LocalPDFReceiptPreview/index.web.tsx');

const PDF_URI = 'blob:https://dev.new.expensify.com/receipt.pdf';
const LETTER_PAGE_VIEWPORT = {width: 612, height: 792};

function createPDF(numPages: number, getPage: () => Promise<unknown>) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the fields the preview reads are stubbed
    return {numPages, getPage} as unknown as PDFDocumentProxy;
}

function createDeferredPage() {
    let resolvePage: (page: unknown) => void = () => {};
    const pagePromise = new Promise<unknown>((resolve) => {
        resolvePage = resolve;
    });
    return {pagePromise, resolvePage};
}

describe('LocalPDFReceiptPreview (native)', () => {
    it('skips browser canvas detection when preparing a native receipt', () => {
        // Given the native viewer uses react-native-pdf and has no browser canvas
        const {PreparePDFViewer: PrepareNativePDFViewer} = jest.requireActual<typeof LocalPDFReceiptPreviewModule>('@components/ReportActionItem/LocalPDFReceiptPreview/index.native');
        jest.mocked(usePDFCanvasLimits).mockClear();

        // When the shared confirmation screen requests viewer preparation
        const {toJSON} = render(<PrepareNativePDFViewer />);

        // Then native preparation neither measures browser limits nor adds UI
        expect(usePDFCanvasLimits).not.toHaveBeenCalled();
        expect(toJSON()).toBeNull();
    });
});

describe('LocalPDFReceiptPreview (web)', () => {
    beforeEach(() => {
        latestDocumentProps = undefined;
        mockThumbnail.mockClear();
    });

    it('renders the first page at zoom resolution once the page and container are measured', async () => {
        // Given a local receipt with a known display width but no page dimensions yet
        render(<LocalPDFReceiptPreview sourceURL={PDF_URI} />);
        const container = screen.UNSAFE_root.find((node) => typeof node.props.onLayout === 'function');
        const width = 300;
        fireEvent(container, 'layout', {nativeEvent: {layout: {width, height: 400}}});
        expect(mockThumbnail).not.toHaveBeenCalled();

        // When the first page is available for measuring
        await act(async () => {
            latestDocumentProps?.onLoadSuccess?.(createPDF(2, () => Promise.resolve({getViewport: () => LETTER_PAGE_VIEWPORT})));
        });

        // Then the thumbnail has enough pixels to stay sharp when zoomed
        expect(mockThumbnail).toHaveBeenLastCalledWith(expect.objectContaining({pageIndex: 0, width: width * CONST.RECEIPT.HOVER_ZOOM_SCALE}));
    });

    it.each([
        {worker: true, canvas: true, expected: true},
        {worker: false, canvas: true, expected: false},
        {worker: true, canvas: false, expected: false},
    ])('guards early PDF preparation with Worker=$worker and OffscreenCanvas=$canvas', ({worker, canvas, expected}) => {
        // Given a browser that may lack one of the APIs required to measure canvas limits off the main thread
        const originalWorker = globalThis.Worker;
        const originalCanvas = globalThis.OffscreenCanvas;
        jest.mocked(usePDFCanvasLimits).mockClear();
        try {
            Object.assign(globalThis, {Worker: worker ? jest.fn() : undefined, OffscreenCanvas: canvas ? jest.fn() : undefined});

            // When the receipt document renders its children
            render(
                <LocalPDFReceiptPreview sourceURL={PDF_URI}>
                    <PreparePDFViewer />
                </LocalPDFReceiptPreview>,
            );

            // Then only a browser with both APIs prepares the viewer before it opens
            expect(jest.mocked(usePDFCanvasLimits).mock.calls.length > 0).toBe(expected);
        } finally {
            Object.assign(globalThis, {Worker: originalWorker, OffscreenCanvas: originalCanvas});
        }
    });

    it('reports a failed receipt load without reporting a page count', () => {
        // Given a receipt whose parent needs to stop waiting when the PDF cannot be read
        const onLoadFailure = jest.fn();
        const onLoadSuccess = jest.fn();
        render(
            <LocalPDFReceiptPreview
                sourceURL={PDF_URI}
                onLoadFailure={onLoadFailure}
                onLoadSuccess={onLoadSuccess}
            />,
        );

        // When the renderer rejects the document before it can read any pages
        act(() => latestDocumentProps?.onLoadError());

        // Then the parent receives only the failure signal
        expect(onLoadFailure).toHaveBeenCalledTimes(1);
        expect(onLoadSuccess).not.toHaveBeenCalled();
    });

    it('reports the page count once the first page is measured', async () => {
        // Given a preview whose parent shows a "Page 1 of N" badge from the reported count
        const onLoadSuccess = jest.fn();
        render(
            <LocalPDFReceiptPreview
                sourceURL={PDF_URI}
                onLoadSuccess={onLoadSuccess}
            />,
        );

        // When react-pdf loads a 3-page document
        await act(async () => {
            latestDocumentProps?.onLoadSuccess?.(createPDF(3, () => Promise.resolve({getViewport: () => LETTER_PAGE_VIEWPORT})));
        });

        // Then the parent hears about the load exactly once, with the page count
        expect(onLoadSuccess).toHaveBeenCalledTimes(1);
        expect(onLoadSuccess).toHaveBeenCalledWith(3);
    });

    it('still reports the load when the first page cannot be measured', async () => {
        // Given a preview whose parent waits for the load to finish its loading state
        const onLoadSuccess = jest.fn();
        render(
            <LocalPDFReceiptPreview
                sourceURL={PDF_URI}
                onLoadSuccess={onLoadSuccess}
            />,
        );

        // When the document loads but reading its first page fails
        await act(async () => {
            latestDocumentProps?.onLoadSuccess?.(createPDF(2, () => Promise.reject(new Error('page unavailable'))));
        });

        // Then the load is still reported once, because the document itself is usable
        expect(onLoadSuccess).toHaveBeenCalledTimes(1);
        expect(onLoadSuccess).toHaveBeenCalledWith(2);
    });

    it('does not report a load that finishes after the preview unmounted', async () => {
        // Given a preview whose first page is still being measured
        const onLoadSuccess = jest.fn();
        const {unmount} = render(
            <LocalPDFReceiptPreview
                sourceURL={PDF_URI}
                onLoadSuccess={onLoadSuccess}
            />,
        );
        const {pagePromise, resolvePage} = createDeferredPage();
        act(() => {
            latestDocumentProps?.onLoadSuccess?.(createPDF(3, () => pagePromise));
        });

        // When the parent replaces the file (remounting the preview) before the old page finishes measuring
        unmount();
        await act(async () => {
            resolvePage({getViewport: () => LETTER_PAGE_VIEWPORT});
        });

        // Then the old file's load is not reported to the parent
        expect(onLoadSuccess).not.toHaveBeenCalled();
    });

    it('opens the PDF with the shared options, so the browser decodes the photos inside it', () => {
        // Given the options every web PDF component shares, which let the browser decode photos
        expect(PDF_DOCUMENT_OPTIONS.isImageDecoderSupported).toBe(true);

        // When the preview renders
        render(<LocalPDFReceiptPreview sourceURL={PDF_URI} />);

        // Then react-pdf gets that same object instead of a copy that can miss an option
        expect(latestDocumentProps?.options).toBe(PDF_DOCUMENT_OPTIONS);
    });

    it('lets the parent handle password-protected PDFs', () => {
        // Given a parent that shows its own error for password-protected PDFs
        const onPassword = jest.fn();

        // When the preview renders
        render(
            <LocalPDFReceiptPreview
                sourceURL={PDF_URI}
                onPassword={onPassword}
            />,
        );

        // Then react-pdf gets the parent's handler instead of its default browser prompt
        expect(latestDocumentProps?.onPassword).toBe(onPassword);
    });
});
