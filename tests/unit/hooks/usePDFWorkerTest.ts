import {renderHook, waitFor} from '@testing-library/react-native';

import usePDFWorker from '@hooks/usePDFWorker';

import createMock from '../../utils/createMock';

jest.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => ({__esModule: true, default: '/pdf.worker.min.0123456789.js'}));
jest.mock('react-pdf', () => ({pdfjs: {GlobalWorkerOptions: {workerSrc: ''}}}));
jest.mock('@libs/Log', () => ({__esModule: true, default: {warn: jest.fn()}}));

const {GlobalWorkerOptions} = jest.requireMock<{pdfjs: {GlobalWorkerOptions: {workerSrc: string}}}>('react-pdf').pdfjs;

const workerResponse = createMock<Response>({ok: true, status: 200, blob: () => Promise.resolve(new Blob(['worker source']))});

describe('usePDFWorker', () => {
    it('downloads the worker again after a failed download, then reuses it', async () => {
        // The hook keeps the downloaded worker in module state, so the whole sequence runs in one test.
        const fetchMock = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
        global.fetch = fetchMock;
        URL.createObjectURL = jest.fn(() => 'blob:pdf-worker');

        // Given a device that is offline, so the worker download fails
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        const onLoadError = jest.fn();

        // When a PDF is shown
        const offline = renderHook(() => usePDFWorker(onLoadError));

        // Then it reports the failure like a PDF that can't be loaded, and PDF.js never gets a worker it can't start,
        // because PDF.js would stop using workers for the rest of the session
        await waitFor(() => expect(offline.result.current).toBe('failed'));
        expect(onLoadError).toHaveBeenCalledTimes(1);
        expect(GlobalWorkerOptions.workerSrc).toBe('');

        // When the device is back online and the next PDF is shown
        fetchMock.mockResolvedValueOnce(workerResponse);
        const online = renderHook(() => usePDFWorker());

        // Then the worker is downloaded again and PDF.js gets it, without reloading the page
        await waitFor(() => expect(online.result.current).toBe('ready'));
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(GlobalWorkerOptions.workerSrc).toBe('blob:pdf-worker');

        // When another PDF is shown after that
        const later = renderHook(() => usePDFWorker());

        // Then it can render straight away, without another download
        expect(later.result.current).toBe('ready');
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});
