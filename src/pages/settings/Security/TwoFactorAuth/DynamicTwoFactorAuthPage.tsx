import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import PressableWithDelayToggle from '@components/Pressable/PressableWithDelayToggle';
import RenderHTML from '@components/RenderHTML';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnteredSecurityCode from '@hooks/useEnteredSecurityCode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Clipboard from '@libs/Clipboard';
import getPlatform from '@libs/getPlatform';
import localFileDownload from '@libs/localFileDownload';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import stripDynamicRouteSuffixFromPath from '@libs/Navigation/helpers/dynamicRoutesUtils/stripDynamicRouteSuffixFromPath';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {TwoFactorAuthNavigatorParamList} from '@libs/Navigation/types';

import {toggleTwoFactorAuth} from '@userActions/Session';
import {quitAndNavigateBack, setCodesAreCopied} from '@userActions/TwoFactorAuthActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {CommonActions, useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import TwoFactorAuthWrapper from './TwoFactorAuthWrapper';

const TWO_FACTOR_AUTH_RECOVERY_CODES_FILENAME = 'DO-NOT-DELETE_Expensify-2FA-RecoveryCodes.txt';

type DynamicTwoFactorAuthPageProps = PlatformStackScreenProps<TwoFactorAuthNavigatorParamList, typeof SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT>;

function DynamicTwoFactorAuthPage({navigation, route}: DynamicTwoFactorAuthPageProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Copy']);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to use correct style
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isExtraSmallScreenWidth, isSmallScreenWidth} = useResponsiveLayout();
    const [statusAnnouncement, setStatusAnnouncement] = useState({id: 0, text: ''});
    const isFocused = useIsFocused();

    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_ROOT.path);

    const isWeb = getPlatform() === CONST.PLATFORM.WEB;

    const announceStatus = (message: string) => {
        if (!isWeb) {
            return;
        }
        setStatusAnnouncement((prev) => ({id: prev.id + 1, text: message}));
    };

    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const {securityCode} = useEnteredSecurityCode();

    // EnableTwoFactorAuth mints a new secret on every call. Guard the in-flight request so a focus
    // flicker before recovery codes land cannot send a second Toggle and invalidate the first QR code.
    const hasRequestedEnableRef = useRef(false);

    const isUserValidated = account?.validated ?? false;
    const is2FAEnabled = !!account?.requiresTwoFactorAuth;
    const is2FASetupInProgress = !!account?.twoFactorAuthSetupInProgress;

    const recoveryCodes = account?.recoveryCodes;
    const copyGenerationRef = useRef(0);

    useEffect(() => {
        // Ignore a write completed after leaving this step or replacing its recovery codes.
        copyGenerationRef.current += 1;
        return () => {
            copyGenerationRef.current += 1;
        };
    }, [isFocused, recoveryCodes]);

    const hasLeftFlowRef = useRef(false);

    // Set once this step has shown the recovery codes, so the effect below can tell the user coming back to it from a later step
    const hasShownCodesRef = useRef(false);

    // A failed EnableTwoFactorAuth leaves no codes. Clear the guard only after that request has
    // finished, so the next focus can retry without firing a second request while one is in flight.
    const wasEnableRequestLoadingRef = useRef(false);
    useEffect(() => {
        const isLoading = !!account?.isLoading;
        if (wasEnableRequestLoadingRef.current && !isLoading && !account?.recoveryCodes) {
            hasRequestedEnableRef.current = false;
        }
        wasEnableRequestLoadingRef.current = isLoading;
    }, [account?.isLoading, account?.recoveryCodes]);

    useEffect(() => {
        if (isFocused && securityCode) {
            hasShownCodesRef.current = true;
        }

        // Once 2FA is on, this step has no use. This check comes first because the forced-onboarding handoff resets the account
        // data while this page is still mounted, and the checks below must not start another step from that state.
        if (is2FAEnabled && !isFocused) {
            // On web, Download codes pushes the verify page, so this page stays under the verify and success pages. Remove it, so the
            // stack is the same as on native, where the verify page replaced it. The success page then gets its back path and forward
            // path from the right URL, and browser Back leaves the flow.
            const stackRoutes = navigation.getState()?.routes ?? [];
            const pageIndex = stackRoutes.findIndex((stackRoute) => stackRoute.key === route.key);
            if (hasLeftFlowRef.current || pageIndex === -1 || pageIndex === stackRoutes.length - 1) {
                return;
            }
            hasLeftFlowRef.current = true;
            navigation.dispatch((state) => {
                const routes = state.routes.filter((stackRoute) => stackRoute.key !== route.key);
                return CommonActions.reset({...state, routes, index: routes.length - 1});
            });
            return;
        }

        // On top with 2FA on and the setup still in progress, there is nothing to show here, so leave the flow.
        if (is2FAEnabled && is2FASetupInProgress) {
            if (!hasLeftFlowRef.current) {
                hasLeftFlowRef.current = true;
                Navigation.isNavigationReady().then(() => Navigation.goBack());
            }
            return;
        }

        if (!isUserValidated) {
            Navigation.isNavigationReady().then(() => {
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_VERIFY_ACCOUNT.path, backPath), {forceReplace: true});
            });
            return;
        }

        // Skip redirect to the enabled page while setup is still in progress (e.g. post-verify handoff
        // during forced onboarding, when requiresTwoFactorAuth becomes true before Got it clears progress).
        if (isFocused && is2FAEnabled && !is2FASetupInProgress) {
            Navigation.isNavigationReady().then(() => {
                Navigation.navigate(ROUTES.SETTINGS_2FA_ENABLED, {forceReplace: true});
            });
            return;
        }

        // The server only turns on 2FA when it also gets a security code emailed to the account, so someone with a stolen session
        // can't lock the owner out. It is asked for first, on its own step, because the authenticator code expires within a minute
        // and checking email can take longer. Without the code, for example after a reload, go to that step before creating or
        // showing the recovery codes.
        if (isFocused && !is2FAEnabled && !securityCode) {
            // Back from the security code step leaves setup. When the server rejected the code, that step replaced the verify step,
            // which sits on top of this page on web, so browser Back lands here without a code. Leave setup here too, instead of
            // opening that step again and emailing another code.
            if (hasShownCodesRef.current) {
                if (!hasLeftFlowRef.current) {
                    hasLeftFlowRef.current = true;
                    // `backPath` follows the URL a render behind focus, so it still names the security code step here. Read the
                    // URL now, while this step is on top.
                    quitAndNavigateBack(false, stripDynamicRouteSuffixFromPath(Navigation.getActiveRoute(), DYNAMIC_ROUTES.TWO_FACTOR_AUTH_ROOT.path));
                }
                return;
            }

            // Cancelled on cleanup, so a run that React undoes before navigation is ready doesn't open the step twice, which
            // would email a second code
            let isCancelled = false;
            Navigation.isNavigationReady().then(() => {
                if (isCancelled) {
                    return;
                }
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_SECURITY_CODE.path, backPath), {forceReplace: true});
            });
            return () => {
                isCancelled = true;
            };
        }

        // toggleTwoFactorAuth(true) is a mutation (ENABLE_TWO_FACTOR_AUTH), not a fetch, so it must never run once 2FA
        // is enabled. The forced-onboarding post-verify handoff has 2FA enabled, setup still in progress and no codes
        // (the Onyx reset after validation drops them), and enabling again there would rotate the recovery codes.
        if (is2FAEnabled || account?.recoveryCodes || !isUserValidated) {
            return;
        }

        if (!isFocused) {
            return;
        }

        if (hasRequestedEnableRef.current) {
            return;
        }
        hasRequestedEnableRef.current = true;

        toggleTwoFactorAuth(true);
        // `recoveryCodes` is a dependency because the right-modal `beforeRemove` listener clears the 2FA data after
        // this effect has already run, which happens when a browser back on a freshly loaded page rebuilds the modal.
        // Without it the page would keep rendering an empty codes box with no way to continue. The `is2FAEnabled`
        // guard above keeps this re-run from enabling 2FA a second time.
        // eslint-disable-next-line react-hooks/exhaustive-deps -- We want to run this when component mounts
    }, [isUserValidated, isFocused, is2FAEnabled, is2FASetupInProgress, recoveryCodes, securityCode]);

    // The effect above opens the security code step in place of this page, so the recovery codes don't show without the code
    if (isUserValidated && !is2FAEnabled && !securityCode) {
        return <FullscreenLoadingIndicator shouldUseGoBackButton />;
    }

    return (
        <TwoFactorAuthWrapper
            title={translate('twoFactorAuth.headerTitle')}
            stepCounter={{
                step: 2,
                text: translate('twoFactorAuth.stepCodes'),
                total: 3,
            }}
            shouldEnableKeyboardAvoidingView={false}
            stepName={CONST.TWO_FACTOR_AUTH_STEPS.COPY_CODES}
            onBackButtonPress={() => quitAndNavigateBack(is2FAEnabled, backPath)}
        >
            <ScrollView contentContainerStyle={styles.flexGrow1}>
                {!!isUserValidated && !is2FAEnabled && (
                    <Section
                        title={translate('twoFactorAuth.keepCodesSafe')}
                        containerStyles={[styles.twoFactorAuthSection]}
                    >
                        <View style={styles.mv3}>
                            <RenderHTML html={translate('twoFactorAuth.codesLoseAccess')} />
                        </View>
                        <View style={[styles.twoFactorAuthCodesBox, styles.twoFactorAuthCodesBoxPadding({isExtraSmallScreenWidth, isSmallScreenWidth})]}>
                            {account?.isLoading ? (
                                <View style={styles.twoFactorLoadingContainer}>
                                    <ActivityIndicator />
                                </View>
                            ) : (
                                <>
                                    <View
                                        style={styles.twoFactorAuthCodesContainer}
                                        fsClass={CONST.FULLSTORY.CLASS.MASK}
                                    >
                                        {!!recoveryCodes &&
                                            recoveryCodes?.split(', ').map((code) => (
                                                <Text
                                                    style={styles.twoFactorAuthCode}
                                                    key={code}
                                                >
                                                    {code}
                                                </Text>
                                            ))}
                                    </View>
                                    {/* Gated like the Download button below, since without codes this copies an empty string */}
                                    {!!recoveryCodes && (
                                        <PressableWithDelayToggle
                                            text={translate('twoFactorAuth.copyCodes')}
                                            textChecked={translate('common.copied')}
                                            icon={icons.Copy}
                                            inline={false}
                                            onPress={async () => {
                                                const generation = copyGenerationRef.current;
                                                const didCopy = await Clipboard.setString(recoveryCodes);
                                                if (generation !== copyGenerationRef.current) {
                                                    return false;
                                                }
                                                if (!didCopy) {
                                                    return false;
                                                }
                                                setCodesAreCopied();
                                                announceStatus(translate('common.copied'));
                                                return true;
                                            }}
                                            styles={[styles.button, styles.buttonMedium, styles.twoFactorAuthCodesButton]}
                                            wrapperStyles={[styles.twoFactorAuthCodesButtonWrapper, styles.twoFactorAuthCodesButton]}
                                            textStyles={[styles.buttonMediumText]}
                                            tooltipText=""
                                            tooltipTextChecked=""
                                            accessibilityLabel={`${translate('twoFactorAuth.copy')}, ${translate('twoFactorAuth.stepCodes')}`}
                                            accessibilityLabelChecked={translate('common.copied')}
                                            sentryLabel={CONST.SENTRY_LABEL.TWO_FACTOR_AUTH.COPY_CODES}
                                        />
                                    )}
                                </>
                            )}
                        </View>
                    </Section>
                )}
                <FixedFooter style={[styles.mtAuto, styles.pt5]}>
                    {!!statusAnnouncement.text && (
                        <Text
                            key={statusAnnouncement.id}
                            role={CONST.ROLE.ALERT}
                            accessibilityLiveRegion="assertive"
                            style={styles.hiddenElementOutsideOfWindow}
                        >
                            {statusAnnouncement.text}
                        </Text>
                    )}
                    {!!recoveryCodes && !is2FAEnabled && (
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.TWO_FACTOR_AUTH.DOWNLOAD_CODES}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            size={CONST.BUTTON_SIZE.LARGE}
                            isDisabled={!isUserValidated}
                            onPress={() => {
                                localFileDownload(TWO_FACTOR_AUTH_RECOVERY_CODES_FILENAME, recoveryCodes, translate, undefined, undefined, false);
                                setCodesAreCopied();
                                announceStatus(translate('fileDownload.success.title'));
                                // PUSH on web so browser Back returns to the recovery codes. Native has no browser Back, so REPLACE.
                                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_VERIFY.path, backPath), {forceReplace: !isWeb});
                            }}
                        >
                            <Button.Text>{translate('twoFactorAuth.downloadCodes')}</Button.Text>
                        </Button>
                    )}
                </FixedFooter>
            </ScrollView>
        </TwoFactorAuthWrapper>
    );
}

export default DynamicTwoFactorAuthPage;
