import Button from '@components/Button';
import CheckboxWithLabel from '@components/CheckboxWithLabel';
import FormHelpMessage from '@components/FormHelpMessage';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessage} from '@libs/ErrorUtils';

import {setReadyToShowAuthScreens} from '@userActions/HybridApp';
import {clearSignInData, signUpUser} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {authTokenTypeAndAccountIDSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import ChangeExpensifyLoginLink from './ChangeExpensifyLoginLink';
import Terms from './Terms';

function SignUpWelcomeForm() {
    const network = useNetwork();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [login] = useOnyx(ONYXKEYS.CREDENTIALS, {selector: (credentials) => credentials?.login});
    const serverErrorText = account ? getLatestErrorMessage(account) : '';
    const isPhoneSignup = Str.isSMSLogin(login ?? '');
    const [hasSMSTransactionalConsent, setHasSMSTransactionalConsent] = useState(false);
    const [hasSMSMarketingConsent, setHasSMSMarketingConsent] = useState(false);
    const transactionalSMSConsentLabel = translate('welcomeSignUpForm.transactionalSMSConsent');
    const marketingSMSConsentLabel = translate('welcomeSignUpForm.marketingSMSConsent');

    // Transactional texts are a condition of signing up with a phone number, so Join stays disabled until the user agrees to them
    const isMissingRequiredSMSConsent = isPhoneSignup && !hasSMSTransactionalConsent;

    // On phone sign-ups the consents sit above Join, so Join gets the same room below it before the "Not you?" line
    const joinButtonStyle = isPhoneSignup ? styles.mb5 : styles.mb2;

    const signUp = async () => {
        const [preferredLocale, marketingAttribution, session] = await Onyx.multiGet([ONYXKEYS.NVP_PREFERRED_LOCALE, ONYXKEYS.MARKETING_ATTRIBUTION, ONYXKEYS.SESSION]);
        signUpUser(
            login,
            preferredLocale,
            isPhoneSignup ? {hasSMSTransactionalConsent, hasSMSMarketingConsent} : undefined,
            marketingAttribution,
            authTokenTypeAndAccountIDSelector(session),
        );
        setReadyToShowAuthScreens(true);
    };

    return (
        <>
            {isPhoneSignup && (
                <View style={[styles.mt3, styles.mb2]}>
                    <Text style={styles.mb3}>{translate('welcomeSignUpForm.smsConsentIntro')}</Text>
                    <CheckboxWithLabel
                        label={transactionalSMSConsentLabel}
                        isChecked={hasSMSTransactionalConsent}
                        onInputChange={(value) => setHasSMSTransactionalConsent(value ?? false)}
                        accessibilityLabel={transactionalSMSConsentLabel}
                        style={styles.mb3}
                    />
                    <CheckboxWithLabel
                        label={marketingSMSConsentLabel}
                        isChecked={hasSMSMarketingConsent}
                        onInputChange={(value) => setHasSMSMarketingConsent(value ?? false)}
                        accessibilityLabel={marketingSMSConsentLabel}
                    />
                </View>
            )}
            <View style={[styles.mt3, styles.mb2]}>
                <Button
                    isDisabled={network.isOffline || !!account?.message || isMissingRequiredSMSConsent}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    isLoading={account?.isLoading}
                    onPress={signUp}
                    style={joinButtonStyle}
                    sentryLabel={CONST.SENTRY_LABEL.SIGN_IN.JOIN}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('welcomeSignUpForm.join')}</Button.Text>
                </Button>
                {!!serverErrorText && (
                    <FormHelpMessage
                        isError
                        message={serverErrorText}
                    />
                )}
                <ChangeExpensifyLoginLink onPress={() => clearSignInData()} />
            </View>
            <View style={[styles.mt4, styles.signInPageWelcomeTextContainer]}>
                {isPhoneSignup ? (
                    <View style={[styles.renderHTML, styles.mb4]}>
                        <RenderHTML html={translate('welcomeSignUpForm.termsWithSMSRates')} />
                    </View>
                ) : (
                    <Terms />
                )}
            </View>
        </>
    );
}

export default SignUpWelcomeForm;
