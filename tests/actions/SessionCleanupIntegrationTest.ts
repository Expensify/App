import {registerSessionCleanupCallback} from '@libs/SessionCleanup';

import {getAll, save} from '@userActions/PersistedRequests';

import CONST from '@src/CONST';
import {cleanupSession} from '@src/libs/actions/Session';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

Onyx.init({
    keys: ONYXKEYS,
});

// Kept in its own file: cleanupSession has global side effects (clearCache, Pusher.disconnect, ...)
// that break other tests when it runs inside a shared suite like SessionTest.
describe('Session cleanup integration', () => {
    it('cleanupSession runs registered session cleanup callbacks', () => {
        const callback = jest.fn();
        registerSessionCleanupCallback(callback);

        cleanupSession();

        expect(callback).toHaveBeenCalledTimes(1);
    });

    it('cleanupSession keeps queued writes', async () => {
        // Given a queued write
        await save({command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}, requestIndex: 1});

        // When the signed-in screens unmount without a sign-out, as they do when the Update Required screen replaces them
        cleanupSession();
        await waitForBatchedUpdates();

        // Then the write is still queued, because the same user sends it once the app is updated
        expect(getAll().map(({command}) => command)).toEqual(['AddComment']);
    });
});
