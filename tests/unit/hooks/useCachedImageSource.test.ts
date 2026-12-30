import {act, renderHook, waitFor} from '@testing-library/react-native';

import useCachedImageSource, {clearAuthImageObjectURLs, clearAuthImagesCache, MAX_RELEASED_ENTRIES, REVOKE_DELAY_MS} from '@hooks/useCachedImageSource.web';

import Log from '@libs/Log';

import CONST from '@src/CONST';

import type {ImageSource} from 'expo-image';

import createMock from '../../utils/createMock';

const MOCK_URI = 'https://example.com/image.png';
// eslint-disable-next-line @typescript-eslint/naming-convention
const MOCK_HEADERS = {'X-Auth-Token': 'token123'};
const MOCK_BLOB = new Blob(['image-data'], {type: 'image/png'});
const MOCK_BLOB_URL = 'blob:http://localhost/mock-blob-url';

let mockCacheMatch: jest.Mock;
let mockCachePut: jest.Mock;
let mockCachesOpen: jest.Mock;
let mockCachesDelete: jest.Mock;
let mockCreateObjectURL: jest.Mock;
let mockRevokeObjectURL: jest.Mock;

const createMockResponse = (ok = true) => {
    const clone = jest.fn<Response, []>();
    const response = createMock<Response>({
        ok,
        blob: jest.fn().mockResolvedValue(MOCK_BLOB),
        clone,
    });
    clone.mockReturnValue(response);
    return response;
};

beforeEach(() => {
    mockCacheMatch = jest.fn().mockResolvedValue(null);
    mockCachePut = jest.fn().mockResolvedValue(undefined);
    mockCachesOpen = jest.fn().mockResolvedValue({match: mockCacheMatch, put: mockCachePut});
    mockCachesDelete = jest.fn().mockResolvedValue(true);

    const cachesMock = {
        open: mockCachesOpen,
        delete: mockCachesDelete,
        has: jest.fn().mockResolvedValue(false),
        keys: jest.fn().mockResolvedValue([]),
        match: jest.fn().mockResolvedValue(undefined),
    };
    Object.defineProperty(window, 'caches', {value: cachesMock, writable: true, configurable: true});

    jest.spyOn(global, 'fetch').mockResolvedValue(createMockResponse());
    mockCreateObjectURL = jest.fn().mockReturnValue(MOCK_BLOB_URL);
    mockRevokeObjectURL = jest.fn();
    global.URL.createObjectURL = mockCreateObjectURL;
    global.URL.revokeObjectURL = mockRevokeObjectURL;

    // The blob URLs are shared at module level, so each test starts without any
    clearAuthImageObjectURLs();
    mockRevokeObjectURL.mockClear();
});

afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
});

describe('useCachedImageSource', () => {
    it('should return source as-is when it has no headers', () => {
        const source: ImageSource = {uri: MOCK_URI};
        const {result} = renderHook(() => useCachedImageSource(source));
        expect(result.current).toBe(source);
    });

    it('should return undefined when source is undefined', () => {
        const {result} = renderHook(() => useCachedImageSource(undefined));
        expect(result.current).toBeUndefined();
    });

    it('should return null while cache fetch is in progress', () => {
        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result} = renderHook(() => useCachedImageSource(source));

        // Initially null while the async effect runs
        expect(result.current).toBeNull();
    });

    it('should return blob URL from cache hit', async () => {
        const cachedResponse = {blob: jest.fn().mockResolvedValue(MOCK_BLOB)};
        mockCacheMatch.mockResolvedValue(cachedResponse);

        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result} = renderHook(() => useCachedImageSource(source));

        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });

        expect(mockCachesOpen).toHaveBeenCalledWith(CONST.CACHE_NAME.AUTH_IMAGES);
        expect(mockCacheMatch).toHaveBeenCalledWith(MOCK_URI);
        expect(mockCreateObjectURL).toHaveBeenCalledWith(MOCK_BLOB);
    });

    it('should fetch, cache, and return blob URL on cache miss', async () => {
        const mockResponse = createMockResponse();
        jest.spyOn(global, 'fetch').mockResolvedValue(mockResponse);

        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result} = renderHook(() => useCachedImageSource(source));

        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });

        expect(global.fetch).toHaveBeenCalledWith(MOCK_URI, {headers: MOCK_HEADERS});
        expect(mockCachePut).toHaveBeenCalledWith(MOCK_URI, mockResponse);
        expect(mockCreateObjectURL).toHaveBeenCalledWith(MOCK_BLOB);
    });

    it('should fall back to original source when fetch fails', async () => {
        jest.spyOn(global, 'fetch').mockResolvedValue(createMockResponse(false));

        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result} = renderHook(() => useCachedImageSource(source));

        await waitFor(() => {
            expect(result.current).toBe(source);
        });
    });

    it('should keep showing the fallback in an image whose read failed while another image with the same URI retries it', async () => {
        // Given an image whose file could not be read, so it shows the original source
        jest.spyOn(global, 'fetch').mockResolvedValue(createMockResponse(false));
        const source: ImageSource = {uri: 'https://example.com/retry.png', headers: MOCK_HEADERS};
        const first = renderHook(() => useCachedImageSource(source));
        await waitFor(() => {
            expect(first.result.current).toBe(source);
        });

        // When another image with the same URI mounts and retries the read, which is still downloading
        let resolveFetch: (response: Response) => void = () => {};
        jest.spyOn(global, 'fetch').mockReturnValue(
            new Promise<Response>((resolve) => {
                resolveFetch = resolve;
            }),
        );
        const second = renderHook(() => useCachedImageSource(source));
        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalled();
        });

        // Then the first image keeps its fallback instead of going blank during the retry
        expect(first.result.current).toBe(source);

        // And when the retry succeeds, both images show the file
        await act(async () => {
            resolveFetch(createMockResponse());
            await Promise.resolve();
        });
        await waitFor(() => {
            expect(first.result.current).toEqual({uri: MOCK_BLOB_URL});
        });
        expect(second.result.current).toEqual({uri: MOCK_BLOB_URL});
        first.unmount();
        second.unmount();
    });

    it('should clear cache and fall back on QuotaExceededError', async () => {
        const quotaError = new DOMException('Quota exceeded', 'QuotaExceededError');
        mockCacheMatch.mockRejectedValue(quotaError);

        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result} = renderHook(() => useCachedImageSource(source));

        await waitFor(() => {
            expect(result.current).toBe(source);
        });

        expect(mockCachesDelete).toHaveBeenCalledWith(CONST.CACHE_NAME.AUTH_IMAGES);
    });

    it('should not clear cache on non-quota errors', async () => {
        mockCacheMatch.mockRejectedValue(new Error('Network error'));

        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result} = renderHook(() => useCachedImageSource(source));

        await waitFor(() => {
            expect(result.current).toBe(source);
        });

        expect(mockCachesDelete).not.toHaveBeenCalled();
    });

    it('should keep the blob URL after unmount and show it on the first render of the next image with that URI', async () => {
        // Given an image that read its file from the cache and then unmounted, like a list row scrolled out of view
        mockCacheMatch.mockResolvedValue({blob: jest.fn().mockResolvedValue(MOCK_BLOB)});
        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const first = renderHook(() => useCachedImageSource(source));
        await waitFor(() => {
            expect(first.result.current).toEqual({uri: MOCK_BLOB_URL});
        });
        first.unmount();

        // When an image with the same URI mounts again, like the row scrolled back into view
        const second = renderHook(() => useCachedImageSource(source));

        // Then it shows the same blob URL on its first render, so the browser reuses its decoded copy, and the cache is not read again
        expect(second.result.current).toEqual({uri: MOCK_BLOB_URL});
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
        expect(mockCacheMatch).toHaveBeenCalledTimes(1);
        expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
    });

    it('should read the file once when several images show the same URI at the same time', async () => {
        // Given a receipt that is not cached yet, shown twice at once, like an expense row and its report preview.
        // It has its own URI, because reads that earlier tests left in flight also reach the fetch mock.
        const sharedURI = 'https://example.com/shared.png';
        const source: ImageSource = {uri: sharedURI, headers: MOCK_HEADERS};

        // When both images mount
        const first = renderHook(() => useCachedImageSource(source));
        const second = renderHook(() => useCachedImageSource(source));

        // Then both show the same blob URL from a single download
        await waitFor(() => {
            expect(first.result.current).toEqual({uri: MOCK_BLOB_URL});
            expect(second.result.current).toEqual({uri: MOCK_BLOB_URL});
        });
        expect(jest.mocked(global.fetch).mock.calls.filter(([input]) => input === sharedURI)).toHaveLength(1);
        expect(mockCacheMatch.mock.calls.filter(([input]) => input === sharedURI)).toHaveLength(1);
    });

    it('should show nothing for a new URI instead of the previous blob URL, and keep the previous one for reuse', async () => {
        // Given an image showing a cached file, like a recycled list cell
        const source1: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const source2: ImageSource = {uri: 'https://example.com/other.png', headers: MOCK_HEADERS};
        const secondBlobUrl = 'blob:http://localhost/second-blob-url';
        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {initialProps: {source: source1}});
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });
        mockCreateObjectURL.mockReturnValue(secondBlobUrl);

        // When the cell gets another URI
        rerender({source: source2});

        // Then it shows nothing until the new file is read, never the previous file
        expect(result.current).toBeNull();
        await waitFor(() => {
            expect(result.current).toEqual({uri: secondBlobUrl});
        });

        // And the previous blob URL is kept, so the cell can show it again right away
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
        rerender({source: source1});
        expect(result.current).toEqual({uri: MOCK_BLOB_URL});
    });

    it('should revoke the blob URLs released longest ago once more than the limit are kept', async () => {
        // Given an image that has shown one more URI than the limit of released blob URLs, one after another.
        // Dropped URLs are revoked after a delay, so the timers are faked to reach it.
        jest.useFakeTimers();
        let blobCount = 0;
        mockCreateObjectURL.mockImplementation(() => `blob:http://localhost/${blobCount++}`);
        const sourceAt = (index: number): ImageSource => ({uri: `https://example.com/${index}.png`, headers: MOCK_HEADERS});
        const {result, rerender, unmount} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {initialProps: {source: sourceAt(0)}});
        for (let index = 0; index <= MAX_RELEASED_ENTRIES; index++) {
            rerender({source: sourceAt(index)});
            // eslint-disable-next-line no-await-in-loop -- each URI has to load before the next one replaces it
            await waitFor(() => {
                expect(result.current).toEqual({uri: `blob:http://localhost/${index}`});
            });
        }

        // When the image unmounts and the release is trimmed
        unmount();
        await act(async () => {
            await Promise.resolve();
        });

        // Then the URL released first is dropped but stays valid until the delay ends, in case an image rendered it just before
        act(() => {
            jest.advanceTimersByTime(REVOKE_DELAY_MS - 1);
        });
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
        act(() => {
            jest.advanceTimersByTime(1);
        });

        // And only that URL is revoked, while the rest stay for reuse
        expect(mockRevokeObjectURL).toHaveBeenCalledTimes(1);
        expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/0');
    });

    it('should show the file again when its dropped URL is read again for a URI the image already showed', async () => {
        // Given a cell that showed a file, then showed more files than are kept, so the first file's URL was dropped
        let blobCount = 0;
        mockCreateObjectURL.mockImplementation(() => `blob:http://localhost/${blobCount++}`);
        const sourceAt = (index: number): ImageSource => ({uri: `https://example.com/${index}.png`, headers: MOCK_HEADERS});
        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {initialProps: {source: sourceAt(0)}});
        for (let index = 0; index <= MAX_RELEASED_ENTRIES + 1; index++) {
            rerender({source: sourceAt(index)});
            // eslint-disable-next-line no-await-in-loop -- each URI has to load before the next one replaces it
            await waitFor(() => {
                expect(result.current).toEqual({uri: `blob:http://localhost/${index}`});
            });
        }
        await act(async () => {
            await Promise.resolve();
        });

        // When the cell shows the first file again
        rerender({source: sourceAt(0)});

        // Then it reads the file again and shows it under a new URL, rather than staying blank
        await waitFor(() => {
            expect(result.current).toEqual({uri: `blob:http://localhost/${MAX_RELEASED_ENTRIES + 2}`});
        });
    });

    it('should retry a file that failed once the URI is shown again', async () => {
        // Given a cell whose file failed to download, so it fell back to the original source
        const failingSource: ImageSource = {uri: 'https://example.com/flaky.png', headers: MOCK_HEADERS};
        const otherSource: ImageSource = {uri: 'https://example.com/other.png', headers: MOCK_HEADERS};
        jest.spyOn(global, 'fetch').mockResolvedValueOnce(createMockResponse(false));
        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {initialProps: {source: failingSource}});
        await waitFor(() => {
            expect(result.current).toBe(failingSource);
        });

        // When the cell shows another file and then the one that failed, which now downloads
        rerender({source: otherSource});
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });
        rerender({source: failingSource});

        // Then it tries again and shows the file
        await waitFor(() => {
            expect(jest.mocked(global.fetch).mock.calls.filter(([input]) => input === failingSource.uri)).toHaveLength(2);
        });
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });
    });

    it('should revoke every kept blob URL on sign-out', async () => {
        // Given an image that showed a cached file and unmounted, so its blob URL is kept
        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result, unmount} = renderHook(() => useCachedImageSource(source));
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });
        unmount();

        // When the user signs out
        clearAuthImageObjectURLs();

        // Then the blob URL is revoked, so the next user can't be shown the file from memory
        expect(mockRevokeObjectURL).toHaveBeenCalledWith(MOCK_BLOB_URL);
    });

    it('should stop showing the file in an image still mounted at sign-out, and keep sharing working afterwards', async () => {
        // Given an image still mounted when the user signs out. Timers are faked to pass the delay before dropped URLs are revoked.
        jest.useFakeTimers();
        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const first = renderHook(() => useCachedImageSource(source));
        await waitFor(() => {
            expect(first.result.current).toEqual({uri: MOCK_BLOB_URL});
        });

        // When the user signs out
        act(() => {
            clearAuthImageObjectURLs();
        });

        // Then the mounted image shows nothing instead of a revoked URL
        expect(first.result.current).toBeNull();

        // And when another image with the same URI mounts and the first one unmounts, the second one keeps its file
        const secondBlobURL = 'blob:http://localhost/after-sign-out';
        mockCreateObjectURL.mockReturnValue(secondBlobURL);
        const second = renderHook(() => useCachedImageSource(source));
        first.unmount();
        await act(async () => {
            await Promise.resolve();
        });
        await waitFor(() => {
            expect(second.result.current).toEqual({uri: secondBlobURL});
        });
        act(() => {
            jest.advanceTimersByTime(REVOKE_DELAY_MS);
        });
        expect(mockRevokeObjectURL).not.toHaveBeenCalledWith(secondBlobURL);
    });

    it('should not show or cache a file whose read was still running when the user signed out', async () => {
        // Given an image whose file is still downloading
        let resolveFetch: (response: Response) => void = () => {};
        jest.spyOn(global, 'fetch').mockReturnValue(
            new Promise<Response>((resolve) => {
                resolveFetch = resolve;
            }),
        );
        const source: ImageSource = {uri: 'https://example.com/in-flight.png', headers: MOCK_HEADERS};
        const {result} = renderHook(() => useCachedImageSource(source));
        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalled();
        });

        // When the user signs out and the download finishes afterwards
        act(() => {
            clearAuthImageObjectURLs();
        });
        await act(async () => {
            resolveFetch(createMockResponse());
            await Promise.resolve();
        });

        // Then the previous user's file is neither shown nor saved back into the cleared cache
        expect(result.current).toBeNull();
        expect(mockCachePut).not.toHaveBeenCalled();
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it.each([
        ['Error rejection', new Error('delete failed'), 'delete failed'],
        ['non-Error rejection', 'storage locked', 'storage locked'],
    ])('should log the failure message when clearing the cache hits a %s', async (_label, rejection, expectedMessage) => {
        // Given caches.delete rejects with either an Error or a plain value
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        mockCachesDelete.mockRejectedValue(rejection);

        // When clearing the auth images cache
        await clearAuthImagesCache();

        // Then Log.alert records the message without throwing
        expect(alertSpy).toHaveBeenCalledWith('[AuthImageCache] Error clearing auth image cache:', {message: expectedMessage});
    });
});
