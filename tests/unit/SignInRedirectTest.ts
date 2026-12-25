import redirectToSignIn from '@libs/actions/SignInRedirect';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let signInCount = 0;

async function signInWithNewToken() {
    signInCount += 1;
    await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, email: 'user@example.com', authToken: `token${signInCount}`});
    await waitForBatchedUpdates();
}

function holdNextClear() {
    let finishClear = () => {};
    const clear = Onyx.clear;
    jest.spyOn(Onyx, 'clear').mockImplementationOnce(
        (keysToPreserve) =>
            new Promise<void>((resolve) => {
                finishClear = () => {
                    clear(keysToPreserve).then(resolve);
                };
            }),
    );
    return () => finishClear();
}

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

beforeEach(async () => {
    jest.restoreAllMocks();
    await signInWithNewToken();
});

describe('redirectToSignIn', () => {
    it('should run one clear for sign-outs requested while another one runs', async () => {
        // Given a sign-out whose clear is still running
        const clearSpy = jest.spyOn(Onyx, 'clear');
        const firstSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.NO_CREDENTIALS, 'No credentials available');

        // When more sign-outs are requested before it finishes, as happens when several requests get a 407 at once
        const laterSignOuts = [redirectToSignIn(CONST.SIGN_OUT_REASON.NO_CREDENTIALS), redirectToSignIn(CONST.SIGN_OUT_REASON.USER_SIGN_OUT)];
        await Promise.all([firstSignOut, ...laterSignOuts]);
        await waitForBatchedUpdates();

        // Then they wait for the running clear instead of starting overlapping ones that could wipe the next sign-in
        expect(clearSpy).toHaveBeenCalledTimes(1);
        expect((await getOnyxValue(ONYXKEYS.SESSION))?.authToken).toBeUndefined();
    });

    it('should show the error message of a sign-out that waited for the running clear', async () => {
        // Given a sign-out without an error message whose clear is still running
        const firstSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);

        // When a sign-out with an error message is requested before it finishes
        const laterSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.REAUTH_FAILED, 'Your session expired');
        await Promise.all([firstSignOut, laterSignOut]);
        await waitForBatchedUpdates();

        // Then the sign-in page still shows why the user was signed out
        const session = await getOnyxValue(ONYXKEYS.SESSION);
        expect(Object.values(session?.errors ?? {})).toEqual(['Your session expired']);
    });

    it('should show one error message when sign-outs with different messages share a clear', async () => {
        // Given a sign-out with an error message whose clear is still running
        const firstSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.NO_CREDENTIALS, 'No credentials available');

        // When a sign-out with another error message is requested before it finishes, as when a 407 burst also fails reauthentication
        const laterSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.REAUTH_FAILED, 'Your session expired');
        await Promise.all([firstSignOut, laterSignOut]);
        await waitForBatchedUpdates();

        // Then the sign-in page shows only the first message, since each message is merged under its own key
        const session = await getOnyxValue(ONYXKEYS.SESSION);
        expect(Object.values(session?.errors ?? {})).toEqual(['No credentials available']);
    });

    it('should run a new clear for a sign-out requested after a new authToken was written', async () => {
        // Given a sign-out whose clear is held, and a new sign-in that writes a new authToken meanwhile
        const finishFirstClear = holdNextClear();
        const firstSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.NO_CREDENTIALS);
        await waitForBatchedUpdates();
        await signInWithNewToken();

        // When the new session is signed out before the first clear finishes
        const secondSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);
        finishFirstClear();
        await Promise.all([firstSignOut, secondSignOut]);
        await waitForBatchedUpdates();

        // Then it runs its own clear, because the running one started before the new session existed
        expect(Onyx.clear).toHaveBeenCalledTimes(2);
    });

    it('should run a separate clear for a SAML reauthentication while a sign-out runs', async () => {
        // Given a plain sign-out whose clear is still running
        const clearSpy = jest.spyOn(Onyx, 'clear');
        const signOut = redirectToSignIn(CONST.SIGN_OUT_REASON.NO_CREDENTIALS);

        // When a SAML reauthentication is requested, which keeps the credentials and account that a plain sign-out removes
        const samlSignOut = redirectToSignIn(CONST.SIGN_OUT_REASON.SAML_REQUIRED, undefined, true);
        await Promise.all([signOut, samlSignOut]);
        await waitForBatchedUpdates();

        // Then it doesn't reuse the plain sign-out's clear
        expect(clearSpy).toHaveBeenCalledTimes(2);
    });

    it('should run a new clear for a sign-out requested after the previous one finished', async () => {
        // Given a sign-out that already finished
        const clearSpy = jest.spyOn(Onyx, 'clear');
        await redirectToSignIn(CONST.SIGN_OUT_REASON.NO_CREDENTIALS);
        await waitForBatchedUpdates();

        // When another sign-out is requested
        await redirectToSignIn(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);
        await waitForBatchedUpdates();

        // Then it clears storage again
        expect(clearSpy).toHaveBeenCalledTimes(2);
    });
});
