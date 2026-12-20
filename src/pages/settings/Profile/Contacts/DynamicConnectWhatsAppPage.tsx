/**
 * Guides the user through connecting WhatsApp as a contact method: phone-bound disclosure, QR/link handoff, and real-time confirmation.
 */
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import ConfirmationPage from '@components/ConfirmationPage';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import FSClassView from '@components/FSClassView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import {useLockedAccountState} from '@components/LockedAccountModalProvider';
import LottieAnimations from '@components/LottieAnimations';
import QRShare from '@components/QRShare';
import RenderHTML from '@components/RenderHTML';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import TextLink from '@components/TextLink';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import usePermissions from '@hooks/usePermissions';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getPhoneLogin, validateNumber} from '@libs/LoginUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import openExternalLink from '@libs/openExternalLink';
import {expensifyLoginsSelector, getAlertContactMethod} from '@libs/UserUtils';

import variables from '@styles/variables';

import {createWhatsAppConnectCode, updateIsVerifiedValidateActionCode} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import {Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

type ConnectCodeState = {
    partnerUserID: string;
    expiresAt: number;
    whatsAppURL: string;
    baselineConnectedAt: number;
};

function DynamicConnectWhatsAppPage() {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, formatPhoneNumber} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Lightbulb', 'WhatsApp']);
    const {isBetaEnabled} = usePermissions();
    const {isAccountLocked} = useLockedAccountState();
    const listPath = useDynamicBackPath(DYNAMIC_ROUTES.CONNECT_WHATSAPP.path);
    const phoneInputRef = useRef<AnimatedTextInputRef>(null);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [validateActionCode] = useOnyx(ONYXKEYS.PENDING_CONTACT_ACTION, {selector: (action) => action?.validateActionCode});
    const [whatsAppConnectStatus] = useOnyx(ONYXKEYS.NVP_PRIVATE_WHATSAPP_CONNECT_STATUS);
    const alertContactMethod = useOnyxState((state) => getAlertContactMethod(expensifyLoginsSelector(state[ONYXKEYS.LOGINS]), state[ONYXKEYS.SESSION]?.email));

    const [phoneNumber, setPhoneNumber] = useState('');
    const [phoneError, setPhoneError] = useState('');
    const [connectCodeData, setConnectCodeData] = useState<ConnectCodeState>();
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [isExpired, setIsExpired] = useState(false);

    useEffect(() => {
        updateIsVerifiedValidateActionCode(false);
    }, []);

    const isConnected = !!connectCodeData && whatsAppConnectStatus?.status === 'connected' && (whatsAppConnectStatus.connectedAt ?? 0) > connectCodeData.baselineConnectedAt;

    useEffect(() => {
        if (!connectCodeData || isConnected) {
            return;
        }
        const remainingMs = Math.max(0, connectCodeData.expiresAt * CONST.MILLISECONDS_PER_SECOND - Date.now());
        const timeoutID = setTimeout(() => {
            setIsExpired(true);
        }, remainingMs);

        return () => clearTimeout(timeoutID);
    }, [connectCodeData, isConnected]);

    const goBackToContactMethods = () => {
        Navigation.goBack(listPath);
    };

    const restartWithNewCode = () => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.NEW_CONTACT_METHOD_CONFIRM_VALIDATE_CODE.getRoute(true), listPath), {forceReplace: true});
    };

    const useForAlerts = () => {
        if (!connectCodeData) {
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.USE_CONTACT_METHOD_FOR_ALERTS.getRoute(connectCodeData.partnerUserID), listPath), {forceReplace: true});
    };

    const updatePhoneNumber = (value: string) => {
        setPhoneNumber(value);
        if (phoneError) {
            setPhoneError('');
        }
        if (errorMessage) {
            setErrorMessage('');
        }
    };

    const requestConnectCode = async () => {
        if (!validateActionCode) {
            return;
        }

        const trimmedPhone = phoneNumber.trim();
        if (!trimmedPhone) {
            setPhoneError(translate('common.error.fieldRequired'));
            return;
        }

        const normalizedPartnerUserID = validateNumber(getPhoneLogin(trimmedPhone, countryCode));
        if (!normalizedPartnerUserID) {
            setPhoneError(translate('common.error.phoneNumber'));
            return;
        }

        const baselineConnectedAt = whatsAppConnectStatus?.status === 'connected' ? (whatsAppConnectStatus.connectedAt ?? 0) : 0;
        setIsLoading(true);
        setPhoneError('');
        setErrorMessage('');

        const result = await createWhatsAppConnectCode(validateActionCode, normalizedPartnerUserID);
        setIsLoading(false);

        if (!result.isSuccess) {
            setErrorMessage(result.errorMessage ?? translate(result.isCodeInvalid ? 'contacts.whatsApp.missingValidateCodeError' : 'contacts.whatsApp.createCodeError'));
            return;
        }

        setIsExpired(false);
        setConnectCodeData({
            partnerUserID: normalizedPartnerUserID,
            expiresAt: result.expiresAt,
            whatsAppURL: result.whatsAppURL,
            baselineConnectedAt,
        });
    };

    const canConnectWhatsApp = isBetaEnabled(CONST.BETAS.SMS_CARD_ALERTS) && !isAccountLocked;
    if (!canConnectWhatsApp) {
        return (
            <ScreenWrapper testID="DynamicConnectWhatsAppPage">
                <FullPageNotFoundView
                    shouldShow
                    linkTranslationKey="contacts.goBackContactMethods"
                    onBackButtonPress={goBackToContactMethods}
                    onLinkPress={goBackToContactMethods}
                />
            </ScreenWrapper>
        );
    }

    const whatsAppSvgLogo = typeof icons.WhatsApp === 'function' ? icons.WhatsApp : undefined;
    const shouldShowCreateNewCode = connectCodeData ? isExpired : !validateActionCode;
    const heading = translate(connectCodeData ? 'contacts.whatsApp.continueHeading' : 'contacts.whatsApp.disclosureHeading');
    let bodyKey: 'contacts.whatsApp.disclosureBody' | 'contacts.whatsApp.codeExpiredDescription' | 'contacts.whatsApp.continueDescription' = 'contacts.whatsApp.disclosureBody';
    if (connectCodeData) {
        bodyKey = isExpired ? 'contacts.whatsApp.codeExpiredDescription' : 'contacts.whatsApp.continueDescription';
    }
    const shortDisplayURL = connectCodeData ? (connectCodeData.whatsAppURL.split('?')[0] ?? connectCodeData.whatsAppURL).replace(/^https?:\/\//, '') : '';
    const connectedPhoneDisplay = connectCodeData ? formatPhoneNumber(connectCodeData.partnerUserID) : '';
    const isAlreadyAlertContactMethod = !!connectCodeData && !!alertContactMethod && Str.caseInsensitiveEquals(alertContactMethod, connectCodeData.partnerUserID);

    return (
        <ScreenWrapper
            onEntryTransitionEnd={() => phoneInputRef.current?.focus()}
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            shouldShowOfflineIndicatorInWideScreen
            testID="DynamicConnectWhatsAppPage"
        >
            <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.DELEGATE]}>
                <HeaderWithBackButtonAndTitle
                    title={translate('contacts.whatsApp.connectTitle')}
                    onBackButtonPress={goBackToContactMethods}
                />
                {isConnected ? (
                    <ConfirmationPage>
                        <ConfirmationPage.Content>
                            <ConfirmationPage.Illustration illustration={LottieAnimations.Fireworks} />
                            <ConfirmationPage.Heading>{translate('contacts.whatsApp.connectedHeading')}</ConfirmationPage.Heading>
                            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                <ConfirmationPage.Description>{translate('contacts.whatsApp.connectedDescription', {phoneNumber: connectedPhoneDisplay})}</ConfirmationPage.Description>
                            </FSClassView>
                        </ConfirmationPage.Content>
                        <FixedFooter style={styles.gap3}>
                            {isAlreadyAlertContactMethod ? (
                                <ConfirmationPage.PrimaryButton
                                    text={translate('common.done')}
                                    onPress={goBackToContactMethods}
                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_DONE}
                                />
                            ) : (
                                <>
                                    <ConfirmationPage.SecondaryButton
                                        text={translate('common.done')}
                                        onPress={goBackToContactMethods}
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_DONE}
                                    />
                                    <ConfirmationPage.PrimaryButton
                                        text={translate('contacts.useForAlerts')}
                                        onPress={useForAlerts}
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_USE_FOR_ALERTS}
                                    />
                                </>
                            )}
                        </FixedFooter>
                    </ConfirmationPage>
                ) : (
                    <ScrollView contentContainerStyle={styles.flexGrow1}>
                        <View style={[styles.ph5, styles.pt3, styles.flex1]}>
                            <Text
                                variant="h1"
                                style={styles.mb2}
                                accessibilityRole={CONST.ROLE.HEADER}
                            >
                                {heading}
                            </Text>
                            <Text>{translate(bodyKey)}</Text>
                            {!connectCodeData && !!validateActionCode && (
                                <FSClassView
                                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                                    style={styles.mt5}
                                >
                                    <TextInput
                                        ref={phoneInputRef}
                                        label={translate('common.phoneNumber')}
                                        aria-label={translate('common.phoneNumber')}
                                        role={CONST.ROLE.PRESENTATION}
                                        inputMode={CONST.INPUT_MODE.TEL}
                                        autoComplete="tel"
                                        spellCheck={false}
                                        enterKeyHint="done"
                                        value={phoneNumber}
                                        errorText={phoneError}
                                        onChangeText={updatePhoneNumber}
                                        onSubmitEditing={requestConnectCode}
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_PHONE_NUMBER}
                                    />
                                </FSClassView>
                            )}
                            {!!connectCodeData && !isExpired && (
                                <View
                                    style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter, styles.mv5]}
                                    fsClass={CONST.FULLSTORY.CLASS.EXCLUDE}
                                >
                                    <QRShare
                                        url={connectCodeData.whatsAppURL}
                                        shouldShowExpensifyLogo={false}
                                        svgLogo={whatsAppSvgLogo}
                                        svgLogoFillColor={theme.buttonSuccessText}
                                        logoBackgroundColor={theme.success}
                                        logoRatio={CONST.QR.EXPENSIFY_LOGO_SIZE_RATIO}
                                        logoMarginRatio={CONST.QR.EXPENSIFY_LOGO_MARGIN_RATIO}
                                    >
                                        <TextLink
                                            onPress={() => openExternalLink(connectCodeData.whatsAppURL)}
                                            style={[styles.mt4, styles.textAlignCenter]}
                                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_OPEN_LINK}
                                        >
                                            {shortDisplayURL}
                                        </TextLink>
                                    </QRShare>
                                </View>
                            )}
                        </View>
                        <FixedFooter style={styles.pt5}>
                            {!connectCodeData && !!errorMessage && (
                                <FormHelpMessage
                                    message={errorMessage}
                                    style={styles.mb3}
                                />
                            )}
                            {shouldShowCreateNewCode && (
                                <Button
                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_CREATE_NEW_CODE}
                                    size={CONST.BUTTON_SIZE.LARGE}
                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                    onPress={restartWithNewCode}
                                >
                                    <Button.KeyboardShortcut />
                                    <Button.Text>{translate('contacts.whatsApp.createNewCode')}</Button.Text>
                                </Button>
                            )}
                            {!shouldShowCreateNewCode && !!connectCodeData && (
                                <>
                                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentCenter, styles.gap2, styles.mb4]}>
                                        <Icon
                                            src={icons.Lightbulb}
                                            width={variables.iconSizeSmall}
                                            height={variables.iconSizeSmall}
                                            fill={theme.icon}
                                        />
                                        <View style={styles.flexShrink1}>
                                            <RenderHTML html={`<muted-text-label>${translate('contacts.whatsApp.tapSendHint')}</muted-text-label>`} />
                                        </View>
                                    </View>
                                    <Button
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_OPEN_BUTTON}
                                        size={CONST.BUTTON_SIZE.LARGE}
                                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                                        onPress={() => openExternalLink(connectCodeData.whatsAppURL)}
                                    >
                                        <Button.KeyboardShortcut />
                                        <Button.Text>{translate('contacts.whatsApp.openWhatsApp')}</Button.Text>
                                    </Button>
                                </>
                            )}
                            {!shouldShowCreateNewCode && !connectCodeData && (
                                <Button
                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_ACCEPT_AND_CONTINUE}
                                    size={CONST.BUTTON_SIZE.LARGE}
                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                    isLoading={isLoading}
                                    onPress={requestConnectCode}
                                >
                                    <Button.KeyboardShortcut />
                                    <Button.Text>{translate('contacts.whatsApp.acceptAndContinue')}</Button.Text>
                                </Button>
                            )}
                        </FixedFooter>
                    </ScrollView>
                )}
            </DelegateNoAccessWrapper>
        </ScreenWrapper>
    );
}

export default DynamicConnectWhatsAppPage;
