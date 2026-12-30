/** Verify that a protected PDF is downloaded once and read from the app's own cache every time it is opened again. */
import {act, renderHook, waitFor} from '@testing-library/react-native';

import PDF_DOCUMENT_OPTIONS from '@components/PDFThumbnail/pdfDocumentOptions';
import useStoredPDFSource from '@components/PDFView/useStoredPDFSource.web';

import CONST from '@src/CONST';

import createMock from '../utils/createMock';

const PDF_URL = 'https://www.expensify.com/receipts/w_receipt.pdf';
const SOURCE_URL = `${PDF_URL}?encryptedAuthToken=first`;
const RENEWED_SOURCE_URL = `${PDF_URL}?encryptedAuthToken=second`;
const OTHER_SOURCE_URL = 'https://www.expensify.com/receipts/w_other.pdf?encryptedAuthToken=first';
const LOCAL_URL = 'blob:local.pdf';
const PDF_TEXT = '%PDF-1.7 receipt';

const originalResponse = Object.getOwnPropertyDescriptor(global, 'Response');
const originalCaches = Object.getOwnPropertyDescriptor(window, 'caches');

const mockTransports: Array<{transportReady: () => void}> = [];
const mockReceivePDF = jest.fn<void, [Uint8Array]>();
const mockFinishPDF = jest.fn<void, []>();

// The part of PDF.js that passes a file on to the worker
jest.mock('react-pdf', () => ({
    pdfjs: {
        PDFDataRangeTransport: class {
            constructor() {
                mockTransports.push(this);
            }

            transportReady() {}

            onDataProgressiveRead(bytes: Uint8Array) {
                mockReceivePDF(bytes);
            }

            onDataProgressiveDone() {
                mockFinishPDF();
            }
        },
    },
}));

const storedFiles = new Map<string, Response>();
const putFile = jest.fn<Promise<void>, [string, Response]>();
const deleteCache = jest.fn<Promise<boolean>, [string]>();
let fetchPDF: jest.SpyInstance<ReturnType<typeof fetch>, Parameters<typeof fetch>>;

function createDownload(text = PDF_TEXT, ok = true) {
    const bytes = Uint8Array.from(text, (character) => character.charCodeAt(0));
    return createMock<Response>({ok, url: SOURCE_URL, arrayBuffer: () => Promise.resolve(bytes.buffer)});
}

function restoreProperty(target: typeof globalThis, name: string, descriptor: PropertyDescriptor | undefined) {
    if (descriptor) {
        Object.defineProperty(target, name, descriptor);
        return;
    }
    Reflect.deleteProperty(target, name);
}

function openPDF(sourceURL: string | undefined, canStore?: boolean) {
    return renderHook(({url}: {url: string | undefined}) => useStoredPDFSource(url, canStore), {initialProps: {url: sourceURL}});
}

/** Opens the document as PDF.js does once its worker runs */
function startViewer({options}: ReturnType<typeof useStoredPDFSource>) {
    const transport = mockTransports.find((mockTransport) => 'range' in options && options.range === mockTransport);
    if (!transport) {
        throw new Error('The viewer downloads this file itself');
    }
    transport.transportReady();
}

function getReceivedPDFs() {
    return mockReceivePDF.mock.calls.map(([bytes]) => String.fromCharCode(...bytes));
}

describe('useStoredPDFSource', () => {
    beforeEach(() => {
        storedFiles.clear();
        mockTransports.length = 0;
        mockReceivePDF.mockReset();
        mockFinishPDF.mockReset();
        putFile.mockReset().mockImplementation((key, response) => {
            storedFiles.set(key, response);
            return Promise.resolve();
        });
        deleteCache.mockReset().mockResolvedValue(true);
        fetchPDF = jest.spyOn(global, 'fetch').mockImplementation(() => Promise.resolve(createDownload()));

        const cache = {match: (key: string) => Promise.resolve(storedFiles.get(key)), put: putFile};
        Object.defineProperty(window, 'caches', {value: {open: () => Promise.resolve(cache), delete: deleteCache}, configurable: true, writable: true});
        // Like the browser's, a response built from a file has no URL
        const createResponse = jest.fn((file: ArrayBuffer) => ({url: '', arrayBuffer: () => Promise.resolve(file)}));
        Object.defineProperty(global, 'Response', {value: createResponse, configurable: true, writable: true});
    });

    afterEach(() => {
        fetchPDF.mockRestore();
        restoreProperty(window, 'caches', originalCaches);
        restoreProperty(global, 'Response', originalResponse);
    });

    it('downloads a PDF once and reads it from the cache the next time, even in a renewed session', async () => {
        // Given a PDF that was never opened
        const firstOpening = openPDF(SOURCE_URL);

        // Then the viewer can start right away, before the file is there
        expect(firstOpening.result.current.file).toBe(SOURCE_URL);
        startViewer(firstOpening.result.current);
        expect(mockReceivePDF).not.toHaveBeenCalled();
        await waitFor(() => expect(getReceivedPDFs()).toEqual([PDF_TEXT]));
        expect(mockFinishPDF).toHaveBeenCalledTimes(1);

        // And the file is stored without the session's token, neither in the key nor in the stored response
        await waitFor(() => expect(putFile).toHaveBeenCalledTimes(1));
        expect([...storedFiles.keys()]).toEqual([PDF_URL]);
        expect(storedFiles.get(PDF_URL)?.url).toBe('');

        // When the PDF is closed and opened again after the token changed
        firstOpening.unmount();
        startViewer(openPDF(RENEWED_SOURCE_URL).result.current);

        // Then it comes from the cache without another request
        await waitFor(() => expect(getReceivedPDFs()).toEqual([PDF_TEXT, PDF_TEXT]));
        expect(fetchPDF).toHaveBeenCalledTimes(1);
    });

    it('gives the viewer the file again when it is hidden and shown', async () => {
        // Given a PDF that arrived before the viewer was ready
        const {result} = openPDF(SOURCE_URL);
        await waitFor(() => expect(putFile).toHaveBeenCalledTimes(1));
        expect(mockReceivePDF).not.toHaveBeenCalled();
        startViewer(result.current);

        // When the viewer opens the same document a second time
        startViewer(result.current);

        // Then it gets a copy of its own, because the first one was moved to the worker
        expect(getReceivedPDFs()).toEqual([PDF_TEXT, PDF_TEXT]);
        expect(mockReceivePDF.mock.calls.at(1)?.[0].buffer).not.toBe(mockReceivePDF.mock.calls.at(0)?.[0].buffer);
        expect(fetchPDF).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['is refused', () => Promise.resolve(createDownload('Not found', false))],
        ['fails', () => Promise.reject(new TypeError('Failed to fetch'))],
    ])('lets the viewer download the PDF itself when the download %s', async (_, download) => {
        // Given a download that doesn't bring the PDF
        fetchPDF.mockImplementation(download);

        // When the PDF is opened
        const {result, rerender} = openPDF(SOURCE_URL);

        // Then the viewer loads the PDF's own URL, so it reports the error as it does for any other file
        await waitFor(() => expect(result.current).toEqual({file: SOURCE_URL, options: PDF_DOCUMENT_OPTIONS}));
        expect(putFile).not.toHaveBeenCalled();

        // And it gets the new URL when the session is renewed, so it can try again
        rerender({url: RENEWED_SOURCE_URL});
        expect(result.current.file).toBe(RENEWED_SOURCE_URL);
    });

    it('still shows the PDF when the storage is full, and empties the cache', async () => {
        // Given a browser with no space left
        putFile.mockRejectedValue(new DOMException('Quota exceeded', 'QuotaExceededError'));

        // When a PDF is opened
        startViewer(openPDF(SOURCE_URL).result.current);

        // Then it is shown, and the cache is emptied as it is for images
        await waitFor(() => expect(getReceivedPDFs()).toEqual([PDF_TEXT]));
        await waitFor(() => expect(deleteCache).toHaveBeenCalledWith(CONST.CACHE_NAME.AUTH_IMAGES));
    });

    it('does not store a file that is not a PDF', async () => {
        // Given a server that answers with an error page and a success status
        fetchPDF.mockImplementation(() => Promise.resolve(createDownload('<!DOCTYPE html>')));

        // When the PDF is opened
        startViewer(openPDF(SOURCE_URL).result.current);
        await waitFor(() => expect(mockFinishPDF).toHaveBeenCalledTimes(1));
        await act(async () => {
            await Promise.resolve();
        });

        // Then the page isn't kept, so the next opening asks the server again
        expect(putFile).not.toHaveBeenCalled();
    });

    it('stops the download when the PDF is closed before it arrives', async () => {
        // Given a download that is still running
        let finishDownload: (response: Response) => void = () => {};
        fetchPDF.mockImplementation(
            () =>
                new Promise<Response>((resolve) => {
                    finishDownload = resolve;
                }),
        );
        const {result, unmount} = openPDF(SOURCE_URL);
        startViewer(result.current);
        await waitFor(() => expect(fetchPDF).toHaveBeenCalledTimes(1));

        // When the PDF is closed, and the file arrives anyway
        unmount();
        expect(fetchPDF.mock.calls.at(0)?.[1]?.signal?.aborted).toBe(true);
        await act(async () => {
            finishDownload(createDownload());
            await Promise.resolve();
        });

        // Then it goes nowhere
        expect(mockReceivePDF).not.toHaveBeenCalled();
        expect(putFile).not.toHaveBeenCalled();
    });

    it('keeps the open PDF when the session is renewed', async () => {
        // Given an open PDF
        const {result, rerender} = openPDF(SOURCE_URL);
        const {file, options} = result.current;
        startViewer(result.current);
        await waitFor(() => expect(getReceivedPDFs()).toEqual([PDF_TEXT]));

        // When the session gets a new token, which changes only the token in the URL
        rerender({url: RENEWED_SOURCE_URL});

        // Then the viewer has nothing new to load, so the reader keeps their page
        expect(result.current.file).toBe(file);
        expect(result.current.options).toBe(options);
        expect(fetchPDF).toHaveBeenCalledTimes(1);
    });

    it('never shows the previous PDF while another one loads', async () => {
        // Given an open PDF
        fetchPDF.mockImplementation((url) => Promise.resolve(createDownload(url === OTHER_SOURCE_URL ? '%PDF-1.7 other' : PDF_TEXT)));
        const {result, rerender} = openPDF(SOURCE_URL);
        await waitFor(() => expect(putFile).toHaveBeenCalledTimes(1));

        // When the viewer switches to another PDF
        rerender({url: OTHER_SOURCE_URL});
        expect(result.current.file).toBe(OTHER_SOURCE_URL);
        startViewer(result.current);

        // Then it only gets the bytes of that one
        await waitFor(() => expect(getReceivedPDFs()).toEqual(['%PDF-1.7 other']));
    });

    it.each([
        ['a file without a token', LOCAL_URL, undefined],
        ['no file', undefined, undefined],
        ['a file the viewer has to download itself', SOURCE_URL, false],
    ])('passes %s through unchanged', (_, sourceURL, canStore) => {
        // Given a file the cache is not for
        // When it is opened
        const {result} = openPDF(sourceURL, canStore);

        // Then the viewer loads the same URL with the usual options, and nothing is requested here
        expect(result.current.file).toBe(sourceURL);
        expect(result.current.options).toBe(PDF_DOCUMENT_OPTIONS);
        expect(fetchPDF).not.toHaveBeenCalled();
    });
});
