import {act, renderHook, waitFor} from '@testing-library/react-native';

import useCachedAuthImage from '@hooks/useCachedAuthImage/index.web';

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
