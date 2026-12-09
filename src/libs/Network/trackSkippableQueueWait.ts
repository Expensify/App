import {getAllIncludingOngoing} from '@libs/actions/PersistedRequests';

import type {CanSkipWrite} from './SequentialQueue';

import {isReadGateClosed, waitForSkippableWrites, whenQueueChanges} from './SequentialQueue';

type SkippableQueueWait = {
    /** Every command that was on the write queue while the READ waited, sorted, without repeats and joined with commas. */
    queuedCommands: string;

    /** How much of the wait a READ skipping the writes accepted by canSkipWrite would not have spent. */
    skippableMs: number;
};

/** Measures, without changing the wait, how long a READ waiting for the write queue would have saved by skipping some writes. */
function trackSkippableQueueWait(canSkipWrite: CanSkipWrite): {finish: () => SkippableQueueWait} {
    if (!isReadGateClosed()) {
        return {finish: () => ({queuedCommands: '', skippableMs: 0})};
    }

    const commands = new Set<string>();
    let isFinished = false;
    let skippableSince: number | undefined;
    let resolveFinished: () => void = () => {};
    const finished = new Promise<void>((resolve) => {
        resolveFinished = resolve;
    });

    const addQueuedCommands = () => {
        for (const request of getAllIncludingOngoing()) {
            commands.add(request.command);
        }
    };

    addQueuedCommands();

    // Each write is still on the queue right after the one before it settles, so checking then sees every write, including ones queued during the wait.
    const collectCommands = async () => {
        while (!isFinished) {
            // eslint-disable-next-line no-await-in-loop
            await Promise.race([whenQueueChanges(), finished]);
            if (!isFinished) {
                addQueuedCommands();
            }
        }
    };
    collectCommands();

    waitForSkippableWrites(canSkipWrite).then(() => {
        skippableSince ??= performance.now();
    });

    return {
        finish: () => {
            isFinished = true;
            resolveFinished();
            const finishedAt = performance.now();
            return {
                queuedCommands: [...commands].sort().join(','),
                skippableMs: skippableSince === undefined ? 0 : Math.round(finishedAt - skippableSince),
            };
        },
    };
}

export default trackSkippableQueueWait;
