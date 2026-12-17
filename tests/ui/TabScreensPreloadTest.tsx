import {act, render} from '@testing-library/react-native';

import TabScreensPreload from '@libs/Navigation/AppNavigator/Navigators/TabScreensPreload';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Scheduler', () => ({
    Scheduler: {
        scheduleWhenIdle: (callback: () => void) => {
            callback();
            return {cancel: () => {}};
        },
    },
}));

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

        // When the app finishes loading
        await setIsLoadingApp(false);

        // Then only the first chunk is requested, because loading them together holds up the Inbox chunk
        expect(first.preload).toHaveBeenCalledTimes(1);
        expect(second.preload).not.toHaveBeenCalled();

        // When it arrives
        await first.finish();

        // Then the next one starts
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
        expect(first.preload).toHaveBeenCalledTimes(1);

        // When the user signs out and the chunk arrives afterwards
        unmount();
        await first.finish();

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

        // When the app loads again before the chunk arrives
        await setIsLoadingApp(true);
        await setIsLoadingApp(false);
        await first.finish();

        // Then the second chunk is requested once, because the first run stopped and only the new one continues
        expect(second.preload).toHaveBeenCalledTimes(1);
    });
});
