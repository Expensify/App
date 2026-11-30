/**
 * Connects a Gmail account for receipt sync on mobile. Set up now opens Google's sign-in in a WebView, and the page shows its success state when the new connection arrives.
 */
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import LoadingIndicator from '@components/LoadingIndicator';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';

import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import getUAForWebView from '@libs/getUAForWebView';
import Navigation from '@libs/Navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {getGmailOAuthURL} from '@userActions/OAuthConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import type {WebViewNavigation} from 'react-native-webview';

import React, {useState} from 'react';
import {WebView} from 'react-native-webview';

import ConnectGmailContent from './ConnectGmailContent';
import useNewGmailConnection from './useNewGmailConnection';

function ConnectGmailPage() {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {hasNewConnection, startWatching} = useNewGmailConnection();
    const [isLoading, setIsLoading] = useState(false);
    const [requestErrors, setRequestErrors] = useState<Errors | null>(null);
    const [oauthURL, setOAuthURL] = useState<string>();

    if (!isBetaEnabled(CONST.BETAS.RECEIPT_SYNC)) {
        return <NotFoundPage />;
    }

    const showGenericError = () => {
        setRequestErrors(getMicroSecondOnyxErrorWithMessage(translate('common.genericErrorMessage')));
    };

    const setUpNow = () => {
        setRequestErrors(null);
        setIsLoading(true);
        startWatching();
        getGmailOAuthURL()
            .then((url) => {
                if (!url) {
                    showGenericError();
                    return;
                }
                setOAuthURL(url);
            })
            .catch(showGenericError)
            .finally(() => setIsLoading(false));
    };

    // Google redirects here whether the user approved or declined, and the new connection reaches Onyx before the redirect
    const closeWebViewOnRedirect = (navState: WebViewNavigation) => {
        if (!navState.url.includes(ROUTES.CONNECTION_COMPLETE)) {
            return;
        }
        setOAuthURL(undefined);
    };

    const isShowingSignIn = !!oauthURL && !hasNewConnection;

    const goBack = () => {
        if (isShowingSignIn) {
            setOAuthURL(undefined);
            return;
        }
        Navigation.goBack(ROUTES.SETTINGS_CONNECTIONS);
    };

    return (
        <ScreenWrapper
            testID="ConnectGmailPage"
            shouldShowOfflineIndicator={false}
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('connectGmailPage.title')}
                onBackButtonPress={goBack}
            />
            <FullPageOfflineBlockingView addBottomSafeAreaPadding>
                {isShowingSignIn ? (
                    <WebView
                        source={{uri: oauthURL}}
                        userAgent={getUAForWebView()}
                        incognito
                        onNavigationStateChange={closeWebViewOnRedirect}
                        startInLoadingState
                        renderLoading={() => <LoadingIndicator />}
                    />
                ) : (
                    <ConnectGmailContent
                        hasNewConnection={hasNewConnection}
                        isLoading={isLoading}
                        requestErrors={requestErrors}
                        onSetUpNow={setUpNow}
                    />
                )}
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default ConnectGmailPage;
