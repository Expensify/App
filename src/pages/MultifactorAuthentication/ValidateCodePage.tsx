import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {useMultifactorAuthentication, useMultifactorAuthenticationActions, useMultifactorAuthenticationState} from '@components/MultifactorAuthentication/Context';
import addMFABreadcrumb from '@components/MultifactorAuthentication/observability/breadcrumbs';
import useMFACancelOnEscape from '@components/MultifactorAuthentication/useMFACancelOnEscape';
import MultifactorAuthenticationValidateCodeResendButton from '@components/MultifactorAuthentication/ValidateCodeResendButton';
import type {MultifactorAuthenticationValidateCodeResendButtonHandle} from '@components/MultifactorAuthentication/ValidateCodeResendButton';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import ValidateCodeInput from '@components/ValidateCodeInput';
import type {ValidateCodeInputHandle} from '@components/ValidateCodeInput';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';
import useThemeStyles from '@hooks/useThemeStyles';

import AccountUtils from '@libs/AccountUtils';
import {getLatestErrorField, getLatestErrorMessage} from '@libs/ErrorUtils';
import VALUES from '@libs/MultifactorAuthentication/VALUES';
import {isValidValidateCode} from '@libs/ValidationUtils';

import {clearAccountMessages} from '@userActions/Session';
import {clearValidateCodeActionError, requestValidateCodeAction} from '@userActions/User';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

type FormError = {
    inputCode?: TranslationPaths;
};

function MultifactorAuthenticationValidateCodePage() {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();

    // Onyx data
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [validateActionCode] = useOnyx(ONYXKEYS.VALIDATE_ACTION_CODE);
    const contactMethod = usePrimaryContactMethod();

    // Local state
    const [inputCode, setInputCode] = useState('');
    const [formError, setFormError] = useState<FormError>({});
    const [canShowError, setCanShowError] = useState<boolean>(false);
    const {requestCancel} = useMultifactorAuthentication();

    const {dispatch} = useMultifactorAuthenticationActions();
    const {continuableError, isCancelConfirmVisible} = useMultifactorAuthenticationState();

    // Refs
    const inputRef = useRef<ValidateCodeInputHandle>(null);
    const resendButtonRef = useRef<MultifactorAuthenticationValidateCodeResendButtonHandle>(null);
    const hasClearedInitialErrorsRef = useRef(false);

    // Derived state
    const hasAccountError = !!account && !isEmptyObject(account?.errors);
    const hasContinuableError = !!continuableError;
    const isValidateCodeFormSubmitting = AccountUtils.isValidateCodeFormSubmitting(account);
    const shouldDisableResendCode = isOffline ?? account?.isLoading;
    const validateCodeActionError = getLatestErrorField(validateActionCode, 'actionVerified');
    const hasValidateCodeActionError = !isEmptyObject(validateCodeActionError);
    const hasError = hasAccountError || hasContinuableError || hasValidateCodeActionError;
    const errorMessage = getErrorMessage();

    function getErrorMessage() {
        // Rate limit or other backend error when sending/resending the validate code
        if (hasValidateCodeActionError) {
            return Object.values(validateCodeActionError).at(0);
        }
        // Invalid validate code submitted by the user
        if (hasContinuableError) {
            return translate('validateCodeForm.error.incorrectSecurityCode');
        }
        // Generic account/session error (e.g. stale errors from a previous flow)
        return getLatestErrorMessage(account);
    }

    // Check if this page can handle the continuable error, if not convert to regular error
    useEffect(() => {
        if (!continuableError) {
            return;
        }

        if (continuableError.reason !== VALUES.REASON.CLIENT_ERRORS.INVALID_VALIDATE_CODE) {
            // Cannot handle this error - convert to regular error which will stop the flow
            dispatch({type: 'SET_ERROR', payload: continuableError});
        }
    }, [continuableError, dispatch]);

    // Auto-blur on error
    useEffect(() => {
        if (!(inputRef.current && hasError && (session?.autoAuthState === CONST.AUTO_AUTH_STATE.FAILED || account?.isLoading))) {
            return;
        }
        inputRef.current.blur();
    }, [account?.isLoading, session?.autoAuthState, hasError]);

    // Clear input when code is reset
    useEffect(() => {
        if (!inputRef.current || inputCode.length > 0) {
            return;
        }
        inputRef.current.clear();
    }, [inputCode.length]);

    // Clear any pre-existing errors on mount
    useEffect(() => {
        if (hasClearedInitialErrorsRef.current || !account?.errors) {
            return;
        }
        hasClearedInitialErrorsRef.current = true;
        clearAccountMessages();
    }, [account?.errors]);

    // Clear client-side formError when a backend error arrives so both don't show simultaneously.
    // Clearing state (not just hiding) avoids stale errors if hasError later becomes false without user input.
    useEffect(() => {
        if (!hasError) {
            return;
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect -- derived-state reset; formError is not in this effect's deps, so writing it cannot re-trigger the effect
        setFormError({});
    }, [hasError]);

    /**
     * Handle code input and clear formError upon text change
     */
    const onCodeInput = (text: string) => {
        setFormError({});
        setCanShowError(false);
        setInputCode(text);

        // Clear backend errors
        if (account?.errors) {
            clearAccountMessages();
        }

        // Clear continuable error when user starts typing after an error
        if (continuableError) {
            dispatch({type: 'CLEAR_CONTINUABLE_ERROR'});
        }
    };

    const resendValidationCode = () => {
        if (hasValidateCodeActionError) {
            clearValidateCodeActionError('actionVerified');
        }
        addMFABreadcrumb('Validate code resend requested');
        requestValidateCodeAction({email: contactMethod, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.REGISTER_AUTHENTICATION_KEY});
        inputRef.current?.clear();
        setInputCode('');
        setFormError({});
        setCanShowError(false);
        resendButtonRef.current?.resetCountdown();
    };

    /**
     * Validate and submit form
     */
    const validateAndSubmitForm = () => {
        // Check if already loading
        if (account?.isLoading) {
            return;
        }

        // Clear backend errors before validation
        if (account?.errors) {
            clearAccountMessages();
        }

        setCanShowError(true);

        // Blur input
        if (inputRef.current) {
            inputRef.current.blur();
        }

        // Validate input
        if (!inputCode.trim()) {
            setFormError({inputCode: 'validateCodeForm.error.pleaseFillSecurityCode'});
            return;
        }

        if (!isValidValidateCode(inputCode)) {
            setFormError({inputCode: 'validateCodeForm.error.incorrectSecurityCode'});
            return;
        }

        // Clear errors before submit
        setFormError({});

        // Set validate code in state context - the process function will handle the rest
        dispatch({type: 'SET_VALIDATE_CODE', payload: inputCode});
    };

    const interceptFocusTrapEscape = useMFACancelOnEscape();

    return (
        <ScreenWrapper
            testID={MultifactorAuthenticationValidateCodePage.displayName}
            focusTrapSettings={{
                // Turn the trap off while the cancel confirmation modal is up so it can't swallow
                // the modal's clicks, and back on when it closes. See https://github.com/Expensify/App/issues/93193
                active: isCancelConfirmVisible ? false : undefined,
                focusTrapOptions: {
                    escapeDeactivates: interceptFocusTrapEscape,
                },
            }}
        >
            <HeaderWithBackButtonAndTitle
                title={translate('multifactorAuthentication.letsVerifyItsYou')}
                onBackButtonPress={requestCancel}
            />
            <FullPageOfflineBlockingView>
                <Text style={[styles.m5, styles.mt3, styles.textNormal]}>{translate('contacts.enterSecurityCode', contactMethod)}</Text>
                <View style={[styles.mh5]}>
                    <ValidateCodeInput
                        autoComplete="one-time-code"
                        name="multifactorAuthenticationValidateCode"
                        value={inputCode}
                        onChangeText={onCodeInput}
                        onFulfill={validateAndSubmitForm}
                        errorText={canShowError && formError.inputCode ? translate(formError.inputCode) : ''}
                        hasError={hasError}
                        ref={inputRef}
                        maxLength={CONST.VALIDATE_CODE_LENGTH}
                    />
                    <MultifactorAuthenticationValidateCodeResendButton
                        ref={resendButtonRef}
                        shouldDisableResendCode={shouldDisableResendCode}
                        hasError={hasError}
                        resendButtonText="validateCodeForm.securityCodeNotReceived"
                        onResendValidationCode={resendValidationCode}
                    />
                </View>
                <View style={[styles.w100, styles.mtAuto]}>
                    {!!errorMessage && (
                        <FormHelpMessage
                            style={[styles.mh5]}
                            message={errorMessage}
                        />
                    )}
                    <ButtonDisabledWhenOffline
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE_VERIFY}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        style={[styles.w100, styles.ph5, styles.pb5, styles.mt4]}
                        onPress={validateAndSubmitForm}
                        isLoading={isValidateCodeFormSubmitting}
                    >
                        <Button.Text>{translate('common.verify')}</Button.Text>
                    </ButtonDisabledWhenOffline>
                </View>
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

MultifactorAuthenticationValidateCodePage.displayName = 'MultifactorAuthenticationValidateCodePage';

export default MultifactorAuthenticationValidateCodePage;
