import {clearTwoFactorAuthData, getEnteredSecurityCode, isEnteredSecurityCodeRejected, rejectEnteredSecurityCode, setEnteredSecurityCode} from '@libs/actions/TwoFactorAuthActions';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const RECOVERY_CODES = '111111111, 222222222';
const SECRET_KEY = 'ABCDEFGHIJKLMNOP';

describe('TwoFactorAuthActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('keeps the pending secret and recovery codes when setup is unfinished', async () => {
        // Given an in-progress setup whose authenticator entry is already scanned
        await Onyx.merge(ONYXKEYS.ACCOUNT, {
            requiresTwoFactorAuth: false,
            recoveryCodes: RECOVERY_CODES,
            twoFactorAuthSecretKey: SECRET_KEY,
            codesAreCopied: true,
            twoFactorAuthSetupInProgress: true,
        });
        await waitForBatchedUpdates();

        // When the user leaves the flow before 2FA is enabled
        clearTwoFactorAuthData(false, true);
        await waitForBatchedUpdates();

        // Then the secret and codes stay so reopening setup does not mint a new secret
        const account = await getOnyxValue(ONYXKEYS.ACCOUNT);
        expect(account?.recoveryCodes).toBe(RECOVERY_CODES);
        expect(account?.twoFactorAuthSecretKey).toBe(SECRET_KEY);
        expect(account?.codesAreCopied).toBe(false);
        expect(account?.twoFactorAuthSetupInProgress ?? null).toBeNull();
    });

    it('clears the secret and recovery codes once 2FA is enabled', async () => {
        // Given a finished setup
        await Onyx.merge(ONYXKEYS.ACCOUNT, {
            requiresTwoFactorAuth: true,
            recoveryCodes: RECOVERY_CODES,
            twoFactorAuthSecretKey: SECRET_KEY,
            codesAreCopied: true,
            twoFactorAuthSetupInProgress: true,
        });
        await waitForBatchedUpdates();

        // When the flow is dismissed after 2FA is enabled
        clearTwoFactorAuthData(true, true);
        await waitForBatchedUpdates();

        // Then the setup data is cleared
        const account = await getOnyxValue(ONYXKEYS.ACCOUNT);
        expect(account?.recoveryCodes ?? null).toBeNull();
        expect(account?.twoFactorAuthSecretKey ?? null).toBeNull();
        expect(account?.codesAreCopied).toBe(false);
        expect(account?.twoFactorAuthSetupInProgress ?? null).toBeNull();
    });

    it('returns the entered security code only to the account that entered it', () => {
        // Given account 1 entered its emailed security code on the first setup step
        setEnteredSecurityCode(1, '123456');

        // When account 1 reaches the verify step, then it gets its code back to send with the authenticator code
        expect(getEnteredSecurityCode(1)).toBe('123456');

        // When account 1 signs out mid-setup and account 2 signs in on the same tab, which on web keeps memory because the page
        // doesn't reload, then account 2 doesn't get the code, so it is emailed its own instead of sending account 1's
        expect(getEnteredSecurityCode(2)).toBeUndefined();
    });

    it('marks a rejected security code only for the account that entered it', () => {
        // Given account 1 entered its emailed security code
        setEnteredSecurityCode(1, '123456');

        // When the server rejects that code on the verify step
        rejectEnteredSecurityCode();

        // Then the code is no longer sent, and the security code step can tell account 1, and only account 1, why it asks again
        expect(getEnteredSecurityCode(1)).toBeUndefined();
        expect(isEnteredSecurityCodeRejected(1)).toBe(true);
        expect(isEnteredSecurityCodeRejected(2)).toBe(false);

        // When account 1 enters a new code
        setEnteredSecurityCode(1, '654321');

        // Then the new code is sent and the rejection no longer shows
        expect(getEnteredSecurityCode(1)).toBe('654321');
        expect(isEnteredSecurityCodeRejected(1)).toBe(false);
    });
});
