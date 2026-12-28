/**
 * The staging-server preference describes the install, not the account, so it has to outlive the Onyx clear that
 * runs on sign-out. It is one line in a list that is easy to drop by accident, and there is one such list per way
 * of signing out.
 */
import {KEYS_TO_PRESERVE} from '@libs/actions/App';
import {KEYS_TO_PRESERVE_DELEGATE_ACCESS} from '@libs/actions/Delegate';
import {KEYS_TO_PRESERVE_SUPPORTAL} from '@libs/actions/Session';
import {KEYS_TO_PRESERVE_ON_SIGN_OUT} from '@libs/actions/SignInRedirect';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

Onyx.init({keys: ONYXKEYS});

describe('the lists that survive a sign-out', () => {
    it('reuses measured PDF canvas limits after normal sign-out', async () => {
        // Given this browser has already measured its canvas limits while viewing a PDF.
        await Onyx.multiSet({
            [ONYXKEYS.MAX_CANVAS_AREA]: 8192 * 8192,
            [ONYXKEYS.MAX_CANVAS_HEIGHT]: 16384,
            [ONYXKEYS.MAX_CANVAS_WIDTH]: 32768,
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: true,
        });
        await waitForBatchedUpdates();

        // When normal sign-out clears the account's storage.
        await Onyx.clear(KEYS_TO_PRESERVE_ON_SIGN_OUT);
        await waitForBatchedUpdates();

        // Then the viewer can reuse each limit while the account-specific value is cleared.
        await expect(getOnyxValue(ONYXKEYS.MAX_CANVAS_AREA)).resolves.toBe(8192 * 8192);
        await expect(getOnyxValue(ONYXKEYS.MAX_CANVAS_HEIGHT)).resolves.toBe(16384);
        await expect(getOnyxValue(ONYXKEYS.MAX_CANVAS_WIDTH)).resolves.toBe(32768);
        await expect(getOnyxValue(ONYXKEYS.IS_LOADING_REPORT_DATA)).resolves.toBeUndefined();
    });

    describe.each([
        ['KEYS_TO_PRESERVE', KEYS_TO_PRESERVE],
        ['KEYS_TO_PRESERVE_DELEGATE_ACCESS', KEYS_TO_PRESERVE_DELEGATE_ACCESS],
        ['KEYS_TO_PRESERVE_SUPPORTAL', KEYS_TO_PRESERVE_SUPPORTAL],
        ['KEYS_TO_PRESERVE_ON_SIGN_OUT', KEYS_TO_PRESERVE_ON_SIGN_OUT],
    ])('%s', (_name, list) => {
        it('lists the staging preference', () => {
            expect(list).toContain(ONYXKEYS.ACTIVE_SERVER);
        });

        // Membership is what a dropped line breaks, but only a real clear proves the list is passed somewhere
        // that honors it
        it('keeps the staging preference across a clear', async () => {
            await Onyx.multiSet({
                [ONYXKEYS.ACTIVE_SERVER]: CONST.SERVER.STAGING,
                // A control: an account-scoped key that must not survive
                [ONYXKEYS.IS_LOADING_REPORT_DATA]: true,
            });
            await waitForBatchedUpdates();

            await Onyx.clear(list);
            await waitForBatchedUpdates();

            await expect(getOnyxValue(ONYXKEYS.ACTIVE_SERVER)).resolves.toBe(CONST.SERVER.STAGING);
            await expect(getOnyxValue(ONYXKEYS.IS_LOADING_REPORT_DATA)).resolves.toBeUndefined();
        });
    });
});
