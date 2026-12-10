import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';

import lazyRetry from '@src/utils/lazyRetry';

import React, {lazy, Suspense} from 'react';

// Screens declare their own navigation props, so the module type must accept any props, like the loaders of the other lazy screens do.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ScreenComponentModule = {default: React.ComponentType<any>};

// What an import() of a page is typed as. A few pages are typed as returning `void | Element`, which `require<ReactComponentModule>` used to hide behind `any`.
type ScreenModule = {default: unknown};

// Bundler runtime globals. They are not defined outside of the web bundle (Jest, native), where every screen is already in the bundle.
declare const __webpack_require__: ((moduleId: string | number) => ScreenComponentModule) | undefined;
declare const __webpack_modules__: Record<string | number, unknown> | undefined;

/**
 * Returns the screen synchronously when the chunk it lives in has already been downloaded (see RHPChunkPrefetcher).
 * A lazy component always suspends on its first render, and React then holds the resolved content back until
 * a fallback has been on screen for 300ms, which would make the first open of a prefetched screen slower than a plain require.
 */
function requireIfDownloaded(getModuleId: (() => string | number) | undefined): React.ComponentType | undefined {
    if (!getModuleId || typeof __webpack_require__ === 'undefined' || typeof __webpack_modules__ === 'undefined') {
        return undefined;
    }
    try {
        const moduleId = getModuleId();
        if (!(moduleId in __webpack_modules__)) {
            return undefined;
        }
        return __webpack_require__(moduleId).default;
    } catch {
        // A dependency of the screen is in a chunk that has not arrived yet, so the lazy path below waits for it.
        return undefined;
    }
}

/**
 * Wraps a dynamic `import()` of a modal screen into a getComponent-compatible loader.
 * The screen lives in its own chunk, so it is not part of the chunk the app needs to show its first screen.
 * The component is decided on the first getComponent call and stays the same afterwards, so the screen is never remounted.
 * The Suspense boundary is per screen, so a screen whose chunk is still in flight does not suspend the whole modal stack.
 */
function lazyScreen(load: () => Promise<ScreenModule>, retryKey: string, getModuleId?: () => string | number): () => React.ComponentType {
    // lazyRetry gives a failed chunk download the same recovery ladder as the other lazy screens, instead of caching the rejection forever.
    const LazyComponent = lazy(() => lazyRetry(() => load() as Promise<ScreenComponentModule>, retryKey));

    function LazyModalScreen(props: Record<string, unknown>) {
        return (
            <Suspense fallback={<FullScreenLoadingIndicator />}>
                {/* eslint-disable-next-line react/jsx-props-no-spreading */}
                <LazyComponent {...props} />
            </Suspense>
        );
    }

    let decidedComponent: React.ComponentType | undefined;
    return () => {
        decidedComponent ??= requireIfDownloaded(getModuleId) ?? LazyModalScreen;
        return decidedComponent;
    };
}

export default lazyScreen;
