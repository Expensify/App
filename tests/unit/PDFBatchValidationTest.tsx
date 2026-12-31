import {act, render, waitFor} from '@testing-library/react-native';

import type * as PDFThumbnailModule from '@components/PDFThumbnail/index.web';
import PDF_DOCUMENT_OPTIONS from '@components/PDFThumbnail/pdfDocumentOptions';
import type PDFThumbnailProps from '@components/PDFThumbnail/types';

import type {ComponentType} from 'react';

import React from 'react';

type BatchModule = {PDFBatchValidation: ComponentType<PDFThumbnailProps>};
type DocumentProps = {
    file: string;
    options: typeof PDF_DOCUMENT_OPTIONS & {worker?: unknown};
    onLoadSuccess: (pdf: {numPages: number}) => void;
};
type NativePDFProps = {source: {uri: string}; onError: (error: Error) => void; onLoadComplete: (pages: number) => void};

function createWorker(promise: Promise<void>) {
    const worker = {
        promise,
        destroyed: false,
        destroy: jest.fn(() => {
            worker.destroyed = true;
        }),
    };
    return worker;
}

const mockGetDocument = jest.fn<{promise: Promise<void>; destroy: () => Promise<void>}, []>();
const mockWorker = jest.fn<ReturnType<typeof createWorker>, []>();
const mockDocument = jest.fn<null, [DocumentProps]>(() => null);
const mockNativePDF = jest.fn<null, [NativePDFProps]>(() => null);

jest.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => '', {virtual: true});
jest.mock('react-pdf', () => ({
    pdfjs: {getDocument: () => mockGetDocument(), GlobalWorkerOptions: {}, PDFWorker: jest.fn(() => mockWorker())},
    Document: (props: DocumentProps) => mockDocument(props),
}));
jest.mock('react-native-pdf', () => (props: NativePDFProps) => mockNativePDF(props));
jest.mock('@components/PDFThumbnail/PDFThumbnailError', () => () => null);

const {PDFBatchValidation: NativeValidator} = jest.requireActual<BatchModule>('@components/PDFThumbnail/index.native.tsx');
global.URL.createObjectURL = jest.fn(() => 'blob:pdf-worker');

const {PDFBatchValidation: WebValidator, validatePDFBatch} = jest.requireActual<typeof PDFThumbnailModule>('@components/PDFThumbnail/index.web.tsx');

beforeEach(() => {
    jest.clearAllMocks();
});

describe('PDF batch validation', () => {
    it('releases each document before reading the next PDF without mounting a preview', async () => {
        // Given two local PDFs that should share the same worker
        const worker = createWorker(Promise.resolve());
        mockWorker.mockReturnValue(worker);
        const destroy = jest.fn(async () => {});
        mockGetDocument.mockReturnValue({promise: Promise.resolve(), destroy});
        const arrayBuffer = jest.fn(async () => new ArrayBuffer(8));

        // When both documents can be opened directly
        const valid = await validatePDFBatch([{arrayBuffer}, {arrayBuffer}], new AbortController().signal);

        // Then no preview is needed and only one document stays in memory at a time
        expect(valid).toBe(true);
        expect(mockWorker).toHaveBeenCalledTimes(1);
        expect(destroy).toHaveBeenCalledTimes(2);
        expect(destroy.mock.invocationCallOrder.at(0)).toBeLessThan(arrayBuffer.mock.invocationCallOrder.at(1) ?? 0);
        expect(worker.destroy).toHaveBeenCalledTimes(1);
        expect(mockDocument).not.toHaveBeenCalled();
    });

    it('returns control to the existing validator if a document cannot be opened', async () => {
        // Given a protected PDF that needs the caller's receipt or chat error policy
        const worker = createWorker(Promise.resolve());
        mockWorker.mockReturnValue(worker);
        const destroy = jest.fn(async () => {});
        mockGetDocument.mockImplementation(() => ({promise: Promise.reject(new Error('Password required')), destroy}));
        const arrayBuffer = jest.fn(async () => new ArrayBuffer(8));

        // When the first file fails
        const valid = await validatePDFBatch([{arrayBuffer}, {arrayBuffer}], new AbortController().signal);

        // Then release the failed task and worker before falling back
        expect(valid).toBe(false);
        expect(arrayBuffer).toHaveBeenCalledTimes(1);
        expect(destroy).toHaveBeenCalledTimes(1);
        expect(worker.destroy).toHaveBeenCalledTimes(1);
    });

    it('releases the worker when leaving during a load that never settles', async () => {
        // Given PDF.js may leave the loading promise pending after cancellation
        const worker = createWorker(Promise.resolve());
        mockWorker.mockReturnValue(worker);
        const controller = new AbortController();
        const destroy = jest.fn(async () => {});
        const started = Promise.withResolvers<void>();
        mockGetDocument.mockImplementation(() => {
            started.resolve();
            return {promise: new Promise<void>(() => {}), destroy};
        });
        const arrayBuffer = jest.fn(async () => new ArrayBuffer(8));

        // When the screen closes before the first PDF has loaded
        const validation = validatePDFBatch([{arrayBuffer}, {arrayBuffer}], controller.signal);
        await started.promise;
        controller.abort();

        // Then release the task and worker without reading another file
        await expect(validation).resolves.toBe(false);
        expect(destroy).toHaveBeenCalledTimes(1);
        expect(worker.destroy).toHaveBeenCalledTimes(1);
        expect(arrayBuffer).toHaveBeenCalledTimes(1);
    });

    it('waits for one web worker, reuses it for the next file and releases it at the end', async () => {
        // Given the first file must wait for worker initialization
        const {promise, resolve} = Promise.withResolvers<void>();
        const worker = createWorker(promise);
        mockWorker.mockReturnValue(worker);
        const onLoadSuccess = jest.fn();
        const {rerender, unmount} = render(
            <WebValidator
                previewSourceURL="first.pdf"
                onLoadSuccess={onLoadSuccess}
            />,
        );
        expect(mockDocument).not.toHaveBeenCalled();

        // When the first document finishes and validation advances to the next file
        await act(async () => resolve());
        const first = mockDocument.mock.calls.at(-1)?.[0];
        expect(first?.file).toBe('first.pdf');
        expect(first?.options.worker).toBe(worker);
        first?.onLoadSuccess({numPages: 2});
        rerender(<WebValidator previewSourceURL="second.pdf" />);

        // Then only the document changes and the batch owns the worker until unmount
        expect(onLoadSuccess).toHaveBeenCalledWith(2);
        expect(mockDocument.mock.calls.at(-1)?.[0].file).toBe('second.pdf');
        expect(mockDocument.mock.calls.at(-1)?.[0].options.worker).toBe(worker);
        expect(mockWorker).toHaveBeenCalledTimes(1);
        expect(worker.destroy).not.toHaveBeenCalled();
        unmount();
        expect(worker.destroy).toHaveBeenCalledTimes(1);
    });

    it('falls back to normal document loading if worker initialization fails', async () => {
        // Given a shared worker that cannot start
        const worker = createWorker(Promise.reject(new Error('Worker unavailable')));
        mockWorker.mockReturnValue(worker);

        // When the batch attempts to load the receipt
        const {unmount} = render(<WebValidator previewSourceURL="receipt.pdf" />);

        // Then PDF.js can load the document without the failed worker
        await waitFor(() => expect(mockDocument).toHaveBeenCalled());
        expect(worker.destroy.mock.invocationCallOrder[0]).toBeLessThan(mockDocument.mock.invocationCallOrder[0]);
        expect(mockDocument.mock.calls.at(-1)?.[0].options).toBe(PDF_DOCUMENT_OPTIONS);
        unmount();
        expect(worker.destroy).toHaveBeenCalledTimes(1);
    });

    it('does not retry a failed worker after the batch closes during startup', async () => {
        // Given the worker is still starting when the user leaves
        const {promise, reject} = Promise.withResolvers<void>();
        const worker = createWorker(promise);
        mockWorker.mockReturnValue(worker);
        const {unmount} = render(<WebValidator previewSourceURL="receipt.pdf" />);

        // When startup fails after cleanup
        unmount();
        await act(async () => reject(new Error('Worker terminated')));

        // Then the closed batch neither opens a document nor destroys the worker twice
        expect(mockDocument).not.toHaveBeenCalled();
        expect(worker.destroy).toHaveBeenCalledTimes(1);
    });

    it('resets the native thumbnail after a corrupt file so the next receipt can load', () => {
        // Given an error hides the current native PDF
        const onLoadError = jest.fn();
        const {rerender} = render(
            <NativeValidator
                previewSourceURL="corrupt.pdf"
                onLoadError={onLoadError}
            />,
        );
        act(() => mockNativePDF.mock.calls.at(-1)?.[0].onError(new Error('Invalid PDF')));
        expect(onLoadError).toHaveBeenCalledTimes(1);

        // When validation advances past the failed receipt
        const onLoadSuccess = jest.fn();
        rerender(
            <NativeValidator
                previewSourceURL="valid.pdf"
                onLoadSuccess={onLoadSuccess}
            />,
        );

        // Then the previous error does not prevent the next receipt from loading
        const next = mockNativePDF.mock.calls.at(-1)?.[0];
        expect(next?.source.uri).toBe('valid.pdf');
        next?.onLoadComplete(1);
        expect(onLoadSuccess).toHaveBeenCalledWith(1);
    });
});
