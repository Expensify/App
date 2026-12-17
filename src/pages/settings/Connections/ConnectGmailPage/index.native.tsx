/**
 * Connects a Gmail account for receipt sync on mobile. Set up now opens Google's sign-in in the system browser, and the page shows its success state when the new connection arrives.
 */
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';

import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import {openAuthSessionAsync} from 'expo-web-browser';
import React from 'react';

import ConnectGmailContent from './ConnectGmailContent';
import useGmailOAuthSetup from './useGmailOAuthSetup';

function ConnectGmailPage() {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();

    const {hasNewConnection, isLoading, requestErrors, setUpNow} = useGmailOAuthSetup({
        isMobile: true,

        // The browser closes on the redirect whether the user approved or declined. The page reads the result from Onyx, not from the redirect.
        open: (url) => {
            openAuthSessionAsync(url, CONST.OAUTH_CONNECTIONS.NATIVE_REDIRECT_URL, {preferEphemeralSession: true}).catch((error: unknown) => {
                Log.hmmm('ConnectGmailPage - Failed to open the Google sign-in', {error});
            });
            return true;
        },
    });

    if (!isBetaEnabled(CONST.BETAS.RECEIPT_SYNC)) {
        return <NotFoundPage />;
    }

    const goBack = () => Navigation.goBack(ROUTES.SETTINGS_CONNECTIONS);

    return (
        <ScreenWrapper testID="ConnectGmailPage">
            <HeaderWithBackButtonAndTitle
                title={translate('connectGmailPage.title')}
                onBackButtonPress={goBack}
            />
            <FullPageOfflineBlockingView>
                <ConnectGmailContent
                    hasNewConnection={hasNewConnection}
                    isLoading={isLoading}
                    requestErrors={requestErrors}
                    onSetUpNow={setUpNow}
                />
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default ConnectGmailPage;
