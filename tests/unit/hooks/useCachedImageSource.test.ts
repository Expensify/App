import {act, renderHook, waitFor} from '@testing-library/react-native';

import useCachedImageSource, {clearAuthImagesCache} from '@hooks/useCachedImageSource.web';

import Log from '@libs/Log';

import CONST from '@src/CONST';

import type {ImageSource} from 'expo-image';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const MOCK_URI = 'https://example.com/image.png';
// eslint-disable-next-line @typescript-eslint/naming-convention
const MOCK_HEADERS = {'X-Auth-Token': 'token123'};
// eslint-disable-next-line @typescript-eslint/naming-convention -- HTTP header names are not camelCase
const MOCK_REFRESHED_HEADERS = {'X-Auth-Token': 'token456'};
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
});

afterEach(() => {
    jest.restoreAllMocks();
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

    it('should revoke object URL on unmount', async () => {
        const source: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const {result, unmount} = renderHook(() => useCachedImageSource(source));

        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });

        unmount();

        expect(mockRevokeObjectURL).toHaveBeenCalledWith(MOCK_BLOB_URL);
    });

    it('should reset and re-fetch when URI changes', async () => {
        const source1: ImageSource = {uri: MOCK_URI, headers: MOCK_HEADERS};
        const source2: ImageSource = {uri: 'https://example.com/other.png', headers: MOCK_HEADERS};

        const secondBlobUrl = 'blob:http://localhost/second-blob-url';

        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {initialProps: {source: source1}});

        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });

        mockCreateObjectURL.mockReturnValue(secondBlobUrl);

        rerender({source: source2});

        await waitFor(() => {
            expect(result.current).toEqual({uri: secondBlobUrl});
        });

        // Old URL should be revoked during cleanup
        expect(mockRevokeObjectURL).toHaveBeenCalledWith(MOCK_BLOB_URL);
    });

    it('does not download the file again when the source is rebuilt with the same headers', async () => {
        // Given a large file whose download is still running
        let resolveFetch: (response: Response) => void = () => {};
        jest.mocked(global.fetch).mockImplementation(
            () =>
                new Promise<Response>((resolve) => {
                    resolveFetch = resolve;
                }),
        );
        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {
            initialProps: {source: {uri: MOCK_URI, headers: {...MOCK_HEADERS}}},
        });
        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalled();
        });
        const fetchCountWhileDownloading = jest.mocked(global.fetch).mock.calls.length;

        // When the image renders again and builds a new headers object with the same token, as it does whenever it recomputes its source
        rerender({source: {uri: MOCK_URI, headers: {...MOCK_HEADERS}}});
        await waitForBatchedUpdatesWithAct();

        // Then no second download starts, because it would compete with the first one for the same bytes
        expect(jest.mocked(global.fetch).mock.calls).toHaveLength(fetchCountWhileDownloading);

        // When the first download finishes
        await act(async () => {
            resolveFetch(createMockResponse());
        });

        // Then the image shows it
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });
    });

    it('fetches the file with the new token when the session is refreshed', async () => {
        // Given an image whose file was fetched with the user's token
        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {
            initialProps: {source: {uri: MOCK_URI, headers: MOCK_HEADERS}},
        });
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });

        // When the session is refreshed and the image gets a new token
        rerender({source: {uri: MOCK_URI, headers: MOCK_REFRESHED_HEADERS}});

        // Then the file is requested with the new token, since the old one may no longer be accepted
        await waitFor(() => {
            expect(global.fetch).toHaveBeenLastCalledWith(MOCK_URI, {headers: MOCK_REFRESHED_HEADERS});
        });
    });

    it('tries a failed download again when the image gets a new source with the same token', async () => {
        // Given a download that failed, for example while the device was offline
        jest.mocked(global.fetch).mockResolvedValueOnce(createMockResponse(false));
        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {
            initialProps: {source: {uri: MOCK_URI, headers: {...MOCK_HEADERS}}},
        });
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_URI, headers: MOCK_HEADERS});
        });

        // When the image builds a new source, as it does when the network comes back
        rerender({source: {uri: MOCK_URI, headers: {...MOCK_HEADERS}}});

        // Then the download runs again and the image shows the file, instead of staying on the failed request
        await waitFor(() => {
            expect(result.current).toEqual({uri: MOCK_BLOB_URL});
        });
    });

    it('does not retry a failed download because of a source that arrived while it was running', async () => {
        // Given a download that is still running when the image builds a new source with the same token
        let resolveFetch: (response: Response) => void = () => {};
        jest.mocked(global.fetch).mockImplementationOnce(
            () =>
                new Promise<Response>((resolve) => {
                    resolveFetch = resolve;
                }),
        );
        const {result, rerender} = renderHook(({source}: {source: ImageSource}) => useCachedImageSource(source), {
            initialProps: {source: {uri: MOCK_URI, headers: {...MOCK_HEADERS}}},
        });
        await waitFor(() => {
            expect(global.fetch).toHaveBeenCalled();
        });
        const lateSource = {uri: MOCK_URI, headers: {...MOCK_HEADERS}};
        rerender({source: lateSource});
        const fetchCountWhileDownloading = jest.mocked(global.fetch).mock.calls.length;

        // When that download fails
        await act(async () => {
            resolveFetch(createMockResponse(false));
        });
        await waitFor(() => {
            expect(result.current).toEqual(lateSource);
        });
        await waitForBatchedUpdatesWithAct();

        // Then it is not tried again right away, since nothing changed after the failure, which would download the file once more
        expect(jest.mocked(global.fetch).mock.calls).toHaveLength(fetchCountWhileDownloading);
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
