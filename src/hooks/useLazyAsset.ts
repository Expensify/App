import {getExpensifyIconsChunk, loadExpensifyIconsChunk} from '@components/Icon/ExpensifyIconLoader';
import type {ExpensifyIconName} from '@components/Icon/ExpensifyIconLoader';
import {getIllustrationsChunk, loadIllustrationsChunk} from '@components/Icon/IllustrationLoader';
import type {IllustrationName} from '@components/Icon/IllustrationLoader';
import PlaceholderIcon from '@components/Icon/PlaceholderIcon';

import type IconAsset from '@src/types/utils/IconAsset';

import type {ReactElement} from 'react';
import type {SvgProps} from 'react-native-svg';

import {cloneElement, isValidElement, useEffect, useRef, useState} from 'react';

/**
 * OXC can cache SVG assets as pre-rendered elements (including host `<svg>` nodes).
 * ImageSVG expects a component, so wrap those elements. Replacing them with PlaceholderIcon
 * blanks illustrations; unwrapping `.type` fails when type is the string `'svg'`.
 */

const wrappedElementIconCache = new WeakMap<ReactElement, IconAsset>();

function wrapElementAsIcon(element: ReactElement): IconAsset {
    const cached = wrappedElementIconCache.get(element);
    if (cached) {
        return cached;
    }

    const WrappedIcon = (props: SvgProps) => cloneElement(element, props);
    wrappedElementIconCache.set(element, WrappedIcon);
    return WrappedIcon;
}

function resolveIconComponent(asset: IconAsset | undefined, fallback: IconAsset = PlaceholderIcon): IconAsset {
    if (asset == null) {
        return fallback;
    }

    if (isValidElement(asset)) {
        return wrapElementAsIcon(asset);
    }

    return asset;
}

function getCachedIllustration(name: string): IconAsset | undefined {
    const chunk = getIllustrationsChunk();
    const illustrationName = chunk?.AVAILABLE_ILLUSTRATIONS.find((availableName) => availableName === name);
    return illustrationName ? chunk?.getIllustration(illustrationName) : undefined;
}

function getCachedExpensifyIcon(name: string): IconAsset | undefined {
    const chunk = getExpensifyIconsChunk();
    const iconName = chunk?.AVAILABLE_EXPENSIFY_ICONS.find((availableName) => availableName === name);
    return iconName ? chunk?.getExpensifyIcon(iconName) : undefined;
}

/**
 * Looks up each requested name in a loaded chunk. One pass over the chunk's names gives each requested name its typed key,
 * without a scan per name. A name the chunk does not have gets the placeholder.
 */
function getRequestedAssets<TName extends string>(requestedNames: string[], availableNames: TName[], getAsset: (name: TName) => IconAsset | undefined): Record<string, IconAsset> {
    const loaded: Record<string, IconAsset> = {};
    for (const name of requestedNames) {
        loaded[name] = PlaceholderIcon;
    }
    const requestedNameSet = new Set(requestedNames);
    for (const name of availableNames) {
        if (requestedNameSet.has(name)) {
            loaded[name] = getAsset(name) ?? PlaceholderIcon;
        }
    }
    return loaded;
}

type LazyAssetResult<T> = {
    asset: T | undefined;
    isLoaded?: boolean;
    isLoading?: boolean;
    hasError?: boolean;
};

/**
 * Hook for lazy loading any type of asset
 */
function useLazyAsset<T>(importFn: () => {default: T} | Promise<{default: T}>, fallback?: T): LazyAssetResult<T> {
    const versionRef = useRef(0);

    const [asset, setAsset] = useState<T | undefined>(undefined);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        let isMounted = true;
        const currentVersion = ++versionRef.current;

        // Call importFn inside the effect to avoid calling it on every render
        const importFnResult = importFn();
        const isResultPromise = importFnResult instanceof Promise;

        // Handle synchronous imports
        if (!isResultPromise) {
            setAsset(importFnResult.default);
            setIsLoaded(true);
            setIsLoading(false);
            return;
        }

        importFnResult
            .then((module) => {
                // Check if this is still the latest request and component is mounted
                if (!isMounted || currentVersion !== versionRef.current) {
                    return;
                }
                setAsset(module.default);
                setIsLoaded(true);
                setIsLoading(false);
            })
            .catch(() => {
                // Check if this is still the latest request and component is mounted
                if (!isMounted || currentVersion !== versionRef.current) {
                    return;
                }
                setHasError(true);
                setIsLoading(false);

                // Use fallback if available
                if (fallback) {
                    setAsset(fallback);
                    setIsLoaded(true);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [importFn, fallback]);

    return {
        asset: isLoaded ? asset : undefined,
        isLoaded,
        isLoading,
        hasError,
    } as const;
}

/**
 * Hook that automatically memoizes the import function
 * This prevents the need for callers to manually use useCallback
 * Returns guaranteed non-null assets for existing components compatibility
 * Supports both synchronous and async return values for optimal performance
 *
 * Captures the first `importFn` only (via useState initializer). If the loader closes over a value
 * that can change across renders (e.g. a dynamic illustration name), remount the consumer with a
 * `key` tied to that value so a new importFn is captured.
 */
function useMemoizedLazyAsset(importFn: () => {default: IconAsset} | Promise<{default: IconAsset}>, fallback?: IconAsset): {asset: IconAsset; isLoading: boolean} {
    // Capture the first importFn only. Callers pass inline loaders that close over constant asset
    // names; re-binding every render would invalidate useLazyAsset's effect and loop on setState.
    // useState's initializer runs once, which avoids writing a ref during render (OXC bailout).
    const [stableImportFn] = useState(() => importFn);
    const {asset, isLoaded, isLoading} = useLazyAsset(stableImportFn, fallback);

    return {
        asset: isLoaded ? resolveIconComponent(asset, fallback ?? PlaceholderIcon) : PlaceholderIcon,
        isLoading: !!isLoading,
    };
}

/**
 * Non-generic implementation so OXC's React Compiler can memoize the hook.
 * OXC bails on `const TName` / `TName[number]` type params inside hooks ("Unsupported declaration type for hoisting").
 */
function useMemoizedLazyIllustrationsImpl(names: readonly IllustrationName[]): Record<string, IconAsset> {
    const cachedChunk = getIllustrationsChunk();
    const namesKey = names.join(',');

    // Try to get cached chunk synchronously to avoid Promise microtask delay
    const [assets, setAssets] = useState<Record<string, IconAsset>>(() => {
        if (cachedChunk) {
            const loaded: Record<string, IconAsset> = {};
            for (const name of names) {
                loaded[name] = cachedChunk.getIllustration(name) ?? PlaceholderIcon;
            }
            return loaded;
        }
        return {};
    });

    useEffect(() => {
        // If already loaded synchronously, skip async load
        if (cachedChunk) {
            return;
        }

        const requestedNames = namesKey.split(',');
        let isMounted = true;

        loadIllustrationsChunk()
            .then((chunk) => {
                if (!isMounted) {
                    return;
                }

                setAssets(getRequestedAssets(requestedNames, chunk.AVAILABLE_ILLUSTRATIONS, chunk.getIllustration));
            })
            .catch(() => {
                if (!isMounted) {
                    return;
                }

                const fallback: Record<string, IconAsset> = {};
                for (const name of requestedNames) {
                    fallback[name] = PlaceholderIcon;
                }
                setAssets(fallback);
            });

        return () => {
            isMounted = false;
        };
    }, [namesKey, cachedChunk]);

    // Do not wrap this mapping in useMemo — OXC can fuse it into pre-rendered elements (#96158).
    // Split after the hook calls so React Compiler caches the returned object.
    const icons: Record<string, IconAsset> = {};
    for (const name of namesKey.split(',')) {
        // Names added after state was filled are read from the loaded chunk.
        icons[name] = resolveIconComponent(assets[name] ?? getCachedIllustration(name));
    }
    return icons;
}

/**
 * Hook for loading multiple illustrations at once
 * Loads the illustrations chunk once and returns an object keyed by illustration names
 * Uses synchronous access when chunk is cached to avoid flash
 * @param names - Array of illustration names
 * @returns Object with illustration names as keys and IconAsset as values
 */
function useMemoizedLazyIllustrations<const TName extends readonly IllustrationName[]>(names: TName): Record<TName[number], IconAsset> {
    return useMemoizedLazyIllustrationsImpl(names) as Record<TName[number], IconAsset>;
}

type LazyExpensifyIconsResult<TName extends string = string> = {
    icons: Record<TName, IconAsset>;
    isLoading: boolean;
};

/**
 * Non-generic implementation so OXC's React Compiler can memoize the hook.
 * OXC bails on `const TName` / `TName[number]` type params inside hooks ("Unsupported declaration type for hoisting").
 */
function useMemoizedLazyExpensifyIconsImpl(names: readonly ExpensifyIconName[]): LazyExpensifyIconsResult {
    const cachedChunk = getExpensifyIconsChunk();
    const namesKey = names.join(',');
    const [isLoading, setIsLoading] = useState(!cachedChunk);

    // Try to get cached chunk synchronously to avoid Promise microtask delay
    const [assets, setAssets] = useState<Record<string, IconAsset>>(() => {
        if (cachedChunk) {
            const loaded: Record<string, IconAsset> = {};
            for (const name of names) {
                loaded[name] = cachedChunk.getExpensifyIcon(name) ?? PlaceholderIcon;
            }
            return loaded;
        }
        return {};
    });

    useEffect(() => {
        if (cachedChunk) {
            return;
        }

        const requestedNames = namesKey.split(',');
        let isMounted = true;

        loadExpensifyIconsChunk()
            .then((chunk) => {
                if (!isMounted) {
                    return;
                }

                setAssets(getRequestedAssets(requestedNames, chunk.AVAILABLE_EXPENSIFY_ICONS, chunk.getExpensifyIcon));
                setIsLoading(false);
            })
            .catch(() => {
                if (!isMounted) {
                    return;
                }

                const fallback: Record<string, IconAsset> = {};
                for (const name of requestedNames) {
                    fallback[name] = PlaceholderIcon;
                }
                setAssets(fallback);
                setIsLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [namesKey, cachedChunk]);

    // Do not wrap this mapping in useMemo — OXC can fuse it into pre-rendered elements (#96158).
    // Split after the hook calls so React Compiler caches the returned object.
    const icons: Record<string, IconAsset> = {};
    for (const name of namesKey.split(',')) {
        // Names added after state was filled are read from the loaded chunk.
        icons[name] = resolveIconComponent(assets[name] ?? getCachedExpensifyIcon(name));
    }
    return {icons, isLoading: !cachedChunk && isLoading};
}

/**
 * Hook for loading multiple Expensify icons at once
 * Loads the Expensify icons chunk once and returns an object keyed by icon names
 * Uses synchronous access when chunk is cached to avoid flash
 * @param names - Array of Expensify icon names
 * @returns Object with icon names as keys and IconAsset as values
 */
function useMemoizedLazyExpensifyIcons<const TName extends readonly ExpensifyIconName[]>(names: TName): Record<TName[number], IconAsset> {
    return useMemoizedLazyExpensifyIconsImpl(names).icons as Record<TName[number], IconAsset>;
}

/** Loads Expensify icons and reports whether the initial chunk load is pending. */
function useMemoizedLazyExpensifyIconsWithLoadingState<const TName extends readonly ExpensifyIconName[]>(names: TName): LazyExpensifyIconsResult<TName[number]> {
    return useMemoizedLazyExpensifyIconsImpl(names);
}

export {useMemoizedLazyAsset, useMemoizedLazyIllustrations, useMemoizedLazyExpensifyIcons, useMemoizedLazyExpensifyIconsWithLoadingState};
export default useLazyAsset;
