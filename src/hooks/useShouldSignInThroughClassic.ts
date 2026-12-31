import {canOpenClassicSignIn} from '@libs/ClassicSignIn';
import {isSharedProductHost} from '@libs/ExperienceCookie';
import getCurrentUrl from '@libs/Navigation/currentUrl';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {hasStartedSignInSelector} from '@src/selectors/Credentials';
import {authTokenSelector} from '@src/selectors/Session';

import {useIsFocused} from '@react-navigation/native';
import {useState} from 'react';

import useOnyx from './useOnyx';

/**
 * Whether a signed-out user should sign in on the Expensify Classic page instead of the sign-in screen that renders this hook.
 * That's the case on the host that serves both products, unless a sign-in is already in progress in New Expensify
 * or the Expensify Classic sign-in page keeps sending the user back without a session.
 */
function useShouldSignInThroughClassic(): boolean {
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});
    const [hasStartedSignIn] = useOnyx(ONYXKEYS.CREDENTIALS, {selector: hasStartedSignInSelector});
    const [isAuthenticatingWithShortLivedToken] = useOnyx(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN);

    // Other public screens, like the one that signs in with a short-lived token, cover the sign-in screen while they work
    const isFocused = useIsFocused();

    // Checked once per screen, since opening the page counts toward the limit and the screen has to keep its loading indicator while the page unloads
    const [canOpenSignInPage] = useState(canOpenClassicSignIn);

    if (!isSharedProductHost() || !isFocused || !canOpenSignInPage) {
        return false;
    }

    // The Expensify Classic sign-in page lives at this path, so reaching this screen there means opening it again would only reload the page
    if (new URL(getCurrentUrl()).pathname === `/${CONST.OLDDOT_URLS.SIGN_IN}`) {
        return false;
    }

    // A sign-in started in New Expensify, for example at a two-factor or SAML step, has to finish there
    return !authToken && !hasStartedSignIn && !isAuthenticatingWithShortLivedToken;
}

export default useShouldSignInThroughClassic;
