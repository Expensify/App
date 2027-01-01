/**
 * Reads the security code the signed-in account entered during 2FA setup, and renders again when it changes. The code is only
 * kept in memory, so this is how the setup pages learn about it.
 */
import {getEnteredSecurityCode, isEnteredSecurityCodeRejected, subscribeToEnteredSecurityCode} from '@userActions/TwoFactorAuthActions';

import ONYXKEYS from '@src/ONYXKEYS';

import {accountIDSelector} from '@selectors/Session';
import {useSyncExternalStore} from 'react';

import useOnyx from './useOnyx';

function useEnteredSecurityCode() {
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const securityCode = useSyncExternalStore(subscribeToEnteredSecurityCode, () => getEnteredSecurityCode(accountID));
    const isRejected = useSyncExternalStore(subscribeToEnteredSecurityCode, () => isEnteredSecurityCodeRejected(accountID));

    return {accountID, securityCode, isRejected};
}

export default useEnteredSecurityCode;
