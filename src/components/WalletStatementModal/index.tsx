import ActivityIndicator from '@components/ActivityIndicator';

import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {WebViewMessageEvent} from 'react-native-webview';
import type {ShouldStartLoadRequest} from 'react-native-webview/lib/WebViewTypes';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import noop from 'lodash/noop';
import React, {useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import {WebView} from 'react-native-webview';

import type {WalletStatementProps} from './types';

import getStatementWebViewSource from './getStatementWebViewSource';
import handleWalletStatementNavigation from './walletNavigationUtils';

/** Reject other schemes even when they embed an HTTP or HTTPS origin. */
function getWebOrigin(url: string): string | undefined {
    try {
        const parsedURL = new URL(url);
        if (parsedURL.protocol !== 'https:' && parsedURL.protocol !== 'http:') {
            return undefined;
        }
        return parsedURL.origin;
    } catch {
        // An invalid URL should be rejected without interrupting the statement.
        return undefined;
    }
}

function WalletStatementModal({statementPageURL}: WalletStatementProps) {
    const styles = useThemeStyles();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const delegateAccountID = useDelegateAccountID();

    const webViewRef = useRef<WebView>(null);

    const authToken = session?.authToken;

    const renderLoading = () => (
        <View style={[StyleSheet.absoluteFill, styles.fullScreenLoading]}>
            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
        </View>
    );

    // Android WebView skips another load of the same URL even if its request body changes.
    if (!authToken) {
        return <View style={styles.flex1}>{renderLoading()}</View>;
    }

    const statementPageOrigin = getWebOrigin(statementPageURL);

    // Android does not call the navigation callback for the initial request.
    if (!statementPageOrigin) {
        return null;
    }

    const canLoadStatementPage = (request: ShouldStartLoadRequest) => getWebOrigin(request.url) === statementPageOrigin;

    const navigateFromStatement = (event: WebViewMessageEvent) => {
        if (!webViewRef.current || getWebOrigin(event.nativeEvent.url) !== statementPageOrigin) {
            return;
        }

        let parsedData: unknown;
        try {
            parsedData = JSON.parse(event.nativeEvent.data);
        } catch {
            // Page messages may contain sensitive data, so do not log parse errors.
            return;
        }

        if (!isRecord(parsedData) || !('type' in parsedData)) {
            return;
        }

        const type = parsedData.type;
        if (type !== CONST.WALLET.WEB_MESSAGE_TYPE.STATEMENT && type !== CONST.WALLET.WEB_MESSAGE_TYPE.CONCIERGE) {
            return;
        }

        const url = 'url' in parsedData ? parsedData.url : undefined;
        if (type === CONST.WALLET.WEB_MESSAGE_TYPE.STATEMENT && (typeof url !== 'string' || !url)) {
            return;
        }

        handleWalletStatementNavigation(
            conciergeReportID,
            introSelected,
            session?.accountID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            conciergePersonalDetails,
            delegateAccountID,
            type,
            typeof url === 'string' ? url : undefined,
        );
    };

    return (
        <WebView
            ref={webViewRef}
            // All URLs must reach our callback; the WebView can otherwise open rejected URLs in another app.
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={canLoadStatementPage}
            // Popups can bypass the navigation callback and the statement does not use them.
            onOpenWindow={noop}
            source={getStatementWebViewSource(statementPageURL, authToken)}
            // Avoid saving wallet statement data in the WebView cache.
            incognito
            startInLoadingState
            renderLoading={renderLoading}
            onMessage={navigateFromStatement}
        />
    );
}

export default WalletStatementModal;
