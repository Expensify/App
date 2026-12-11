import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import IllustratedHeaderPageLayout from '@components/IllustratedHeaderPageLayout';
import LottieAnimations from '@components/LottieAnimations';
import Text from '@components/Text';
import ValidateCodeInput from '@components/ValidateCodeInput';
import type {ValidateCodeInputHandle} from '@components/ValidateCodeInput';

import useLocalize from '@hooks/useLocalize';
import useNonPersonalCardList from '@hooks/useNonPersonalCardList';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {activatePhysicalExpensifyCard, clearCardListErrors} from '@libs/actions/Card';
import {getLatestErrorMessage} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {areAddressAndPersonalDetailsMissing} from '@libs/PersonalDetailsUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {CardList} from '@src/types/onyx';
import {getEmptyObject, isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import ActivatePhysicalCardPersonalDetails from './ActivatePhysicalCardPersonalDetails';
import ActivatePhysicalCardSuccess from './ActivatePhysicalCardSuccess/ActivatePhysicalCardSuccess';

type ActivatePhysicalCardPageBaseProps = {
    cardID?: string;
    navigateBackTo?: Route;

    /** The card details page the flow returns to once the card is activated */
    cardDetailsPath?: Route;
};

const LAST_FOUR_DIGITS_LENGTH = 4;

function ActivatePhysicalCardPageBase({cardID = '', navigateBackTo, cardDetailsPath}: ActivatePhysicalCardPageBaseProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {isExtraSmallScreenHeight} = useResponsiveLayout();
    const {translate} = useLocalize();
    const cardList = useNonPersonalCardList() ?? getEmptyObject<CardList>();
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);

    const [formError, setFormError] = useState('');
    const [lastFourDigits, setLastFourDigits] = useState('');
    const [canShowError, setCanShowError] = useState<boolean>(false);
    const [shouldShowPersonalDetails, setShouldShowPersonalDetails] = useState(false);
    const [hasEnteredWrongDigits, setHasEnteredWrongDigits] = useState(false);
    const [hasSubmittedLastFourDigits, setHasSubmittedLastFourDigits] = useState(false);

    const inactiveCard = cardList?.[cardID];

    // A card shipped to an address the admin entered asks for the cardholder's own details, unless they're on file
    const shouldConfirmPersonalDetails = !!inactiveCard?.nameValuePairs?.shippingAddress && areAddressAndPersonalDetailsMissing(privatePersonalDetails);
    const cardError = getLatestErrorMessage(inactiveCard ?? {});

    const activateCardCodeInputRef = useRef<ValidateCodeInputHandle>(null);

    const cardDetailsRoute = cardDetailsPath ?? createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(cardID), ROUTES.SETTINGS_WALLET);
    const isCardOpen = inactiveCard?.state === CONST.EXPENSIFY_CARD.STATE.OPEN && !inactiveCard?.isLoading;

    // The activation requests only mark the card as loading and never open it themselves, so a card that is open after the
    // digits were submitted on this screen was activated by the server. A failed request leaves an error and no success screen.
    const isActivated = hasSubmittedLastFourDigits && isCardOpen && !cardError;

    /**
     * A card that was already active when this screen opened has nothing to celebrate, so return to the card details screen.
     */
    useEffect(() => {
        if (!isCardOpen || hasSubmittedLastFourDigits) {
            return;
        }

        // Collapse the activate flow back onto the existing card route instead of pushing a new one, so the user is not left
        // with a duplicate card details screen and a stale route to back through.
        Navigation.goBack(cardDetailsRoute, {compareParams: false});
    }, [isCardOpen, hasSubmittedLastFourDigits, cardDetailsRoute]);

    useEffect(() => {
        if (!inactiveCard?.cardID) {
            return;
        }
        clearCardListErrors(inactiveCard?.cardID);
    }, [inactiveCard?.cardID]);

    /**
     * Handle card activation code input
     */
    const onCodeInput = (text: string) => {
        setFormError('');

        if (cardError && inactiveCard?.cardID) {
            clearCardListErrors(inactiveCard?.cardID);
            setShouldShowPersonalDetails(false);
            setHasEnteredWrongDigits(true);
        }

        setLastFourDigits(text);
    };

    const submitAndNavigateToNextPage = () => {
        setCanShowError(true);
        activateCardCodeInputRef.current?.blur();

        if (lastFourDigits.replace(CONST.VALIDATE_CODE_EMPTY_CHAR, '').length !== LAST_FOUR_DIGITS_LENGTH) {
            setFormError(translate('activateCardPage.error.thatDidNotMatch'));
            return;
        }
        if (inactiveCard?.cardID === undefined) {
            return;
        }

        setHasSubmittedLastFourDigits(true);

        if (shouldConfirmPersonalDetails) {
            clearCardListErrors(inactiveCard.cardID);
            setShouldShowPersonalDetails(true);
            return;
        }

        activatePhysicalExpensifyCard(lastFourDigits, inactiveCard?.cardID);
    };

    const dismissActivationSuccess = () => {
        // The Home activation task opens this flow on a card details route that sits on Home. Closing the whole pane
        // returns to Home, where the task is gone now that the card is active.
        if (cardDetailsPath === createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(cardID), ROUTES.HOME)) {
            Navigation.dismissModal();
            return;
        }
        Navigation.goBack(cardDetailsRoute, {compareParams: false});
    };

    if (isEmptyObject(inactiveCard)) {
        return <NotFoundPage />;
    }

    if (isActivated) {
        return <ActivatePhysicalCardSuccess onDismiss={dismissActivationSuccess} />;
    }

    // Wrong digits only come back once the details and magic code are sent, so the error is shown on this step
    if (shouldShowPersonalDetails && !cardError) {
        return (
            <ActivatePhysicalCardPersonalDetails
                card={inactiveCard}
                lastFourDigits={lastFourDigits}
                onBackButtonPress={() => {
                    // The code input submits on its own when it mounts with all four digits
                    setLastFourDigits('');
                    setShouldShowPersonalDetails(false);
                }}
            />
        );
    }

    return (
        <IllustratedHeaderPageLayout
            title={translate('activateCardPage.activateCard')}
            onBackButtonPress={() => Navigation.goBack(navigateBackTo ?? cardDetailsRoute)}
            backgroundColor={theme.PAGE_THEMES[SCREENS.SETTINGS.PREFERENCES.ROOT].backgroundColor}
            illustration={LottieAnimations.Magician}
            scrollViewContainerStyles={[styles.mnh100]}
            childrenContainerStyles={[styles.flex1]}
            testID="ActivatePhysicalCardPageBase"
            shouldShowOfflineIndicatorInWideScreen
        >
            <Text style={[styles.mh5, styles.textHeadline]}>{translate('activateCardPage.pleaseEnterLastFour')}</Text>
            <View style={[styles.mh5, styles.mt5]}>
                <ValidateCodeInput
                    autoComplete="off"
                    maxLength={LAST_FOUR_DIGITS_LENGTH}
                    name="activateCardCode"
                    value={lastFourDigits}
                    onChangeText={onCodeInput}
                    onFulfill={submitAndNavigateToNextPage}
                    shouldSubmitOnComplete={!hasEnteredWrongDigits && !cardError}
                    errorText={canShowError ? formError || cardError : ''}
                    ref={activateCardCodeInputRef}
                />
            </View>
            <ButtonDisabledWhenOffline
                sentryLabel={CONST.SENTRY_LABEL.EXPENSIFY_CARD_PAGE.ACTIVATE_PHYSICAL_CARD_SUBMIT}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                isLoading={inactiveCard?.isLoading}
                size={isExtraSmallScreenHeight ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.LARGE}
                style={[styles.w100, styles.p5, styles.mtAuto]}
                onPress={submitAndNavigateToNextPage}
            >
                <Button.KeyboardShortcut />
                <Button.Text>{translate(shouldConfirmPersonalDetails ? 'common.next' : 'activateCardPage.activatePhysicalCard')}</Button.Text>
            </ButtonDisabledWhenOffline>
        </IllustratedHeaderPageLayout>
    );
}

export default ActivatePhysicalCardPageBase;
