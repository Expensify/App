import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import type {OnyxMergeInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

// The security code the user entered on the first step of 2FA setup, which the verify step sends with the authenticator
// code. It is only kept in memory, so it never lands in a URL or in stored Onyx data. If the app reloads, the setup goes
// back to the security code step to ask for a new code. `isRejected` is set when the server turned the code down, so that
// step can say why it is asking again.
let enteredSecurityCode: {accountID: number; securityCode?: string; isRejected?: boolean} | undefined;

// The setup pages stay mounted under each other, so they subscribe to render again when the code changes
const enteredSecurityCodeListeners = new Set<() => void>();

function subscribeToEnteredSecurityCode(listener: () => void) {
    enteredSecurityCodeListeners.add(listener);
    return () => {
        enteredSecurityCodeListeners.delete(listener);
    };
}

function updateEnteredSecurityCode(value: typeof enteredSecurityCode) {
    enteredSecurityCode = value;
    for (const listener of enteredSecurityCodeListeners) {
        listener();
    }
}

function setEnteredSecurityCode(accountID: number | undefined, securityCode: string) {
    // With no signed-in account the getter can't match the code, so nothing is kept and the security code step asks for it again
    updateEnteredSecurityCode(accountID ? {accountID, securityCode} : undefined);
}

function rejectEnteredSecurityCode() {
    if (!enteredSecurityCode) {
        return;
    }
    updateEnteredSecurityCode({accountID: enteredSecurityCode.accountID, isRejected: true});
}

// Signing out on web doesn't reload the page, so the code outlives the session. Matching the account keeps the next
// account to sign in on the same tab from sending this one's code instead of getting its own email.
function getEnteredSecurityCode(accountID: number | undefined) {
    if (!accountID || enteredSecurityCode?.accountID !== accountID) {
        return undefined;
    }
    return enteredSecurityCode.securityCode;
}

function isEnteredSecurityCodeRejected(accountID: number | undefined) {
    return !!accountID && enteredSecurityCode?.accountID === accountID && !!enteredSecurityCode.isRejected;
}

/**
 * Clear 2FA data if the flow is interrupted without finishing.
 * An unfinished setup keeps its secret and recovery codes. Wiping them makes the codes page
 * call EnableTwoFactorAuth again, and the server replaces the secret the authenticator already has.
 */
function clearTwoFactorAuthData(is2FAEnabled: boolean, clearProgress = false) {
    // A security code is used up once 2FA is on and expires soon after, so the next setup asks for a new one
    updateEnteredSecurityCode(undefined);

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

export {
    clearTwoFactorAuthData,
    getEnteredSecurityCode,
    isEnteredSecurityCodeRejected,
    quitAndNavigateBack,
    rejectEnteredSecurityCode,
    setCodesAreCopied,
    setEnteredSecurityCode,
    subscribeToEnteredSecurityCode,
};
