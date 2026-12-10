import {signOutAndRedirectToSignIn} from '@libs/actions/Session';
import type {Middleware} from '@libs/Request';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Credentials, Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

let session: OnyxEntry<Session>;
let stashedSession: OnyxEntry<Session>;
let stashedCredentials: OnyxEntry<Credentials>;

// Use connectWithoutView since middleware runs outside React and needs the session when the deleted-account response arrives
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        session = value;
    },
});

// Use connectWithoutView since middleware runs outside React, and the deleted-account response restores the stashed account the copilot came from
Onyx.connectWithoutView({
    key: ONYXKEYS.STASHED_SESSION,
    callback: (value) => {
        stashedSession = value;
    },
});

// Use connectWithoutView for the same reason as the stashed session, since the stashed account is restored with its credentials
Onyx.connectWithoutView({
    key: ONYXKEYS.STASHED_CREDENTIALS,
    callback: (value) => {
        stashedCredentials = value;
    },
});

/**
 * Handles the case when the user's copilot has been deleted.
 * If the response contains jsonCode 408 and a message indicating copilot deletion,
 * the function signs the user out and redirects them to the sign-in page.
 */

const handleDeletedAccount: Middleware = (requestResponse) =>
    requestResponse.then((response) => {
        if (response?.jsonCode !== 408 || !response?.message?.includes('The account you are trying to use is deleted.')) {
            return response;
        }
        signOutAndRedirectToSignIn(session, undefined, stashedSession, stashedCredentials, {
            shouldResetToHome: true,
            shouldForceUseStashedSession: true,
            signOutReason: CONST.SIGN_OUT_REASON.ACCOUNT_DELETED,
        });
    });

export default handleDeletedAccount;
