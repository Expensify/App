import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import SAMLLoadingIndicator from '@components/SAMLLoadingIndicator';
import ScreenWrapper from '@components/ScreenWrapper';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useAppState from '@hooks/useAppState';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import getPlatform from '@libs/getPlatform';
import Log from '@libs/Log';
import {getNativeSAMLCallbackCode, redeemNativeSAMLCode, startNativeSAMLAttempt} from '@libs/NativeSAMLHandoff.native';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import Visibility from '@libs/Visibility';

import {clearSignInData, setAccountError, setIsAuthenticatingWithShortLivedToken, signInWithShortLivedAuthToken} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {authTokenSelector} from '@src/selectors/Session';

import type {SeverityLevel} from '@sentry/react-native';
import type {AppStateStatus} from 'react-native';

import * as Sentry from '@sentry/react-native';
import {dismissAuthSession, openAuthSessionAsync} from 'expo-web-browser';
import React, {useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';

import handleSAMLLoginError from './handleSAMLLoginError';

type AuthSessionDismissReason = 'exit' | 'unmount';
type ExitSAMLFlowReason = 'cancel' | 'error' | 'back';
type PendingSAMLExchange = {code: string; codeVerifier: string; login: string};

/**
 * Sentry breadcrumbs around the in-app auth session. The SSO sheet crashes inside its own dismissal after a long
 * background (Sentry APP-2SC), and these crumbs record the order of cancel / goBack / dismiss and how long the app was
 * backgrounded.
 */
function addBreadcrumb(message: string, data?: Record<string, string | number | boolean | undefined>, level: SeverityLevel = 'info'): void {
    Sentry.addBreadcrumb({
        message: `[SAML auth session] ${message}`,
        category: CONST.TELEMETRY.BREADCRUMB_CATEGORY_SAML_AUTH_SESSION,
        level,
        data,
    });
}

function msSince(startedAt: number | null): number | undefined {
    return startedAt === null ? undefined : Date.now() - startedAt;
}

function SAMLSignInPage() {
    const [credentials] = useOnyx(ONYXKEYS.CREDENTIALS);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});
    const [lastVisitedPath] = useOnyx(ONYXKEYS.LAST_VISITED_PATH);
    const {translate} = useLocalize();
    const startedLogin = useRef<string | null>(null);
    const [isFinalizingSignIn, setIsFinalizingSignIn] = useState(false);
    const hasStartedFinalSignIn = useRef(false);
    const isMounted = useRef(false);
    const isAuthSessionOpen = useRef(false);
    const hasExitedSAMLFlow = useRef(false);
    const authSessionOpenedAt = useRef<number | null>(null);
    const backgroundedAt = useRef<number | null>(null);
    const lastBackgroundMs = useRef<number | undefined>(undefined);
    const pendingExchange = useRef<PendingSAMLExchange | null>(null);
    const exchangeController = useRef<AbortController | null>(null);
    const attemptID = useRef('');
    const foregroundedAt = useRef<number | null>(null);
    const backgroundCount = useRef(0);
    const totalBackgroundMs = useRef(0);
    const wasAuthSessionOpenWhenBackgrounded = useRef(false);

    // The person is signed out while the sheet is open, so the login is what matches these logs to the server's SAML logs
    const getAuthSessionLogParams = () => ({
        attemptID: attemptID.current,
        login: startedLogin.current ?? undefined,
        openForMs: msSince(authSessionOpenedAt.current),
        lastBackgroundMs: lastBackgroundMs.current,
        backgroundCount: backgroundCount.current,
        totalBackgroundMs: totalBackgroundMs.current,
    });

    // An in-app browser left open blocks the next sign-in attempt from opening one, and only iOS can close it.
    const dismissOpenAuthSession = (reason: AuthSessionDismissReason) => {
        if (!isAuthSessionOpen.current || getPlatform() !== CONST.PLATFORM.IOS) {
            return;
        }
        isAuthSessionOpen.current = false;
        addBreadcrumb('dismiss', {reason, openForMs: msSince(authSessionOpenedAt.current)});
        Log.info('SAMLSignInPage - Closing the auth session', false, {
            attemptID: attemptID.current,
            login: startedLogin.current ?? undefined,
            reason,
            openForMs: msSince(authSessionOpenedAt.current),
        });
        dismissAuthSession();
    };

    const handleExitSAMLFlow = (reason: ExitSAMLFlowReason, errorMessage?: string) => {
        // Closing a stuck in-app browser settles its promise, which lands here a second time.
        if (hasExitedSAMLFlow.current) {
            return;
        }
        // Final sign-in can update the session before React hides the Back button.
        if (reason === 'back' && hasStartedFinalSignIn.current) {
            return;
        }
        hasExitedSAMLFlow.current = true;
        pendingExchange.current = null;
        exchangeController.current?.abort();
        dismissOpenAuthSession('exit');

        setIsAuthenticatingWithShortLivedToken(false);
        Navigation.isNavigationReady().then(() => {
            addBreadcrumb('goBack', {reason, openForMs: msSince(authSessionOpenedAt.current), lastBackgroundMs: lastBackgroundMs.current});
            Navigation.goBack();
            clearSignInData();
            if (errorMessage) {
                setAccountError(errorMessage);
            }
        });
    };

    useAndroidBackButtonHandler(() => {
        handleExitSAMLFlow('back');
        return true;
    });

    const completeSAMLSignIn = async ({code, codeVerifier, login}: PendingSAMLExchange) => {
        const controller = new AbortController();
        exchangeController.current = controller;
        let failureMessage = 'SAMLSignInPage - Could not redeem the native SAML code';
        try {
            const shortLivedAuthToken = await redeemNativeSAMLCode(code, codeVerifier, controller.signal);
            if (controller.signal.aborted) {
                return;
            }
            exchangeController.current = null;
            hasStartedFinalSignIn.current = true;
            setIsFinalizingSignIn(true);
            Log.info('SAMLSignInPage - Successfully received shortLivedAuthToken. Signing in...', false, getAuthSessionLogParams());
            failureMessage = 'SAMLSignInPage - Could not finish sign-in with shortLivedAuthToken';
            const response = await signInWithShortLivedAuthToken(shortLivedAuthToken, authToken, true, lastVisitedPath, login);
            if (response?.jsonCode === CONST.JSON_CODE.SUCCESS) {
                return;
            }
            Log.hmmm(failureMessage, {...getAuthSessionLogParams(), jsonCode: response?.jsonCode});
        } catch {
            if (controller.signal.aborted || !isMounted.current) {
                return;
            }
            Log.hmmm(failureMessage, getAuthSessionLogParams());
        }
        exchangeController.current = null;
        if (isMounted.current) {
            handleExitSAMLFlow('error', translate('common.error.login'));
        }
    };

    useAppState({
        onAppStateChange: (nextAppState: AppStateStatus) => {
            if (nextAppState === CONST.APP_STATE.BACKGROUND) {
                backgroundedAt.current = Date.now();
                // The browser can close before the app returns from an authenticator app.
                wasAuthSessionOpenWhenBackgrounded.current = isAuthSessionOpen.current;
                addBreadcrumb('background', {authSessionOpen: isAuthSessionOpen.current});
                return;
            }
            if (nextAppState !== CONST.APP_STATE.ACTIVE) {
                return;
            }
            if (backgroundedAt.current !== null) {
                lastBackgroundMs.current = Date.now() - backgroundedAt.current;
                backgroundedAt.current = null;
                foregroundedAt.current = Date.now();
                if (wasAuthSessionOpenWhenBackgrounded.current) {
                    backgroundCount.current += 1;
                    totalBackgroundMs.current += lastBackgroundMs.current;
                }
                addBreadcrumb('foreground', {elapsedMs: lastBackgroundMs.current, authSessionOpen: isAuthSessionOpen.current});
            }
            if (pendingExchange.current) {
                const exchange = pendingExchange.current;
                pendingExchange.current = null;
                completeSAMLSignIn(exchange);
            }
        },
    });

    useEffect(() => {
        isMounted.current = true;
        return () => {
            isMounted.current = false;
            const shouldResetSignIn = !!pendingExchange.current || !!exchangeController.current || isAuthSessionOpen.current;
            pendingExchange.current = null;
            exchangeController.current?.abort();
            addBreadcrumb('unmount', {authSessionOpen: isAuthSessionOpen.current});
            dismissOpenAuthSession('unmount');
            if (shouldResetSignIn) {
                setIsAuthenticatingWithShortLivedToken(false);
            }
        };
    }, []);

    useEffect(() => {
        const login = credentials?.login;
        if (hasExitedSAMLFlow.current || isFinalizingSignIn) {
            return;
        }
        if (startedLogin.current && startedLogin.current !== login) {
            handleExitSAMLFlow('error', translate('common.error.login'));
            return;
        }
        if (!login) {
            handleSAMLLoginError(translate('common.error.email'), true);
            return;
        }
        if (startedLogin.current) {
            return;
        }
        startedLogin.current = login;

        startNativeSAMLAttempt(login)
            .then(async ({startURL, callbackURL, useHTTPSCallback, state, codeVerifier}) => {
                if (!isMounted.current || hasExitedSAMLFlow.current) {
                    return;
                }
                // Reconnect can run with an expired session when the browser returns.
                setIsAuthenticatingWithShortLivedToken(true);
                isAuthSessionOpen.current = true;
                authSessionOpenedAt.current = Date.now();
                lastBackgroundMs.current = undefined;
                foregroundedAt.current = null;
                attemptID.current = rand64();
                addBreadcrumb('open');
                // Send this immediately so attempts that end without a result can still be tracked.
                Log.info('SAMLSignInPage - Opening the auth session', true, getAuthSessionLogParams());
                const response = await openAuthSessionAsync(startURL, callbackURL, {preferUniversalLinks: useHTTPSCallback});
                if (!isMounted.current || hasExitedSAMLFlow.current) {
                    return;
                }

                isAuthSessionOpen.current = false;
                addBreadcrumb('result', {type: response.type, openForMs: msSince(authSessionOpenedAt.current), lastBackgroundMs: lastBackgroundMs.current});
                if (response.type !== 'success') {
                    const error = 'error' in response && typeof response.error === 'string' ? response.error : undefined;
                    // iOS reports the same error for a system dismissal and a person tapping Cancel.
                    Log.hmmm('SAMLSignInPage - Auth session closed without a successful result', {
                        ...getAuthSessionLogParams(),
                        type: response.type,
                        error,
                        appState: AppState.currentState,
                        isInBackground: backgroundedAt.current !== null,
                        foregroundForMs: msSince(foregroundedAt.current),
                    });
                    handleExitSAMLFlow('cancel');
                    return;
                }

                const code = getNativeSAMLCallbackCode(response.url, callbackURL, state);
                if (!code) {
                    Log.hmmm('SAMLSignInPage - Browser returned without a matching SAML code', getAuthSessionLogParams());
                    handleExitSAMLFlow('error', translate('common.error.login'));
                    return;
                }

                const exchange = {code, codeVerifier, login};
                // iOS cancels requests sent before the app becomes active.
                if (!Visibility.isVisible()) {
                    Log.info('SAMLSignInPage - Received SAML code while the app is not active. Waiting to sign in...', false, getAuthSessionLogParams());
                    pendingExchange.current = exchange;
                    return;
                }
                await completeSAMLSignIn(exchange);
            })
            .catch(() => {
                if (!isMounted.current || hasExitedSAMLFlow.current) {
                    return;
                }
                isAuthSessionOpen.current = false;
                addBreadcrumb('error', {reason: 'open', openForMs: msSince(authSessionOpenedAt.current)}, 'warning');
                Log.hmmm('SAMLSignInPage - Could not open the auth session', getAuthSessionLogParams());
                handleExitSAMLFlow('error', translate('common.error.login'));
            });
    }, [credentials?.login, completeSAMLSignIn, handleExitSAMLFlow, isFinalizingSignIn, translate]);

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator={false}
            includeSafeAreaPaddingBottom={false}
            testID="SAMLSignInPage"
        >
            {!isFinalizingSignIn && (
                <HeaderWithBackButton
                    title=""
                    onBackButtonPress={() => handleExitSAMLFlow('back')}
                />
            )}
            <FullPageOfflineBlockingView>
                <SAMLLoadingIndicator />
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default SAMLSignInPage;
