import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import ColorSchemeWrapper from '@components/ColorSchemeWrapper';
import CustomStatusBarAndBackground from '@components/CustomStatusBarAndBackground';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useDocumentTitle from '@hooks/useDocumentTitle';
import useIsSupportalSession from '@hooks/useIsSupportalSession';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useShouldSignInThroughClassic from '@hooks/useShouldSignInThroughClassic';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {isClientTheLeader as isClientTheLeaderActiveClientManager} from '@libs/ActiveClientManager';
import {openClassicSignIn} from '@libs/ClassicSignIn';
import {isSharedProductHost} from '@libs/ExperienceCookie';
import Log from '@libs/Log';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import Visibility from '@libs/Visibility';

import {beginSignIn, clearSignInData} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Account, Credentials} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {Ref} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React, {useEffect, useImperativeHandle, useRef, useState} from 'react';

import type {InputHandle} from './LoginForm/types';
import type {SignInPageLayoutRef} from './SignInPageLayout/types';
import type {BaseValidateCodeFormRef} from './ValidateCodeForm/BaseValidateCodeForm';

import ChooseSSOOrValidateCode from './ChooseSSOOrValidateCode';
import EmailDeliveryFailurePage from './EmailDeliveryFailurePage';
import LoginForm from './LoginForm';
import {LoginProvider} from './SignInLoginContext';
import SignInPageLayout from './SignInPageLayout';
import SignUpWelcomeForm from './SignUpWelcomeForm';
import SMSDeliveryFailurePage from './SMSDeliveryFailurePage';
import UnlinkLoginForm from './UnlinkLoginForm';
import ValidateCodeForm from './ValidateCodeForm';

type SignInPageProps = {
    ref?: Ref<SignInPageRef>;

    /** Whether to reset the browser tab title to the site title ("New Expensify") on focus. Only the public root
     *  sign-in screen should do this. The reusable SignInModal instance renders this same component over an
     *  anonymous-accessible report, where resetting would wrongly clear that report's tab title. */
    shouldResetTabTitle?: boolean;
};

type SignInPageRef = {
    navigateBack: () => boolean;
};

type RenderOption = {
    shouldShowLoginForm: boolean;
    shouldShowEmailDeliveryFailurePage: boolean;
    shouldShowSMSDeliveryFailurePage: boolean;
    shouldShowUnlinkLoginForm: boolean;
    shouldShowValidateCodeForm: boolean;
    shouldShowChooseSSOOrValidateCode: boolean;
    shouldInitiateSAMLLogin: boolean;
    shouldShowWelcomeHeader: boolean;
    shouldShowWelcomeText: boolean;
    shouldShouldSignUpWelcomeForm: boolean;
};

type GetRenderOptionsParams = {
    hasLogin: boolean;
    hasValidateCode: boolean;
    account: OnyxEntry<Account>;
    isPrimaryLogin: boolean;
    isUsingValidateCode: boolean;
    hasInitiatedSAMLLogin: boolean;
    shouldShowAnotherLoginPageOpenedMessage: boolean;
    credentials: OnyxEntry<Credentials>;
    isAccountValidated?: boolean;
    isSupportalSession: boolean;
    isAuthenticatingWithShortLivedToken: boolean;
};

/**
 * @param hasLogin
 * @param hasValidateCode
 * @param account
 * @param isPrimaryLogin
 * @param isUsingValidateCode
 * @param hasInitiatedSAMLLogin
 * @param hasEmailDeliveryFailure
 * @param hasSMSDeliveryFailure
 */
function getRenderOptions({
    hasLogin,
    hasValidateCode,
    account,
    isPrimaryLogin,
    isUsingValidateCode,
    hasInitiatedSAMLLogin,
    shouldShowAnotherLoginPageOpenedMessage,
    credentials,
    isAccountValidated,
    isSupportalSession,
    isAuthenticatingWithShortLivedToken,
}: GetRenderOptionsParams): RenderOption {
    const hasAccount = !isEmptyObject(account);
    const isSAMLEnabled = !!account?.isSAMLEnabled;
    const isSAMLRequired = !!account?.isSAMLRequired;
    const hasEmailDeliveryFailure = !!account?.hasEmailDeliveryFailure;
    const hasSMSDeliveryFailure = !!account?.smsDeliveryFailureStatus?.hasSMSDeliveryFailure;

    // True, if the user has SAML required, and we haven't yet initiated SAML for their account.
    // Supportal sessions authenticate with a support auth token and must bypass SAML entirely, so we never
    // initiate SAML during a supportal session, even when the customer's account has SAML required.
    // We must NOT (re-)initiate SAML while a short-lived-token redeem is in flight: after the SAML redirect returns to
    // /transition, LogInWithShortLivedAuthTokenPage navigates HOME while still unauthenticated, remounting SignInPage
    // with hasInitiatedSAMLLogin reset. If account.isLoading is still optimistically true (slow IdP/network) SAML would
    // re-fire before the redeem lands -> infinite loop. isAuthenticatingWithShortLivedToken (RAM-only, set for the exact
    // duration of the redeem) gates that off, independent of the isLoading timing race.
    const shouldInitiateSAMLLogin = hasAccount && hasLogin && isSAMLRequired && !hasInitiatedSAMLLogin && !!account.isLoading && !isSupportalSession && !isAuthenticatingWithShortLivedToken;

    const shouldShowChooseSSOOrValidateCode = hasAccount && hasLogin && isSAMLEnabled && !isSAMLRequired && !isUsingValidateCode;

    // SAML required users may reload the login page after having already entered their login details, in which
    // case we want to clear their sign in data so they don't end up in an infinite loop redirecting back to their
    // SSO provider's login page
    if (hasLogin && isSAMLRequired && !shouldInitiateSAMLLogin && !hasInitiatedSAMLLogin && !account.isLoading && !isSupportalSession) {
        clearSignInData();
    }

    // Show the Welcome form if a user is signing up for a new account in a domain that is not controlled
    const shouldShouldSignUpWelcomeForm = !!credentials?.login && !isAccountValidated && !account?.accountExists && !account?.domainControlled;
    const shouldShowLoginForm = !shouldShowAnotherLoginPageOpenedMessage && !hasLogin && !hasValidateCode;
    const shouldShowEmailDeliveryFailurePage = hasLogin && hasEmailDeliveryFailure && !shouldShowChooseSSOOrValidateCode && !shouldInitiateSAMLLogin;
    const shouldShowSMSDeliveryFailurePage = !!(hasLogin && hasSMSDeliveryFailure && !shouldShowChooseSSOOrValidateCode && !shouldInitiateSAMLLogin && account?.accountExists);
    const isUnvalidatedSecondaryLogin = hasLogin && !isPrimaryLogin && !isAccountValidated && !hasEmailDeliveryFailure && !hasSMSDeliveryFailure;
    const shouldShowValidateCodeForm =
        !shouldShouldSignUpWelcomeForm &&
        hasAccount &&
        (hasLogin || hasValidateCode) &&
        !isUnvalidatedSecondaryLogin &&
        !hasEmailDeliveryFailure &&
        !hasSMSDeliveryFailure &&
        !shouldShowChooseSSOOrValidateCode &&
        !isSAMLRequired;
    const shouldShowWelcomeHeader = shouldShowLoginForm || shouldShowValidateCodeForm || shouldShowChooseSSOOrValidateCode || isUnvalidatedSecondaryLogin || shouldShouldSignUpWelcomeForm;
    const shouldShowWelcomeText =
        shouldShowLoginForm || shouldShowValidateCodeForm || shouldShowChooseSSOOrValidateCode || shouldShowAnotherLoginPageOpenedMessage || shouldShouldSignUpWelcomeForm;

    return {
        shouldShowLoginForm,
        shouldShowEmailDeliveryFailurePage,
        shouldShowSMSDeliveryFailurePage,
        shouldShowUnlinkLoginForm: !shouldShouldSignUpWelcomeForm && isUnvalidatedSecondaryLogin,
        shouldShowValidateCodeForm,
        shouldShowChooseSSOOrValidateCode,
        shouldInitiateSAMLLogin,
        shouldShowWelcomeHeader,
        shouldShowWelcomeText,
        shouldShouldSignUpWelcomeForm,
    };
}

// Renders nothing; on focus it resets the browser tab title so it falls back to the site title ("New Expensify").
// Authenticated pages set a page-specific title via useDocumentTitle, but nothing clears it on logout, so the tab
// would otherwise stay stuck on the last visited page's title. Mounted only on the public root sign-in screen
// (see SignInPage's shouldResetTabTitle), never in the reusable SignInModal instance. This is a no-op on native.
function ResetTabTitleOnFocus() {
    useDocumentTitle('');
    return null;
}

function SignInPage({ref, shouldResetTabTitle = true}: SignInPageProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const signInPageLayoutRef = useRef<SignInPageLayoutRef>(null);
    const loginFormRef = useRef<InputHandle>(null);
    const validateCodeFormRef = useRef<BaseValidateCodeFormRef>(null);

    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const isAccountValidated = account?.validated;
    const [credentials] = useOnyx(ONYXKEYS.CREDENTIALS);
    const isSupportalSession = useIsSupportalSession();
    const [isAuthenticatingWithShortLivedToken] = useOnyx(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN);
    const shouldSignInThroughClassic = useShouldSignInThroughClassic();
    const {isOffline} = useNetwork();
    /**
      This variable is only added to make sure the component is re-rendered
      whenever the activeClients change, so that we call the
      ActiveClientManager.isClientTheLeader function
      every time the leader client changes.
      We use that function to prevent repeating code that checks which client is the leader.
    */
    const [activeClients = getEmptyArray<string>()] = useOnyx(ONYXKEYS.ACTIVE_CLIENTS);

    /** This state is needed to keep track of if user is using recovery code instead of 2fa code,
     * and we need it here since welcome text(`welcomeText`) also depends on it */
    const [isUsingRecoveryCode, setIsUsingRecoveryCode] = useState(false);

    /** This state is needed to keep track of whether the user has opted to use validateCodes
     * instead of signing in via SAML when SAML is enabled and not required */
    const [isUsingValidateCode, setIsUsingValidateCode] = useState(false);

    /** This state is needed to keep track of whether the user has been directed to their SSO provider's login page and
     *  if we need to clear their sign in details so they can enter a login */
    const [hasInitiatedSAMLLogin, setHasInitiatedSAMLLogin] = useState(false);

    const isClientTheLeader = !!activeClients && isClientTheLeaderActiveClientManager();
    // We need to show "Another login page is opened" message if the page isn't active and visible
    // eslint-disable-next-line rulesdir/no-negated-variables
    const shouldShowAnotherLoginPageOpenedMessage = Visibility.isVisible() && !isClientTheLeader;

    useEffect(() => {
        if (credentials?.login) {
            return;
        }

        // If we don't have a login set, reset the user's SAML login preferences
        if (isUsingValidateCode) {
            setIsUsingValidateCode(false);
        }
        if (hasInitiatedSAMLLogin) {
            setHasInitiatedSAMLLogin(false);
        }
    }, [credentials?.login, isUsingValidateCode, setIsUsingValidateCode, hasInitiatedSAMLLogin, setHasInitiatedSAMLLogin]);

    // Google sign-in is refused when the domain requires SAML, so continue as if this email was typed in
    const loginRequiringSAML = account?.loginRequiringSAML;
    useEffect(() => {
        if (!loginRequiringSAML) {
            return;
        }
        beginSignIn(loginRequiringSAML);
    }, [loginRequiringSAML]);

    useEffect(() => {
        // The Classic page can't load offline, so the browser would replace this screen with its own error page
        if (!shouldSignInThroughClassic || isOffline) {
            return;
        }
        return openClassicSignIn();
    }, [shouldSignInThroughClassic, isOffline]);

    const {
        shouldShowLoginForm,
        shouldShowEmailDeliveryFailurePage,
        shouldShowSMSDeliveryFailurePage,
        shouldShowUnlinkLoginForm,
        shouldShowValidateCodeForm,
        shouldShowChooseSSOOrValidateCode,
        shouldInitiateSAMLLogin,
        shouldShowWelcomeHeader,
        shouldShowWelcomeText,
        shouldShouldSignUpWelcomeForm,
    } = getRenderOptions({
        hasLogin: !!credentials?.login,
        hasValidateCode: !!credentials?.validateCode,
        account,
        isPrimaryLogin: !account?.primaryLogin || account.primaryLogin === credentials?.login,
        isUsingValidateCode,
        hasInitiatedSAMLLogin,
        shouldShowAnotherLoginPageOpenedMessage,
        credentials,
        isAccountValidated,
        isSupportalSession,
        isAuthenticatingWithShortLivedToken: !!isAuthenticatingWithShortLivedToken,
    });

    if (shouldInitiateSAMLLogin) {
        setHasInitiatedSAMLLogin(true);
        Navigation.isNavigationReady().then(() => Navigation.navigate(ROUTES.SAML_SIGN_IN));
    }

    let welcomeHeader = '';
    let welcomeText = '';
    const headerText = translate('login.hero.header');

    const userLogin = Str.removeSMSDomain(credentials?.login ?? '');

    // replacing spaces with "hard spaces" to prevent breaking the number
    const userLoginToDisplay = Str.isSMSLogin(userLogin) ? formatPhoneNumber(userLogin) : userLogin;

    if (shouldShowAnotherLoginPageOpenedMessage) {
        welcomeHeader = translate('welcomeText.anotherLoginPageIsOpen');
        welcomeText = translate('welcomeText.anotherLoginPageIsOpenExplanation');
    } else if (shouldShowLoginForm) {
        welcomeHeader = shouldUseNarrowLayout ? headerText : translate('welcomeText.getStarted');
        welcomeText = shouldUseNarrowLayout ? translate('welcomeText.getStarted') : '';
    } else if (shouldShowValidateCodeForm) {
        // Only show the authenticator prompt after the validateCode has been submitted
        const isTwoFactorStage = account?.requiresTwoFactorAuth && !!credentials?.validateCode;
        if (isTwoFactorStage) {
            welcomeHeader = shouldUseNarrowLayout ? '' : translate('welcomeText.welcome');
            welcomeText = isUsingRecoveryCode ? translate('validateCodeForm.enterRecoveryCode') : translate('validateCodeForm.enterAuthenticatorCode');
        } else {
            welcomeHeader = shouldUseNarrowLayout ? '' : translate('welcomeText.welcome');
            welcomeText = shouldUseNarrowLayout
                ? `${translate('welcomeText.welcome')} ${translate('welcomeText.welcomeEnterSecurityCode', userLoginToDisplay)}`
                : translate('welcomeText.welcomeEnterSecurityCode', userLoginToDisplay);
        }
    } else if (shouldShowUnlinkLoginForm || shouldShowEmailDeliveryFailurePage || shouldShowChooseSSOOrValidateCode || shouldShowSMSDeliveryFailurePage) {
        welcomeHeader = shouldUseNarrowLayout ? headerText : translate('welcomeText.welcome');

        // Don't show any welcome text if we're showing the user the email delivery failed view
        if (shouldShowEmailDeliveryFailurePage || shouldShowChooseSSOOrValidateCode || shouldShowSMSDeliveryFailurePage) {
            welcomeText = '';
        }
    } else if (shouldShouldSignUpWelcomeForm) {
        welcomeHeader = shouldUseNarrowLayout ? headerText : translate('welcomeText.welcome');
        welcomeText = shouldUseNarrowLayout
            ? `${translate('welcomeText.welcomeWithoutExclamation')} ${translate('welcomeText.welcomeNewFace', userLoginToDisplay)}`
            : translate('welcomeText.welcomeNewFace', userLoginToDisplay);
    } else if (!shouldInitiateSAMLLogin && !hasInitiatedSAMLLogin) {
        Log.warn('SignInPage in unexpected state!');
    }

    const navigateFocus = () => {
        signInPageLayoutRef.current?.scrollPageToTop();
        loginFormRef.current?.clearDataAndFocus();
    };

    // Read the ref at call time (via a stable callback) instead of during render, so both React
    // Compilers can memoize this component. LoginForm calls this optionally, so an always-defined
    // callback that no-ops until the layout ref is attached is equivalent to passing the raw method.
    const scrollPageToTop = () => signInPageLayoutRef.current?.scrollPageToTop();

    const navigateBack = () => {
        if (
            shouldShouldSignUpWelcomeForm ||
            (!shouldShowAnotherLoginPageOpenedMessage &&
                (shouldShowEmailDeliveryFailurePage || shouldShowUnlinkLoginForm || shouldShowChooseSSOOrValidateCode || shouldShowSMSDeliveryFailurePage))
        ) {
            clearSignInData();
            return true;
        }

        if (shouldShowValidateCodeForm) {
            validateCodeFormRef.current?.clearSignInData();
            return true;
        }

        // Report the press as handled whenever we actually navigate, otherwise react-navigation's own
        // BackHandler listener pops a second time (https://github.com/Expensify/App/issues/69391).
        // At the public sign-in root there is nothing to pop, so return false and let Android background the app.
        const didNavigate = !!navigationRef.current?.canGoBack();
        Navigation.goBack();
        return didNavigate;
    };
    useImperativeHandle(ref, () => ({
        navigateBack,
    }));
    useAndroidBackButtonHandler(navigateBack);

    // On the host that serves both products a short-lived token finishes the sign-in the user did on the Classic page, so the form they can't use stays hidden
    const isFinishingClassicSignIn = isSharedProductHost() && !!isAuthenticatingWithShortLivedToken;

    if (shouldSignInThroughClassic || isFinishingClassicSignIn) {
        return (
            <FullPageOfflineBlockingView>
                {/* No "Go Back" button: this is the first screen of a signed-out user, so there is nothing to go back to */}
                <FullScreenLoadingIndicator
                    shouldUseGoBackButton={false}
                    testID="ClassicSignInLoadingIndicator"
                />
            </FullPageOfflineBlockingView>
        );
    }

    return (
        <ColorSchemeWrapper>
            {shouldResetTabTitle && <ResetTabTitleOnFocus />}
            <CustomStatusBarAndBackground isNested />
            <LoginProvider>
                <SignInPageLayout
                    welcomeHeader={welcomeHeader}
                    welcomeText={welcomeText}
                    shouldShowWelcomeHeader={shouldShowWelcomeHeader || !shouldUseNarrowLayout}
                    shouldShowWelcomeText={shouldShowWelcomeText}
                    ref={signInPageLayoutRef}
                    navigateFocus={navigateFocus}
                >
                    {/* LoginForm must use the isVisible prop. This keeps it mounted, but visually hidden
                        so that password managers can access the values. Conditionally rendering this component will break this feature. */}
                    <LoginForm
                        ref={loginFormRef}
                        isVisible={shouldShowLoginForm}
                        submitBehavior={isAccountValidated === false ? 'blurAndSubmit' : 'submit'}
                        scrollPageToTop={scrollPageToTop}
                    />
                    {shouldShouldSignUpWelcomeForm && <SignUpWelcomeForm />}
                    {shouldShowValidateCodeForm && (
                        <ValidateCodeForm
                            isVisible={!shouldShowAnotherLoginPageOpenedMessage}
                            isUsingRecoveryCode={isUsingRecoveryCode}
                            setIsUsingRecoveryCode={setIsUsingRecoveryCode}
                            ref={validateCodeFormRef}
                        />
                    )}
                    {!shouldShowAnotherLoginPageOpenedMessage && (
                        <>
                            {shouldShowUnlinkLoginForm && <UnlinkLoginForm />}
                            {shouldShowChooseSSOOrValidateCode && <ChooseSSOOrValidateCode setIsUsingValidateCode={setIsUsingValidateCode} />}
                            {shouldShowEmailDeliveryFailurePage && <EmailDeliveryFailurePage />}
                            {shouldShowSMSDeliveryFailurePage && <SMSDeliveryFailurePage />}
                        </>
                    )}
                </SignInPageLayout>
            </LoginProvider>
        </ColorSchemeWrapper>
    );
}

function SignInPageWrapper({ref, shouldResetTabTitle}: SignInPageProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const safeAreaInsets = useSafeAreaInsets();
    const {isInNarrowPaneModal} = useResponsiveLayout();

    return (
        // Bottom SafeAreaView is removed so that login screen svg displays correctly on mobile.
        // The SVG should flow under the Home Indicator on iOS.
        <ScreenWrapper
            shouldShowOfflineIndicator={false}
            shouldEnableMaxHeight
            style={[styles.signInPage, StyleUtils.getPlatformSafeAreaPadding({...safeAreaInsets, bottom: 0, top: isInNarrowPaneModal ? 0 : safeAreaInsets.top}, {insetsPercentage: 1})]}
            testID="SignInPageWrapper"
        >
            <SignInPage
                ref={ref}
                shouldResetTabTitle={shouldResetTabTitle}
            />
        </ScreenWrapper>
    );
}

// WithTheme is a HOC that provides theme-related contexts (e.g. to the SignInPageWrapper component since these contexts are required for variable declarations).
// The sign-in page always uses the dark theme, but respects the user's contrast preference (nvp_preferredTheme) which is preserved on sign-out.
function WithTheme(Component: React.ComponentType<SignInPageProps>) {
    function ThemedComponent({ref, shouldResetTabTitle}: SignInPageProps) {
        const [preferredTheme] = useOnyx(ONYXKEYS.PREFERRED_THEME);
        const [highContrastIntent] = useOnyx(ONYXKEYS.SIGN_IN_HIGH_CONTRAST_INTENT);
        const contrastThemes: string[] = [CONST.THEME.DARK_CONTRAST, CONST.THEME.LIGHT_CONTRAST, CONST.THEME.SYSTEM_CONTRAST];
        const isHighContrast = highContrastIntent ?? contrastThemes.includes(preferredTheme ?? '');
        const signInTheme = isHighContrast ? CONST.THEME.DARK_CONTRAST : CONST.THEME.DARK;

        return (
            <ThemeProvider theme={signInTheme}>
                <ThemeStylesProvider>
                    <HTMLEngineProvider>
                        <Component
                            ref={ref}
                            shouldResetTabTitle={shouldResetTabTitle}
                        />
                    </HTMLEngineProvider>
                </ThemeStylesProvider>
            </ThemeProvider>
        );
    }
    ThemedComponent.displayName = `WithTheme(${Component.displayName ?? Component.name ?? 'Component'})`;
    return ThemedComponent;
}

const SignInPageThemed = WithTheme(SignInPage);

export {SignInPageThemed as SignInPage};

export default WithTheme(SignInPageWrapper);

export type {SignInPageRef};
