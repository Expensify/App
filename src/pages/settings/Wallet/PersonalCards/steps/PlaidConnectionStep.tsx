import ActivityIndicator from '@components/ActivityIndicator';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import PlaidLink from '@components/PlaidLink';
import type {PlaidLinkError} from '@components/PlaidLink/types';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useShouldConfirmMultiplePersonalCards from '@hooks/useShouldConfirmMultiplePersonalCards';
import useThemeStyles from '@hooks/useThemeStyles';

import {setAddNewPersonalCardStepAndData} from '@libs/actions/PersonalCards';
import getPlaidOAuthReceivedRedirectURI from '@libs/getPlaidOAuthReceivedRedirectURI';
import KeyboardShortcut from '@libs/KeyboardShortcut';
import Log from '@libs/Log';
import getPlaidInstitutionID from '@libs/PlaidUtils';

import Navigation from '@navigation/Navigation';

import {handleRestrictedEvent} from '@userActions/App';
import {setPlaidEvent} from '@userActions/BankAccounts';
import {openPlaidCompanyCardLogin} from '@userActions/Plaid';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyCardFeedWithDomainID, PlaidData} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {LinkSuccessMetadata} from 'react-native-plaid-link-sdk';
import type {PlaidLinkOnSuccessMetadata} from 'react-plaid-link/src/types';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

type PlaidLinkContentProps = {
    plaidLinkToken?: string;
    plaidDataErrorMessage: string;
    plaidData?: PlaidData;
    onSuccess: (args: {publicToken: string; metadata: PlaidLinkOnSuccessMetadata | LinkSuccessMetadata}) => void;
    onError: (error: PlaidLinkError | null) => void;
    onEvent: (eventName: string) => void;
    onExit: () => void;
    receivedRedirectURI?: string;
};

function PlaidLinkContent({plaidLinkToken, plaidDataErrorMessage, plaidData, onSuccess, onError, onEvent, onExit, receivedRedirectURI}: PlaidLinkContentProps) {
    const styles = useThemeStyles();

    if (plaidLinkToken) {
        return (
            <PlaidLink
                token={plaidLinkToken}
                onSuccess={onSuccess}
                onError={onError}
                onEvent={onEvent}
                onExit={onExit}
                receivedRedirectURI={receivedRedirectURI}
            />
        );
    }
    if (plaidDataErrorMessage) {
        return <Text style={[styles.formError, styles.mh5]}>{plaidDataErrorMessage}</Text>;
    }
    if (plaidData?.isLoading) {
        return (
            <View style={[styles.flex1, styles.alignItemsCenter, styles.justifyContentCenter]}>
                <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
            </View>
        );
    }
    return null;
}

function PlaidConnectionStep({feed, onExit}: {feed?: CompanyCardFeedWithDomainID; onExit?: () => void}) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [addNewPersonalCard] = useOnyx(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
    const isUSCountry = addNewPersonalCard?.data?.selectedCountry === CONST.COUNTRY.US;
    const [isPlaidDisabled] = useOnyx(ONYXKEYS.IS_PLAID_DISABLED);
    const [plaidLinkToken] = useOnyx(ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN);
    const [plaidData] = useOnyx(ONYXKEYS.PLAID_DATA);
    const plaidErrors = plaidData?.errors;
    const subscribedKeyboardShortcuts = useRef<Array<() => void>>([]);
    const previousNetworkState = useRef<boolean | undefined>(undefined);
    const plaidDataErrorMessage = !isEmptyObject(plaidErrors) && Object.values(plaidErrors) ? (Object.values(plaidErrors).at(0) ?? '') : '';
    const {isOffline} = useNetwork();
    const shouldConfirmMultipleCards = useShouldConfirmMultiplePersonalCards();

    /**
     * Blocks the keyboard shortcuts that can navigate
     */
    const subscribeToNavigationShortcuts = () => {
        // find and block the shortcuts
        const shortcutsToBlock = Object.values(CONST.KEYBOARD_SHORTCUTS).filter((shortcut) => 'type' in shortcut && shortcut.type === CONST.KEYBOARD_SHORTCUTS_TYPES.NAVIGATION_SHORTCUT);
        subscribedKeyboardShortcuts.current = shortcutsToBlock.map((shortcut) =>
            KeyboardShortcut.subscribe(
                shortcut.shortcutKey,
                () => {}, // do nothing
                shortcut.descriptionKey,
                shortcut.modifiers,
                false,
                () => (plaidData?.bankAccounts ?? []).length > 0, // start bubbling when there are bank accounts
            ),
        );
    };

    /**
     * Unblocks the keyboard shortcuts that can navigate
     */
    const unsubscribeToNavigationShortcuts = () => {
        for (const unsubscribe of subscribedKeyboardShortcuts.current) {
            unsubscribe();
        }
        subscribedKeyboardShortcuts.current = [];
    };

    useEffect(() => {
        subscribeToNavigationShortcuts();

        // Always request a fresh link token. The response re-derives isPlaidDisabled from the server-side throttle state,
        // so any error or throttle state left in Onyx by an earlier attempt is replaced instead of trusted.
        if (addNewPersonalCard?.data?.selectedCountry) {
            openPlaidCompanyCardLogin(addNewPersonalCard.data.selectedCountry, '', feed, true);
        }
        return unsubscribeToNavigationShortcuts;

        // disabling this rule, as we want this to run only on the first render
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        // If we are coming back from offline we need to re-run our call to kick off Plaid
        // previousNetworkState.current also makes sure that this doesn't run on the first render.
        if (previousNetworkState.current && !isOffline && addNewPersonalCard?.data?.selectedCountry) {
            openPlaidCompanyCardLogin(addNewPersonalCard.data.selectedCountry, '', feed, true);
        }
        previousNetworkState.current = isOffline;
    }, [addNewPersonalCard?.data?.selectedCountry, feed, isOffline]);

    const handleBackButtonPress = () => {
        if (feed) {
            Navigation.goBack();
            return;
        }
        setAddNewPersonalCardStepAndData({step: isUSCountry ? CONST.PERSONAL_CARDS.STEP.SELECT_BANK : CONST.PERSONAL_CARDS.STEP.SELECT_COUNTRY});
    };
    const handlePlaidLinkError = (error: PlaidLinkError | null) => {
        Log.hmmm('[PlaidLink] Error: ', error?.message);
    };

    const handlePlaidLinkSuccess = ({publicToken, metadata}: {publicToken: string; metadata: PlaidLinkOnSuccessMetadata | LinkSuccessMetadata}) => {
        // on success we need to move to bank connection screen with token, bank name = plaid
        Log.info('[PlaidLink] Success!');

        const institution = metadata.institution;
        const plaidConnectedFeed = getPlaidInstitutionID(institution);
        const plaidConnectedFeedName = institution?.name;

        // The accounts aren't sent to the backend until the user answers the warning, so nothing is imported if they pick company cards.
        const shouldShowMultipleCardsWarning = shouldConfirmMultipleCards && metadata.accounts.length >= CONST.PERSONAL_CARDS.MIN_CARD_COUNT_FOR_MULTIPLE_CARDS_WARNING;

        setAddNewPersonalCardStepAndData({
            step: shouldShowMultipleCardsWarning ? CONST.PERSONAL_CARDS.STEP.MULTIPLE_CARDS_WARNING : CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION,
            data: {
                publicToken,
                plaidConnectedFeed,
                plaidConnectedFeedName,
                plaidAccounts: metadata.accounts,
            },
        });
    };

    const handlePlaidLinkEvent = (event: string) => {
        setPlaidEvent(event);
        // Limit the number of times a user can submit Plaid credentials
        if (event === 'SUBMIT_CREDENTIALS') {
            handleRestrictedEvent(event);
        }
    };

    const handlePlaidLinkExit = () => {
        onExit?.();
        handleBackButtonPress();
    };

    return (
        <ScreenWrapper
            testID="PlaidConnectionStep"
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('personalCard.addPersonalCard')}
                onBackButtonPress={handleBackButtonPress}
            />
            {isPlaidDisabled ? (
                <Text style={[styles.formError, styles.ph5, styles.mv3]}>{translate('bankAccount.error.tooManyAttempts')}</Text>
            ) : (
                <FullPageOfflineBlockingView>
                    <PlaidLinkContent
                        plaidLinkToken={plaidLinkToken}
                        plaidDataErrorMessage={plaidDataErrorMessage}
                        plaidData={plaidData}
                        onSuccess={handlePlaidLinkSuccess}
                        onError={handlePlaidLinkError}
                        onEvent={handlePlaidLinkEvent}
                        onExit={handlePlaidLinkExit}
                        receivedRedirectURI={getPlaidOAuthReceivedRedirectURI()}
                    />
                </FullPageOfflineBlockingView>
            )}
        </ScreenWrapper>
    );
}

export default PlaidConnectionStep;
