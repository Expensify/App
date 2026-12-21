/**
 * Loads the lazy tab chunks at idle priority once the app is loaded. Its own component, so the Onyx read re-renders only this.
 * Web only, because native renders TabNavigator.native.tsx, which has no lazy chunks to load.
 */
import useOnyx from '@hooks/useOnyx';

import {Scheduler} from '@libs/Scheduler';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

type TabScreensPreloadProps = {
    /** Must keep the same reference between renders, because a new one starts the preload again. */
    preloads: ReadonlyArray<() => Promise<void>>;
};

function TabScreensPreload({preloads}: TabScreensPreloadProps) {
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);

    useEffect(() => {
        if (isLoadingApp !== false) {
            return;
        }
        const abortController = new AbortController();

        // One at a time, because together they hold up the Inbox chunk on a slow connection and its first open shows the spinner.
        const preloadTabScreens = async () => {
            for (const preload of preloads) {
                if (abortController.signal.aborted) {
                    return;
                }
                // eslint-disable-next-line no-await-in-loop -- loading one chunk at a time is the point, see the comment above
                await preload();
            }
        };

        const task = Scheduler.scheduleWhenIdle(
            () => {
                preloadTabScreens();
            },
            {shouldUseFallbackTimer: false},
        );
        return () => {
            task.cancel();
            abortController.abort();
        };
    }, [isLoadingApp, preloads]);

    return null;
}

export default TabScreensPreload;
