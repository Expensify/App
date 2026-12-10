import {act, renderHook, waitFor} from '@testing-library/react-native';

import {loadExpensifyIconsChunk} from '@components/Icon/ExpensifyIconLoader';
import type {getExpensifyIconsChunk} from '@components/Icon/ExpensifyIconLoader';
import {loadIllustrationsChunk} from '@components/Icon/IllustrationLoader';
import type {getIllustrationsChunk} from '@components/Icon/IllustrationLoader';
import PlaceholderIcon from '@components/Icon/PlaceholderIcon';

import useLazyAsset, {useMemoizedLazyAsset, useMemoizedLazyExpensifyIcons, useMemoizedLazyExpensifyIconsWithLoadingState, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';

import type IconAsset from '@src/types/utils/IconAsset';

import type {SvgProps} from 'react-native-svg/lib/typescript';

import React from 'react';

import createMock from '../../utils/createMock';

type ExpensifyIconsChunk = NonNullable<ReturnType<typeof getExpensifyIconsChunk>>;
type ExpensifyIconName = Parameters<ExpensifyIconsChunk['getExpensifyIcon']>[0];
type IllustrationsChunk = NonNullable<ReturnType<typeof getIllustrationsChunk>>;
type IllustrationName = Parameters<IllustrationsChunk['getIllustration']>[0];

jest.mock('@components/Icon/PlaceholderIcon', () => {
    // eslint-disable-next-line @typescript-eslint/no-shadow, @typescript-eslint/no-unsafe-assignment
    const React = require('react');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-member-access
    return React.memo(() =>
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return
        React.createElement('svg', {
            dataTestId: 'placeholder-icon',
        }),
    );
});

jest.mock('@components/Icon/ExpensifyIconLoader', () => ({
    getExpensifyIconsChunk: jest.fn<ExpensifyIconsChunk | null, []>(),
    loadExpensifyIconsChunk: jest.fn(),
    loadExpensifyIcon: jest.fn(),
}));

jest.mock('@components/Icon/IllustrationLoader', () => ({
    getIllustrationsChunk: jest.fn<IllustrationsChunk | null, []>(),
    loadIllustrationsChunk: jest.fn(),
    loadIllustration: jest.fn(),
}));

jest.mock('@hooks/useLazyAsset', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@hooks/useLazyAsset');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        __esModule: true,

        ...actual,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        default: actual.default,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        useMemoizedLazyAsset: actual.useMemoizedLazyAsset,
    };
});

type ExpensifyIconLoaderMock = {
    getExpensifyIconsChunk: jest.Mock<ExpensifyIconsChunk | null, []>;
};
type IllustrationLoaderMock = {
    getIllustrationsChunk: jest.Mock<IllustrationsChunk | null, []>;
};

const mockGetExpensifyIconsChunk = jest.requireMock<ExpensifyIconLoaderMock>('@components/Icon/ExpensifyIconLoader').getExpensifyIconsChunk;
const mockGetIllustrationsChunk = jest.requireMock<IllustrationLoaderMock>('@components/Icon/IllustrationLoader').getIllustrationsChunk;

// Create proper IconAsset mocks that satisfy the type constraint
const mockAsset: IconAsset = React.memo((props: SvgProps) => {
    return React.createElement('svg', {
        ...props,
        dataTestId: 'mock-asset',
        dataType: 'test-asset',
    });
});

const mockFallbackAsset: IconAsset = React.memo((props: SvgProps) => {
    return React.createElement('svg', {
        ...props,
        dataTestId: 'mock-fallback-asset',
        dataType: 'fallback-asset',
    });
});

describe('useLazyAsset', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should initialize with proper state structure', () => {
        const importFn = jest.fn(() => Promise.resolve({default: mockAsset}));

        const {result} = renderHook(() => useLazyAsset(importFn));

        // Test that the hook returns the expected structure
        expect(result.current).toHaveProperty('isLoading');
        expect(result.current).toHaveProperty('isLoaded');
        expect(result.current).toHaveProperty('hasError');
        expect(result.current).toHaveProperty('asset');

        // Test that state values are booleans
        expect(typeof result.current.isLoading).toBe('boolean');
        expect(typeof result.current.isLoaded).toBe('boolean');
        expect(typeof result.current.hasError).toBe('boolean');

        // Initially, asset should be undefined (not loaded yet)
        expect(result.current.asset).toBeUndefined();
        expect(result.current.isLoaded).toBe(false);
        expect(result.current.isLoading).toBe(true);
        expect(result.current.hasError).toBe(false);
    });

    it('should handle successful asset loading', async () => {
        const importFn = jest.fn(() => Promise.resolve({default: mockAsset}));

        const {result} = renderHook(() => useLazyAsset(importFn));

        // Initially should be undefined
        expect(result.current.asset).toBeUndefined();
        expect(result.current.isLoading).toBe(true);

        // Wait for asset to load
        await waitFor(() => {
            expect(result.current.isLoaded).toBe(true);
        });

        // Should have loaded the asset successfully
        expect(result.current.hasError).toBe(false);
        expect(result.current.asset).toBe(mockAsset);
        expect(result.current.isLoading).toBe(false);
    });

    it('should handle loading errors gracefully', async () => {
        const importFn = jest.fn(() => Promise.reject(new Error('Failed to load')));

        const {result} = renderHook(() => useLazyAsset(importFn));

        // Initially should be undefined
        expect(result.current.asset).toBeUndefined();

        // Wait for error to be processed
        await waitFor(() => {
            expect(result.current.hasError).toBe(true);
        });

        // Should remain undefined on error without fallback
        expect(result.current.asset).toBeUndefined();
        expect(result.current.hasError).toBe(true);
        expect(result.current.isLoaded).toBe(false);
        expect(result.current.isLoading).toBe(false);
    });

    it('should handle fallback assets on error', async () => {
        const importFn = jest.fn(() => Promise.reject(new Error('Failed to load')));

        const {result} = renderHook(() => useLazyAsset(importFn, mockFallbackAsset));

        // Initially should be undefined
        expect(result.current.asset).toBeUndefined();

        // Wait for fallback to be applied
        await waitFor(() => {
            expect(result.current.isLoaded).toBe(true);
        });

        // Should use fallback asset on error
        expect(result.current.asset).toBe(mockFallbackAsset);
        expect(result.current.hasError).toBe(true);
        expect(result.current.isLoaded).toBe(true);
        expect(result.current.isLoading).toBe(false);
    });

    it('should handle component unmounting safely', () => {
        const importFn = jest.fn(() => Promise.resolve({default: mockAsset}));

        const {result, unmount} = renderHook(() => useLazyAsset(importFn));

        // Initially should be undefined
        expect(result.current.asset).toBeUndefined();

        // Should not throw when unmounting
        expect(() => unmount()).not.toThrow();
    });

    it('should work with different import functions', async () => {
        const importFn1 = jest.fn(() => Promise.resolve({default: mockAsset}));
        const importFn2 = jest.fn(() => Promise.resolve({default: mockFallbackAsset}));

        const {result, rerender} = renderHook((props: {importFn: () => Promise<{default: IconAsset}>}) => useLazyAsset(props.importFn), {
            initialProps: {importFn: importFn1},
        });

        // Initially should be undefined
        expect(result.current.asset).toBeUndefined();

        // Wait for first asset to load
        await waitFor(() => {
            expect(result.current.isLoaded).toBe(true);
        });
        expect(result.current.asset).toBe(mockAsset);

        // Change import function
        rerender({importFn: importFn2});

        // Wait for new import function to be called and asset to load
        await waitFor(() => {
            expect(importFn2).toHaveBeenCalled();
        });

        expect(result.current.isLoaded).toBe(true);
    });

    it('ignores stale results when importFn changes mid-flight', async () => {
        let resolveFirst!: (v: {default: IconAsset}) => void;
        const firstPromise = new Promise<{default: IconAsset}>((resolve) => {
            resolveFirst = resolve;
        });
        const importFn1 = jest.fn(() => firstPromise);

        let resolveSecond!: (v: {default: IconAsset}) => void;
        const secondPromise = new Promise<{default: IconAsset}>((resolve) => {
            resolveSecond = resolve;
        });
        const importFn2 = jest.fn(() => secondPromise);

        const {result, rerender} = renderHook((props: {importFn: () => Promise<{default: IconAsset}>}) => useLazyAsset(props.importFn), {
            initialProps: {importFn: importFn1},
        });

        // Switch to the new import function before resolving the first
        rerender({importFn: importFn2});

        // Resolve the newer request first and ensure it wins
        resolveSecond({default: mockFallbackAsset});
        await waitFor(() => expect(result.current.asset).toBe(mockFallbackAsset));

        // Now resolve the earlier request; it should be ignored (no regression)
        resolveFirst({default: mockAsset});
        await waitFor(() => expect(result.current.asset).toBe(mockFallbackAsset));
    });
});

describe('useMemoizedLazyAsset', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should work with basic functionality', () => {
        const importFn = jest.fn(() => Promise.resolve({default: mockAsset}));

        const {result} = renderHook(() => useMemoizedLazyAsset(importFn));

        // Test that the hook returns the expected structure
        expect(result.current).toHaveProperty('asset');

        // Initially should return PlaceholderIcon while loading
        expect(result.current.asset).toBeDefined();
        expect(typeof result.current.asset).toBe('object');
    });

    it('should handle successful asset loading', async () => {
        const importFn = jest.fn(() => Promise.resolve({default: mockAsset}));

        const {result} = renderHook(() => useMemoizedLazyAsset(importFn));

        // Initially should return PlaceholderIcon while loading
        expect(result.current.asset).toBeDefined();
        expect(result.current.asset).not.toBe(mockAsset);

        // Wait for asset to load
        await waitFor(() => {
            expect(result.current.asset).toBe(mockAsset);
        });

        expect(result.current.asset).toBe(mockAsset);
    });

    it('should handle errors with fallback', async () => {
        const importFn = jest.fn(() => Promise.reject(new Error('Failed')));

        const {result} = renderHook(() => useMemoizedLazyAsset(importFn, mockFallbackAsset));

        // Initially should return PlaceholderIcon while loading
        expect(result.current.asset).toBeDefined();
        expect(result.current.asset).not.toBe(mockFallbackAsset);

        await waitFor(() => {
            expect(result.current.asset).toBe(mockFallbackAsset);
        });

        // Should use fallback on error
        expect(result.current.asset).toBe(mockFallbackAsset);
    });

    it('should handle errors without fallback', async () => {
        const importFn = jest.fn(() => Promise.reject(new Error('Failed')));

        const {result} = renderHook(() => useMemoizedLazyAsset(importFn));

        // Initially should return PlaceholderIcon while loading
        expect(result.current.asset).toBeDefined();

        // Wait a bit to ensure error handling completes
        await waitFor(() => {
            // Without fallback, asset should remain PlaceholderIcon on error
            expect(result.current.asset).toBeDefined();
        });
    });

    it('should keep the initial importFn stable across rerenders', async () => {
        const importFn1 = jest.fn(() => Promise.resolve({default: mockAsset}));
        const importFn2 = jest.fn(() => Promise.resolve({default: mockFallbackAsset}));

        const {result, rerender} = renderHook((props: {importFn: () => Promise<{default: IconAsset}>}) => useMemoizedLazyAsset(props.importFn), {
            initialProps: {importFn: importFn1},
        });

        // Initially should return PlaceholderIcon while loading
        expect(result.current.asset).toBeDefined();
        expect(result.current.asset).not.toBe(mockAsset);

        // Wait for first asset to load
        await waitFor(() => {
            expect(result.current.asset).toBe(mockAsset);
        });

        // Callers pass inline loaders; rebinding every render would loop setState, so
        // useMemoizedLazyAsset captures the first importFn only.
        rerender({importFn: importFn2});

        await waitFor(() => {
            expect(result.current.asset).toBe(mockAsset);
        });
        expect(importFn2).not.toHaveBeenCalled();
        expect(importFn1).toHaveBeenCalled();
    });

    it('returns PlaceholderIcon while loading', () => {
        // Our Jest mock for PlaceholderIcon exports the component directly (no default)

        const importFn: () => Promise<{default: IconAsset}> = () => new Promise(() => {});
        const {result} = renderHook(() => useMemoizedLazyAsset(importFn));
        expect(result.current.asset).toBe(PlaceholderIcon);
    });

    it('should load single icon synchronously when returned without Promise', () => {
        // Given: An import function that returns synchronously (simulates cached chunk)
        const importFn: () => {default: IconAsset} | Promise<{default: IconAsset}> = jest.fn(() => ({default: mockAsset}));

        // When: Using useMemoizedLazyAsset with synchronous return
        const {result} = renderHook(() => useMemoizedLazyAsset(importFn));

        // Then: Icon should be available immediately (synchronous)
        expect(result.current.asset).toBe(mockAsset);
        expect(importFn).toHaveBeenCalled();
    });

    it('wraps OXC-memoized host SVG elements as components instead of PlaceholderIcon', async () => {
        // Host elements have type === 'svg'; unwrapping .type cannot recover a component.
        const hostSvgElement = React.createElement('svg', {viewBox: '0 0 10 10'});
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- fixture: OXC can cache a host <svg> element as the loaded asset
        const hostSvgAsAsset = hostSvgElement as unknown as IconAsset;
        const importFn = jest.fn(() => Promise.resolve({default: hostSvgAsAsset}));

        const {result} = renderHook(() => useMemoizedLazyAsset(importFn));

        await waitFor(() => {
            expect(result.current.asset).not.toBe(hostSvgAsAsset);
            expect(typeof result.current.asset).toBe('function');
        });
    });
});

describe('useMemoizedLazyExpensifyIcons', () => {
    const mockLoadExpensifyIconsChunk = jest.mocked(loadExpensifyIconsChunk);

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should load multiple icons synchronously when chunk is cached', () => {
        // Given: A cached chunk that's already available synchronously
        const mockChunk = createMock<ExpensifyIconsChunk>({});
        mockChunk.getExpensifyIcon = jest.fn((name: ExpensifyIconName) => {
            if (name === 'AddReaction' || name === 'Apple') {
                return mockAsset;
            }
            return undefined;
        });
        mockChunk.AVAILABLE_EXPENSIFY_ICONS = ['AddReaction', 'Apple'];
        mockChunk.AddReaction = mockAsset;
        mockChunk.Apple = mockAsset;

        mockGetExpensifyIconsChunk.mockReturnValue(mockChunk);

        // When: The hook is rendered
        const {result} = renderHook(() => useMemoizedLazyExpensifyIcons(['AddReaction', 'Apple']));

        // Then: The synchronous chunk should be used to initialize state
        expect(mockGetExpensifyIconsChunk).toHaveBeenCalled();
        expect(mockChunk.getExpensifyIcon).toHaveBeenCalledWith('AddReaction');
        expect(mockChunk.getExpensifyIcon).toHaveBeenCalledWith('Apple');

        // And: Icons should be immediately available (from cached chunk)
        expect(result.current.AddReaction).toBe(mockAsset);
        expect(result.current.Apple).toBe(mockAsset);
        expect(Object.keys(result.current)).toEqual(['AddReaction', 'Apple']);

        // And: The async loader should NOT be called because chunk is already cached
        expect(mockLoadExpensifyIconsChunk).not.toHaveBeenCalled();
    });

    it('does not reload the chunk after a cold load when icon names are unchanged', async () => {
        // Given a cold chunk and callers that recreate their names array on every render.
        const mockChunk = createMock<ExpensifyIconsChunk>({});
        mockChunk.getExpensifyIcon = jest.fn(() => mockAsset);
        mockChunk.AVAILABLE_EXPENSIFY_ICONS = ['AddReaction'];
        mockGetExpensifyIconsChunk.mockReturnValue(null);
        // Keep unexpected reloads pending so a regression fails without an infinite update loop.
        mockLoadExpensifyIconsChunk.mockImplementation(() => new Promise<ExpensifyIconsChunk>(() => {})).mockResolvedValueOnce(mockChunk);

        // When loading updates the hook's state and the parent renders again with equal names.
        const {result, rerender} = renderHook(() => useMemoizedLazyExpensifyIcons(['AddReaction']));
        await waitFor(() => expect(result.current.AddReaction).toBe(mockAsset));
        rerender(undefined);

        // Then the loaded asset is kept without restarting the loading effect.
        expect(result.current.AddReaction).toBe(mockAsset);
        expect(mockLoadExpensifyIconsChunk).toHaveBeenCalledTimes(1);
    });
});

describe('useMemoizedLazyExpensifyIconsWithLoadingState', () => {
    const mockLoadChunk = jest.mocked(loadExpensifyIconsChunk);

    function buildChunk() {
        const chunk = createMock<ExpensifyIconsChunk>({});
        chunk.getExpensifyIcon = jest.fn(() => mockAsset);
        chunk.AVAILABLE_EXPENSIFY_ICONS = ['Apple'];
        return chunk;
    }

    beforeEach(() => {
        mockGetExpensifyIconsChunk.mockReset();
        mockLoadChunk.mockReset();
        mockGetExpensifyIconsChunk.mockReturnValue(null);
    });

    it('returns cached icons as ready on the first render', () => {
        // Given a chunk already loaded before the consumer mounts.
        mockGetExpensifyIconsChunk.mockReturnValue(buildChunk());

        // When the loading-aware hook mounts.
        const {result} = renderHook(() => useMemoizedLazyExpensifyIconsWithLoadingState(['Apple']));

        // Then opening a warm page does not require a loading frame.
        expect(result.current.isLoading).toBe(false);
        expect(result.current.icons.Apple).toBe(mockAsset);
        expect(mockLoadChunk).not.toHaveBeenCalled();
    });

    it('reports loading until the chunk resolves', async () => {
        // Given a cold chunk whose import has not finished.
        let resolveChunk!: (chunk: ExpensifyIconsChunk) => void;
        const pending = new Promise<ExpensifyIconsChunk>((resolve) => {
            resolveChunk = resolve;
        });
        mockLoadChunk.mockReturnValue(pending);
        const {result} = renderHook(() => useMemoizedLazyExpensifyIconsWithLoadingState(['Apple']));
        expect(result.current.isLoading).toBe(true);
        expect(result.current.icons.Apple).toBe(PlaceholderIcon);

        // When the loader caches and resolves the imported chunk.
        await act(async () => {
            const chunk = buildChunk();
            mockGetExpensifyIconsChunk.mockReturnValue(chunk);
            resolveChunk(chunk);
            await pending;
        });

        // Then content can render with actual icons instead of placeholders.
        expect(result.current.isLoading).toBe(false);
        expect(result.current.icons.Apple).toBe(mockAsset);
    });

    it('stops loading after a failed import', async () => {
        // Given a chunk import that fails.
        mockLoadChunk.mockRejectedValue(new Error('Chunk unavailable'));

        // When the hook handles the rejected import.
        const {result} = renderHook(() => useMemoizedLazyExpensifyIconsWithLoadingState(['Apple']));
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        // Then the existing fallback remains instead of an indefinite loading state.
        expect(result.current.icons.Apple).toBe(PlaceholderIcon);
    });

    it('makes concurrent consumers ready when their shared import resolves', async () => {
        // Given two consumers joining the same pending chunk import.
        let resolveChunk!: (chunk: ExpensifyIconsChunk) => void;
        const pending = new Promise<ExpensifyIconsChunk>((resolve) => {
            resolveChunk = resolve;
        });
        mockLoadChunk.mockReturnValue(pending);
        const first = renderHook(() => useMemoizedLazyExpensifyIconsWithLoadingState(['Apple']));
        const second = renderHook(() => useMemoizedLazyExpensifyIconsWithLoadingState(['Apple']));
        expect(first.result.current.isLoading).toBe(true);
        expect(second.result.current.isLoading).toBe(true);

        // When the shared loader populates its cache and resolves for both instances.
        await act(async () => {
            const chunk = buildChunk();
            mockGetExpensifyIconsChunk.mockReturnValue(chunk);
            resolveChunk(chunk);
            await pending;
        });

        // Then neither consumer remains behind a loading screen.
        expect(first.result.current.isLoading).toBe(false);
        expect(second.result.current.isLoading).toBe(false);
        expect(first.result.current.icons.Apple).toBe(mockAsset);
        expect(second.result.current.icons.Apple).toBe(mockAsset);
    });

    it.each(['resolve', 'reject'] as const)('ignores a chunk that settles after unmount: %s', async (outcome) => {
        // Given a consumer that unmounts before its import settles.
        let resolveChunk!: (chunk: ExpensifyIconsChunk) => void;
        let rejectChunk!: (reason: Error) => void;
        const pending = new Promise<ExpensifyIconsChunk>((resolve, reject) => {
            resolveChunk = resolve;
            rejectChunk = reject;
        });
        mockLoadChunk.mockReturnValue(pending);
        const {unmount} = renderHook(() => useMemoizedLazyExpensifyIconsWithLoadingState(['Apple']));
        const chunk = buildChunk();
        unmount();

        // When the old import finishes after its effect has been cleaned up.
        await act(async () => {
            if (outcome === 'resolve') {
                resolveChunk(chunk);
            } else {
                rejectChunk(new Error('Chunk unavailable'));
            }
            await pending.catch(() => undefined);
        });

        // Then the abandoned consumer does not extract or install icons.
        expect(chunk.getExpensifyIcon).not.toHaveBeenCalled();
    });
});

describe('useMemoizedLazyIllustrations', () => {
    const mockLoadIllustrationsChunk = jest.mocked(loadIllustrationsChunk);

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should load multiple illustrations synchronously when chunk is cached', () => {
        // Given: A cached chunk that's already available synchronously
        const mockChunk = createMock<IllustrationsChunk>({});
        mockChunk.getIllustration = jest.fn((name: IllustrationName) => {
            if (name === 'Building' || name === 'Tag') {
                return mockAsset;
            }
            return undefined;
        });
        mockChunk.AVAILABLE_ILLUSTRATIONS = ['Building', 'Tag'];
        mockChunk.Building = mockAsset;
        mockChunk.Tag = mockAsset;

        mockGetIllustrationsChunk.mockReturnValue(mockChunk);

        // When: The hook is rendered
        const {result} = renderHook(() => useMemoizedLazyIllustrations(['Building', 'Tag']));

        // Then: The synchronous chunk should be used to initialize state
        expect(mockGetIllustrationsChunk).toHaveBeenCalled();
        expect(mockChunk.getIllustration).toHaveBeenCalledWith('Building');
        expect(mockChunk.getIllustration).toHaveBeenCalledWith('Tag');

        // And: Illustrations should be immediately available (from cached chunk)
        expect(result.current.Building).toBe(mockAsset);
        expect(result.current.Tag).toBe(mockAsset);

        // And: The async loader should NOT be called because chunk is already cached
        expect(mockLoadIllustrationsChunk).not.toHaveBeenCalled();
    });

    it('does not reload the chunk after a cold load when illustration names are unchanged', async () => {
        // Given the same cold-loading path for illustrations, with freshly allocated names arrays.
        const mockChunk = createMock<IllustrationsChunk>({});
        mockChunk.getIllustration = jest.fn(() => mockAsset);
        mockChunk.AVAILABLE_ILLUSTRATIONS = ['Building'];
        mockGetIllustrationsChunk.mockReturnValue(null);
        mockLoadIllustrationsChunk.mockImplementation(() => new Promise<IllustrationsChunk>(() => {})).mockResolvedValueOnce(mockChunk);

        // When the chunk resolves and the hook renders again with the same requested illustration.
        const {result, rerender} = renderHook(() => useMemoizedLazyIllustrations(['Building']));
        await waitFor(() => expect(result.current.Building).toBe(mockAsset));
        rerender(undefined);

        // Then no second load is started by a new array containing the same name.
        expect(result.current.Building).toBe(mockAsset);
        expect(mockLoadIllustrationsChunk).toHaveBeenCalledTimes(1);
    });
});

describe.each([
    {
        hookName: 'useMemoizedLazyExpensifyIconsWithLoadingState',
        firstName: 'AddReaction',
        secondName: 'Apple',
        mockCachedChunk: (assetsByName: Record<string, IconAsset>) => {
            const mockChunk = createMock<ExpensifyIconsChunk>({});
            mockChunk.getExpensifyIcon = jest.fn((name: ExpensifyIconName) => assetsByName[name]);
            mockChunk.AVAILABLE_EXPENSIFY_ICONS = ['AddReaction', 'Apple'];
            mockGetExpensifyIconsChunk.mockReturnValue(mockChunk);
        },
        useIcons: (shouldRequestSecondName: boolean): Record<string, IconAsset> =>
            useMemoizedLazyExpensifyIconsWithLoadingState(shouldRequestSecondName ? ['AddReaction', 'Apple'] : ['AddReaction']).icons,
    },
    {
        hookName: 'useMemoizedLazyExpensifyIcons',
        firstName: 'AddReaction',
        secondName: 'Apple',
        mockCachedChunk: (assetsByName: Record<string, IconAsset>) => {
            const mockChunk = createMock<ExpensifyIconsChunk>({});
            mockChunk.getExpensifyIcon = jest.fn((name: ExpensifyIconName) => assetsByName[name]);
            mockChunk.AVAILABLE_EXPENSIFY_ICONS = ['AddReaction', 'Apple'];
            mockGetExpensifyIconsChunk.mockReturnValue(mockChunk);
        },
        useIcons: (shouldRequestSecondName: boolean): Record<string, IconAsset> => useMemoizedLazyExpensifyIcons(shouldRequestSecondName ? ['AddReaction', 'Apple'] : ['AddReaction']),
    },
    {
        hookName: 'useMemoizedLazyIllustrations',
        firstName: 'Building',
        secondName: 'Tag',
        mockCachedChunk: (assetsByName: Record<string, IconAsset>) => {
            const mockChunk = createMock<IllustrationsChunk>({});
            mockChunk.getIllustration = jest.fn((name: IllustrationName) => assetsByName[name]);
            mockChunk.AVAILABLE_ILLUSTRATIONS = ['Building', 'Tag'];
            mockGetIllustrationsChunk.mockReturnValue(mockChunk);
        },
        useIcons: (shouldRequestSecondName: boolean): Record<string, IconAsset> => useMemoizedLazyIllustrations(shouldRequestSecondName ? ['Building', 'Tag'] : ['Building']),
    },
])('$hookName returned object', ({firstName, secondName, mockCachedChunk, useIcons}) => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockCachedChunk({[firstName]: mockAsset, [secondName]: mockFallbackAsset});
    });

    it('keeps its identity when the parent re-renders with the same names', () => {
        // Given a consumer whose names array is a new array on every render
        const {result, rerender} = renderHook(({shouldRequestSecondName}) => useIcons(shouldRequestSecondName), {initialProps: {shouldRequestSecondName: false}});
        const firstIcons = result.current;

        // When the parent re-renders without changing the requested names
        rerender({shouldRequestSecondName: false});

        // Then the same object is returned, so consumers that depend on it don't recompute
        expect(result.current).toBe(firstIcons);
    });

    it('returns the newly requested icons when the names change', () => {
        // Given a consumer that first requests one name from an already cached chunk
        const {result, rerender} = renderHook(({shouldRequestSecondName}) => useIcons(shouldRequestSecondName), {initialProps: {shouldRequestSecondName: false}});
        const firstIcons = result.current;

        // When it starts requesting a second name
        rerender({shouldRequestSecondName: true});

        // Then a new object holds both icons instead of a placeholder for the added name
        expect(result.current).not.toBe(firstIcons);
        expect(result.current[firstName]).toBe(mockAsset);
        expect(result.current[secondName]).toBe(mockFallbackAsset);
    });
});
