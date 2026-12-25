import {act, renderHook, waitFor} from '@testing-library/react-native';

import usePDFWorker from '@hooks/usePDFWorker/index.web';

import createMock from '../../utils/createMock';

jest.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => ({__esModule: true, default: '/pdf.worker.min.0123456789.js'}));
jest.mock('react-pdf', () => ({pdfjs: {GlobalWorkerOptions: {workerSrc: ''}}}));
jest.mock('@libs/Log', () => ({__esModule: true, default: {warn: jest.fn()}}));

const {GlobalWorkerOptions} = jest.requireMock<{pdfjs: {GlobalWorkerOptions: {workerSrc: string}}}>('react-pdf').pdfjs;

const workerResponse = createMock<Response>({ok: true, status: 200, blob: () => Promise.resolve(new Blob(['worker source']))});

// The tests share the hook's module state: the ones that leave the worker unloaded run first.
describe('usePDFWorker', () => {
    const originalFetch = global.fetch;
    const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const fetchMock = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

    beforeEach(() => {
        fetchMock.mockReset();
        global.fetch = fetchMock;
        URL.createObjectURL = jest.fn(() => 'blob:pdf-worker');
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    afterAll(() => {
        global.fetch = originalFetch;
        if (originalCreateObjectURL) {
            Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
        } else {
            Reflect.deleteProperty(URL, 'createObjectURL');
        }
    });

    it('fails a stalled download instead of loading forever', async () => {
        // Given a stalled worker download
        const timeout = new AbortController();
        jest.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
        fetchMock.mockImplementationOnce(
            (_url, init) =>
                new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => reject(new DOMException('The operation timed out.', 'TimeoutError')));
                }),
        );
        const onLoadError = jest.fn();
        const {result} = renderHook(() => usePDFWorker('stalled.pdf', onLoadError));
        expect(result.current).toBe('loading');

        // When it times out
        act(() => timeout.abort());

        // Then the PDF fails instead of loading forever
        await waitFor(() => expect(result.current).toBe('failed'));
        expect(onLoadError).toHaveBeenCalledTimes(1);
        expect(GlobalWorkerOptions.workerSrc).toBe('');
    });

    it('does not report a failure to a PDF that is no longer shown', async () => {
        // Given a worker download in progress
        let failDownload: (error: Error) => void = () => {};
        fetchMock.mockImplementationOnce(
            () =>
                new Promise((_resolve, reject) => {
                    failDownload = reject;
                }),
        );
        const onLoadError = jest.fn();
        const {unmount} = renderHook(() => usePDFWorker('closed.pdf', onLoadError));

        // When the PDF closes and the download then fails
        unmount();
        await act(async () => {
            failDownload(new TypeError('Failed to fetch'));
            await Promise.resolve();
        });

        // Then the unmounted PDF isn't notified
        expect(onLoadError).not.toHaveBeenCalled();
    });

    it('downloads the worker again after a failed download, then reuses it', async () => {
        // Given an offline device
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        const onLoadError = jest.fn();

        // When two PDFs show at once
        const firstRow = renderHook(({source}) => usePDFWorker(source, onLoadError), {initialProps: {source: 'first.pdf'}});
        const secondRow = renderHook(() => usePDFWorker('second.pdf', onLoadError));

        // Then they share one download, both fail, and PDF.js never gets a worker it can't start
        await waitFor(() => expect(firstRow.result.current).toBe('failed'));
        await waitFor(() => expect(secondRow.result.current).toBe('failed'));
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(onLoadError).toHaveBeenCalledTimes(2);
        expect(GlobalWorkerOptions.workerSrc).toBe('');

        // When back online, a recycled row shows another PDF
        fetchMock.mockResolvedValueOnce(workerResponse);
        firstRow.rerender({source: 'third.pdf'});

        // Then the worker downloads again, without a reload
        await waitFor(() => expect(firstRow.result.current).toBe('ready'));
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(GlobalWorkerOptions.workerSrc).toBe('blob:pdf-worker');

        // When another PDF shows
        const laterRow = renderHook(() => usePDFWorker('fourth.pdf'));

        // Then it renders without another download
        expect(laterRow.result.current).toBe('ready');
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});
