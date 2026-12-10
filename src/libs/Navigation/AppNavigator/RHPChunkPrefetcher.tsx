import useOnyx from '@hooks/useOnyx';

import {Scheduler} from '@libs/Scheduler';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

import RHP_CHUNK_LOADERS from './ModalStackNavigators/rhpChunkPrefetch';

const MAX_PARALLEL_CHUNK_DOWNLOADS = 2;

// The first screen is still downloading its own lazy chunks when OpenApp finishes, so the prefetch waits for a quiet network.
const NETWORK_QUIET_MS = 1000;
const NETWORK_QUIET_MAX_WAIT_MS = 10000;

function waitForQuietNetwork(): Promise<void> {
    return new Promise((resolve) => {
        let quietTimer: ReturnType<typeof setTimeout> | undefined;
        const observer = typeof PerformanceObserver === 'undefined' ? undefined : new PerformanceObserver(() => armQuietTimer());
        const maxWaitTimer = setTimeout(() => finish(), NETWORK_QUIET_MAX_WAIT_MS);

        function finish() {
            observer?.disconnect();
            clearTimeout(quietTimer);
            clearTimeout(maxWaitTimer);
            resolve();
        }

        function armQuietTimer() {
            clearTimeout(quietTimer);
            quietTimer = setTimeout(finish, NETWORK_QUIET_MS);
        }

        observer?.observe({type: 'resource'});
        armQuietTimer();
    });
}

/**
 * Downloads the modal (RHP) screen chunks in the background once the first screen is up and the app is idle.
 * The chunks are split out of the AuthScreens chunk so that the first screen does not wait for screens
 * that are opened rarely, but they are still fetched right after startup, so they are ready (and cached for offline use)
 * before they are needed. Nothing is evaluated here, only downloaded.
 */
function RHPChunkPrefetcher() {
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);

    useEffect(() => {
        // OpenApp raises this flag on a fresh sign-in; a relaunch reads it as false from disk right away.
        if (isLoadingApp !== false) {
            return;
        }
        let isCancelled = false;
        let nextLoaderIndex = 0;

        const loadNext = (): Promise<void> => {
            const loader = RHP_CHUNK_LOADERS.at(nextLoaderIndex);
            nextLoaderIndex += 1;
            if (isCancelled || !loader) {
                return Promise.resolve();
            }
            // A failed download is retried by the screen itself when it is opened.
            return loader()
                .catch(() => {})
                .then(loadNext);
        };

        let task: ReturnType<typeof Scheduler.scheduleWhenIdle> | undefined;
        waitForQuietNetwork().then(() => {
            if (isCancelled) {
                return;
            }
            task = Scheduler.scheduleWhenIdle(() => {
                for (let i = 0; i < MAX_PARALLEL_CHUNK_DOWNLOADS; i++) {
                    loadNext();
                }
            });
        });
        return () => {
            isCancelled = true;
            task?.cancel();
        };
    }, [isLoadingApp]);

    return null;
}

export default RHPChunkPrefetcher;
