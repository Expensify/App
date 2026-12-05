import {renderHook, waitFor} from '@testing-library/react-native';

import usePDFWorker from '@hooks/usePDFWorker';

import createMock from '../../utils/createMock';

jest.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => ({__esModule: true, default: '/pdf.worker.min.0123456789.js'}));
jest.mock('react-pdf', () => ({pdfjs: {GlobalWorkerOptions: {workerSrc: ''}}}));
jest.mock('@libs/Log', () => ({__esModule: true, default: {warn: jest.fn()}}));

const {GlobalWorkerOptions} = jest.requireMock<{pdfjs: {GlobalWorkerOptions: {workerSrc: string}}}>('react-pdf').pdfjs;

const workerResponse = createMock<Response>({ok: true, status: 200, blob: () => Promise.resolve(new Blob(['worker source']))});

describe('usePDFWorker', () => {
    const originalFetch = global.fetch;
    const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');

    afterAll(() => {
        global.fetch = originalFetch;
        if (originalCreateObjectURL) {
            Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
        } else {
            Reflect.deleteProperty(URL, 'createObjectURL');
        }
    });

    it('downloads the worker again after a failed download, then reuses it', async () => {
        // The hook keeps the downloaded worker in module state, so the whole sequence runs in one test.
        const fetchMock = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
        global.fetch = fetchMock;
        URL.createObjectURL = jest.fn(() => 'blob:pdf-worker');

        // Given a device that is offline, so the worker download fails
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        const onLoadError = jest.fn();

        // When a report shows two PDFs at the same time
        const firstRow = renderHook(({source}) => usePDFWorker(source, onLoadError), {initialProps: {source: 'first.pdf'}});
        const secondRow = renderHook(() => usePDFWorker('second.pdf', onLoadError));

        // Then they share one download, each reports the failure like a PDF that can't be loaded, and PDF.js never gets
        // a worker it can't start, because PDF.js would stop using workers for the rest of the session
        await waitFor(() => expect(firstRow.result.current).toBe('failed'));
        await waitFor(() => expect(secondRow.result.current).toBe('failed'));
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(onLoadError).toHaveBeenCalledTimes(2);
        expect(GlobalWorkerOptions.workerSrc).toBe('');

        // When the device is back online and the first row is reused for another PDF, as report list rows are
        fetchMock.mockResolvedValueOnce(workerResponse);
        firstRow.rerender({source: 'third.pdf'});

        // Then the worker is downloaded again and PDF.js gets it, without reloading the page
        await waitFor(() => expect(firstRow.result.current).toBe('ready'));
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(GlobalWorkerOptions.workerSrc).toBe('blob:pdf-worker');

        // When another PDF is shown after that
        const laterRow = renderHook(() => usePDFWorker('fourth.pdf'));

        // Then it can render straight away, without another download
        expect(laterRow.result.current).toBe('ready');
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});
