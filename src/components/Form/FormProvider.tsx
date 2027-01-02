import {useInputBlurActions} from '@components/InputBlurContext';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import {getIsRestoringKeyboardFocus} from '@components/TextInput';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useDebounceNonReactive from '@hooks/useDebounceNonReactive';
import useIsFocusedRef from '@hooks/useIsFocusedRef';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePressLoading from '@hooks/usePressLoading';

import {isSafari} from '@libs/Browser';
import ComposerFocusManager from '@libs/ComposerFocusManager';
import {getLatestErrorMessage} from '@libs/ErrorUtils';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {CancelHandle} from '@libs/Navigation/TransitionTracker';
import {getIsOffline} from '@libs/NetworkState';
import {prepareValues} from '@libs/ValidationUtils';
import Visibility from '@libs/Visibility';

import {clearErrorFields, clearErrors, setDraftValues} from '@userActions/FormActions';

import CONST from '@src/CONST';
import type {OnyxFormDraftKey, OnyxFormKey} from '@src/ONYXKEYS';
import type {Form} from '@src/types/form';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import KeyboardUtils from '@src/utils/keyboard';

import type {ForwardedRef, ReactNode, RefObject} from 'react';
import type {NativeScrollEvent, NativeSyntheticEvent, StyleProp, TextInputSubmitEditingEvent, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import {deepEqual} from 'fast-equals';
import React, {createRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState} from 'react';

import type {FollowStoredValue, RegisterInput} from './FormContext';
import type {FormInputErrors, FormOnyxValues, FormProps, FormRef, FormWrapperRef, InputComponentBaseProps, InputRefs, ValueTypeKey} from './types';

import FormContext from './FormContext';
import FormWrapper from './FormWrapper';
import isNumericKeyboard from './isNumericKeyboard';
import isTabbingToInput from './isTabbingToInput';

// In order to prevent Checkbox focus loss when the user are focusing a TextInput and proceeds to toggle a CheckBox in web and mobile web.
// 200ms delay was chosen as a result of empirical testing.
// More details: https://github.com/Expensify/App/pull/16444#issuecomment-1482983426
const VALIDATE_DELAY = 200;

type GenericFormInputErrors = Partial<Record<string, string>>;
type InitialDefaultValue = false | Date | '' | [];

function getInitialValueByType(valueType?: ValueTypeKey): InitialDefaultValue {
    switch (valueType) {
        case 'string':
            return '';
        case 'boolean':
            return false;
        case 'date':
            return new Date();
        case 'stringList':
        case 'files':
        case 'listItems':
            return [];
        default:
            return '';
    }
}

type FormProviderProps<TFormID extends OnyxFormKey = OnyxFormKey> = FormProps<TFormID> & {
    children: ((props: {inputValues: FormOnyxValues<TFormID>}) => ReactNode) | ReactNode;
    validate?: (values: FormOnyxValues<TFormID>, translate: LocalizedTranslate) => FormInputErrors<TFormID>;

    /** Should validate function be called when input loose focus */
    shouldValidateOnBlur?: boolean;

    /** Returns true when a blur event must not mark the input touched or run blur validation, such as while an external picker is open */
    shouldSkipBlur?: () => boolean;

    /** Should validate function be called when the value of the input is changed */
    shouldValidateOnChange?: boolean;

    /** Whether to remove invisible characters from strings before validation and submission */
    shouldTrimValues?: boolean;

    submitButtonStyles?: StyleProp<ViewStyle>;

    /** Whether to apply flex to the submit button */
    submitFlexEnabled?: boolean;

    /** Whether button is disabled */
    isSubmitDisabled?: boolean;

    /** Whether HTML is allowed in form inputs */
    allowHTML?: boolean;

    /**
     * When true, FormProvider will not replace an existing custom validate() error for a field
     * with the generic HTML/invalid-character error. Required, length, and other custom rules
     * keep showing their own messages. Fields without a custom error still get HTML validation.
     */
    shouldPreserveCustomValidationErrors?: boolean;

    /** Whether to render the submit button above the footer. */
    shouldRenderFooterAboveSubmit?: boolean;

    /** Whether to render the footer above the alert, so the alert sits directly above the submit button */
    shouldRenderFooterAboveAlert?: boolean;

    isLoading?: boolean;
    addBottomSafeAreaPadding?: boolean;
    addOfflineIndicatorBottomSafeAreaPadding?: boolean;
    shouldSubmitButtonStickToBottom?: boolean;

    /** Fires at most once per frame during scrolling. */
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

    /** Use stricter HTML-like tag validation (e.g. blocks <✓>, <123>). */
    shouldUseStrictHtmlTagValidation?: boolean;

    /** Prevents the submit button from triggering blur on mouse down. */
    shouldPreventDefaultFocusOnPressSubmit?: boolean;

    /**
     * Controls how keyboard dismissal interacts with form submission.
     * - `DISMISS_THEN_SUBMIT` (default): waits for the keyboard to fully dismiss before calling `onSubmit`.
     * - `SUBMIT_AND_DISMISS`: calls `onSubmit` immediately while dismissing the keyboard in parallel via `dismissKeyboardAndExecute`.
     * - `SUBMIT_ONLY`: calls `onSubmit` immediately without any keyboard dismissal (navigation handles keyboard cleanup).
     */
    keyboardSubmitBehavior?: ValueOf<typeof CONST.KEYBOARD_SUBMIT_BEHAVIOR>;

    /** Callback fired synchronously when the user presses submit, before validation runs */
    onBeforeSubmit?: () => void;

    /**
     * Called instead of submitting when the user presses submit offline and the form passes validation, such as to explain why the form cannot go on. Passing it keeps the
     * submit button enabled offline. The connection is read at press time, so a submit right after the connection returns goes through. It receives
     * `submitNow`, which submits again without the press debounce, such as once the user asks to try again, and the validated values.
     */
    onSubmitWhenOffline?: (submitNow: () => void, values: FormOnyxValues<TFormID>) => void;

    /** Whether the confirm button should show a spinner immediately on press */
    shouldShowLoadingImmediatelyOnPress?: boolean;

    ref?: ForwardedRef<FormRef>;
    submitButtonAndFooterContainerStyles?: StyleProp<ViewStyle>;

    /** Styles for the submit button itself (`submitButtonStyles` targets the wrapping container) */
    submitButtonInnerStyles?: StyleProp<ViewStyle>;
};

function FormProvider({
    formID,
    validate,
    shouldValidateOnBlur = true,
    shouldSkipBlur,
    shouldValidateOnChange = true,
    children,
    enabledWhenOffline = false,
    onSubmit,
    shouldTrimValues = true,
    allowHTML = false,
    shouldPreserveCustomValidationErrors = false,
    isLoading: isOnyxLoading = false,
    shouldRenderFooterAboveSubmit = false,
    shouldUseStrictHtmlTagValidation = false,
    shouldPreventDefaultFocusOnPressSubmit = false,
    shouldHideFixErrorsAlert = false,
    shouldHideServerError = false,
    keyboardSubmitBehavior = CONST.KEYBOARD_SUBMIT_BEHAVIOR.DISMISS_THEN_SUBMIT,
    onBeforeSubmit,
    onSubmitWhenOffline,
    shouldShowLoadingImmediatelyOnPress = true,
    ref,
    ...rest
}: FormProviderProps) {
    const {isOffline} = useNetwork();
    const [formState] = useOnyx<OnyxFormKey, Form>(`${formID}`);
    const [draftValues] = useOnyx<OnyxFormDraftKey, Form>(`${formID}Draft`);
    const {preferredLocale, translate} = useLocalize();
    const inputRefs = useRef<InputRefs>({});
    const formWrapperRef = useRef<FormWrapperRef>(null);
    const touchedInputs = useRef<Record<string, boolean>>({});
    // Inputs that the user changed or the page reset, so a stored value that arrives later doesn't replace their value
    const editedInputs = useRef<Record<string, boolean>>({});
    const followingInputs = useRef<Record<string, boolean>>({});
    const [inputValues, setInputValues] = useState<Form>(() => ({...draftValues}));
    const previousDraftValues = useRef(draftValues);

    if (draftValues !== previousDraftValues.current) {
        previousDraftValues.current = draftValues;
        setInputValues({...inputValues, ...draftValues});
    }

    const [errors, setErrors] = useState<GenericFormInputErrors>({});
    const [errorAnnouncementKey, setErrorAnnouncementKey] = useState(0);
    const hasServerError = !!formState && !isEmptyObject(formState?.errors);
    const hasServerErrorFields = !!formState && !isEmptyObject(formState?.errorFields);
    const {setIsBlurred} = useInputBlurActions();
    const blurTransitionHandle = useRef<CancelHandle | null>(null);

    // Cancel any in-flight blur transition callback on unmount so it doesn't fire after the form is gone.
    useEffect(() => () => blurTransitionHandle.current?.cancel(), []);

    const errorMessage = formState && !shouldHideServerError ? getLatestErrorMessage(formState) : undefined;
    const isGeneralAlertVisible = ((!isEmptyObject(errors) || !isEmptyObject(formState?.errorFields)) && !shouldHideFixErrorsAlert) || !!errorMessage;
    const firstFieldErrorMessage = useMemo(() => {
        for (const errorMsg of Object.values(errors)) {
            if (errorMsg) {
                return errorMsg;
            }
        }
        return '';
    }, [errors]);

    useAccessibilityAnnouncement(firstFieldErrorMessage, !isGeneralAlertVisible && !!firstFieldErrorMessage && errorAnnouncementKey > 1, {
        shouldAnnounceOnNative: true,
        announcementKey: errorAnnouncementKey,
    });

    const onValidate = useCallback(
        (values: FormOnyxValues, shouldClearServerError = true) => {
            const trimmedStringValues = shouldTrimValues ? prepareValues(values) : values;

            if (shouldClearServerError && hasServerError) {
                clearErrors(formID);
            }
            if (hasServerErrorFields) {
                clearErrorFields(formID);
            }

            const validateErrors: GenericFormInputErrors = validate?.(trimmedStringValues, translate) ?? {};

            if (!allowHTML) {
                // Validate the input for html tags. It should supersede any other error unless
                // shouldPreserveCustomValidationErrors is set and the field already has a custom error.
                for (const [inputID, inputValue] of Object.entries(trimmedStringValues)) {
                    // If the input value is empty OR is non-string, we don't need to validate it for HTML tags
                    if (!inputValue || typeof inputValue !== 'string') {
                        continue;
                    }

                    if (shouldPreserveCustomValidationErrors && validateErrors[inputID]) {
                        continue;
                    }

                    const validateForHtmlTagRegex = shouldUseStrictHtmlTagValidation ? CONST.STRICT_VALIDATE_FOR_HTML_TAG_REGEX : CONST.VALIDATE_FOR_HTML_TAG_REGEX;
                    const foundHtmlTagIndex = inputValue.search(validateForHtmlTagRegex);
                    const leadingSpaceIndex = inputValue.search(CONST.VALIDATE_FOR_LEADING_SPACES_HTML_TAG_REGEX);

                    // Return early if there are no HTML characters
                    if (leadingSpaceIndex === -1 && foundHtmlTagIndex === -1) {
                        continue;
                    }

                    const matchedHtmlTags = inputValue.match(validateForHtmlTagRegex);
                    let isMatch = CONST.WHITELISTED_TAGS.some((regex) => regex.test(inputValue));
                    // Check for any matches that the original regex (foundHtmlTagIndex) matched
                    if (matchedHtmlTags) {
                        // Check if any matched inputs does not match in WHITELISTED_TAGS list and return early if needed.
                        for (const htmlTag of matchedHtmlTags) {
                            isMatch = CONST.WHITELISTED_TAGS.some((regex) => regex.test(htmlTag));
                            if (!isMatch) {
                                break;
                            }
                        }
                    }

                    if (isMatch && leadingSpaceIndex === -1) {
                        continue;
                    }

                    // Add a validation error here because it is a string value that contains HTML characters
                    validateErrors[inputID] = translate('common.error.invalidCharacter');
                }
            }

            if (typeof validateErrors !== 'object') {
                throw new Error('Validate callback must return an empty object or an object with shape {inputID: error}');
            }

            const touchedInputErrors = Object.fromEntries(Object.entries(validateErrors).filter(([inputID]) => touchedInputs.current[inputID]));

            // Compare against the latest committed errors via a functional update rather than the `errors` captured in this
            // closure. When a value is selected (e.g. an address suggestion) right after a blur, the delayed blur validation
            // sets the error before this validation runs; reading `errors` from the closure would still see the pre-error
            // (empty) snapshot, short-circuit the update, and leave the stale error showing (see
            // https://github.com/Expensify/App/issues/94519).
            setErrors((prevErrors) => (deepEqual(prevErrors, touchedInputErrors) ? prevErrors : touchedInputErrors));

            return touchedInputErrors;
        },
        [shouldTrimValues, formID, validate, translate, allowHTML, shouldPreserveCustomValidationErrors, shouldUseStrictHtmlTagValidation, hasServerError, hasServerErrorFields],
    );

    // When locales change from another session of the same account,
    // validate the form in order to update the error translations
    useEffect(() => {
        // Return since we only have issues with error translations
        if (Object.keys(errors).length === 0) {
            return;
        }

        // Prepare validation values
        const trimmedStringValues = shouldTrimValues ? prepareValues(inputValues) : inputValues;

        // Validate in order to make sure the correct error translations are displayed,
        // making sure to not clear server errors if they exist
        onValidate(trimmedStringValues, !hasServerError);

        // Only run when locales change
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preferredLocale]);

    /** @param inputID - The inputID of the input being touched */
    const setTouchedInput = useCallback(
        (inputID: keyof Form) => {
            touchedInputs.current[inputID] = true;
        },
        [touchedInputs],
    );

    const isExternalLoading = !!formState?.isLoading || isOnyxLoading;
    const {isLoading: isPressLoading, startWithLoading} = usePressLoading({isLoading: isExternalLoading});
    const isLoading = shouldShowLoadingImmediatelyOnPress ? isPressLoading : isExternalLoading;

    // A named function, so the offline branch can hand itself over as the retry that skips the debounce
    const submitNow = useCallback(
        function submitWithoutDebounce() {
            // Return early if the form is already submitting to avoid duplicate submission
            if (isLoading) {
                return;
            }

            onBeforeSubmit?.();

            // Prepare values before submitting
            const trimmedStringValues = shouldTrimValues ? prepareValues(inputValues) : inputValues;

            // Touches all form inputs, so we can validate the entire form
            for (const inputID of Object.keys(inputRefs.current)) {
                touchedInputs.current[inputID] = true;
            }

            if (hasServerError) {
                return;
            }

            // Validate form and return early if any errors are found
            if (!isEmptyObject(onValidate(trimmedStringValues))) {
                setErrorAnnouncementKey((prev) => prev + 1);
                return;
            }

            // Checked after validation, since the checks need no connection, so the user fixes the form offline instead of meeting its errors only once the
            // connection is back. The render's isOffline can lag behind a connection that just came back, so the current state is read. The handler gets the
            // submit without the debounce, so a retry right after the press is not dropped by the debounce below.
            if (onSubmitWhenOffline && getIsOffline()) {
                onSubmitWhenOffline(submitWithoutDebounce, trimmedStringValues);
                return;
            }

            // Do not submit form if network is offline and the form is not enabled when offline
            if (isOffline && !enabledWhenOffline && !onSubmitWhenOffline) {
                return;
            }

            const runSubmit = () => {
                if (keyboardSubmitBehavior === CONST.KEYBOARD_SUBMIT_BEHAVIOR.DISMISS_THEN_SUBMIT) {
                    return KeyboardUtils.dismiss().then(() => onSubmit(trimmedStringValues));
                }
                if (keyboardSubmitBehavior === CONST.KEYBOARD_SUBMIT_BEHAVIOR.SUBMIT_AND_DISMISS) {
                    return KeyboardUtils.dismissKeyboardAndExecute(() => onSubmit(trimmedStringValues));
                }
                return onSubmit(trimmedStringValues);
            };

            if (!shouldShowLoadingImmediatelyOnPress) {
                runSubmit();
                return;
            }

            startWithLoading(runSubmit);
        },
        [
            enabledWhenOffline,
            isLoading,
            inputValues,
            isOffline,
            onSubmit,
            onValidate,
            shouldTrimValues,
            hasServerError,
            keyboardSubmitBehavior,
            onBeforeSubmit,
            onSubmitWhenOffline,
            shouldShowLoadingImmediatelyOnPress,
            startWithLoading,
        ],
    );

    const submit = useDebounceNonReactive(submitNow, 1000, {leading: true, trailing: false});

    // Keep track of the focus state of the current screen.
    // This is used to prevent validating the form on blur before it has been interacted with.
    const isFocusedRef = useIsFocusedRef();

    const resetForm = useCallback(
        (optionalValue: Form) => {
            for (const inputID of Object.keys(inputValues)) {
                setInputValues((prevState) => {
                    const copyPrevState = {...prevState};

                    touchedInputs.current[inputID] = false;
                    editedInputs.current[inputID] = true;
                    copyPrevState[inputID] = optionalValue[inputID] || '';

                    return copyPrevState;
                });
            }
            setErrors({});
        },
        [inputValues],
    );

    const resetErrors = useCallback(() => {
        clearErrors(formID);
        clearErrorFields(formID);
        setErrors({});
    }, [formID]);

    const resetFormFieldError = useCallback(
        (inputID: keyof Form) => {
            const newErrors = {...errors};
            delete newErrors[inputID];
            setErrors(newErrors);
        },
        [errors],
    );

    const scrollToEnd = useCallback(() => {
        formWrapperRef.current?.scrollToEnd();
    }, []);

    useImperativeHandle(ref, () => ({
        resetForm,
        resetErrors,
        resetFormFieldError,
        submit,
        scrollToEnd,
    }));

    const followStoredValue = useCallback<FollowStoredValue>(
        (inputID, storedValue, valueType) => {
            followingInputs.current[inputID] = true;
            const newValue = storedValue ?? getInitialValueByType(valueType);
            if (editedInputs.current[inputID] || draftValues?.[inputID] !== undefined || deepEqual(inputValues[inputID], newValue)) {
                return;
            }
            setInputValues((prevState) => ({...prevState, [inputID]: newValue}));
            setErrors((prevErrors) => {
                if (!(inputID in prevErrors)) {
                    return prevErrors;
                }
                const newErrors = {...prevErrors};
                delete newErrors[inputID];
                return newErrors;
            });
        },
        [draftValues, inputValues],
    );

    const registerInput = useCallback<RegisterInput>(
        (inputID, shouldSubmitForm, inputProps) => {
            const newRef: RefObject<InputComponentBaseProps> = inputRefs.current[inputID] ?? inputProps.ref ?? createRef();
            if (inputRefs.current[inputID] !== newRef) {
                inputRefs.current[inputID] = newRef;
            }
            if (inputProps.value !== undefined) {
                inputValues[inputID] = inputProps.value;
            } else if (inputProps.shouldSaveDraft && draftValues?.[inputID] !== undefined && inputValues[inputID] === undefined) {
                inputValues[inputID] = draftValues[inputID];
            } else if (inputProps.shouldUseDefaultValue && inputProps.defaultValue !== undefined && inputValues[inputID] === undefined) {
                // We force the form to set the input value from the defaultValue props if there is a saved valid value
                inputValues[inputID] = inputProps.defaultValue;
            } else if (inputValues[inputID] === undefined) {
                // We want to initialize the input value if it's undefined
                inputValues[inputID] = inputProps.defaultValue ?? getInitialValueByType(inputProps.valueType);
            }

            const errorFields = formState?.errorFields?.[inputID] ?? {};
            const fieldErrorMessage =
                Object.keys(errorFields)
                    .sort()
                    .map((key) => errorFields[key])
                    .at(-1) ?? '';

            const inputRef = inputProps.ref;

            const hasNumericKeyboard = isNumericKeyboard(inputProps);

            return {
                ...inputProps,
                ...(shouldSubmitForm && {
                    onSubmitEditing: (event: TextInputSubmitEditingEvent) => {
                        submit();

                        inputProps.onSubmitEditing?.(event);
                    },
                    ...(!hasNumericKeyboard && {returnKeyType: 'go' as const}),
                }),
                ref:
                    typeof inputRef === 'function'
                        ? (node: InputComponentBaseProps) => {
                              inputRef(node);
                              newRef.current = node;
                          }
                        : newRef,
                inputID,
                key: inputProps.key ?? inputID,
                errorText: errors[inputID] ?? fieldErrorMessage,
                value: inputValues[inputID],
                // As the text input is controlled, we never set the defaultValue prop
                // as this is already happening by the value prop.
                // If it's uncontrolled, then we set the `defaultValue` prop to actual value
                defaultValue: inputProps.uncontrolled ? inputProps.defaultValue : undefined,
                onTouched: (event) => {
                    if (!inputProps.shouldSetTouchedOnBlurOnly) {
                        setTouchedInput(inputID);
                    }
                    inputProps.onTouched?.(event);
                },
                onPress: (event) => {
                    if (!inputProps.shouldSetTouchedOnBlurOnly) {
                        setTimeout(() => {
                            setTouchedInput(inputID);
                        }, VALIDATE_DELAY);
                    }
                    inputProps.onPress?.(event);
                },
                onPressOut: (event) => {
                    // To prevent validating just pressed inputs, we need to set the touched input right after
                    // onValidate and to do so, we need to delay setTouchedInput of the same amount of time
                    // as the onValidate is delayed
                    if (!inputProps.shouldSetTouchedOnBlurOnly) {
                        setTimeout(() => {
                            setTouchedInput(inputID);
                        }, VALIDATE_DELAY);
                    }
                    inputProps.onPressOut?.(event);
                },
                onBlur: (event) => {
                    // Only run validation when user proactively blurs the input.
                    if (Visibility.isVisible() && Visibility.hasFocus() && !shouldSkipBlur?.()) {
                        const relatedTarget = event && 'relatedTarget' in event.nativeEvent && event?.nativeEvent?.relatedTarget;
                        const relatedTargetId = relatedTarget && 'id' in relatedTarget && typeof relatedTarget.id === 'string' && relatedTarget.id;
                        // We delay the validation in order to prevent Checkbox loss of focus when
                        // the user is focusing a TextInput and proceeds to toggle a CheckBox in
                        // web and mobile web platforms.
                        // Tabbing between text fields has no pending click to disrupt, so we can validate as soon as focus moves.
                        // Only inputs with shouldSetTouchedOnBlurOnly can skip the delay because other inputs use the same
                        // delay in onPress and onPressOut to mark them as touched after validation.
                        const validationDelay = inputProps.shouldSetTouchedOnBlurOnly && relatedTarget && isTabbingToInput(relatedTarget) ? 0 : VALIDATE_DELAY;

                        setTimeout(() => {
                            if (relatedTargetId === CONST.OVERLAY_BUTTON_NATIVE_ID || relatedTargetId === CONST.BACK_BUTTON_NATIVE_ID) {
                                return;
                            }
                            setTouchedInput(inputID);
                            // Skip validation if the screen is not focused or keyboard focus is being restored (Android mWeb)
                            if (shouldValidateOnBlur && isFocusedRef.current && !getIsRestoringKeyboardFocus()) {
                                // Validate against the latest committed values rather than the `inputValues` captured in this
                                // closure when the input blurred. Selecting a value (e.g. an address suggestion) updates the
                                // field after this blur validation is scheduled, so validating the stale value would re-apply an
                                // error that the selection just cleared (see https://github.com/Expensify/App/issues/94519).
                                setInputValues((latestValues) => {
                                    onValidate(latestValues, !hasServerError);
                                    return latestValues;
                                });
                            }
                        }, validationDelay);
                    }
                    inputProps.onBlur?.(event);
                    if (isSafari()) {
                        blurTransitionHandle.current?.cancel();
                        blurTransitionHandle.current = TransitionTracker.runAfterTransitions({
                            callback: () => {
                                // A delayed blur must not change the shared layout after navigation or after focus moves to another input.
                                if (!isFocusedRef.current || ComposerFocusManager.getActiveInput()) {
                                    return;
                                }
                                setIsBlurred(true);
                            },
                            waitForUpcomingTransition: true,
                        });
                    }
                },
                onInputChange: (value, key, isUserEdit = true) => {
                    const inputKey = key ?? inputID;
                    if (isUserEdit) {
                        editedInputs.current[inputKey] = true;
                    }
                    setInputValues((prevState) => {
                        const newState: Form = {
                            ...prevState,
                            [inputKey]: value,
                        };

                        if (shouldValidateOnChange) {
                            onValidate(newState);
                        }
                        return newState;
                    });

                    if (inputProps.shouldSaveDraft && !formID.includes('Draft')) {
                        setDraftValues(formID, {[inputKey]: value});
                    }
                    // The page of an input that follows its stored value only hears about edits
                    if (isUserEdit || !followingInputs.current[inputKey]) {
                        inputProps.onValueChange?.(value, inputKey);
                    }
                },
            };
        },
        [
            draftValues,
            inputValues,
            formState?.errorFields,
            errors,
            submit,
            setTouchedInput,
            shouldValidateOnBlur,
            shouldSkipBlur,
            onValidate,
            hasServerError,
            setIsBlurred,
            formID,
            shouldValidateOnChange,
            isFocusedRef,
        ],
    );
    const fallbackAnnouncementMessage = !isGeneralAlertVisible ? firstFieldErrorMessage : '';
    const getErrorAnnouncementKey = useCallback(() => errorAnnouncementKey, [errorAnnouncementKey]);
    const getFallbackAnnouncementMessage = useCallback(() => fallbackAnnouncementMessage, [fallbackAnnouncementMessage]);
    const value = useMemo(
        () => ({registerInput, followStoredValue, getErrorAnnouncementKey, getFallbackAnnouncementMessage}),
        [registerInput, followStoredValue, getErrorAnnouncementKey, getFallbackAnnouncementMessage],
    );

    const submitAndAnnounce = useCallback(() => {
        if (hasServerError) {
            setErrorAnnouncementKey((prev) => prev + 1);
        }
        submit();
    }, [hasServerError, submit]);

    return (
        <FormContext.Provider value={value}>
            <FormWrapper
                {...rest}
                formID={formID}
                onSubmit={submitAndAnnounce}
                inputRefs={inputRefs}
                errors={errors}
                isAlertVisible={isGeneralAlertVisible}
                serverErrorFields={formState?.errorFields}
                serverErrorMessage={errorMessage}
                isLoading={isLoading}
                enabledWhenOffline={enabledWhenOffline || !!onSubmitWhenOffline}
                shouldRenderFooterAboveSubmit={shouldRenderFooterAboveSubmit}
                shouldPreventDefaultFocusOnPressSubmit={shouldPreventDefaultFocusOnPressSubmit}
                ref={formWrapperRef}
            >
                {typeof children === 'function' ? children({inputValues}) : children}
            </FormWrapper>
        </FormContext.Provider>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- values built from registered inputs and partial drafts can't be proven to match the form ID's fields
export default FormProvider as <TFormID extends OnyxFormKey>(props: FormProviderProps<TFormID>) => ReactNode;

export type {FormProviderProps};
