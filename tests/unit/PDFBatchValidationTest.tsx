import {act, render, waitFor} from '@testing-library/react-native';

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

const mockWorker = jest.fn<{promise: Promise<void>; destroy: () => void}, []>();
const mockDocument = jest.fn<null, [DocumentProps]>(() => null);
const mockNativePDF = jest.fn<null, [NativePDFProps]>(() => null);

jest.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => '', {virtual: true});
jest.mock('react-pdf', () => ({
    pdfjs: {GlobalWorkerOptions: {}, PDFWorker: jest.fn(() => mockWorker())},
    Document: (props: DocumentProps) => mockDocument(props),
}));
jest.mock('react-native-pdf', () => (props: NativePDFProps) => mockNativePDF(props));
jest.mock('@components/PDFThumbnail/PDFThumbnailError', () => () => null);

const {PDFBatchValidation: NativeValidator} = jest.requireActual<BatchModule>('@components/PDFThumbnail/index.native.tsx');
global.URL.createObjectURL = jest.fn(() => 'blob:pdf-worker');

const {PDFBatchValidation: WebValidator} = jest.requireActual<BatchModule>('@components/PDFThumbnail/index.web.tsx');

beforeEach(() => {
    jest.clearAllMocks();
});

describe('PDF batch validation', () => {
    it('waits for one web worker, reuses it for the next file and releases it at the end', async () => {
        // Given the first file must wait for worker initialization
        const {promise, resolve} = Promise.withResolvers<void>();
        const worker = {promise, destroy: jest.fn()};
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
        mockWorker.mockImplementation(() => ({promise: Promise.reject(new Error('Worker unavailable')), destroy: jest.fn()}));

        // When the batch attempts to load the receipt
        render(<WebValidator previewSourceURL="receipt.pdf" />);

        // Then PDF.js can load the document without the failed worker
        await waitFor(() => expect(mockDocument).toHaveBeenCalled());
        expect(mockDocument.mock.calls.at(-1)?.[0].options).toBe(PDF_DOCUMENT_OPTIONS);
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
