import useEnvironment from '@hooks/useEnvironment';
import useOnyx from '@hooks/useOnyx';

import Navigation from '@libs/Navigation/Navigation';

import {openLink} from '@userActions/Link';

import ONYXKEYS from '@src/ONYXKEYS';

import {authTokenTypeSelector} from '@selectors/Session';

import type {StartAccountingOAuth, StartAccountingOAuthParams} from './types';

/**
 * On web an accounting integration's sign-in opens in a new browser tab. Call the returned function from the connect press
 * (within its user-gesture window) or a flow that mounts on one, because browsers block tabs opened outside a user gesture.
 *
 * The sign-in tab never reports back to this one, so a caller inside the RHP passes `shouldDismissModal` to close it and
 * leave the admin on the Connections page, where the new connection shows up once they sign in.
 */
function useStartAccountingOAuth({getSetupLink}: StartAccountingOAuthParams): StartAccountingOAuth {
    const {environmentURL} = useEnvironment();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    return (policyID, {shouldDismissModal = false} = {}) => {
        openLink(getSetupLink(policyID), environmentURL, false, session);
        if (!shouldDismissModal) {
            return;
        }
        Navigation.dismissModal();
    };
}

export default useStartAccountingOAuth;
