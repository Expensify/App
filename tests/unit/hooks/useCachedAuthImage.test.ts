import {act, renderHook, waitFor} from '@testing-library/react-native';

import useCachedAuthImageOnPhones from '@hooks/useCachedAuthImage';
import useCachedAuthImage from '@hooks/useCachedAuthImage/index.web';

const mockGetCachePath = jest.fn<Promise<string | null>, [cacheKey: string]>();
jest.mock('expo-image', () => ({Image: {getCachePathAsync: (cacheKey: string) => mockGetCachePath(cacheKey)}}));

const MOCK_URI = 'https://example.com/receipt.jpg';
const OTHER_URI = 'https://example.com/other.jpg';
const MOCK_BLOB = new Blob(['image-data'], {type: 'image/jpeg'});

let mockCacheMatch: jest.Mock;
let mockCreateObjectURL: jest.Mock;
let mockRevokeObjectURL: jest.Mock;

beforeEach(() => {
    mockCacheMatch = jest.fn().mockResolvedValue({blob: jest.fn().mockResolvedValue(MOCK_BLOB)});
    Object.defineProperty(window, 'caches', {value: {open: jest.fn().mockResolvedValue({match: mockCacheMatch})}, writable: true, configurable: true});
    jest.spyOn(global, 'fetch');
    let count = 0;
    mockCreateObjectURL = jest.fn(() => {
        count += 1;
        return `blob:${count}`;
    });
    mockRevokeObjectURL = jest.fn();
    global.URL.createObjectURL = mockCreateObjectURL;
    global.URL.revokeObjectURL = mockRevokeObjectURL;
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('useCachedAuthImage', () => {
    it('returns the cached copy without downloading the image', async () => {
        // Given an image that an earlier visit left in the browser cache
        // When the app looks for it while it has no valid session
        const {result} = renderHook(() => useCachedAuthImage(MOCK_URI, true));
        expect(result.current).toEqual({cachedUri: undefined, isChecking: true});

        // Then it gets the cached copy, and no request is sent because the server could reject the old token
        await waitFor(() => expect(result.current).toEqual({cachedUri: 'blob:1', isChecking: false}));
        expect(mockCacheMatch).toHaveBeenCalledWith(MOCK_URI);
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('stops checking when the image is not cached', async () => {
        // Given an image that was never downloaded
        mockCacheMatch.mockResolvedValue(undefined);

        // When the lookup finishes
        const {result} = renderHook(() => useCachedAuthImage(MOCK_URI, true));

        // Then it reports no copy, so the image can go on waiting for a new session
        await waitFor(() => expect(result.current).toEqual({cachedUri: undefined, isChecking: false}));
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it('stops checking when the cache cannot be read', async () => {
        // Given a cache lookup that fails
        mockCacheMatch.mockRejectedValue(new Error('Cache is not available'));

        // When the hook handles the failure
        const {result} = renderHook(() => useCachedAuthImage(MOCK_URI, true));

        // Then it counts as not cached instead of leaving the image stuck on the lookup
        await waitFor(() => expect(result.current).toEqual({cachedUri: undefined, isChecking: false}));
    });

    it('does not read the cache while it is disabled', () => {
        // Given an image that can load with the current session
        // When the hook is disabled
        const {result} = renderHook(() => useCachedAuthImage(MOCK_URI, false));

        // Then it leaves the cache alone, because the normal loading path reads it already
        expect(result.current).toEqual({cachedUri: undefined, isChecking: false});
        expect(mockCacheMatch).not.toHaveBeenCalled();
    });

    it('keeps the cached copy once a new session arrives', async () => {
        // Given a cached copy that is already on screen
        const {result, rerender} = renderHook(({isEnabled}: {isEnabled: boolean}) => useCachedAuthImage(MOCK_URI, isEnabled), {initialProps: {isEnabled: true}});
        await waitFor(() => expect(result.current.cachedUri).toBe('blob:1'));

        // When a new session makes the lookup unnecessary
        rerender({isEnabled: false});

        // Then the same copy stays, so the image doesn't blink
        expect(result.current.cachedUri).toBe('blob:1');
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
    });

    it('looks again after a miss once another session expires', async () => {
        // Given an image that was not cached when the first session expired
        mockCacheMatch.mockResolvedValueOnce(undefined);
        const {result, rerender} = renderHook(({isEnabled}: {isEnabled: boolean}) => useCachedAuthImage(MOCK_URI, isEnabled), {initialProps: {isEnabled: true}});
        await waitFor(() => expect(result.current.isChecking).toBe(false));

        // When a new session lets the image download, and later expires as well
        rerender({isEnabled: false});
        rerender({isEnabled: true});

        // Then the copy saved in between is found
        await waitFor(() => expect(result.current).toEqual({cachedUri: 'blob:1', isChecking: false}));
    });

    it('releases the old copy when the image changes and on unmount', async () => {
        // Given a cached copy of one image
        const {result, rerender, unmount} = renderHook(({uri}: {uri: string}) => useCachedAuthImage(uri, true), {initialProps: {uri: MOCK_URI}});
        await waitFor(() => expect(result.current.cachedUri).toBe('blob:1'));

        // When the component switches to another image
        rerender({uri: OTHER_URI});

        // Then the old copy is never shown for the new image, and its memory is released
        expect(result.current).toEqual({cachedUri: undefined, isChecking: true});
        await waitFor(() => expect(result.current.cachedUri).toBe('blob:2'));
        expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:1');

        unmount();
        expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:2');
    });

    it('releases the copy when the image unmounts before showing it', async () => {
        // Given a lookup that is still reading the image
        let finishReading: (blob: Blob) => void = () => {};
        const reading = new Promise<Blob>((resolve) => {
            finishReading = resolve;
        });
        mockCacheMatch.mockResolvedValue({blob: () => reading});
        const {unmount} = renderHook(() => useCachedAuthImage(MOCK_URI, true));
        await act(async () => {
            await Promise.resolve();
        });

        // When the copy is created but the row scrolls away before React renders with it
        await act(async () => {
            finishReading(MOCK_BLOB);
            while (!mockCreateObjectURL.mock.calls.length) {
                await Promise.resolve();
            }
            unmount();
        });

        // Then its memory is released, because no later cleanup knows about this copy
        expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:1');
    });
});

describe('useCachedAuthImage on phones', () => {
    const CACHE_PATH = '/caches/receipt.jpg';

    beforeEach(() => {
        mockGetCachePath.mockReset();
        mockGetCachePath.mockResolvedValue(CACHE_PATH);
    });

    it('returns the address of a stored image without downloading it', async () => {
        // Given an image that an earlier visit left in the disk cache
        // When the app looks for it while it has no valid session
        const {result} = renderHook(() => useCachedAuthImageOnPhones(MOCK_URI, true));
        expect(result.current).toEqual({cachedUri: undefined, isChecking: true});

        // Then it gets the address back, because expo-image finds the stored copy by it, and no request is sent
        await waitFor(() => expect(result.current).toEqual({cachedUri: MOCK_URI, isChecking: false}));
        expect(mockGetCachePath).toHaveBeenCalledTimes(1);
        expect(mockGetCachePath).toHaveBeenCalledWith(MOCK_URI);
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('stops checking when the image is not stored', async () => {
        // Given an image that was never downloaded
        mockGetCachePath.mockResolvedValue(null);

        // When the lookup finishes
        const {result} = renderHook(() => useCachedAuthImageOnPhones(MOCK_URI, true));

        // Then it reports no copy, so the image goes on waiting for a new session instead of loading without a token
        await waitFor(() => expect(result.current).toEqual({cachedUri: undefined, isChecking: false}));
    });

    it('stops checking when the lookup fails', async () => {
        // Given a disk cache that cannot be read
        mockGetCachePath.mockRejectedValue(new Error('Cache is not available'));

        // When the hook handles the failure
        const {result} = renderHook(() => useCachedAuthImageOnPhones(MOCK_URI, true));

        // Then it counts as not stored instead of leaving the image stuck on the lookup
        await waitFor(() => expect(result.current).toEqual({cachedUri: undefined, isChecking: false}));
    });

    it('does not look while it is disabled', () => {
        // Given an image that can load with the current session
        // When the hook is disabled
        const {result} = renderHook(() => useCachedAuthImageOnPhones(MOCK_URI, false));

        // Then it leaves the disk cache alone, because expo-image reads it already on the normal path
        expect(result.current).toEqual({cachedUri: undefined, isChecking: false});
        expect(mockGetCachePath).not.toHaveBeenCalled();
    });

    it('keeps the stored image once a new session arrives', async () => {
        // Given a stored image that is already on screen
        const {result, rerender} = renderHook(({isEnabled}: {isEnabled: boolean}) => useCachedAuthImageOnPhones(MOCK_URI, isEnabled), {initialProps: {isEnabled: true}});
        await waitFor(() => expect(result.current.cachedUri).toBe(MOCK_URI));

        // When a new session makes the lookup unnecessary
        rerender({isEnabled: false});

        // Then the same source stays, so the image doesn't load again
        expect(result.current.cachedUri).toBe(MOCK_URI);
    });

    it('looks again after a miss once another session expires', async () => {
        // Given an image that was not stored when the first session expired
        mockGetCachePath.mockResolvedValueOnce(null);
        const {result, rerender} = renderHook(({isEnabled}: {isEnabled: boolean}) => useCachedAuthImageOnPhones(MOCK_URI, isEnabled), {initialProps: {isEnabled: true}});
        await waitFor(() => expect(result.current.isChecking).toBe(false));

        // When a new session lets the image download, and later expires as well
        rerender({isEnabled: false});
        rerender({isEnabled: true});

        // Then the copy saved in between is found
        await waitFor(() => expect(result.current).toEqual({cachedUri: MOCK_URI, isChecking: false}));
        expect(mockGetCachePath).toHaveBeenCalledTimes(2);
    });

    it('ignores a late answer for an image that is no longer shown', async () => {
        // Given a slow lookup for one image
        let finishLookup: (path: string) => void = () => {};
        mockGetCachePath.mockReturnValueOnce(
            new Promise<string>((resolve) => {
                finishLookup = resolve;
            }),
        );
        const {result, rerender, unmount} = renderHook(({uri}: {uri: string}) => useCachedAuthImageOnPhones(uri, true), {initialProps: {uri: MOCK_URI}});

        // When the row switches to another image, and the first answer arrives after the second one
        rerender({uri: OTHER_URI});
        await waitFor(() => expect(result.current.cachedUri).toBe(OTHER_URI));
        await act(async () => {
            finishLookup(CACHE_PATH);
            await Promise.resolve();
        });

        // Then the new image stays and is not looked up again
        expect(result.current).toEqual({cachedUri: OTHER_URI, isChecking: false});
        expect(mockGetCachePath).toHaveBeenCalledTimes(2);
        unmount();
    });

    it('looks again when an earlier image comes back', async () => {
        // Given a stored image that was found, and another image shown in its place
        const {result, rerender} = renderHook(({uri, isEnabled}: {uri: string; isEnabled: boolean}) => useCachedAuthImageOnPhones(uri, isEnabled), {
            initialProps: {uri: MOCK_URI, isEnabled: true},
        });
        await waitFor(() => expect(result.current.cachedUri).toBe(MOCK_URI));
        rerender({uri: OTHER_URI, isEnabled: false});

        // When the first image comes back after its stored copy was deleted
        mockGetCachePath.mockResolvedValue(null);
        rerender({uri: MOCK_URI, isEnabled: true});

        // Then the old answer is not used, so the image waits for a session instead of loading without a token
        await waitFor(() => expect(result.current).toEqual({cachedUri: undefined, isChecking: false}));
        expect(mockGetCachePath).toHaveBeenCalledTimes(2);
    });

    it('ignores an answer that arrives after the image is gone', async () => {
        // Given a lookup that is still running
        let finishLookup: (path: string) => void = () => {};
        mockGetCachePath.mockReturnValue(
            new Promise<string>((resolve) => {
                finishLookup = resolve;
            }),
        );
        const consoleError = jest.spyOn(console, 'error');
        const {result, unmount} = renderHook(() => useCachedAuthImageOnPhones(MOCK_URI, true));

        // When the row scrolls away before the answer
        unmount();
        await act(async () => {
            finishLookup(CACHE_PATH);
            await Promise.resolve();
        });

        // Then nothing is updated and no error is logged
        expect(result.current).toEqual({cachedUri: undefined, isChecking: true});
        expect(consoleError).not.toHaveBeenCalled();
    });
});
