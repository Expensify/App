import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import type {OnyxMergeInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

// The security code the user entered on the first step of 2FA setup, which the verify step sends with the authenticator
// code. It is only kept in memory, so it never lands in a URL or in stored Onyx data. If the app reloads, the verify step
// asks for a new code.
let enteredSecurityCode: string | undefined;
let currentAccountID: number | undefined;

// The code lives outside Onyx, so Onyx.clear on sign-out doesn't drop it, and web signs out without reloading the page.
// Without this, the next account to sign in in the same tab skips the email and sends the previous account's code.
// This uses connectWithoutView because no component renders it, and the code must be dropped even if 2FA setup isn't open.
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (session) => {
        // The session also updates for the same user mid-setup, such as with a new authToken, so only a different account drops the code
        if (session?.accountID === currentAccountID) {
            return;
        }
        currentAccountID = session?.accountID;
        enteredSecurityCode = undefined;
    },
});

function setEnteredSecurityCode(securityCode: string | undefined) {
    enteredSecurityCode = securityCode;
}

function getEnteredSecurityCode() {
    return enteredSecurityCode;
}

/**
 * Clear 2FA data if the flow is interrupted without finishing.
 * An unfinished setup keeps its secret and recovery codes. Wiping them makes the codes page
 * call EnableTwoFactorAuth again, and the server replaces the secret the authenticator already has.
 */
function clearTwoFactorAuthData(is2FAEnabled: boolean, clearProgress = false) {
    // A security code is used up once 2FA is on and expires soon after, so the next setup asks for a new one
    enteredSecurityCode = undefined;

    const data: OnyxMergeInput<typeof ONYXKEYS.ACCOUNT> = {codesAreCopied: false};

    // Setup is finished only once the server has enabled 2FA. Until then the pending secret is still valid.
    if (is2FAEnabled) {
        data.recoveryCodes = null;
        data.twoFactorAuthSecretKey = null;
    }

    if (clearProgress) {
        data.twoFactorAuthSetupInProgress = null;
    }

    Onyx.merge(ONYXKEYS.ACCOUNT, data);
}

function setCodesAreCopied() {
    Onyx.merge(ONYXKEYS.ACCOUNT, {codesAreCopied: true, twoFactorAuthSetupInProgress: true});
}

function quitAndNavigateBack(is2FAEnabled: boolean, backTo?: Route) {
    Navigation.goBack(backTo, {afterTransition: () => clearTwoFactorAuthData(is2FAEnabled)});
}

export {clearTwoFactorAuthData, getEnteredSecurityCode, quitAndNavigateBack, setCodesAreCopied, setEnteredSecurityCode};
