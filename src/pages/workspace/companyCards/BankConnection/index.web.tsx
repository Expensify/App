import ActivityIndicator from '@components/ActivityIndicator';
import BlockingView from '@components/BlockingViews/BlockingView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useCardFeeds from '@hooks/useCardFeeds';
import useCompanyCardConnectionError from '@hooks/useCompanyCardConnectionError';
import useDuplicateFeedDetection from '@hooks/useDuplicateFeedDetection';
import useImportPlaidAccounts from '@hooks/useImportPlaidAccounts';
import useIsBlockedToAddFeed from '@hooks/useIsBlockedToAddFeed';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateFeedBrokenConnection from '@hooks/useUpdateFeedBrokenConnection';

import {checkIfNewFeedConnected, getBankName, getCompanyCardFeed, isSelectedFeedExpired} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';

import WorkspaceCompanyCardsErrorConfirmation from '@pages/workspace/companyCards/WorkspaceCompanyCardsErrorConfirmation';

import {updateSelectedFeed} from '@userActions/Card';
import {clearAddNewCompanyCardErrors, setAddNewCompanyCardStepAndData} from '@userActions/CompanyCards';
import {getCompanyCardBankConnection} from '@userActions/getCompanyCardBankConnection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {CompanyCardFeedWithDomainID} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect, useRef, useState} from 'react';

import openBankConnection from './openBankConnection';

let customWindow: Window | null = null;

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
    const [addNewCard] = useOnyx(ONYXKEYS.ADD_NEW_COMPANY_CARD);
    const [assignCard] = useOnyx(ONYXKEYS.ASSIGN_CARD);
    const [cardFeeds] = useCardFeeds(policyID);
    const prevFeedsData = usePrevious(cardFeeds);
    const illustrations = useMemoizedLazyIllustrations(['PendingBank', 'BrokenCompanyCardBankConnection']);
    const [shouldBlockWindowOpen, setShouldBlockWindowOpen] = useState(false);
    const selectedBank = addNewCard?.data?.selectedBank;
    const bankName = feed ? getBankName(getCompanyCardFeed(feed)) : (addNewCard?.data?.plaidConnectedFeed ?? selectedBank);
    const {isNewFeedConnected, newFeed, reconnectedFeed} = checkIfNewFeedConnected(
        prevFeedsData ?? {},
        cardFeeds ?? {},
        addNewCard?.data?.plaidConnectedFeed,
        feed ? undefined : selectedBank,
    );
    const connectedFeed = newFeed ?? reconnectedFeed;
    const {isOffline} = useNetwork();
    const plaidToken = addNewCard?.data?.publicToken ?? assignCard?.cardToAssign?.plaidAccessToken;
    const {updateBrokenConnection, isFeedConnectionBroken} = useUpdateFeedBrokenConnection({policyID, feed});
    const isPlaid = !!plaidToken;

    const url = getCompanyCardBankConnection(policyID, bankName, feed);
    const isFeedExpired = feed ? isSelectedFeedExpired(cardFeeds?.[feed]) : false;
    const feedExpiration = feed ? cardFeeds?.[feed]?.expiration : undefined;
    const isFeedLoading = !!feed && !!cardFeeds?.[feed]?.status?.isLoading;
    // null until the popup auto-opens, since the expiration itself can be undefined
    const expirationAtAutoOpenRef = useRef<number | undefined | null>(null);
    const headerTitleAddCards = translate('workspace.companyCards.addCards');
    const headerTitle = feed ? translate('workspace.companyCards.assignCard') : headerTitleAddCards;
    const {errorMessage, hasError: isNewFeedHasError} = useCompanyCardConnectionError({cardFeeds, addNewCard, newFeed, isAddingNewCard: !feed});
    // importPlaidAccounts only writes these errors while repairing an existing feed, so the add-card flow ignores them
    const hasImportError = !!feed && !isEmptyObject(assignCard?.errors);
    const onImportPlaidAccounts = useImportPlaidAccounts(policyID);
    const {isBlockedToAddNewFeeds, isAllFeedsResultLoading} = useIsBlockedToAddFeed(policyID);
    const {checkForDuplicateFeed} = useDuplicateFeedDetection({policyID, isPlaid});

    const onOpenBankConnectionFlow = () => {
        if (!url) {
            return;
        }
        customWindow = openBankConnection(url);
    };

    useEffect(() => {
        if (!policyID || !isBlockedToAddNewFeeds || feed) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCards.alias, ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID)), {
            forceReplace: true,
        });
    }, [isBlockedToAddNewFeeds, policyID, feed]);

    const handleBackButtonPress = () => {
        customWindow?.close();

        // Handle assign card flow
        if (feed) {
            Navigation.goBack();
            return;
        }

        clearAddNewCompanyCardErrors();
        setAddNewCompanyCardStepAndData({step: CONST.COMPANY_CARDS.STEP.SELECT_BANK});
    };

    const CustomSubtitle = (
        <Text style={[styles.textAlignCenter, styles.textSupporting]}>
            {bankName && translate(`workspace.moreFeatures.companyCards.pendingBankDescription`, addNewCard?.data?.plaidConnectedFeedName ?? bankName)}
            <TextLink
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.PENDING_BANK_LINK}
                onPress={onOpenBankConnectionFlow}
            >
                {translate('workspace.moreFeatures.companyCards.pendingBankLink')}
            </TextLink>
            .
        </Text>
    );

    useEffect(() => {
        if ((!url && !isPlaid) || isOffline || isNewFeedHasError || isAllFeedsResultLoading || (isBlockedToAddNewFeeds && !feed)) {
            return;
        }

        // A failed import is rendered instead. Clearing isRefreshing must not fall through to the healthy feed close below.
        if (hasImportError) {
            customWindow?.close();
            return;
        }

        // Handle assign card flow
        if (feed) {
            if (!isFeedExpired) {
                if (isFeedConnectionBroken) {
                    customWindow?.close();
                    updateBrokenConnection();
                    Navigation.closeRHPFlow();
                    return;
                }
                // The host pages only render the connection steps, so an assign flow that detoured here is not resumed.
                // The panel closes and the admin assigns the card again on the reconnected feed. During a refresh the
                // panel stays open because RefreshCardFeedConnectionPage closes it once the reconnect completes.
                if (!assignCard?.isRefreshing) {
                    customWindow?.close();
                    Navigation.closeRHPFlow();
                    return;
                }
            }
            // A feed load can change the expiration too, so the popup waits for fresh data before recording it.
            if (isPlaid || isFeedLoading) {
                return;
            }
            // Auto-open once per mount so reruns don't reload a login in progress. A new expiration means the login finished.
            if (expirationAtAutoOpenRef.current !== null) {
                if (expirationAtAutoOpenRef.current !== feedExpiration) {
                    customWindow?.close();
                }
                return;
            }
            if (url) {
                customWindow = openBankConnection(url);
                expirationAtAutoOpenRef.current = feedExpiration;
                return;
            }
        }

        // Handle add new card flow
        if (isNewFeedConnected || reconnectedFeed) {
            setShouldBlockWindowOpen(true);
            customWindow?.close();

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
        if (!shouldBlockWindowOpen) {
            if (isPlaid) {
                onImportPlaidAccounts();
                return;
            }
            if (url) {
                customWindow = openBankConnection(url);
            }
        }
    }, [
        isNewFeedConnected,
        isAllFeedsResultLoading,
        shouldBlockWindowOpen,
        isBlockedToAddNewFeeds,
        newFeed,
        reconnectedFeed,
        connectedFeed,
        policyID,
        url,
        feed,
        isFeedExpired,
        feedExpiration,
        isFeedLoading,
        isOffline,
        assignCard?.isRefreshing,
        isPlaid,
        onImportPlaidAccounts,
        isFeedConnectionBroken,
        updateBrokenConnection,
        isNewFeedHasError,
        hasImportError,
        checkForDuplicateFeed,
    ]);

    const getContent = () => {
        if (hasImportError) {
            return (
                <ConfirmationPageDefault
                    heading={translate('workspace.companyCards.error.feedCouldNotBeLoadedTitle')}
                    description={translate('common.genericErrorMessage')}
                    illustration={illustrations.BrokenCompanyCardBankConnection}
                    illustrationStyle={styles.errorStateCardIllustration}
                    buttonText={translate('common.buttonConfirm')}
                    buttonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.FEED_LOAD_ERROR_CONFIRM}
                    onButtonPress={() => Navigation.closeRHPFlow()}
                />
            );
        }
        if (isNewFeedHasError) {
            return (
                <WorkspaceCompanyCardsErrorConfirmation
                    policyID={policyID}
                    newFeed={newFeed}
                    errorMessage={errorMessage}
                />
            );
        }
        if (!isPlaid && !isAllFeedsResultLoading && (!isBlockedToAddNewFeeds || !!feed)) {
            return (
                <BlockingView
                    icon={illustrations.PendingBank}
                    iconWidth={styles.pendingBankCardIllustration.width}
                    iconHeight={styles.pendingBankCardIllustration.height}
                    title={translate('workspace.moreFeatures.companyCards.pendingBankTitle')}
                    CustomSubtitle={CustomSubtitle}
                    onLinkPress={onOpenBankConnectionFlow}
                    addBottomSafeAreaPadding
                />
            );
        }
        return (
            <ActivityIndicator
                size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                style={styles.flex1}
            />
        );
    };

    return (
        <ScreenWrapper
            testID="BankConnection"
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <HeaderWithBackButtonAndTitle
                title={title ?? headerTitle}
                onBackButtonPress={handleBackButtonPress}
            />
            <FullPageOfflineBlockingView addBottomSafeAreaPadding>{getContent()}</FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default BankConnection;
