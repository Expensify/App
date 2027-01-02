import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileChrome, isMobileSafari} from '@libs/Browser';
import {markHadTabNavigation} from '@libs/hadTabNavigation';
import {isNumeric} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import type {WebClipboardEvent, WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

import type {ForwardedRef} from 'react';
import type {FocusEvent, TextInputKeyPressEvent} from 'react-native';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useImperativeHandle, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {GestureDetector, useTapGesture} from 'react-native-gesture-handler';
import Animated, {useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming} from 'react-native-reanimated';

import type {BaseTextInputRef} from './TextInput/BaseTextInput/types';

import FormHelpMessage from './FormHelpMessage';
import FSClassView from './FSClassView';
import Text from './Text';
import TextInput from './TextInput';
import isTextInputFocused from './TextInput/BaseTextInput/isTextInputFocused';

const TEXT_INPUT_EMPTY_STATE = '';

/**
 * Trims whitespace from pasted validateCodes
 */
const useValidateCodePaste = (inputRef: React.RefObject<BaseTextInputRef | null>, onChangeText: (value: string) => void) => {
    useEffect(() => {
        if (typeof document === 'undefined') {
            return;
        }

        const handlePaste = (event: WebClipboardEvent) => {
            if (!inputRef.current) {
                return;
            }

            const isFocused = isTextInputFocused(inputRef);
            if (!isFocused) {
                return;
            }

            event.preventDefault();

            const plainText = event.clipboardData?.getData('text/plain');
            if (plainText) {
                const trimmedText = plainText.trim();
                if (trimmedText && isNumeric(trimmedText)) {
                    onChangeText(trimmedText);
                }
            }
        };

        document.addEventListener('paste', handlePaste, true);

        return () => {
            document.removeEventListener('paste', handlePaste, true);
        };
    }, [inputRef, onChangeText]);
};

type AutoCompleteVariant = ValueOf<typeof CONST.AUTO_COMPLETE_VARIANTS>;

type ValidateCodeInputProps = {
    /** Name attribute for the input */
    name?: string;

    value?: string;
    autoFocus?: boolean;
    errorText?: string;

    /** Specifies autocomplete hints for the system, so it can provide autofill */
    autoComplete: AutoCompleteVariant;

    shouldSubmitOnComplete?: boolean;

    /** Whether Enter or a completed code submits while offline, for a form that holds the code until the network is back */
    shouldSubmitWhenOffline?: boolean;

    /** Function to call when the input is changed  */
    onChangeText?: (value: string) => void;

    /** Callback that is called when the text input is focused */
    onFocus?: () => void;

    /** Function to call when the input is submitted or fully complete */
    onFulfill?: (value: string) => void;

    /** Specifies if the input has a validation error */
    hasError?: boolean;

    /** Specifies the max length of the input */
    maxLength?: number;

    isDisableKeyboard?: boolean;

    /** Last pressed digit on BigDigitPad */
    lastPressedDigit?: string;

    testID?: string;
    accessibilityLabel?: string;
    ref?: ForwardedRef<ValidateCodeInputHandle>;

    /** Whether to mask the input characters (display as dots) */
    secureTextEntry?: boolean;
};

type ValidateCodeInputHandle = {
    focus: () => void;
    focusLastSelected: () => void;
    resetFocus: () => void;
    clear: () => void;
    blur: () => void;
};

/**
 * Converts a given string into an array of numbers that must have the same
 * number of elements as the number of inputs.
 */
const decomposeString = (value: string, length: number): string[] => {
    let arr = value
        .split('')
        .slice(0, length)
        .map((v) => (isNumeric(v) ? v : CONST.VALIDATE_CODE_EMPTY_CHAR));
    if (arr.length < length) {
        arr = arr.concat(Array(length - arr.length).fill(CONST.VALIDATE_CODE_EMPTY_CHAR));
    }
    return arr;
};

/**
 * Converts an array of strings into a single string. If there are undefined or
 * empty values, it will replace them with a space.
 */
const composeToString = (value: string[]): string => value.map((v) => v ?? CONST.VALIDATE_CODE_EMPTY_CHAR).join('');

const getInputPlaceholderSlots = (length: number): number[] => Array.from(Array(length).keys());

function ValidateCodeInput({
    value = '',
    name = '',
    autoFocus = true,
    errorText = '',
    shouldSubmitOnComplete = true,
    shouldSubmitWhenOffline = false,
    onChangeText: onChangeTextProp = () => {},
    onFocus: onFocusProps,
    maxLength = CONST.VALIDATE_CODE_LENGTH,
    onFulfill = () => {},
    isDisableKeyboard = false,
    lastPressedDigit = '',
    autoComplete,
    hasError = false,
    testID = '',
    accessibilityLabel,
    ref,
    secureTextEntry = false,
}: ValidateCodeInputProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const inputRef = useRef<BaseTextInputRef | null>(null);
    const [input, setInput] = useState(TEXT_INPUT_EMPTY_STATE);
    const [focusedIndex, setFocusedIndex] = useState<number | undefined>(autoFocus ? 0 : undefined);
    const editIndex = useRef(0);
    const [wasSubmitted, setWasSubmitted] = useState(false);
    const shouldFocusLast = useRef(false);
    const inputWidth = useRef(0);
    const lastFocusedIndex = useRef(0);
    const focusedIndexRef = useRef(focusedIndex);
    const lastValue = useRef<string | number>(TEXT_INPUT_EMPTY_STATE);
    const valueRef = useRef(value);

    useEffect(() => {
        lastValue.current = input.length;
    }, [input.length]);

    useEffect(() => {
        focusedIndexRef.current = focusedIndex;
    }, [focusedIndex]);

    useEffect(() => {
        // Note: there are circumstances where the value state isn't updated yet
        // when e.g. onChangeText gets called the next time. In those cases its safer to access the value from a ref
        // to not have outdated values.
        valueRef.current = value;
    }, [value]);

    useEffect(() => {
        // Reset wasSubmitted when code becomes incomplete to allow retry attempts and fix issue where wasSubmitted didn't update on Android
        if (value.length >= maxLength) {
            return;
        }
        setWasSubmitted(false);
    }, [value.length, maxLength]);

    const blurValidateCodeInput = () => {
        inputRef.current?.blur();
        setFocusedIndex(undefined);
    };

    const focusValidateCodeInput = () => {
        setFocusedIndex(0);
        lastFocusedIndex.current = 0;
        editIndex.current = 0;
        inputRef.current?.focus();
    };

    const setInputAndIndex = (index: number) => {
        setInput(TEXT_INPUT_EMPTY_STATE);
        setFocusedIndex(index);
        editIndex.current = index;
    };

    const announcement = focusedIndex !== undefined ? translate('common.enterDigitLabel', {digitIndex: focusedIndex + 1, totalDigits: maxLength}) : undefined;
    useAccessibilityAnnouncement(announcement, !!announcement, {shouldAnnounceOnNative: true, shouldAnnounceOnWeb: true});

    useImperativeHandle(ref, () => ({
        focus() {
            focusValidateCodeInput();
        },
        focusLastSelected() {
            inputRef.current?.focus();
            setFocusedIndex(lastFocusedIndex.current);
        },
        resetFocus() {
            setInput(TEXT_INPUT_EMPTY_STATE);
            focusValidateCodeInput();
        },
        clear() {
            lastFocusedIndex.current = 0;
            setInputAndIndex(0);
            inputRef.current?.focus();
            onChangeTextProp('');
        },
        blur() {
            blurValidateCodeInput();
        },
    }));

    const validateAndSubmit = () => {
        const numbers = decomposeString(value, maxLength);
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        if (wasSubmitted || !shouldSubmitOnComplete || numbers.filter((n) => isNumeric(n)).length !== maxLength || (isOffline && !shouldSubmitWhenOffline)) {
            return;
        }
        if (!wasSubmitted) {
            setWasSubmitted(true);
        }
        // Blurs the input and removes focus from the last input and, if it should submit
        // on complete, it will call the onFulfill callback.
        blurValidateCodeInput();
        onFulfill(value);
        lastValue.current = '';
    };

    const {isOffline} = useNetwork({onReconnect: validateAndSubmit});

    useEffect(() => {
        validateAndSubmit();

        // We have not added:
        // + the editIndex as the dependency because we don't want to run this logic after focusing on an input to edit it after the user has completed the code.
        // + the onFulfill as the dependency because onFulfill is changed when the preferred locale changed => avoid auto submit form when preferred locale changed.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value, shouldSubmitOnComplete]);

    /**
     * Focuses on the input when it is pressed.
     */
    const onFocus = (e: FocusEvent) => {
        if (shouldFocusLast.current) {
            lastValue.current = TEXT_INPUT_EMPTY_STATE;
            setInputAndIndex(lastFocusedIndex.current);
        }
        onFocusProps?.();
        e.preventDefault();
    };

    /**
     * Tap gesture configuration, updates the indexes of the
     * currently focused input.
     */
    const tapGesture = useTapGesture({
        runOnJS: true,
        onBegin: (event) => {
            const index = Math.floor(event.x / (inputWidth.current / maxLength));
            shouldFocusLast.current = false;
            // TapGestureHandler works differently on mobile web and native app
            // On web gesture handler doesn't block interactions with textInput below so there is no need to run `focus()` manually
            if (!isMobileChrome() && !isMobileSafari()) {
                inputRef.current?.focus();
            }
            setInputAndIndex(index);
            lastFocusedIndex.current = index;
        },
    });

    /**
     * Updates the validateCode inputs with the contents written in the
     * input. It spreads each number into each input and updates
     * the focused input on the next empty one, if exists.
     * It handles both fast typing and only one digit at a time
     * in a specific position.
     *
     * Note: this works under the assumption that the backing text input will always have a cleared text,
     * and entering text will exactly call onChangeText with one new character/digit.
     * When the OS is inserting one time passwords for example it will call this method successively with one more digit each time.
     * Thus, this method relies on an internal value ref to make sure to always use the latest value (as state updates are async, and
     * might happen later than the next call to onChangeText).
     */
    const onChangeText = (textValue?: string) => {
        if (!textValue?.length || !isNumeric(textValue)) {
            return;
        }

        // Checks if one new character was added, or if the content was replaced
        const hasToSlice = typeof lastValue.current === 'string' && textValue.length - 1 === lastValue.current.length && textValue.slice(0, textValue.length - 1) === lastValue.current;

        // Gets the new textValue added by the user
        const addedValue = hasToSlice && typeof lastValue.current === 'string' ? textValue.slice(lastValue.current.length, textValue.length) : textValue;

        lastValue.current = textValue;
        // Updates the focused input taking into consideration the last input
        // edited and the number of digits added by the user.
        const numbersArr = addedValue
            .trim()
            .split('')
            .slice(0, maxLength - editIndex.current);
        const updatedFocusedIndex = Math.min(editIndex.current + (numbersArr.length - 1) + 1, maxLength - 1);

        let numbers = decomposeString(valueRef.current, maxLength);
        numbers = [...numbers.slice(0, editIndex.current), ...numbersArr, ...numbers.slice(numbersArr.length + editIndex.current, maxLength)];

        setInputAndIndex(updatedFocusedIndex);

        const finalInput = composeToString(numbers);
        onChangeTextProp(finalInput);
        valueRef.current = finalInput;
    };

    useValidateCodePaste(inputRef, onChangeText);

    // focus-trap listens for keydown on document in the capture phase and wraps Shift+Tab when this single input is the first
    // tabbable node. onKeyPress only runs after that focus move, when onBlur has already cleared focusedIndex, so on web we
    // move between slots from a window capture listener, which runs first, and stop the event before focus-trap sees it.
    useEffect(() => {
        if (typeof document === 'undefined') {
            return;
        }

        const handleTabKeyDown = (event: WebKeyboardEvent) => {
            if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey || !inputRef.current) {
                return;
            }

            // focus-trap compares document.activeElement with its first tabbable node, so on web that must be this input.
            if (!isTextInputFocused(inputRef) || (inputRef.current instanceof HTMLElement && document.activeElement !== inputRef.current)) {
                return;
            }

            const currentIndex = focusedIndexRef.current;
            if (currentIndex === undefined) {
                return;
            }

            const newFocusedIndex = event.shiftKey ? currentIndex - 1 : currentIndex + 1;
            if (newFocusedIndex < 0 || newFocusedIndex >= maxLength) {
                return;
            }

            // The document listener cannot record keyboard navigation once this event is stopped on window.
            markHadTabNavigation();
            event.preventDefault();
            event.stopPropagation();
            focusedIndexRef.current = newFocusedIndex;
            setInputAndIndex(newFocusedIndex);
        };

        window.addEventListener('keydown', handleTabKeyDown, true);

        return () => {
            window.removeEventListener('keydown', handleTabKeyDown, true);
        };
    }, [maxLength, setInputAndIndex]);

    /**
     * Handles logic related to certain key presses.
     * The digit pad calls it with only a key, so the event is typed by the fields it reads.
     *
     * NOTE: when using Android Emulator, this can only be tested using
     * hardware keyboard inputs.
     */
    const onKeyPress = (event: {nativeEvent?: Pick<TextInputKeyPressEvent['nativeEvent'], 'key'>; preventDefault?: () => void; shiftKey?: boolean}) => {
        const keyValue = event?.nativeEvent?.key;
        if (keyValue === 'Backspace' || keyValue === '<') {
            let numbers = decomposeString(value, maxLength);

            // If keyboard is disabled and no input is focused we need to remove
            // the last entered digit and focus on the correct input
            if (isDisableKeyboard && focusedIndex === undefined) {
                const curEditIndex = editIndex.current;
                const indexBeforeLastEditIndex = curEditIndex === 0 ? curEditIndex : curEditIndex - 1;

                const indexToFocus = numbers.at(curEditIndex) === CONST.VALIDATE_CODE_EMPTY_CHAR ? indexBeforeLastEditIndex : curEditIndex;
                if (indexToFocus !== undefined) {
                    lastFocusedIndex.current = indexToFocus;
                    inputRef.current?.focus();
                }
                onChangeTextProp(value.substring(0, indexToFocus));

                return;
            }

            // If the currently focused index already has a value, it will delete
            // that value but maintain the focus on the same input.
            if (focusedIndex !== undefined && numbers?.at(focusedIndex) !== CONST.VALIDATE_CODE_EMPTY_CHAR) {
                setInput(TEXT_INPUT_EMPTY_STATE);
                numbers = [...numbers.slice(0, focusedIndex), CONST.VALIDATE_CODE_EMPTY_CHAR, ...numbers.slice(focusedIndex + 1, maxLength)];
                editIndex.current = focusedIndex;
                onChangeTextProp(composeToString(numbers));
                return;
            }

            const hasInputs = numbers.some(isNumeric);

            // Fill the array with empty characters if there are no inputs.
            if (focusedIndex === 0 && !hasInputs) {
                numbers = Array<string>(maxLength).fill(CONST.VALIDATE_CODE_EMPTY_CHAR);

                // Deletes the value of the previous input and focuses on it.
            } else if (focusedIndex && focusedIndex !== 0) {
                numbers = [...numbers.slice(0, Math.max(0, focusedIndex - 1)), CONST.VALIDATE_CODE_EMPTY_CHAR, ...numbers.slice(focusedIndex, maxLength)];
            }

            const newFocusedIndex = Math.max(0, (focusedIndex ?? 0) - 1);

            // Saves the input string so that it can compare to the change text
            // event that will be triggered, this is a workaround for mobile that
            // triggers the change text on the event after the key press.
            setInputAndIndex(newFocusedIndex);
            onChangeTextProp(composeToString(numbers));

            if (newFocusedIndex !== undefined) {
                lastFocusedIndex.current = newFocusedIndex;
                inputRef.current?.focus();
            }
        }
        if (keyValue === 'ArrowLeft' && focusedIndex !== undefined) {
            const newFocusedIndex = Math.max(0, focusedIndex - 1);
            setInputAndIndex(newFocusedIndex);
            inputRef.current?.focus();
        } else if (keyValue === 'ArrowRight' && focusedIndex !== undefined) {
            const newFocusedIndex = Math.min(focusedIndex + 1, maxLength - 1);
            setInputAndIndex(newFocusedIndex);
            inputRef.current?.focus();
        } else if (keyValue === 'Enter') {
            // We should prevent users from submitting when it's offline.
            if (isOffline && !shouldSubmitWhenOffline) {
                return;
            }
            setInput(TEXT_INPUT_EMPTY_STATE);
            onFulfill(value);
        } else if (keyValue === 'Tab' && focusedIndex !== undefined) {
            const newFocusedIndex = event.shiftKey ? focusedIndex - 1 : focusedIndex + 1;
            if (newFocusedIndex >= 0 && newFocusedIndex < maxLength) {
                setInputAndIndex(newFocusedIndex);
                inputRef.current?.focus();
                if (event?.preventDefault) {
                    event.preventDefault();
                }
            }
        }
    };

    /**
     *  If isDisableKeyboard is true we will have to call onKeyPress and onChangeText manually
     *  as the press on digit pad will not trigger native events. We take lastPressedDigit from props
     *  as it stores the last pressed digit pressed on digit pad. We take only the first character
     *  as anything after that is added to differentiate between two same digits passed in a row.
     */

    useEffect(() => {
        if (!isDisableKeyboard) {
            return;
        }

        const textValue = lastPressedDigit.charAt(0);
        onKeyPress({nativeEvent: {key: textValue}});
        onChangeText(textValue);

        // We have not added:
        // + the onChangeText and onKeyPress as the dependencies because we only want to run this when lastPressedDigit changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lastPressedDigit, isDisableKeyboard]);

    const cursorOpacity = useSharedValue(1);

    useEffect(() => {
        cursorOpacity.set(withRepeat(withSequence(withDelay(500, withTiming(0, {duration: 0})), withDelay(500, withTiming(1, {duration: 0}))), -1, false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const animatedCursorStyle = useAnimatedStyle(() => ({
        opacity: cursorOpacity.get(),
    }));

    return (
        <>
            <FSClassView
                style={[styles.validateCodeInputContainer]}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            >
                <GestureDetector gesture={tapGesture}>
                    {/* Android does not handle touch on invisible Views so I created a wrapper around invisible TextInput just to handle taps */}
                    <View
                        style={[StyleSheet.absoluteFill, styles.w100, styles.h100, styles.invisibleOverlay]}
                        collapsable={false}
                    >
                        <TextInput
                            disableKeyboard={isDisableKeyboard}
                            onLayout={(e) => {
                                inputWidth.current = e.nativeEvent.layout.width;
                            }}
                            ref={(newRef) => {
                                inputRef.current = newRef;
                            }}
                            autoFocus={autoFocus}
                            inputMode="numeric"
                            textContentType="oneTimeCode"
                            name={name}
                            maxLength={maxLength}
                            value={input}
                            hideFocusedState
                            autoComplete={input.length === 0 ? autoComplete : undefined}
                            keyboardType={CONST.KEYBOARD_TYPE.NUMBER_PAD}
                            onChangeText={onChangeText}
                            onKeyPress={onKeyPress}
                            onFocus={onFocus}
                            onBlur={() => {
                                shouldFocusLast.current = true;
                                lastFocusedIndex.current = focusedIndex ?? 0;
                                setFocusedIndex(undefined);
                            }}
                            selectionColor="transparent"
                            inputStyle={[styles.inputTransparent]}
                            accessibilityLabel={`${accessibilityLabel ?? translate('common.securityCode')}, ${maxLength} ${translate('common.digits')}`}
                            style={[styles.inputTransparent]}
                            textInputContainerStyles={[styles.borderTransparent, styles.bgTransparent]}
                            testID={testID}
                        />
                    </View>
                </GestureDetector>
                {getInputPlaceholderSlots(maxLength).map((index) => {
                    const char = decomposeString(value, maxLength).at(index)?.trim() ?? '';
                    const displayChar = secureTextEntry && char ? '•' : char;
                    const cursorMargin = char ? {marginLeft: 2} : {};
                    const isFocused = focusedIndex === index;

                    return (
                        <View
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            key={index}
                            style={maxLength === CONST.VALIDATE_CODE_LENGTH ? [styles.w15] : [styles.flex1, index !== 0 && styles.ml3]}
                        >
                            <View
                                style={[
                                    styles.textInputContainer,
                                    StyleUtils.getHeightOfValidateCodeInput(),
                                    hasError || errorText ? styles.borderColorDanger : {},
                                    focusedIndex === index ? styles.borderColorFocus : {},
                                    styles.pt0,
                                    {position: 'relative'},
                                ]}
                            >
                                <View style={styles.validateCodeInputValueContainer}>
                                    <Text style={[styles.validateCodeInput, styles.textAlignCenter]}>{displayChar}</Text>
                                    {isFocused && !isDisableKeyboard && (
                                        <View
                                            style={[styles.validateCodeInputCursorContainer]}
                                            accessibilityElementsHidden
                                            importantForAccessibility="no-hide-descendants"
                                            accessible={false}
                                            aria-hidden
                                        >
                                            {!!char && <Text style={[styles.validateCodeInput, styles.textAlignCenter, styles.opacity0]}>{char}</Text>}
                                            <Text style={[styles.validateCodeInput, {width: 1}]}> </Text>
                                            <Animated.Text style={[styles.validateCodeInputCursor, animatedCursorStyle, cursorMargin]}>│</Animated.Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </View>
                    );
                })}
            </FSClassView>
            {!!errorText && (
                <FormHelpMessage
                    isError
                    message={errorText}
                />
            )}
        </>
    );
}

export default ValidateCodeInput;
export type {AutoCompleteVariant, ValidateCodeInputHandle, ValidateCodeInputProps};
