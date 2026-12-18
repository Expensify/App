import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';

import useOnyx from '@hooks/useOnyx';

import {takeClassicSignInDestination} from '@libs/ClassicSignIn';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {PublicScreensParamList} from '@libs/Navigation/types';
import {getLastShortAuthToken} from '@libs/Network/NetworkStore';

import {setAccountError, signInWithShortLivedAuthToken, signInWithSupportAuthToken} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {authTokenSelector} from '@src/selectors/Session';

import React, {useEffect} from 'react';

import SessionExpiredPage from './ErrorPage/SessionExpiredPage';

/**
 * Whether Expensify Classic asked for no page in particular. Its redirect after a sign-in sends `/` then, which isn't one of this app's routes.
 * An empty `exitTo` is different: it comes from a link to New Expensify the user followed in Classic, which opens Home.
 */
function isDefaultExitTo(exitTo: string | undefined): boolean {
    return exitTo === '/';
}

type LogInWithShortLivedAuthTokenPageProps = PlatformStackScreenProps<PublicScreensParamList, typeof SCREENS.TRANSITION_BETWEEN_APPS>;

function LogInWithShortLivedAuthTokenPage({route}: LogInWithShortLivedAuthTokenPageProps) {
    const {shortLivedAuthToken = '', shortLivedToken = '', authTokenType, exitTo, error, isSAML = false, email, delegatorEmail} = route?.params ?? {};
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});
    const [credentials] = useOnyx(ONYXKEYS.CREDENTIALS);
    const [lastVisitedPath] = useOnyx(ONYXKEYS.LAST_VISITED_PATH);

    useEffect(() => {
        // We have to check for both shortLivedAuthToken and shortLivedToken, as the old mobile app uses shortLivedToken, and is not being actively updated.
        const token = shortLivedAuthToken || shortLivedToken;

        // This is to prevent re-authenticating when logging out if the initial URL (deep link) hasn't changed.
        if (token === getLastShortAuthToken()) {
            return;
        }

        if (!account?.isLoading && authTokenType === CONST.AUTH_TOKEN_TYPES.SUPPORT) {
            // Do not navigate after a support sign-in. A navigation here replaces the /transition URL, and the
            // signed-in screens read exitTo from that URL after the sign-in completes.
            signInWithSupportAuthToken(shortLivedAuthToken);
            return;
        }

        // Try to authenticate using the shortLivedToken if we're not already trying to load the accounts.
        // A forced SAML re-auth leaves account.isLoading true until this sign-in, so it must not block a SAML token.
        if (token && (isSAML || !account?.isLoading)) {
            Log.info('LogInWithShortLivedAuthTokenPage - Successfully received shortLivedAuthToken. Signing in...');

            // The page this tab opened before leaving for the Expensify Classic sign-in page, which only matters when Classic asked for no page in particular
            const rememberedDestination = isSAML ? undefined : takeClassicSignInDestination();

            // A copilot's link names the account to connect to. The signed-in screens read that from the /transition URL, which opening the remembered page would replace.
            const isLinkNamingDelegator = !!delegatorEmail;
            const signInDestination = isDefaultExitTo(exitTo) && !isLinkNamingDelegator ? rememberedDestination : undefined;
            if (rememberedDestination && !signInDestination) {
                // Only the path is logged, the query of a link can carry an access key
                Log.info('LogInWithShortLivedAuthTokenPage - Not opening the page remembered before the Classic sign-in, the link asks for a page or names an account to connect to', false, {
                    exitTo: exitTo?.split('?').at(0),
                    isLinkNamingDelegator,
                });
            }
            const pathAfterSignIn = isSAML ? lastVisitedPath : signInDestination;

            // The destination opens only for the account Classic signed in, which the link names
            const loginForPathAfterSignIn = signInDestination ? email : credentials?.login;

            // This screen only mounts via PublicScreens, where SESSION is always cleared, so authToken is normally undefined. Read it live instead of hardcoding undefined, so this keeps working correctly
            signInWithShortLivedAuthToken(token, authToken, isSAML, pathAfterSignIn, loginForPathAfterSignIn).catch((signInError) => {
                Log.warn('Unable to sign in with shortLivedAuthToken', {error: signInError});
            });
            // For SAML sign-ins and remembered destinations, navigate to HOME explicitly since the sign-in opens the path itself.
            // For other non-SAML flows, let the navigation system handle exitTo routing naturally via setUpPoliciesAndNavigate.
            if (isSAML || signInDestination) {
                Navigation.isNavigationReady().then(() => {
                    // We must replace to remove /transition route from history
                    Navigation.navigate(ROUTES.HOME, {forceReplace: true});
                });
            }
            return;
        }

        // If an error is returned as part of the route, ensure we set it in the onyxData for the account
        if (error) {
            setAccountError(error);
        }

        if (exitTo) {
            Navigation.isNavigationReady().then(() => {
                // We must call goBack() to remove the /transition route from history
                Navigation.goBack();
                Navigation.navigate(exitTo as Route);
            });
        }
        // Runs once per route, later Onyx changes must not restart the sign-in.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [route]);

    if (account?.isLoading) {
        // No "Go Back" button: this is a deep-link entry point, so there is usually no history to pop back to.
        return <FullScreenLoadingIndicator shouldUseGoBackButton={false} />;
    }

    return <SessionExpiredPage />;
}

export default LogInWithShortLivedAuthTokenPage;
