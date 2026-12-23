import ActivityIndicator from '@components/ActivityIndicator';

import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {WebViewMessageEvent, WebViewNavigation} from 'react-native-webview';
import type {ValueOf} from 'type-fest';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import React, {useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import {WebView} from 'react-native-webview';

import type {WalletStatementProps} from './types';

import getStatementWebViewSource from './getStatementWebViewSource';
import handleWalletStatementNavigation from './walletNavigationUtils';

type WebViewMessageType = ValueOf<typeof CONST.WALLET.WEB_MESSAGE_TYPE>;

type WebViewNavigationEvent = WebViewNavigation & {type?: WebViewMessageType};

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

    const onMessage = (event: WebViewMessageEvent) => {
        let parsedData: WebViewNavigationEvent | null = null;
        try {
            parsedData = JSON.parse(event.nativeEvent.data) as WebViewNavigationEvent;
        } catch (error) {
            console.error('Error parsing message from WebView:', error);
            return;
        }
        if (!webViewRef.current || !parsedData) {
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
            parsedData.type,
            parsedData.url,
        );
    };

    return (
        <WebView
            ref={webViewRef}
            originWhitelist={['https://*']}
            source={getStatementWebViewSource(statementPageURL, authToken)}
            // Avoid saving wallet statement data in the WebView cache.
            incognito
            startInLoadingState
            renderLoading={renderLoading}
            onMessage={onMessage}
        />
    );
}

export default WalletStatementModal;
