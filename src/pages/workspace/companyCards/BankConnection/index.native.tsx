import ActivityIndicator from '@components/ActivityIndicator';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useCardFeeds from '@hooks/useCardFeeds';
import useCompanyCardConnectionError from '@hooks/useCompanyCardConnectionError';
import useDuplicateFeedDetection from '@hooks/useDuplicateFeedDetection';
import useImportPlaidAccounts from '@hooks/useImportPlaidAccounts';
import useIsBlockedToAddFeed from '@hooks/useIsBlockedToAddFeed';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateFeedBrokenConnection from '@hooks/useUpdateFeedBrokenConnection';

import {updateSelectedFeed} from '@libs/actions/Card';
import {checkIfNewFeedConnected, getBankName, getCompanyCardFeed, isSelectedFeedExpired} from '@libs/CardUtils';
import getUAForWebView from '@libs/getUAForWebView';
import Navigation from '@libs/Navigation/Navigation';

import WorkspaceCompanyCardsErrorConfirmation from '@pages/workspace/companyCards/WorkspaceCompanyCardsErrorConfirmation';

import {clearAddNewCompanyCardErrors, setAddNewCompanyCardStepAndData} from '@userActions/CompanyCards';
import {getCompanyCardBankConnection} from '@userActions/getCompanyCardBankConnection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {CompanyCardFeedWithDomainID} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {WebViewNavigation} from 'react-native-webview';

import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {WebView} from 'react-native-webview';

type BankConnectionProps = {
    policyID?: string;

    /** Selected feed for assign card flow */
    feed?: CompanyCardFeedWithDomainID;

    /** Title of the header */
    title?: string;
};

function BankConnection({policyID, feed, title}: BankConnectionProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const webViewRef = useRef<WebView>(null);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [assignCard] = useOnyx(ONYXKEYS.ASSIGN_CARD);
    const authToken = session?.authToken ?? null;
    const [addNewCard] = useOnyx(ONYXKEYS.ADD_NEW_COMPANY_CARD);
    const selectedBank = addNewCard?.data?.selectedBank;
    const bankName = feed ? getBankName(getCompanyCardFeed(feed)) : (addNewCard?.data?.plaidConnectedFeed ?? selectedBank);
    const plaidToken = addNewCard?.data?.publicToken ?? assignCard?.cardToAssign?.plaidAccessToken;
    const isPlaid = !!plaidToken;
    const url = getCompanyCardBankConnection(policyID, bankName, feed);
    const [cardFeeds] = useCardFeeds(policyID);
    const [isConnectionCompleted, setConnectionCompleted] = useState(false);
    const prevFeedsData = usePrevious(cardFeeds);
    const isFeedExpired = feed ? isSelectedFeedExpired(cardFeeds?.[feed]) : false;
    const {isNewFeedConnected, newFeed, reconnectedFeed} = checkIfNewFeedConnected(
        prevFeedsData ?? {},
        cardFeeds ?? {},
        addNewCard?.data?.plaidConnectedFeed,
        feed ? undefined : selectedBank,
    );
    const connectedFeed = newFeed ?? reconnectedFeed;
    const headerTitleAddCards = translate('workspace.companyCards.addCards');
    const headerTitle = feed ? translate('workspace.companyCards.assignCard') : headerTitleAddCards;
    const onImportPlaidAccounts = useImportPlaidAccounts(policyID);
    const {updateBrokenConnection, isFeedConnectionBroken} = useUpdateFeedBrokenConnection({policyID, feed});
    const {errorMessage, hasError: isNewFeedHasError} = useCompanyCardConnectionError({cardFeeds, addNewCard, newFeed, isAddingNewCard: !feed});
    // importPlaidAccounts only writes these errors while repairing an existing feed, so the add-card flow ignores them
    const hasImportError = !!feed && !isEmptyObject(assignCard?.errors);
    const illustrations = useMemoizedLazyIllustrations(['BrokenCompanyCardBankConnection']);
    const {isBlockedToAddNewFeeds, isAllFeedsResultLoading} = useIsBlockedToAddFeed(policyID);
    const {checkForDuplicateFeed} = useDuplicateFeedDetection({policyID, isPlaid});

    const renderLoading = () => (
        <View style={[StyleSheet.absoluteFill, styles.fullScreenLoading]}>
            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
        </View>
    );

    useEffect(() => {
        if (!policyID || !isBlockedToAddNewFeeds || feed) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCards.alias, ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID)), {
            forceReplace: true,
        });
    }, [isBlockedToAddNewFeeds, policyID, feed]);

    const handleBackButtonPress = () => {
        // Handle assign card flow
        if (feed) {
            Navigation.goBack();
            return;
        }

        clearAddNewCompanyCardErrors();
        setAddNewCompanyCardStepAndData({step: CONST.COMPANY_CARDS.STEP.SELECT_BANK});
    };

    useEffect(() => {
        if ((!url && !isPlaid) || isNewFeedHasError) {
            return;
        }

        // A failed import is rendered instead. Clearing isRefreshing must not fall through to the healthy feed close below.
        if (hasImportError) {
            return;
        }

        // Handle assign card flow
        if (feed) {
            if (!isFeedExpired) {
                if (isFeedConnectionBroken) {
                    updateBrokenConnection();
                    Navigation.goBack(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));
                    return;
                }
                // The host pages only render the connection steps, so an assign flow that detoured here is not resumed.
                // The panel closes and the admin assigns the card again on the reconnected feed. During a refresh the
                // panel stays open because RefreshCardFeedConnectionPage closes it once the reconnect completes.
                if (!assignCard?.isRefreshing) {
                    Navigation.goBack(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));
                    return;
                }
            }
            // Repairing an existing Plaid feed: PlaidConnectionStep already fired importPlaidAccounts with the
            // prefixed feed + domainAccountID. Don't queue a second import from the bare institutionId here (it would
            // miss the `plaid.` prefix and take the server's create-new-feed branch, duplicating the feed). This
            // mirrors the web effect, which returns for a still-expired Plaid feed.
            if (isPlaid) {
                return;
            }
        }

        // Handle add new card flow
        if (isNewFeedConnected || reconnectedFeed) {
            if (checkForDuplicateFeed(newFeed)) {
                return;
            }

            if (connectedFeed) {
                updateSelectedFeed(connectedFeed, policyID);
            }

            Navigation.closeRHPFlow();
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID), {forceReplace: true});
            return;
        }
        if (isPlaid) {
            onImportPlaidAccounts();
        }
    }, [
        isNewFeedConnected,
        newFeed,
        reconnectedFeed,
        connectedFeed,
        policyID,
        url,
        feed,
        isFeedExpired,
        assignCard?.isRefreshing,
        isPlaid,
        onImportPlaidAccounts,
        isFeedConnectionBroken,
        updateBrokenConnection,
        isNewFeedHasError,
        hasImportError,
        checkForDuplicateFeed,
    ]);

    const checkIfConnectionCompleted = (navState: WebViewNavigation) => {
        if (!navState.url.includes(ROUTES.BANK_CONNECTION_COMPLETE)) {
            return;
        }
        setConnectionCompleted(true);
    };

    return (
        <ScreenWrapper
            testID="BankConnection"
            shouldShowOfflineIndicator={false}
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={title ?? headerTitle}
                onBackButtonPress={handleBackButtonPress}
            />
            <FullPageOfflineBlockingView addBottomSafeAreaPadding>
                {!!url && !isConnectionCompleted && !isPlaid && !isNewFeedHasError && !isAllFeedsResultLoading && (!isBlockedToAddNewFeeds || !!feed) && (
                    <WebView
                        ref={webViewRef}
                        source={{
                            uri: url,
                            headers: {
                                Cookie: `authToken=${authToken}`,
                            },
                        }}
                        userAgent={getUAForWebView()}
                        incognito
                        onNavigationStateChange={checkIfConnectionCompleted}
                        startInLoadingState
                        renderLoading={renderLoading}
                    />
                )}
                {(isAllFeedsResultLoading || (isBlockedToAddNewFeeds && !feed) || isConnectionCompleted || isPlaid) && !isNewFeedHasError && !hasImportError && (
                    <ActivityIndicator
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        style={styles.flex1}
                    />
                )}
                {hasImportError && (
                    <ConfirmationPageDefault
                        heading={translate('workspace.companyCards.error.feedCouldNotBeLoadedTitle')}
                        description={translate('common.genericErrorMessage')}
                        illustration={illustrations.BrokenCompanyCardBankConnection}
                        illustrationStyle={styles.errorStateCardIllustration}
                        buttonText={translate('common.buttonConfirm')}
                        buttonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.FEED_LOAD_ERROR_CONFIRM}
                        onButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID))}
                    />
                )}
                {isNewFeedHasError && (
                    <WorkspaceCompanyCardsErrorConfirmation
                        policyID={policyID}
                        newFeed={newFeed}
                        errorMessage={errorMessage}
                    />
                )}
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default BankConnection;
