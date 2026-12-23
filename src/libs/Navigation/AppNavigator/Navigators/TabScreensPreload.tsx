/**
 * Loads the lazy tab chunks at idle priority once the app is loaded. Its own component, so the Onyx read re-renders only this.
 * Web only, because native renders TabNavigator.native.tsx, which has no lazy chunks to load.
 */
import useOnyx from '@hooks/useOnyx';

import Log from '@libs/Log';
import {Scheduler} from '@libs/Scheduler';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useRef} from 'react';

type TabScreensPreloadProps = {
    /** Loaders for the tab chunks, in the order they should load */
    preloads: ReadonlyArray<() => Promise<void>>;
};

type IdleTask = ReturnType<typeof Scheduler.scheduleWhenIdle>;

function TabScreensPreload({preloads}: TabScreensPreloadProps) {
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);

    // Read once at mount, so a caller passing a new array on each render doesn't start the preload again.
    const preloadsRef = useRef(preloads);

    useEffect(() => {
        if (isLoadingApp !== false) {
            return;
        }
        let isCancelled = false;
        let idleTask: IdleTask | undefined;

        // One at a time, because together they hold up the Inbox chunk on a slow connection and its first open shows the spinner.
        // Each one waits for idle again, so a chunk doesn't start while the user is using the app.
        const preloadFrom = (index: number) => {
            const preload = preloadsRef.current.at(index);
            if (!preload) {
                return;
            }
            idleTask = Scheduler.scheduleWhenIdle(
                () => {
                    preload()
                        .catch((error: unknown) => {
                            // A tap still loads the chunk on its own, so a failed preload only costs the head start.
                            Log.hmmm('[TabScreensPreload] Failed to preload a tab screen', {error});
                        })
                        .finally(() => {
                            if (isCancelled) {
                                return;
                            }
                            preloadFrom(index + 1);
                        });
                },
                {shouldUseFallbackTimer: false},
            );
        };

        preloadFrom(0);

        return () => {
            isCancelled = true;
            idleTask?.cancel();
        };
    }, [isLoadingApp]);

    return null;
}

export default TabScreensPreload;
