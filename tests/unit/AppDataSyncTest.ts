import type * as AppDataSyncModule from '@userActions/Welcome/AppDataSync';

import ONYXKEYS from '@src/ONYXKEYS';

import type OnyxModule from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Each test loads fresh modules, because what matters here is the first value read after a cold start
async function coldStart(storedID?: string) {
    jest.resetModules();
    const Onyx = jest.requireActual<{default: typeof OnyxModule}>('react-native-onyx').default;
    Onyx.init({keys: ONYXKEYS});
    await Onyx.clear();
    if (storedID) {
        await Onyx.set(ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID, storedID);
    }
    const AppDataSync = jest.requireActual<typeof AppDataSyncModule>('@userActions/Welcome/AppDataSync');
    await waitForBatchedUpdates();
    return {Onyx, AppDataSync};
}

describe('AppDataSync', () => {
    it('ignores the OpenApp success the last session left on disk', async () => {
        // Given a reopened app whose last session had a successful OpenApp
        const {AppDataSync} = await coldStart('old');

        // When onboarding checks before this session sends anything
        const canDecide = AppDataSync.canDecideOnboarding();

        // Then it waits, because that data is from the last session
        expect(canDecide).toBe(false);
    });

    it.each([
        ['with an ID from the last session on disk', 'old'],
        ['with nothing on disk', undefined],
    ])('can decide once OpenApp succeeds %s', async (name, storedID) => {
        // Given a reopened app that is waiting for OpenApp
        const {Onyx, AppDataSync} = await coldStart(storedID);
        AppDataSync.requireOpenApp();

        // When OpenApp succeeds
        await Onyx.set(ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID, 'new');
        await waitForBatchedUpdates();

        // Then onboarding can be decided, including for the first session that ever stores an ID
        expect(AppDataSync.canDecideOnboarding()).toBe(true);
        expect(AppDataSync.isWaitingForRequiredOpenApp()).toBe(false);
    });

    it('keeps waiting when the stored ID is cleared, as on sign-out', async () => {
        // Given a reopened app that is waiting for OpenApp
        const {Onyx, AppDataSync} = await coldStart('old');
        AppDataSync.requireOpenApp();

        // When Onyx is cleared, which removes the stored ID
        await Onyx.clear();
        await waitForBatchedUpdates();

        // Then onboarding keeps waiting, because a cleared ID is not a successful OpenApp
        expect(AppDataSync.canDecideOnboarding()).toBe(false);
    });

    it('notifies subscribers once per change and stops after they unsubscribe', async () => {
        // Given a component that subscribes to the state
        const {AppDataSync} = await coldStart();
        const listener = jest.fn();
        const unsubscribe = AppDataSync.subscribeToAppData(listener);

        // When the state changes, and is then set to the same value again
        AppDataSync.trustCachedAppData();
        AppDataSync.trustCachedAppData();

        // Then it is notified once, and not at all after it unsubscribes
        expect(listener).toHaveBeenCalledTimes(1);
        unsubscribe();
        AppDataSync.resetAppDataSync();
        expect(listener).toHaveBeenCalledTimes(1);
    });
});
