import ActivityIndicator from '@components/ActivityIndicator';
import BlockingView from '@components/BlockingViews/BlockingView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useImportPersonalPlaidAccounts from '@hooks/useImportPersonalPlaidAccounts';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useShouldConfirmMultiplePersonalCards from '@hooks/useShouldConfirmMultiplePersonalCards';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessage} from '@libs/ErrorUtils';

import PersonalCardsErrorConfirmation from '@pages/settings/Wallet/PersonalCards/PersonalCardsErrorConfirmation';
import useGetNewPersonalCard from '@pages/settings/Wallet/PersonalCards/useGetNewPersonalCard';

import {getPersonalCardBankConnection} from '@userActions/getCompanyCardBankConnection';
import {setAddNewPersonalCardStepAndData} from '@userActions/PersonalCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect} from 'react';

import openBankConnection from './openBankConnection';

let customWindow: Window | null = null;

type BankConnectionContentProps = {
    hasImportError: boolean;
    errorMessage?: string;

    /** Nothing is left to do in the bank window: Plaid accounts or the cards of a held connection are being imported */
    isWaitingForCards?: boolean;
    onOpenBankConnectionFlow: () => void;
    bankName?: string | null;
    plaidConnectedFeedName?: string;
};

function BankConnectionContent({hasImportError, errorMessage, isWaitingForCards, onOpenBankConnectionFlow, bankName, plaidConnectedFeedName}: BankConnectionContentProps) {
    const illustrations = useMemoizedLazyIllustrations(['PendingBank']);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    if (hasImportError) {
        return <PersonalCardsErrorConfirmation errorMessage={errorMessage} />;
    }
    if (!isWaitingForCards) {
        return (
            <BlockingView
                icon={illustrations.PendingBank}
                iconWidth={styles.pendingBankCardIllustration.width}
                iconHeight={styles.pendingBankCardIllustration.height}
                title={translate('workspace.moreFeatures.companyCards.pendingBankTitle')}
                CustomSubtitle={
                    <Text style={[styles.textAlignCenter, styles.textSupporting]}>
                        {bankName && translate(`workspace.moreFeatures.companyCards.pendingBankDescription`, plaidConnectedFeedName ?? bankName)}
                        <TextLink
                            sentryLabel={CONST.SENTRY_LABEL.PERSONAL_CARD.PENDING_BANK_LINK}
                            onPress={onOpenBankConnectionFlow}
                        >
                            {translate('workspace.moreFeatures.companyCards.pendingBankLink')}
                        </TextLink>
                        .
                    </Text>
                }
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
}

function BankConnection() {
    const {translate} = useLocalize();
    const [addNewCard] = useOnyx(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
    const bankName = addNewCard?.data?.plaidConnectedFeed ?? addNewCard?.data?.selectedBank;
    const {isOffline} = useNetwork();
    const plaidToken = addNewCard?.data?.publicToken;
    const isPlaid = !!plaidToken;
    const shouldConfirmMultipleCards = useShouldConfirmMultiplePersonalCards();
    const url = getPersonalCardBankConnection(bankName, shouldConfirmMultipleCards);
    const hasPendingImport = !!addNewCard?.pendingImport;
    const isImportingPendingCards = !!addNewCard?.data?.isImportingPendingCards;
    const headerTitle = translate('workspace.companyCards.addCards');
    const onImportPlaidAccounts = useImportPersonalPlaidAccounts();
    const newCard = useGetNewPersonalCard();
    const hasImportError = !isEmptyObject(addNewCard?.errors);
    const errorMessage = getLatestErrorMessage(addNewCard) || undefined;

    const onOpenBankConnectionFlow = () => {
        if (!url) {
            return;
        }
        customWindow = openBankConnection(url);
    };

    const handleBackButtonPress = () => {
        customWindow?.close();
        setAddNewPersonalCardStepAndData({step: CONST.PERSONAL_CARDS.STEP.SELECT_BANK, data: {isImportingPendingCards: false}});
    };

    useEffect(() => {
        if ((!url && !isPlaid) || isOffline) {
            return;
        }
        if (hasImportError) {
            customWindow?.close();
            return;
        }
        if (newCard && !hasImportError) {
            customWindow?.close();
            setAddNewPersonalCardStepAndData({
                step: CONST.PERSONAL_CARDS.STEP.SUCCESS,
                data: {isImportingPendingCards: false},
            });
            return;
        }
        if (hasPendingImport) {
            customWindow?.close();
            setAddNewPersonalCardStepAndData({step: CONST.PERSONAL_CARDS.STEP.MULTIPLE_CARDS_WARNING});
            return;
        }
        if (isImportingPendingCards) {
            return;
        }
        if (isPlaid) {
            onImportPlaidAccounts();
            return;
        }
        if (url) {
            customWindow = openBankConnection(url);
        }
    }, [hasImportError, hasPendingImport, isImportingPendingCards, isOffline, isPlaid, newCard, onImportPlaidAccounts, url]);

    return (
        <ScreenWrapper
            testID="BankConnection"
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <HeaderWithBackButtonAndTitle
                title={headerTitle}
                onBackButtonPress={handleBackButtonPress}
            />
            <FullPageOfflineBlockingView addBottomSafeAreaPadding>
                <BankConnectionContent
                    bankName={bankName}
                    errorMessage={errorMessage}
                    hasImportError={hasImportError}
                    onOpenBankConnectionFlow={onOpenBankConnectionFlow}
                    plaidConnectedFeedName={addNewCard?.data?.plaidConnectedFeedName}
                    isWaitingForCards={isPlaid || isImportingPendingCards}
                />
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default BankConnection;
