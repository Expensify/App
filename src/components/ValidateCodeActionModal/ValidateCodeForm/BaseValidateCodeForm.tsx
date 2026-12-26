import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Text from '@components/Text';
import ValidateCodeCountdown from '@components/ValidateCodeCountdown';
import type {ValidateCodeCountdownHandle} from '@components/ValidateCodeCountdown/types';
import ValidateCodeInput from '@components/ValidateCodeInput';
import type {AutoCompleteVariant, ValidateCodeInputHandle} from '@components/ValidateCodeInput';
import {useWideRHPState} from '@components/WideRHPContextProvider';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useIsPastDate from '@hooks/useIsPastDate';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileSafari} from '@libs/Browser';
import {getLatestErrorField} from '@libs/ErrorUtils';
import isWindowReadyToFocus from '@libs/isWindowReadyToFocus';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {RootNavigatorParamList} from '@libs/Navigation/types';
import {isValidValidateCode} from '@libs/ValidationUtils';

import {clearValidateCodeActionError} from '@userActions/User';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Account} from '@src/types/onyx';
import type {Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import {getEmptyObject, isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ForwardedRef} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import {useFocusEffect, useNavigation} from '@react-navigation/native';
import React, {useCallback, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {AccessibilityInfo, View} from 'react-native';

type ValidateCodeFormHandle = {
    focus: () => void;
    focusLastSelected: () => void;
};

type ValidateCodeFormError = {
    validateCode?: TranslationPaths;
};

type ValidateCodeFormProps = {
    /** Specifies autocomplete hints for the system, so it can provide autofill */
    autoComplete?: AutoCompleteVariant;

    ref?: ForwardedRef<ValidateCodeFormHandle>;
    hasValidateCodeBeenSent?: boolean;

    /** The pending action of validateCode being sent
     * if not supplied, we will retrieve it from the validateCodeAction above: `validateCodeAction.pendingFields.validateCodeSent`
     */
    validatePendingAction?: PendingAction;

    /** The field where any validateCode error will be stored. e.g. if replacing a card and validateCode fails, it'll be stored in:
     * {"errorFields": {"replaceLostCard": {<timestamp>}}}
     * If replacing a virtual card, the errorField wil be 'reportVirtualCard', etc.
     * These values are set in the backend, please reach out to an internal engineer if you're adding a validate code modal to a flow.
     */
    validateCodeActionErrorField: string;

    validateError?: Errors;

    /** Shown under the input when the form mounts, like the form's own validation errors, until the user types a digit or submits. It stays when a new
     * code is sent. Unlike `validateError`, it shows before the user has submitted this form, e.g. when an earlier step rejected the code and this form
     * was opened to ask for a new one. */
    initialValidateCodeError?: TranslationPaths;
    /** Whether the code can be submitted again unchanged after validateError, because the request failed without using it up (ie the network dropped) */
    shouldAllowResubmittingSameCode?: boolean;

    /** Send failures are displayed without marking the code input invalid. */
    resendError?: Errors;

    /** Epoch-ms time before which the server rejects a new code, so resending stays disabled until then */
    resendAvailableAt?: number;
    handleSubmitForm: (validateCode: string) => void;
    buttonStyles?: StyleProp<ViewStyle>;
    clearError: () => void;

    /** Whether to show the verify button  */
    hideSubmitButton?: boolean;

    /** Text for the verify button  */
    submitButtonText?: string;

    /** Function is called when validate code modal is mounted and on validateCode resend */
    sendValidateCode: () => void | Promise<void>;

    isLoading?: boolean;
    shouldShowSkipButton?: boolean;
    handleSkipButtonPress?: () => void;

    /** Whether the modal is used as a page modal. Used to determine input auto focus timing. */
    isInPageModal?: boolean;
};

function BaseValidateCodeForm({
    autoComplete = CONST.AUTO_COMPLETE_VARIANTS.ONE_TIME_CODE,
    ref = () => {},
    hasValidateCodeBeenSent,
    validateCodeActionErrorField,
    validatePendingAction,
    validateError,
    initialValidateCodeError,
    shouldAllowResubmittingSameCode = false,
    resendError,
    resendAvailableAt,
    handleSubmitForm,
    clearError,
    sendValidateCode,
    buttonStyles,
    hideSubmitButton,
    submitButtonText,
    isLoading,
    shouldShowSkipButton = false,
    handleSkipButtonPress,
    isInPageModal = false,
}: ValidateCodeFormProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {wideRHPRouteKeys} = useWideRHPState();
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const navigation = useNavigation<PlatformStackNavigationProp<RootNavigatorParamList>>();
    const [formError, setFormError] = useState<ValidateCodeFormError>({});
    const [shouldShowInitialValidateCodeError, setShouldShowInitialValidateCodeError] = useState(!!initialValidateCodeError);
    const [validateCode, setValidateCode] = useState('');
    const [submittedValidateCode, setSubmittedValidateCode] = useState('');

    const inputValidateCodeRef = useRef<ValidateCodeInputHandle>(null);
    const [account = getEmptyObject<Account>()] = useOnyx(ONYXKEYS.ACCOUNT);

    const hasResendBecomeAvailable = useIsPastDate(resendAvailableAt);
    const isResendThrottled = !!resendAvailableAt && !hasResendBecomeAvailable;
    const shouldDisableResendValidateCode = !!isOffline || account?.isLoading || isResendThrottled;
    const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const [canShowError, setCanShowError] = useState<boolean>(false);
    const [validateCodeAction] = useOnyx(ONYXKEYS.VALIDATE_ACTION_CODE);
    const lastValidateCodeRequestedAt = validateCodeAction?.lastValidateCodeRequestedAt;
    // A code is sent (or resumed) on mount and re-sent on resend, so the resend countdown is running whenever a code was recently requested.
    const [isCountdownRunning, setIsCountdownRunning] = useState(true);
    // 'throttled' while the server rejects new codes, until resend is usable again, then 'ended' until the next resend
    const [resendThrottleStatus, setResendThrottleStatus] = useState<'none' | 'throttled' | 'ended'>('none');
    const latestValidateCodeError = getLatestErrorField(validateCodeAction, validateCodeActionErrorField);
    const defaultValidateCodeError = getLatestErrorField(validateCodeAction, 'actionVerified');
    // A request stamps `lastValidateCodeRequestedAt` and reverts it to null on failure, so a present timestamp with no in-flight request and no error means the code was sent successfully.
    const isCodeSentSuccessfully = !!lastValidateCodeRequestedAt && !validateCodeAction?.isLoading && isEmptyObject(defaultValidateCodeError);
    // Flows that supply `hasValidateCodeBeenSent` track the validateCode outside VALIDATE_ACTION_CODE; otherwise reflect whether a code was sent successfully.
    const validateCodeSent = hasValidateCodeBeenSent ?? isCodeSentSuccessfully;
    const countdownRef = useRef<ValidateCodeCountdownHandle | null>(null);
    const isFirstCountdownRunRef = useRef(true);

    const clearDefaultValidationCodeError = () => {
        // Clear "Failed to send validateCode" error

        if (isEmptyObject(defaultValidateCodeError)) {
            return;
        }
        clearValidateCodeActionError('actionVerified');
    };

    useImperativeHandle(ref, () => ({
        focus() {
            inputValidateCodeRef.current?.focus();
        },
        focusLastSelected() {
            if (!inputValidateCodeRef.current) {
                return;
            }
            if (focusTimeoutRef.current) {
                clearTimeout(focusTimeoutRef.current);
            }
            focusTimeoutRef.current = setTimeout(() => {
                inputValidateCodeRef.current?.focusLastSelected();
            }, CONST.ANIMATED_TRANSITION);
        },
    }));

    useFocusEffect(
        useCallback(() => {
            if (!inputValidateCodeRef.current) {
                return;
            }
            if (focusTimeoutRef.current) {
                clearTimeout(focusTimeoutRef.current);
            }

            // On mobile Safari, focus must be synchronous to trigger the keyboard.
            if (isMobileSafari()) {
                inputValidateCodeRef.current?.focusLastSelected();
                return;
            }

            // Android only opens the soft keyboard once the app window has focus.
            let didFocus = false;
            let isCancelled = false;
            const focusOnce = () => {
                if (didFocus) {
                    return;
                }
                didFocus = true;
                isWindowReadyToFocus().then(() => {
                    // Skip if the screen lost focus while the window-ready promise was pending, to avoid stealing focus.
                    if (isCancelled) {
                        return;
                    }
                    inputValidateCodeRef.current?.focusLastSelected();
                });
            };

            const unsubscribeTransitionEnd = navigation?.addListener?.('transitionEnd', (event) => {
                if (event?.data?.closing) {
                    return;
                }
                focusOnce();
            });

            // Fallback in case `transitionEnd` does not fire.
            focusTimeoutRef.current = setTimeout(focusOnce, CONST.SCREEN_TRANSITION_END_TIMEOUT);

            return () => {
                isCancelled = true;
                unsubscribeTransitionEnd?.();
                if (focusTimeoutRef.current) {
                    clearTimeout(focusTimeoutRef.current);
                }
            };
        }, [navigation]),
    );

    useEffect(() => {
        if (!isCountdownRunning) {
            return;
        }
        // On the initial run, the countdown is seeded with the resumed `initialTimeRemaining`; only reset to the full delay on later restarts (e.g. manual resend).
        if (isFirstCountdownRunRef.current) {
            isFirstCountdownRunRef.current = false;
            return;
        }

        countdownRef.current?.resetCountdown();
    }, [isCountdownRunning]);

    useEffect(() => {
        if (!validateCodeSent) {
            return;
        }
        AccessibilityInfo.announceForAccessibility(translate('validateCodeModal.successfulNewCodeRequest'));
    }, [validateCodeSent, translate]);

    useEffect(() => {
        if (!validateCodeSent) {
            return;
        }
        // Delay prevents the input from gaining focus before the RHP slide-out animation finishes,
        // which would cause issues with the RHP sliding out smoothly and flickering of the wide RHP in the background.
        if ((wideRHPRouteKeys.length > 0 && !isMobileSafari()) || isInPageModal) {
            focusTimeoutRef.current = setTimeout(() => {
                inputValidateCodeRef.current?.clear();
            }, CONST.ANIMATED_TRANSITION);
        } else {
            inputValidateCodeRef.current?.clear();
        }
    }, [validateCodeSent, wideRHPRouteKeys.length, isInPageModal]);

    /**
     * Request a validateCode be sent to verify this contact method
     */
    const resendValidateCode = () => {
        setCanShowError(false);
        sendValidateCode();
        inputValidateCodeRef.current?.clear();
        countdownRef.current?.resetCountdown();
        setIsCountdownRunning(true);

        // The countdown announces its own expiry, so the throttle announcement must not repeat it
        setResendThrottleStatus('none');
    };

    /**
     * Handle text input and clear formError upon text change
     */
    const onTextInput = (text: string) => {
        setValidateCode(text);
        setFormError({});

        // Sending a new code clears the input with an empty value, and the initial error has to stay then because it explains why a new code was sent
        if (text) {
            setShouldShowInitialValidateCodeError(false);
        }

        if (!isEmptyObject(validateError) || !isEmptyObject(latestValidateCodeError)) {
            // Clear flow specific error
            clearError();

            // Clear "incorrect validateCode code" error
            clearValidateCodeActionError(validateCodeActionErrorField);
        }
    };

    // latestValidateCodeError only holds an error related to bad validateCode
    // while validateError holds flow-specific errors
    const finalValidateError = !isEmptyObject(latestValidateCodeError) ? latestValidateCodeError : validateError;

    // The form submits on its own once the code is complete, so Verify would resend a code the server just rejected and use up another try
    const isRejectedCodeUnchanged = !!submittedValidateCode && validateCode === submittedValidateCode && !isEmptyObject(finalValidateError) && !shouldAllowResubmittingSameCode;

    /**
     * Check that all the form fields are valid, then trigger the submit callback
     */
    const validateAndSubmitForm = () => {
        // Verify is disabled in this case, but pressing Enter in the code input still lands here
        if (isRejectedCodeUnchanged) {
            return;
        }

        // Clear flow specific error
        clearError();

        // Clear "incorrect validateCode code" error
        clearValidateCodeActionError(validateCodeActionErrorField);

        clearDefaultValidationCodeError();
        setCanShowError(true);
        setShouldShowInitialValidateCodeError(false);
        if (!validateCode.trim()) {
            setFormError({validateCode: 'validateCodeForm.error.pleaseFillSecurityCode'});
            return;
        }

        if (!isValidValidateCode(validateCode)) {
            setFormError({validateCode: 'validateCodeForm.error.incorrectSecurityCode'});
            return;
        }

        setFormError({});
        setSubmittedValidateCode(validateCode);
        handleSubmitForm(validateCode);
    };

    // Only this form's own input validation goes under the input. Server errors from the flow are shown above the submit button, and `account.errors` belongs to sign-in, so a
    // stale sign-in error would otherwise show up here in an unrelated flow.
    let errorText = '';
    if (canShowError && formError?.validateCode) {
        errorText = translate(formError.validateCode);
    } else if (shouldShowInitialValidateCodeError && initialValidateCodeError) {
        errorText = translate(initialValidateCodeError);
    }

    // The server rejects new codes until resendAvailableAt, so the countdown is stopped and the disabled link shows instead.
    // Stopping it, rather than only hiding it, lets the link become usable as soon as the server accepts new codes again.
    if (isResendThrottled && resendThrottleStatus !== 'throttled') {
        setIsCountdownRunning(false);
        setResendThrottleStatus('throttled');
    }

    // The throttle can end while the user is offline, so this waits until resend is actually usable. The status stays 'ended'
    // afterwards, so going offline and back online again doesn't repeat the announcement.
    if (resendThrottleStatus === 'throttled' && !shouldDisableResendValidateCode) {
        setResendThrottleStatus('ended');
    }

    // The stopped countdown can't announce its expiry, so screen reader users hear it here once they can request a new code again
    useAccessibilityAnnouncement(translate('validateCodeForm.timeExpiredAnnouncement'), resendThrottleStatus === 'ended', {
        shouldAnnounceOnNative: true,
        shouldAnnounceOnWeb: true,
    });

    const shouldShowTimer = isCountdownRunning && !isOffline;

    const handleCountdownFinish = () => {
        setIsCountdownRunning(false);
    };

    const codeSendError = !isEmptyObject(resendError) ? resendError : defaultValidateCodeError;
    const shouldShowValidateError = canShowError && !isEmptyObject(finalValidateError);

    // The disabled link needs an explanation once the user dismisses the send error, or when a validate error is shown in its place
    const shouldShowThrottledMessage = isResendThrottled && (shouldShowValidateError || isEmptyObject(codeSendError));
    return (
        <>
            <ValidateCodeInput
                autoComplete={autoComplete}
                ref={inputValidateCodeRef}
                name="validateCode"
                value={validateCode}
                onChangeText={onTextInput}
                errorText={errorText}
                hasError={shouldShowValidateError}
                onFulfill={validateAndSubmitForm}
                autoFocus={false}
            />
            {shouldShowTimer && (
                <View style={[styles.mt5, styles.flexRow, styles.renderHTML]}>
                    <ValidateCodeCountdown
                        ref={countdownRef}
                        requestedAt={hasValidateCodeBeenSent !== undefined ? undefined : lastValidateCodeRequestedAt}
                        onCountdownFinish={handleCountdownFinish}
                    />
                </View>
            )}
            <OfflineWithFeedback
                pendingAction={validateCodeAction?.pendingFields?.actionVerified}
                errorRowStyles={[styles.mt2]}
                onClose={() => clearValidateCodeActionError(validateCodeActionErrorField)}
            >
                {!shouldShowTimer && (
                    <View style={[styles.mt5, styles.dFlex, styles.flexColumn, styles.alignItemsStart]}>
                        <PressableWithFeedback
                            disabled={shouldDisableResendValidateCode}
                            style={[styles.mr1]}
                            onPress={resendValidateCode}
                            underlayColor={theme.componentBG}
                            hoverDimmingValue={1}
                            pressDimmingValue={0.2}
                            role={CONST.ROLE.BUTTON}
                            accessibilityLabel={translate('validateCodeForm.securityCodeNotReceived')}
                            sentryLabel={CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}
                        >
                            <Text style={[StyleUtils.getDisabledLinkStyles(shouldDisableResendValidateCode)]}>{translate('validateCodeForm.securityCodeNotReceived')}</Text>
                        </PressableWithFeedback>
                        {shouldShowThrottledMessage && <Text style={[styles.textLabelSupporting, styles.mt2]}>{translate('validateCodeForm.error.tooManyAttempts')}</Text>}
                    </View>
                )}
            </OfflineWithFeedback>
            <View
                role={CONST.ROLE.STATUS}
                accessibilityLiveRegion="polite"
            >
                {!!validateCodeSent && (
                    <DotIndicatorMessage
                        type="success"
                        style={[styles.mt6, styles.flex0]}
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        messages={{0: translate('validateCodeModal.successfulNewCodeRequest')}}
                    />
                )}
            </View>

            <OfflineWithFeedback
                shouldDisplayErrorAbove
                pendingAction={validatePendingAction}
                errors={shouldShowValidateError ? finalValidateError : codeSendError}
                errorRowStyles={[styles.mt2, styles.textWrap]}
                onClose={() => {
                    clearError();
                    if (!isEmptyObject(validateCodeAction?.errorFields) && validateCodeActionErrorField) {
                        clearValidateCodeActionError(validateCodeActionErrorField);
                    }
                    clearDefaultValidationCodeError();
                }}
                style={buttonStyles}
            >
                {shouldShowSkipButton && (
                    <Button
                        onPress={handleSkipButtonPress}
                        style={[styles.mt4]}
                        size={CONST.BUTTON_SIZE.LARGE}
                        sentryLabel={CONST.SENTRY_LABEL.VALIDATE_CODE.SKIP}
                    >
                        <Button.Text>{translate('common.skip')}</Button.Text>
                    </Button>
                )}
                {!hideSubmitButton && (
                    <ButtonDisabledWhenOffline
                        onPress={validateAndSubmitForm}
                        style={[shouldShowSkipButton ? styles.mt3 : styles.mt4]}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        isLoading={account?.isLoading || isLoading}
                        isDisabled={isRejectedCodeUnchanged}
                        sentryLabel={CONST.SENTRY_LABEL.VALIDATE_CODE.VERIFY}
                    >
                        <Button.Text>{submitButtonText ?? translate('common.verify')}</Button.Text>
                    </ButtonDisabledWhenOffline>
                )}
            </OfflineWithFeedback>
        </>
    );
}

export type {ValidateCodeFormProps, ValidateCodeFormHandle};

export default BaseValidateCodeForm;
