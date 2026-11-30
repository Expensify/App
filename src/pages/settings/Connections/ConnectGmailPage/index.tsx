/**
 * Connects a Gmail account for receipt sync on web. Set up now opens Google's sign-in in a popup, and the page shows its success state when the new connection arrives.
 */
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';

import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {getGmailOAuthURL} from '@userActions/OAuthConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React, {useEffect, useRef, useState} from 'react';

import ConnectGmailContent from './ConnectGmailContent';
import useNewGmailConnection from './useNewGmailConnection';

const POPUP_WIDTH = 700;
const POPUP_HEIGHT = 600;

/** Opened before the URL request so the browser still counts it as a response to the tap and doesn't block it */
function openBlankPopup() {
    const left = (window.screen.width - POPUP_WIDTH) / 2;
    const top = (window.screen.height - POPUP_HEIGHT) / 2;
    return window.open('', 'gmailOAuthWindow', `width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${left},top=${top},scrollbars=yes,resizable=yes`);
}

function ConnectGmailPage() {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {hasNewConnection, startWatching} = useNewGmailConnection();
    const [isLoading, setIsLoading] = useState(false);
    const [requestErrors, setRequestErrors] = useState<Errors | null>(null);
    const popupRef = useRef<Window | null>(null);

    useEffect(() => {
        if (!hasNewConnection) {
            return;
        }
        popupRef.current?.close();
    }, [hasNewConnection]);

    if (!isBetaEnabled(CONST.BETAS.RECEIPT_SYNC)) {
        return <NotFoundPage />;
    }

    const showGenericError = (popup: Window | null) => {
        popup?.close();
        setRequestErrors(getMicroSecondOnyxErrorWithMessage(translate('common.genericErrorMessage')));
    };

    const setUpNow = () => {
        const popup = openBlankPopup();
        popupRef.current = popup;
        setRequestErrors(null);
        setIsLoading(true);
        startWatching();
        getGmailOAuthURL()
            .then((url) => {
                if (!url || !popup) {
                    showGenericError(popup);
                    return;
                }
                popup.location.href = url;
            })
            .catch(() => showGenericError(popup))
            .finally(() => setIsLoading(false));
    };

    const goBack = () => {
        popupRef.current?.close();
        Navigation.goBack(ROUTES.SETTINGS_CONNECTIONS);
    };

    return (
        <ScreenWrapper
            testID="ConnectGmailPage"
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <HeaderWithBackButtonAndTitle
                title={translate('connectGmailPage.title')}
                onBackButtonPress={goBack}
            />
            <FullPageOfflineBlockingView addBottomSafeAreaPadding>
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
