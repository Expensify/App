import ActivityIndicator from '@components/ActivityIndicator';

import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import React, {useEffect, useRef} from 'react';
import {StyleSheet, View} from 'react-native';

import type {WalletStatementMessage, WalletStatementProps} from './types';

import useStatementPageRequest from './useStatementPageRequest.web';
import handleWalletStatementNavigation from './walletNavigationUtils';

function WalletStatementModal({statementPageURL}: WalletStatementProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const styles = useThemeStyles();
    const {iframeName, isLoading, handleFrameLoad} = useStatementPageRequest(statementPageURL, session?.authToken);

    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const delegateAccountID = useDelegateAccountID();
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const statementPageOrigin = new URL(statementPageURL).origin;

    /**
     * Handles in-app navigation for iframe links
     */
    const navigate = (event: MessageEvent<WalletStatementMessage>) => {
        // Any page that holds a reference to this window can post a message to it,
        // so we only act on messages sent by the statement page inside our iframe.
        if (event.origin !== statementPageOrigin || event.source !== iframeRef.current?.contentWindow) {
            return;
        }

        const {data} = event;
        const {type, url} = data || {};
        handleWalletStatementNavigation(
            conciergeReportID,
            introSelected,
            session?.accountID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            conciergePersonalDetails,
            delegateAccountID,
            type,
            url,
        );
    };

    // The statement page posts a message to this window when a link is clicked.
    // This lets us handle the navigation in the app, outside of the iframe.
    useEffect(() => {
        window.addEventListener('message', navigate);
        return () => {
            window.removeEventListener('message', navigate);
        };
    }, [navigate]);

    return (
        <View style={styles.flex1}>
            {isLoading && (
                <View style={[StyleSheet.absoluteFill, styles.fullScreenLoading]}>
                    <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                </View>
            )}
            <iframe
                ref={iframeRef}
                name={iframeName}
                title="Statements"
                height="100%"
                width="100%"
                seamless
                // frameBorder is deprecated in HTML5 but needed for consistent cross-browser iframe border removal
                // eslint-disable-next-line @typescript-eslint/no-deprecated
                frameBorder="0"
                onLoad={handleFrameLoad}
            />
        </View>
    );
}

export default WalletStatementModal;
