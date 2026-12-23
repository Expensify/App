import {act, render, waitFor} from '@testing-library/react-native';

import PDF_DOCUMENT_OPTIONS from '@components/PDFThumbnail/pdfDocumentOptions';
import type PDFThumbnailProps from '@components/PDFThumbnail/types';

import type {ComponentType} from 'react';

import React from 'react';

import {setMockPDFWorkerStatus} from '../utils/mockUsePDFWorker';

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

const mockWorker = jest.fn<ReturnType<typeof createWorker>, []>();
const mockDocument = jest.fn<null, [DocumentProps]>(() => null);
const mockNativePDF = jest.fn<null, [NativePDFProps]>(() => null);

jest.mock('react-pdf', () => ({
    pdfjs: {GlobalWorkerOptions: {}, PDFWorker: jest.fn(() => mockWorker())},
    Document: (props: DocumentProps) => mockDocument(props),
}));
jest.mock('react-native-pdf', () => (props: NativePDFProps) => mockNativePDF(props));
jest.mock('@components/PDFThumbnail/PDFThumbnailError', () => () => null);

jest.mock('@hooks/usePDFWorker', () => jest.requireActual<Record<string, unknown>>('../utils/mockUsePDFWorker'));

const {PDFBatchValidation: NativeValidator} = jest.requireActual<BatchModule>('@components/PDFThumbnail/index.native.tsx');
const {PDFBatchValidation: WebValidator} = jest.requireActual<BatchModule>('@components/PDFThumbnail/index.web.tsx');

beforeEach(() => {
    jest.clearAllMocks();
    setMockPDFWorkerStatus('ready');
});

describe('PDF batch validation', () => {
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

    it('starts the batch worker only once the PDF.js worker download finishes', async () => {
        // Given the PDF.js worker file is still downloading when the batch starts validating a receipt
        setMockPDFWorkerStatus('loading');
        const worker = createWorker(Promise.resolve());
        mockWorker.mockReturnValue(worker);
        const {rerender} = render(<WebValidator previewSourceURL="receipt.pdf" />);

        // Then it neither starts a worker that PDF.js would mark as broken nor opens the document yet
        expect(mockWorker).not.toHaveBeenCalled();
        expect(mockDocument).not.toHaveBeenCalled();

        // When the download finishes
        setMockPDFWorkerStatus('ready');
        rerender(<WebValidator previewSourceURL="receipt.pdf" />);

        // Then the batch starts its worker and opens the receipt with it, so the validation doesn't hang
        await waitFor(() => expect(mockDocument).toHaveBeenCalled());
        expect(mockWorker).toHaveBeenCalledTimes(1);
        expect(mockDocument.mock.calls.at(-1)?.[0].options.worker).toBe(worker);
    });

    it('reports a failed PDF.js worker download with the worker reason for every receipt in the batch', () => {
        // Given the PDF.js worker file can't be downloaded, e.g. offline before it was cached
        setMockPDFWorkerStatus('failed');
        const onLoadError = jest.fn();

        // When the batch tries to validate one receipt and then advances to the next
        const {rerender} = render(
            <WebValidator
                previewSourceURL="first.pdf"
                onLoadError={onLoadError}
            />,
        );
        rerender(
            <WebValidator
                previewSourceURL="second.pdf"
                onLoadError={onLoadError}
            />,
        );

        // Then each receipt is reported with the worker reason, so validation accepts both instead of marking them corrupted or waiting
        expect(onLoadError).toHaveBeenNthCalledWith(1, 'worker');
        expect(onLoadError).toHaveBeenNthCalledWith(2, 'worker');
        expect(mockWorker).not.toHaveBeenCalled();
        expect(mockDocument).not.toHaveBeenCalled();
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
