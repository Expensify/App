/**
 * Guides the user through connecting WhatsApp as a contact method: disclosure, QR/link handoff, and real-time confirmation.
 */
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import ConfirmationPage from '@components/ConfirmationPage';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import {useLockedAccountState} from '@components/LockedAccountModalProvider';
import LottieAnimations from '@components/LottieAnimations';
import QRCode from '@components/QRCode';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import openExternalLink from '@libs/openExternalLink';

import variables from '@styles/variables';

import {createWhatsAppConnectCode, updateIsVerifiedValidateActionCode} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

const MILLISECONDS_PER_SECOND = 1000;
const HTTP_PROTOCOL_REGEX = /^https?:\/\//;

type ConnectCodeState = {
    expiresAt: number;
    whatsAppURL: string;
    baselineConnectedAt: number;
};

/**
 * Strips the protocol and query string from a pre-filled wa.me link so the QR card shows a clean display URL.
 */
function getShortWhatsAppDisplayURL(whatsAppURL: string): string {
    const withoutQuery = whatsAppURL.split('?')[0] ?? whatsAppURL;
    return withoutQuery.replace(HTTP_PROTOCOL_REGEX, '');
}

function DynamicConnectWhatsAppPage() {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Lightbulb', 'WhatsApp']);
    const {isBetaEnabled} = usePermissions();
    const {isAccountLocked} = useLockedAccountState();
    const listPath = useDynamicBackPath(DYNAMIC_ROUTES.CONNECT_WHATSAPP.path);
    const [validateActionCode] = useOnyx(ONYXKEYS.PENDING_CONTACT_ACTION, {selector: (action) => action?.validateActionCode});
    const [whatsAppConnectStatus] = useOnyx(ONYXKEYS.NVP_PRIVATE_WHATSAPP_CONNECT_STATUS);

    const [connectCodeData, setConnectCodeData] = useState<ConnectCodeState>();
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [isCodeInvalid, setIsCodeInvalid] = useState(false);
    const [isExpired, setIsExpired] = useState(false);

    useEffect(() => {
        updateIsVerifiedValidateActionCode(false);
    }, []);

    const isConnected =
        !!connectCodeData && whatsAppConnectStatus?.status === CONST.WHATSAPP_CONNECT_STATUS.CONNECTED && (whatsAppConnectStatus.connectedAt ?? 0) > connectCodeData.baselineConnectedAt;

    useEffect(() => {
        if (!connectCodeData || isConnected) {
            return;
        }
        const remainingMs = Math.max(0, connectCodeData.expiresAt * MILLISECONDS_PER_SECOND - Date.now());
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

    const requestConnectCode = async () => {
        if (!validateActionCode) {
            setIsCodeInvalid(true);
            setErrorMessage(translate('contacts.whatsApp.missingValidateCodeError'));
            return;
        }

        const baselineConnectedAt = whatsAppConnectStatus?.status === CONST.WHATSAPP_CONNECT_STATUS.CONNECTED ? (whatsAppConnectStatus.connectedAt ?? 0) : 0;
        setIsLoading(true);
        setErrorMessage('');
        setIsCodeInvalid(false);

        const result = await createWhatsAppConnectCode(validateActionCode);
        setIsLoading(false);

        if (!result.isSuccess) {
            setIsCodeInvalid(result.isCodeInvalid);
            setErrorMessage(result.errorMessage ?? translate('contacts.whatsApp.createCodeError'));
            return;
        }

        setIsExpired(false);
        setConnectCodeData({
            expiresAt: result.expiresAt,
            whatsAppURL: result.whatsAppURL,
            baselineConnectedAt,
        });
    };

    const openWhatsAppLink = () => {
        if (!connectCodeData?.whatsAppURL) {
            return;
        }
        openExternalLink(connectCodeData.whatsAppURL);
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
    const shouldRequireNewValidateCode = isCodeInvalid || !validateActionCode;
    const displayErrorMessage = errorMessage || (!validateActionCode ? translate('contacts.whatsApp.missingValidateCodeError') : '');

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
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
                            <ConfirmationPage.Description>{translate('contacts.whatsApp.connectedDescription')}</ConfirmationPage.Description>
                        </ConfirmationPage.Content>
                        <FixedFooter style={styles.gap3}>
                            <ConfirmationPage.SecondaryButton
                                text={translate('contacts.whatsApp.createNewCode')}
                                onPress={restartWithNewCode}
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_CREATE_NEW_CODE}
                            />
                            <ConfirmationPage.PrimaryButton
                                text={translate('contacts.whatsApp.allSet')}
                                onPress={goBackToContactMethods}
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_ALL_SET}
                            />
                        </FixedFooter>
                    </ConfirmationPage>
                ) : (
                    <ScrollView contentContainerStyle={styles.flexGrow1}>
                        {connectCodeData ? (
                            <>
                                <View style={[styles.ph5, styles.pt3, styles.flex1]}>
                                    <Text
                                        variant="h1"
                                        style={styles.mb2}
                                        accessibilityRole={CONST.ROLE.HEADER}
                                    >
                                        {translate('contacts.whatsApp.continueHeading')}
                                    </Text>
                                    <Text>{isExpired ? translate('contacts.whatsApp.codeExpiredDescription') : translate('contacts.whatsApp.continueDescription')}</Text>
                                    {!isExpired && (
                                        <View
                                            style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter, styles.mv5]}
                                            fsClass={CONST.FULLSTORY.CLASS.EXCLUDE}
                                        >
                                            <View style={[styles.shareCodeContainer, styles.shareCodeContainerWideLayout]}>
                                                <QRCode
                                                    url={connectCodeData.whatsAppURL}
                                                    svgLogo={whatsAppSvgLogo}
                                                    svgLogoFillColor={theme.buttonSuccessText}
                                                    logoBackgroundColor={theme.success}
                                                    logoRatio={CONST.QR.EXPENSIFY_LOGO_SIZE_RATIO}
                                                    logoMarginRatio={CONST.QR.EXPENSIFY_LOGO_MARGIN_RATIO}
                                                    accessibilityLabel={translate('qrCodes.qrCode')}
                                                />
                                                <TextLink
                                                    onPress={openWhatsAppLink}
                                                    style={[styles.mt4, styles.textAlignCenter]}
                                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_OPEN_LINK}
                                                >
                                                    {getShortWhatsAppDisplayURL(connectCodeData.whatsAppURL)}
                                                </TextLink>
                                            </View>
                                        </View>
                                    )}
                                </View>
                                <FixedFooter style={styles.pt5}>
                                    {isExpired ? (
                                        <Button
                                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_CREATE_NEW_CODE}
                                            size={CONST.BUTTON_SIZE.LARGE}
                                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                                            onPress={restartWithNewCode}
                                        >
                                            <Button.KeyboardShortcut />
                                            <Button.Text>{translate('contacts.whatsApp.createNewCode')}</Button.Text>
                                        </Button>
                                    ) : (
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
                                                onPress={openWhatsAppLink}
                                            >
                                                <Button.KeyboardShortcut />
                                                <Button.Text>{translate('contacts.whatsApp.openWhatsApp')}</Button.Text>
                                            </Button>
                                        </>
                                    )}
                                </FixedFooter>
                            </>
                        ) : (
                            <>
                                <View style={[styles.ph5, styles.pt3, styles.flex1]}>
                                    <Text
                                        variant="h1"
                                        style={styles.mb2}
                                        accessibilityRole={CONST.ROLE.HEADER}
                                    >
                                        {translate('contacts.whatsApp.disclosureHeading')}
                                    </Text>
                                    <Text>{translate('contacts.whatsApp.disclosureBody')}</Text>
                                </View>
                                <FixedFooter style={styles.pt5}>
                                    {!!displayErrorMessage && (
                                        <FormHelpMessage
                                            message={displayErrorMessage}
                                            style={styles.mb3}
                                        />
                                    )}
                                    {shouldRequireNewValidateCode ? (
                                        <Button
                                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.WHATSAPP_CREATE_NEW_CODE}
                                            size={CONST.BUTTON_SIZE.LARGE}
                                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                                            onPress={restartWithNewCode}
                                        >
                                            <Button.KeyboardShortcut />
                                            <Button.Text>{translate('contacts.whatsApp.createNewCode')}</Button.Text>
                                        </Button>
                                    ) : (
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
                            </>
                        )}
                    </ScrollView>
                )}
            </DelegateNoAccessWrapper>
        </ScreenWrapper>
    );
}

export default DynamicConnectWhatsAppPage;
