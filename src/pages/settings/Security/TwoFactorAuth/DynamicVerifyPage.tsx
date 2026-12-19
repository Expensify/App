import expensifyLogo from '@assets/images/expensify-logo-round-transparent.png';

import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import PressableWithDelayToggle from '@components/Pressable/PressableWithDelayToggle';
import QRCode from '@components/QRCode';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextLink from '@components/TextLink';
import type {BaseTwoFactorAuthFormRef} from '@components/TwoFactorAuthForm/types';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnteredSecurityCode from '@hooks/useEnteredSecurityCode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import Clipboard from '@libs/Clipboard';
import Navigation from '@libs/Navigation/Navigation';
import {getContactMethod} from '@libs/UserUtils';

import createDynamicRoute from '@navigation/helpers/dynamicRoutesUtils/createDynamicRoute';

import {clearAccountMessages} from '@userActions/Session';
import {rejectEnteredSecurityCode} from '@userActions/TwoFactorAuthActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView as RNScrollView} from 'react-native';

import {useNavigation} from '@react-navigation/native';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import ToggleTwoFactorAuthForm from './ToggleTwoFactorAuthForm';
import TwoFactorAuthWrapper from './TwoFactorAuthWrapper';

const TROUBLESHOOTING_LINK = 'https://help.expensify.com/articles/new-expensify/settings/Enable-Two-Factor-Authentication';

function DynamicVerifyPage() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const icons = useMemoizedLazyExpensifyIcons(['Copy']);
    const {securityCode: validateCode} = useEnteredSecurityCode();
    const contactMethod = getContactMethod(account?.primaryLogin, session?.email);
    const formRef = useRef<BaseTwoFactorAuthFormRef>(null);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_VERIFY.path);
    const navigation = useNavigation();

    useEffect(() => {
        clearAccountMessages();
        return () => {
            clearAccountMessages();
        };
    }, []);

    const openSecurityCodeStep = () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_SECURITY_CODE.path, backPath), {forceReplace: true});

    // The security code is only kept in memory, so it is gone when this page opens after a reload. The security code step
    // emails a new one and brings the user back here.
    useEffect(() => {
        if (validateCode) {
            return;
        }

        // Cancelled on cleanup, so a mount that React undoes before navigation is ready doesn't navigate a second time
        let isCancelled = false;
        Navigation.isNavigationReady().then(() => {
            if (isCancelled) {
                return;
            }
            openSecurityCodeStep();
        });
        return () => {
            isCancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- Only the code this page opened with matters, a rejected code opens the step from its own handler
    }, []);

    useEffect(() => {
        if (!account?.requiresTwoFactorAuth || !account.codesAreCopied || account.twoFactorAuthSecretKey) {
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_SUCCESS.path, backPath), {forceReplace: true});
    }, [account?.codesAreCopied, account?.requiresTwoFactorAuth, account?.twoFactorAuthSecretKey, backPath]);

    /**
     * Splits the two-factor auth secret key in 4 chunks
     */
    function splitSecretInChunks(secret: string) {
        if (secret.length !== 16) {
            return secret;
        }

        return `${secret.slice(0, 4)} ${secret.slice(4, 8)} ${secret.slice(8, 12)} ${secret.slice(12, secret.length)}`;
    }

    /**
     * Builds the URL string to generate the QRCode, using the otpauth:// protocol,
     * so it can be detected by authenticator apps
     */
    function buildAuthenticatorUrl() {
        return `otpauth://totp/Expensify:${contactMethod}?secret=${account?.twoFactorAuthSecretKey}&issuer=Expensify`;
    }

    const scrollViewRef = useRef<ComponentRef<typeof RNScrollView>>(null);
    const handleInputFocus = () => {
        requestAnimationFrame(() => {
            scrollViewRef.current?.scrollToEnd({animated: true});
        });
    };

    // The effect above opens the security code step in place of this page
    if (!validateCode) {
        return <FullscreenLoadingIndicator shouldUseGoBackButton />;
    }

    return (
        <TwoFactorAuthWrapper
            stepName={CONST.TWO_FACTOR_AUTH_STEPS.VERIFY}
            title={translate('twoFactorAuth.headerTitle')}
            stepCounter={{
                step: 3,
                text: translate('twoFactorAuth.stepVerify'),
                total: 3,
            }}
            onBackButtonPress={() => Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_ROOT.path, backPath))}
            shouldEnableMaxHeight={false}
        >
            <ScrollView
                ref={scrollViewRef}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.flexGrow1}
            >
                <View style={[styles.ph5, styles.mt3]}>
                    <Text>
                        {translate('twoFactorAuth.scanCode')}
                        <TextLink
                            sentryLabel={CONST.SENTRY_LABEL.TWO_FACTOR_AUTH.VERIFY_AUTHENTICATOR_APP_LINK}
                            href={TROUBLESHOOTING_LINK}
                        >
                            {' '}
                            {translate('twoFactorAuth.authenticatorApp')}
                        </TextLink>
                        .
                    </Text>
                    <View
                        style={[styles.alignItemsCenter, styles.mt5]}
                        fsClass={CONST.FULLSTORY.CLASS.EXCLUDE}
                    >
                        <QRCode
                            url={buildAuthenticatorUrl()}
                            logo={expensifyLogo}
                            logoRatio={CONST.QR.EXPENSIFY_LOGO_SIZE_RATIO}
                            logoMarginRatio={CONST.QR.EXPENSIFY_LOGO_MARGIN_RATIO}
                        />
                    </View>
                    <Text style={styles.mt5}>{translate('twoFactorAuth.addKey')}</Text>
                    <View style={[styles.mt11, styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween]}>
                        {!!account?.twoFactorAuthSecretKey && <Text fsClass={CONST.FULLSTORY.CLASS.MASK}>{splitSecretInChunks(account?.twoFactorAuthSecretKey ?? '')}</Text>}
                        <PressableWithDelayToggle
                            text={translate('twoFactorAuth.copy')}
                            textChecked={translate('common.copied')}
                            tooltipText=""
                            tooltipTextChecked=""
                            accessibilityLabel={`${translate('twoFactorAuth.copy')}, ${translate('twoFactorAuth.secretKey')}`}
                            icon={icons.Copy}
                            inline={false}
                            onPress={() => Clipboard.setString(account?.twoFactorAuthSecretKey ?? '')}
                            styles={[styles.button, styles.buttonMedium, styles.twoFactorAuthCopyCodeButton]}
                            textStyles={[styles.buttonMediumText]}
                            sentryLabel={CONST.SENTRY_LABEL.TWO_FACTOR_AUTH.COPY}
                        />
                    </View>
                    <Text style={styles.mt11}>{translate('twoFactorAuth.enterCode')}</Text>
                </View>
                <View style={[styles.mh5, styles.mb4, styles.mt3]}>
                    <ToggleTwoFactorAuthForm
                        ref={formRef}
                        validateCode={validateCode}
                        onInvalidValidateCode={() => {
                            // The request keeps this callback until the response arrives. If the user left setup in the meantime, it must
                            // not open the security code step over whatever they opened next, or email them another code. The page can
                            // still be mounted while it closes, so this checks focus, which ends as soon as the route is removed.
                            if (!navigation.isFocused()) {
                                return;
                            }

                            // The security code step emails a new code, since the rejected one may have expired
                            rejectEnteredSecurityCode();
                            openSecurityCodeStep();
                        }}
                        shouldAutoFocusOnMobile={false}
                        onFocus={handleInputFocus}
                    />
                </View>
            </ScrollView>
            <FixedFooter style={[styles.mt2, styles.pt2]}>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.TWO_FACTOR_AUTH.VERIFY_NEXT}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    isLoading={account?.isLoading}
                    onPress={() => {
                        if (!formRef.current) {
                            return;
                        }
                        formRef.current.validateAndSubmitForm();
                    }}
                >
                    <Button.Text>{translate('common.next')}</Button.Text>
                </Button>
            </FixedFooter>
        </TwoFactorAuthWrapper>
    );
}

export default DynamicVerifyPage;
