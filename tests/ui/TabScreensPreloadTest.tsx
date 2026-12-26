import {act, render} from '@testing-library/react-native';

import TabScreensPreload from '@libs/Navigation/AppNavigator/Navigators/TabScreensPreload';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockIdleTasks = new Set<() => void>();

jest.mock('@libs/Scheduler', () => ({
    Scheduler: {
        scheduleWhenIdle: (callback: () => void) => {
            mockIdleTasks.add(callback);
            return {cancel: () => mockIdleTasks.delete(callback)};
        },
    },
}));

async function runIdleTasks() {
    await act(async () => {
        const callbacks = [...mockIdleTasks];
        mockIdleTasks.clear();
        for (const callback of callbacks) {
            callback();
        }
    });
}

function createPendingPreload() {
    const finishes: Array<() => void> = [];
    const preload = jest.fn(
        () =>
            new Promise<void>((resolve) => {
                finishes.push(resolve);
            }),
    );
    const finish = async () => {
        await act(async () => {
            for (const resolve of finishes) {
                resolve();
            }
        });
    };
    return {preload, finish};
}

async function setIsLoadingApp(isLoadingApp: boolean) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, isLoadingApp);
    });
    await waitForBatchedUpdatesWithAct();
}

describe('TabScreensPreload', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        mockIdleTasks.clear();
    });

    it('loads nothing while the app has not reported that it loaded', async () => {
        // Given an app whose loading flag was never set
        const first = createPendingPreload();
        render(<TabScreensPreload preloads={[first.preload]} />);
        await waitForBatchedUpdatesWithAct();

        // When the browser goes idle
        await runIdleTasks();

        // Then nothing is requested, because a missing flag means startup has not finished yet
        expect(first.preload).not.toHaveBeenCalled();
    });

    it('loads one chunk at a time once the app has loaded', async () => {
        // Given an app that is still loading
        await setIsLoadingApp(true);
        const first = createPendingPreload();
        const second = createPendingPreload();
        const preloads = [first.preload, second.preload];
        render(<TabScreensPreload preloads={preloads} />);
        await waitForBatchedUpdatesWithAct();

        // Then nothing is requested, because the chunks would compete with the startup requests
        expect(first.preload).not.toHaveBeenCalled();

        // When the app finishes loading and the browser goes idle
        await setIsLoadingApp(false);
        await runIdleTasks();

        // Then only the first chunk is requested, because loading them together holds up the Inbox chunk
        expect(first.preload).toHaveBeenCalledTimes(1);
        expect(second.preload).not.toHaveBeenCalled();

        // When it arrives
        await first.finish();

        // Then the next one waits for idle again, because the user may be using the app by now
        expect(second.preload).not.toHaveBeenCalled();

        // When the browser goes idle again
        await runIdleTasks();

        // Then the next one starts
        expect(second.preload).toHaveBeenCalledTimes(1);
    });

    it('moves on to the next chunk when one fails to load', async () => {
        // Given two chunks where the first one fails
        await setIsLoadingApp(false);
        const failing = jest.fn(() => Promise.reject(new Error('chunk failed')));
        const second = createPendingPreload();
        render(<TabScreensPreload preloads={[failing, second.preload]} />);
        await waitForBatchedUpdatesWithAct();

        // When the first one fails and the browser goes idle again
        await runIdleTasks();
        await runIdleTasks();

        // Then the next one still loads, because one bad chunk shouldn't cost the other tabs their head start
        expect(failing).toHaveBeenCalledTimes(1);
        expect(second.preload).toHaveBeenCalledTimes(1);
    });

    it('stops after the current chunk when it unmounts', async () => {
        // Given a preload with its first chunk still loading
        await setIsLoadingApp(false);
        const first = createPendingPreload();
        const second = createPendingPreload();
        const preloads = [first.preload, second.preload];
        const {unmount} = render(<TabScreensPreload preloads={preloads} />);
        await waitForBatchedUpdatesWithAct();
        await runIdleTasks();
        expect(first.preload).toHaveBeenCalledTimes(1);

        // When the user signs out and the chunk arrives afterwards
        unmount();
        await first.finish();
        await runIdleTasks();

        // Then no other chunk is requested, because the tabs are gone
        expect(second.preload).not.toHaveBeenCalled();
    });

    it('leaves the remaining chunks to the new run when the app loads again', async () => {
        // Given a preload with its first chunk still loading
        await setIsLoadingApp(false);
        const first = createPendingPreload();
        const second = createPendingPreload();
        const preloads = [first.preload, second.preload];
        render(<TabScreensPreload preloads={preloads} />);
        await waitForBatchedUpdatesWithAct();
        await runIdleTasks();

        // When the app loads again before the chunk arrives
        await setIsLoadingApp(true);
        await setIsLoadingApp(false);
        await runIdleTasks();
        await first.finish();
        await runIdleTasks();

        // Then the second chunk is requested once, because the first run stopped and only the new one continues
        expect(second.preload).toHaveBeenCalledTimes(1);
    });
});
