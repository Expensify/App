/**
 * Wraps a lazily loaded screen in Suspense and lets its chunk be loaded before the first render. React keeps a Suspense
 * fallback on screen for at least 300 ms once it shows, however fast the chunk arrives, so a screen that is already loaded
 * renders without one.
 */
import Log from '@libs/Log';

import React, {lazy, Suspense, useState} from 'react';

type ScreenLoader<P> = () => Promise<{default: React.ComponentType<P>}>;

function withSuspenseAndPreload<P extends Record<string, unknown>>(loadScreen: ScreenLoader<P>, fallback: React.ReactNode) {
    const LazyComponent = lazy(loadScreen);
    let LoadedComponent: React.ComponentType<P> | undefined;

    function ScreenWithSuspense(props: P) {
        // Picked once per mount, because swapping the component type when the chunk arrives would remount the screen.
        const [ScreenComponent] = useState(() => LoadedComponent ?? LazyComponent);
        return (
            <Suspense fallback={fallback}>
                <ScreenComponent {...props} />
            </Suspense>
        );
    }

    async function preload() {
        try {
            const screenModule = await loadScreen();
            LoadedComponent = screenModule.default;
        } catch (error) {
            // The tap still loads the chunk through the lazy component, so a failed preload only costs the head start.
            Log.hmmm('[withSuspenseAndPreload] Failed to preload a screen', {error});
        }
    }

    return {Screen: ScreenWithSuspense, preload};
}

export default withSuspenseAndPreload;
