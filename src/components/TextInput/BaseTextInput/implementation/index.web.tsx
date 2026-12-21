// cspell:ignore lpignore
import ActivityIndicator from '@components/ActivityIndicator';
import Checkbox from '@components/Checkbox';
import FormHelpMessage from '@components/FormHelpMessage';
import Icon from '@components/Icon';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import type {AnimatedMarkdownTextInputRef} from '@components/RNMarkdownTextInput';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import RNTextInput from '@components/RNTextInput';
import SwipeInterceptPanResponder from '@components/SwipeInterceptPanResponder';
import Text from '@components/Text';
import HtmlPasteHandler from '@components/TextInput/BaseTextInput/HtmlPasteHandler';
import InputComponentMap from '@components/TextInput/BaseTextInput/implementations';
import type {BaseTextInputProps, BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import {ACTIVE_LABEL_SCALE, ACTIVE_LABEL_TRANSLATE_Y, INACTIVE_LABEL_SCALE, INACTIVE_LABEL_TRANSLATE_Y} from '@components/TextInput/styleConst';
import TextInputClearButton from '@components/TextInput/TextInputClearButton';
import TextInputLabel from '@components/TextInput/TextInputLabel';
import TextInputMeasurement from '@components/TextInput/TextInputMeasurement';
import Tooltip from '@components/Tooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMarkdownStyle from '@hooks/useMarkdownStyle';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileChrome, isMobileSafari, isSafari} from '@libs/Browser';
import getSecretInputFSClass from '@libs/Fullstory/getSecretInputFSClass';
import {scrollToRight} from '@libs/InputUtils';
import isInputAutoFilled from '@libs/isInputAutoFilled';

import formSpacingStyles from '@styles/formSpacingStyles';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ComponentRef, RefObject} from 'react';
import type {BlurEvent, FocusEvent, GestureResponderEvent, LayoutChangeEvent, StyleProp, TextInput, ViewStyle} from 'react-native';

import {Str} from 'expensify-common';
import React, {useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {StyleSheet, View} from 'react-native';
import {Easing, useSharedValue, withTiming} from 'react-native-reanimated';

const ONE_PASSWORD_IGNORE_DATA_KEY = '1p-ignore';
const LAST_PASS_IGNORE_DATA_KEY = 'lpignore';

function BaseTextInput({
    label = '',
    /**
     * To be able to function as either controlled or uncontrolled component we should not
     * assign a default prop value for `value` or `defaultValue` props
     */
    value = undefined,
    defaultValue = undefined,
    placeholder = '',
    errorText = '',
    icon = null,
    onIconPress,
    iconAccessibilityLabel,
    iconSentryLabel = CONST.SENTRY_LABEL.TEXT_INPUT.ICON_BUTTON,
    iconLeft = null,
    includeIconPadding = true,
    textInputContainerStyles,
    shouldApplyPaddingToContainer = true,
    touchableInputWrapperStyle,
    containerStyles,
    inputStyle,
    forceActiveLabel = false,
    disableKeyboard = false,
    autoGrow = false,
    autoGrowHeight = false,
    maxAutoGrowHeight,
    hideFocusedState = false,
    maxLength = undefined,
    hint = '',
    shouldRenderHintAsHTML = false,
    onInputChange = () => {},
    multiline = false,
    shouldLabelStayOnSingleLine = false,
    shouldShowLabelTooltipWhenTruncated = false,
    shouldInterceptSwipe = false,
    autoCorrect = true,
    prefixCharacter = '',
    suffixCharacter = '',
    inputID,
    type = 'default',
    excludedMarkdownStyles = [],
    shouldShowClearButton = false,
    shouldHideClearButton = true,
    shouldUseDisabledStyles = true,
    prefixContainerStyle = [],
    prefixStyle = [],
    suffixContainerStyle = [],
    suffixStyle = [],
    contentWidth,
    loadingSpinnerStyle,
    uncontrolled = false,
    placeholderTextColor,
    onClearInput,
    iconContainerStyle,
    clearButtonStyle,
    clearButtonSentryLabel,
    clearButtonIconSize,
    shouldUseDefaultLineHeightForPrefix = true,
    ref,
    // A press on the field focuses the input, so inputs without a label of their own report under a shared one.
    sentryLabel = CONST.SENTRY_LABEL.TEXT_INPUT.FIELD,
    rightHandSideComponent,
    role,
    shouldIgnorePasswordManager,
    ...inputProps
}: BaseTextInputProps) {
    const InputComponent = InputComponentMap.get(type) ?? RNTextInput;
    // Explicit autofill hints identify fields that should still offer saved user details, even with an email keyboard.
    const isAutofillRequested =
        inputProps.autoComplete === 'email' ||
        inputProps.autoComplete === 'username' ||
        inputProps.autoCompleteType === 'email' ||
        inputProps.autoCompleteType === 'username' ||
        inputProps.textContentType === 'emailAddress' ||
        inputProps.textContentType === 'username';
    const shouldSuppressPasswordManager =
        shouldIgnorePasswordManager ?? (!isAutofillRequested && (inputProps.inputMode === CONST.INPUT_MODE.EMAIL || inputProps.keyboardType === 'email-address'));
    const isMarkdownEnabled = type === 'markdown';
    const isAutoGrowHeightMarkdown = isMarkdownEnabled && autoGrowHeight;
    const helpMessageId = useId();

    const theme = useTheme();
    const styles = useThemeStyles();
    const markdownStyle = useMarkdownStyle(false, excludedMarkdownStyles);
    const {hasError = false} = inputProps;
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Eye', 'EyeDisabled']);

    // Disabling this line for safeness as nullish coalescing works only if value is undefined or null
    const initialValue = value || defaultValue || '';
    const initialActiveLabel = !!forceActiveLabel || initialValue.length > 0 || !!prefixCharacter || !!suffixCharacter;

    const [passwordHidden, setPasswordHidden] = useState(inputProps.secureTextEntry);
    const [textInputWidth, setTextInputWidth] = useState(0);
    const [textInputHeight, setTextInputHeight] = useState(0);
    const [width, setWidth] = useState<number | null>(null);
    const [prefixCharacterPadding, setPrefixCharacterPadding] = useState<number>(CONST.CHARACTER_WIDTH);
    const [isPrefixCharacterPaddingCalculated, setIsPrefixCharacterPaddingCalculated] = useState(() => !prefixCharacter);
    const [isLabelTruncated, setIsLabelTruncated] = useState(false);

    const labelScale = useSharedValue<number>(initialActiveLabel ? ACTIVE_LABEL_SCALE : INACTIVE_LABEL_SCALE);
    const labelTranslateY = useSharedValue<number>(initialActiveLabel ? ACTIVE_LABEL_TRANSLATE_Y : INACTIVE_LABEL_TRANSLATE_Y);

    const input = useRef<HTMLInputElement | null>(null);
    const isLabelActive = useRef(initialActiveLabel);
    const didScrollToEndRef = useRef(false);

    // AutoFocus which only works on mount:
    useEffect(() => {
        // We are manually managing focus to prevent this issue: https://github.com/Expensify/App/issues/4514
        if (!inputProps.autoFocus || !input.current) {
            return;
        }

        input.current.focus();
        // We only want this to run on mount
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Derive `isFocused` from the actual DOM focus state instead of mirroring it into local state.
    // The React `onFocus`/`onBlur` synthetic events can be dropped when the input is focused
    // programmatically (e.g. via a ref) while the component is mid-remount, which would leave a
    // mirrored `isFocused` stuck on `false`: the focus border never shows and the label never floats
    // even though the caret is in the field. Subscribing to the native focus/blur events directly on
    // the element and reading `document.activeElement` as the snapshot makes the visual state
    // authoritative regardless of remount timing — including focus that landed before we subscribed.
    // See https://github.com/Expensify/App/issues/94233
    const subscribeToInputFocus = useCallback((onStoreChange: () => void) => {
        const inputElement = input.current;
        if (!inputElement) {
            return () => {};
        }

        inputElement.addEventListener('focus', onStoreChange);
        inputElement.addEventListener('blur', onStoreChange);

        return () => {
            inputElement.removeEventListener('focus', onStoreChange);
            inputElement.removeEventListener('blur', onStoreChange);
        };
    }, []);

    const isFocused = useSyncExternalStore(
        subscribeToInputFocus,
        () => typeof document !== 'undefined' && document.activeElement === input.current,
        () => false,
    );

    const animateLabel = useCallback(
        (translateY: number, scale: number) => {
            labelScale.set(
                withTiming(scale, {
                    duration: 200,
                    easing: Easing.inOut(Easing.ease),
                }),
            );
            labelTranslateY.set(
                withTiming(translateY, {
                    duration: 200,
                    easing: Easing.inOut(Easing.ease),
                }),
            );
        },
        [labelScale, labelTranslateY],
    );

    const activateLabel = useCallback(() => {
        const newValue = value ?? '';

        if (newValue.length < 0 || isLabelActive.current) {
            return;
        }

        animateLabel(ACTIVE_LABEL_TRANSLATE_Y, ACTIVE_LABEL_SCALE);
        isLabelActive.current = true;
    }, [animateLabel, value]);

    const deactivateLabel = useCallback(() => {
        const newValue = value ?? '';

        if (!!forceActiveLabel || newValue.length !== 0 || prefixCharacter || suffixCharacter) {
            return;
        }

        animateLabel(INACTIVE_LABEL_TRANSLATE_Y, INACTIVE_LABEL_SCALE);
        isLabelActive.current = false;
    }, [animateLabel, forceActiveLabel, prefixCharacter, suffixCharacter, value]);

    const onFocus = (event: FocusEvent) => {
        inputProps.onFocus?.(event);
    };

    const onBlur = (event: BlurEvent) => {
        inputProps.onBlur?.(event);
    };

    const onPress = (event?: GestureResponderEvent | KeyboardEvent) => {
        if (!!inputProps.disabled || !event) {
            return;
        }

        inputProps.onPress?.(event);

        if ('isDefaultPrevented' in event && !event?.isDefaultPrevented()) {
            input.current?.focus();
        }
    };

    const onLayout = useCallback(
        (event: LayoutChangeEvent) => {
            if (!autoGrowHeight && multiline) {
                return;
            }

            const layout = event.nativeEvent.layout;

            setWidth((prevWidth: number | null) => (autoGrowHeight ? layout.width : prevWidth));
        },
        [autoGrowHeight, multiline],
    );

    // The ref is needed when the component is uncontrolled and we don't have a value prop
    const hasValueRef = useRef(initialValue.length > 0);
    const inputValue = value ?? '';
    const hasValue = inputValue.length > 0 || hasValueRef.current;

    // Keep the label clear of values and adornments, including changes while the input is blurred.
    useEffect(() => {
        if (
            hasValue ||
            isFocused ||
            forceActiveLabel ||
            !!prefixCharacter ||
            !!suffixCharacter ||
            // If the text has been supplied by Chrome autofill, the value state is not synced with the value
            // as Chrome doesn't trigger a change event. When there is autofill text, keep the label activated.
            isInputAutoFilled(input.current)
        ) {
            activateLabel();
        } else {
            deactivateLabel();
        }
    }, [activateLabel, deactivateLabel, forceActiveLabel, hasValue, isFocused, prefixCharacter, suffixCharacter]);

    // When the value prop gets cleared externally, we need to keep the ref in sync:
    useEffect(() => {
        // Return early when component uncontrolled, or we still have a value
        if (value === undefined || value) {
            return;
        }
        hasValueRef.current = false;
    }, [value]);

    /**
     * Set Value & activateLabel
     */
    const setValue = (newValue: string) => {
        onInputChange?.(newValue);

        if (inputProps.onChangeText) {
            Str.result(inputProps.onChangeText, newValue);
        }
        if (newValue && newValue.length > 0) {
            hasValueRef.current = true;
            // When the component is uncontrolled, we need to manually activate the label:
            if (value === undefined) {
                activateLabel();
            }
        } else {
            hasValueRef.current = false;
        }
    };

    /**
     * Forces Safari to recalculate text layout when input height changes.
     * Safari's Shadow DOM doesn't reflow text automatically when container height
     * changes, causing text to remain stuck on the previous number of lines.
     * @see https://github.com/Expensify/App/issues/76785
     */
    useEffect(() => {
        if (!input.current || !(isSafari() || isMobileSafari()) || textInputHeight === 0) {
            return;
        }

        const {style} = input.current;
        const original = style.whiteSpace || '';

        style.whiteSpace = 'nowrap';
        const id = requestAnimationFrame(() => {
            style.whiteSpace = original;
        });

        // Prevent whiteSpace from getting stuck on 'nowrap' if component unmounts or re-renders
        return () => {
            cancelAnimationFrame(id);
            style.whiteSpace = original;
        };
    }, [textInputHeight]);

    const togglePasswordVisibility = useCallback(() => {
        setPasswordHidden((prevPasswordHidden: boolean | undefined) => !prevPasswordHidden);
    }, []);
    const isMultiline = multiline || autoGrowHeight;

    const shouldAddPaddingBottom = isMultiline || (autoGrowHeight && !isAutoGrowHeightMarkdown && textInputHeight > variables.componentSizeLarge);
    const hasLabel = !!label?.length;
    // A date part way through being entered reads as no date at all, so its digits are clearable without a value
    const hasContentToClear = !!value || !!inputProps.dateSegmentsConfig?.hasTypedDigits;
    const isReadOnly = inputProps.readOnly ?? inputProps.disabled;
    // Disabling this line for safeness as nullish coalescing works only if the value is undefined or null, and errorText can be an empty string

    const inputHelpText = errorText || hint;
    const newPlaceholder = !!prefixCharacter || !!suffixCharacter || isFocused || !hasLabel || (hasLabel && forceActiveLabel) ? placeholder : undefined;
    // autoGrow uses autoGrowMeasurementStyles (includes padding), contentWidth doesn't - add padding manually
    const containerPadding = !autoGrow && shouldApplyPaddingToContainer ? styles.textInputContainer.padding * 2 : 0;

    const newTextInputContainerStyles: StyleProp<ViewStyle> =
        StyleSheet.flatten([
            styles.textInputContainer,
            !shouldApplyPaddingToContainer && styles.p0,
            !hasLabel && styles.pt0,
            textInputContainerStyles,
            (autoGrow || !!contentWidth) && StyleUtils.getWidthStyle(textInputWidth + containerPadding),
            !hideFocusedState && isFocused && styles.borderColorFocus,
            (!!hasError || !!errorText) && styles.borderColorDanger,
            autoGrowHeight && {scrollPaddingTop: typeof maxAutoGrowHeight === 'number' ? 2 * maxAutoGrowHeight : undefined},
            isAutoGrowHeightMarkdown && styles.pb2,
            inputProps.disabled && shouldUseDisabledStyles && styles.textInputDisabledContainer,
            shouldAddPaddingBottom && styles.pb1,
        ]) ?? {};

    // TextInputMeasurement is absolutely positioned, so it doesn’t inherit padding/border.
    // We extract the horizontal padding/border from the input container to get an accurate width.
    // This is used by the TextInputMeasurement for autoGrow height calculation.
    const autoGrowMeasurementStyles = StyleUtils.getTextInputMeasurementStyles(newTextInputContainerStyles);

    const verticalPaddingDiff = StyleUtils.getVerticalPaddingDiffFromStyle(newTextInputContainerStyles);
    const autoGrowVerticalInset = StyleUtils.getAutoGrowHeightInputVerticalInset(newTextInputContainerStyles, isMultiline && hasLabel);
    const isIconPressable = !!onIconPress && !isReadOnly;
    const iconContainerStyles = [
        StyleUtils.getTextInputIconContainerStyles(hasLabel, includeIconPadding, verticalPaddingDiff),
        !isReadOnly ? styles.cursorPointer : styles.pointerEventsNone,
        iconContainerStyle,
    ];

    const inputPaddingLeft = !!prefixCharacter && StyleUtils.getPaddingLeft(prefixCharacterPadding + styles.pl1.paddingLeft);
    const inputPaddingRight = !!suffixCharacter && StyleUtils.getPaddingRight(StyleUtils.getCharacterPadding(suffixCharacter) + styles.pr1.paddingRight);
    // This is workaround for https://github.com/Expensify/App/issues/47939: in case when user is using Chrome on Android we set inputMode to 'search' to disable autocomplete bar above the keyboard.
    // If we need some other inputMode (eg. 'decimal'), then the autocomplete bar will show, but we can do nothing about it as it's a known Chrome bug.
    const inputMode = inputProps.inputMode ?? (isMobileChrome() ? 'search' : undefined);
    const accessibilityLabel = [label, hint, errorText].filter(Boolean).join(', ');
    const accessibilityValue = useMemo(() => ({text: value ?? ''}), [value]);
    const helpMessageTextID = `${helpMessageId}-text`;

    return (
        <>
            {/* Scoped to markdown inputs so plain text fields never subscribe to reports. */}
            {isMarkdownEnabled && (
                <HtmlPasteHandler
                    inputRef={input as RefObject<ComponentRef<typeof TextInput> | null>}
                    maxLength={maxLength}
                />
            )}
            <View
                style={[containerStyles]}
                {...(shouldInterceptSwipe && SwipeInterceptPanResponder.panHandlers)}
            >
                {/* Only `text` changes with truncation, so the input below is never remounted and keeps its focus. */}
                <Tooltip
                    shouldRender={shouldShowLabelTooltipWhenTruncated}
                    text={isLabelTruncated ? label : undefined}
                >
                    <PressableWithoutFeedback
                        role={CONST.ROLE.PRESENTATION}
                        onPress={onPress}
                        tabIndex={-1}
                        accessible={false}
                        // When autoGrowHeight is true we calculate the width for the text input, so it will break lines properly
                        // or if multiline is not supplied we calculate the text input height, using onLayout.
                        onLayout={onLayout}
                        style={[
                            autoGrowHeight &&
                                !isAutoGrowHeightMarkdown &&
                                styles.autoGrowHeightInputContainer(
                                    textInputHeight + (shouldAddPaddingBottom ? styles.textInputContainer.padding : 0),
                                    variables.componentSizeLarge,
                                    typeof maxAutoGrowHeight === 'number' ? maxAutoGrowHeight : 0,
                                ),
                            isAutoGrowHeightMarkdown && {minHeight: variables.componentSizeLarge},
                            !isMultiline && styles.componentHeightLarge,
                            touchableInputWrapperStyle,
                        ]}
                        sentryLabel={sentryLabel}
                    >
                        <View
                            style={[
                                newTextInputContainerStyles,

                                // When autoGrow is on and minWidth is not supplied, add a minWidth to allow the input to be focusable.
                                autoGrow && !newTextInputContainerStyles?.minWidth && styles.mnw2,
                            ]}
                        >
                            {hasLabel ? (
                                <>
                                    {/* Adding this background to the label only for multiline text input,
                to prevent text overlapping with label when scrolling */}
                                    {isMultiline && (
                                        <View
                                            style={[
                                                styles.textInputLabelBackground,
                                                styles.pointerEventsNone,
                                                inputProps.disabled && shouldUseDisabledStyles && styles.textInputDisabledContainer,
                                            ]}
                                        />
                                    )}
                                    <TextInputLabel
                                        label={label}
                                        labelTranslateY={labelTranslateY}
                                        labelScale={labelScale}
                                        for={inputProps.nativeID}
                                        isMultiline={isMultiline}
                                        shouldLabelStayOnSingleLine={shouldLabelStayOnSingleLine}
                                        onTruncationChange={shouldShowLabelTooltipWhenTruncated ? setIsLabelTruncated : undefined}
                                    />
                                </>
                            ) : null}
                            <View
                                style={[
                                    !isMarkdownEnabled && styles.flex1,
                                    styles.textInputAndIconContainer,
                                    isMultiline && hasLabel && styles.textInputMultilineContainer,
                                    styles.pointerEventsBoxNone,
                                ]}
                            >
                                {!!iconLeft && (
                                    <View style={[styles.textInputLeftIconContainer, !isReadOnly ? styles.cursorPointer : styles.pointerEventsNone]}>
                                        <Icon
                                            src={iconLeft}
                                            fill={theme.icon}
                                            height={variables.iconSizeNormal}
                                            width={variables.iconSizeNormal}
                                        />
                                    </View>
                                )}
                                {!!prefixCharacter && (
                                    <View style={[styles.textInputPrefixWrapper, prefixContainerStyle]}>
                                        <Text
                                            onLayout={(event) => {
                                                if (event.nativeEvent.layout.width === 0 && event.nativeEvent.layout.height === 0) {
                                                    return;
                                                }
                                                setPrefixCharacterPadding(event?.nativeEvent?.layout.width);
                                                setIsPrefixCharacterPaddingCalculated(true);
                                            }}
                                            tabIndex={-1}
                                            style={[
                                                styles.textInputPrefix,
                                                !hasLabel && styles.pv0,
                                                styles.pointerEventsNone,
                                                inputProps.disabled && shouldUseDisabledStyles && styles.textSupporting,
                                                prefixStyle,
                                            ]}
                                            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                                            shouldUseDefaultLineHeight={shouldUseDefaultLineHeightForPrefix}
                                        >
                                            {prefixCharacter}
                                        </Text>
                                    </View>
                                )}
                                <InputComponent
                                    ref={(element: HTMLFormElement | AnimatedTextInputRef | AnimatedMarkdownTextInputRef | null): void => {
                                        const baseTextInputRef = element as BaseTextInputRef | null;
                                        if (typeof ref === 'function') {
                                            ref(baseTextInputRef);
                                        } else if (ref && 'current' in ref) {
                                            // eslint-disable-next-line no-param-reassign
                                            ref.current = baseTextInputRef;
                                        }

                                        input.current = element as HTMLInputElement | null;
                                    }}
                                    {...inputProps}
                                    // React Native Web filters raw data-* props, but emits dataSet entries on the HTML input.
                                    dataSet={
                                        shouldSuppressPasswordManager
                                            ? {...inputProps.dataSet, [ONE_PASSWORD_IGNORE_DATA_KEY]: 'true', [LAST_PASS_IGNORE_DATA_KEY]: 'true'}
                                            : inputProps.dataSet
                                    }
                                    // Filter out role="presentation" so it doesn't strip the native
                                    // semantics of the <input>. Other roles (e.g. searchbox) are preserved.
                                    role={role === CONST.ROLE.PRESENTATION ? undefined : role}
                                    autoCorrect={inputProps.secureTextEntry ? false : autoCorrect}
                                    placeholder={newPlaceholder}
                                    placeholderTextColor={placeholderTextColor ?? theme.placeholderText}
                                    underlineColorAndroid="transparent"
                                    style={[
                                        styles.flex1,
                                        styles.w100,
                                        inputStyle,
                                        (!hasLabel || isMultiline) && styles.pv0,
                                        inputPaddingLeft,
                                        inputPaddingRight,
                                        inputProps.secureTextEntry && styles.secureInput,

                                        // Explicitly change boxSizing attribute for mobile chrome in order to apply line-height
                                        // for the issue mentioned here https://github.com/Expensify/App/issues/26735
                                        // Set overflow property to enable the parent flexbox to shrink its size
                                        // (See https://github.com/Expensify/App/issues/41766)
                                        !isMultiline && isMobileChrome() && {boxSizing: 'content-box', height: undefined, ...styles.overflowAuto},

                                        // Stop scrollbar flashing when breaking lines with autoGrowHeight enabled.
                                        ...(autoGrowHeight && !isAutoGrowHeightMarkdown
                                            ? [
                                                  StyleUtils.getAutoGrowHeightInputStyle(
                                                      textInputHeight,
                                                      typeof maxAutoGrowHeight === 'number' ? maxAutoGrowHeight : 0,
                                                      autoGrowVerticalInset,
                                                  ),
                                                  styles.verticalAlignTop,
                                              ]
                                            : []),
                                        isAutoGrowHeightMarkdown ? [StyleUtils.getMarkdownMaxHeight(maxAutoGrowHeight), styles.verticalAlignTop] : undefined,
                                        // Add disabled color theme when field is not editable.
                                        inputProps.disabled && shouldUseDisabledStyles && styles.textInputDisabled,
                                        styles.pointerEventsAuto,
                                    ]}
                                    multiline={isMultiline}
                                    maxLength={maxLength}
                                    onFocus={onFocus}
                                    onBlur={onBlur}
                                    onChangeText={setValue}
                                    secureTextEntry={passwordHidden}
                                    forwardedFSClass={getSecretInputFSClass(inputProps.forwardedFSClass, inputProps.secureTextEntry)}
                                    onPressOut={inputProps.onPress}
                                    showSoftInputOnFocus={!disableKeyboard}
                                    inputMode={inputMode}
                                    value={uncontrolled ? undefined : value}
                                    selection={inputProps.selection}
                                    readOnly={isReadOnly}
                                    defaultValue={defaultValue}
                                    markdownStyle={markdownStyle}
                                    accessibilityLabel={inputProps.accessibilityLabel ?? accessibilityLabel}
                                    accessibilityValue={accessibilityValue}
                                    keyboardType={inputProps.keyboardType}
                                    aria-describedby={inputHelpText ? helpMessageTextID : undefined}
                                    aria-invalid={errorText ? true : undefined}
                                />
                                {!!suffixCharacter && (
                                    <View style={[styles.textInputSuffixWrapper, suffixContainerStyle]}>
                                        <Text
                                            tabIndex={-1}
                                            style={[styles.textInputSuffix, !hasLabel && styles.pv0, styles.pointerEventsNone, suffixStyle]}
                                            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                                        >
                                            {suffixCharacter}
                                        </Text>
                                    </View>
                                )}
                                {((isFocused && !isReadOnly && shouldShowClearButton) || !shouldHideClearButton) && hasContentToClear && !inputProps.isLoading && (
                                    <View
                                        onLayout={() => {
                                            if (didScrollToEndRef.current || !input.current) {
                                                return;
                                            }
                                            scrollToRight(input.current);
                                            didScrollToEndRef.current = true;
                                        }}
                                    >
                                        <TextInputClearButton
                                            onPressButton={() => {
                                                setValue('');
                                                onClearInput?.();
                                            }}
                                            iconSize={clearButtonIconSize}
                                            fieldLabel={label}
                                            style={[StyleUtils.getTextInputIconContainerStyles(hasLabel, false, verticalPaddingDiff), clearButtonStyle]}
                                            sentryLabel={clearButtonSentryLabel}
                                        />
                                    </View>
                                )}
                                {!!inputProps.isLoading && !shouldShowClearButton && (
                                    <ActivityIndicator
                                        color={theme.iconSuccessFill}
                                        style={[StyleUtils.getTextInputIconContainerStyles(hasLabel, false, verticalPaddingDiff), styles.ml1, loadingSpinnerStyle]}
                                    />
                                )}
                                {/* Render rightHandSideComponent only when clear button is not shown
                            This prevents UI conflicts between clear button and custom components like flip/currency buttons */}
                                {!shouldShowClearButton && shouldHideClearButton && !inputProps.isLoading && !!rightHandSideComponent && (
                                    <View style={[StyleUtils.getTextInputIconContainerStyles(hasLabel, false, verticalPaddingDiff)]}>{rightHandSideComponent}</View>
                                )}
                                {!!inputProps.secureTextEntry && (
                                    <Checkbox
                                        sentryLabel={CONST.SENTRY_LABEL.TEXT_INPUT.PASSWORD_VISIBILITY_TOGGLE}
                                        style={StyleUtils.getTextInputIconContainerStyles(hasLabel, true, verticalPaddingDiff)}
                                        onPress={togglePasswordVisibility}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                        }}
                                        accessibilityLabel={translate('common.visible')}
                                    >
                                        <Icon
                                            src={passwordHidden ? expensifyIcons.Eye : expensifyIcons.EyeDisabled}
                                            fill={theme.icon}
                                        />
                                    </Checkbox>
                                )}
                                {!inputProps.secureTextEntry && !!icon && !isIconPressable && (
                                    <View style={iconContainerStyles}>
                                        <Icon
                                            src={icon}
                                            fill={theme.icon}
                                        />
                                    </View>
                                )}
                                {!inputProps.secureTextEntry && !!icon && isIconPressable && (
                                    <PressableWithoutFeedback
                                        style={iconContainerStyles}
                                        role={CONST.ROLE.BUTTON}
                                        accessibilityLabel={iconAccessibilityLabel ?? accessibilityLabel}
                                        // The field around it answers a press by focusing the input, which is the opposite of what a
                                        // button in the field is for, so the press is kept from reaching it.
                                        onMouseDown={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                        }}
                                        onPress={onIconPress}
                                        sentryLabel={iconSentryLabel}
                                    >
                                        <Icon
                                            src={icon}
                                            fill={theme.icon}
                                        />
                                    </PressableWithoutFeedback>
                                )}
                            </View>
                        </View>
                    </PressableWithoutFeedback>
                </Tooltip>
                {!!inputHelpText && (
                    <FormHelpMessage
                        nativeID={helpMessageTextID}
                        isError={!!errorText}
                        message={inputHelpText}
                        shouldRenderMessageAsHTML={!errorText && shouldRenderHintAsHTML}
                        style={formSpacingStyles.fieldMessage}
                    />
                )}
            </View>
            <TextInputMeasurement
                value={value}
                placeholder={placeholder}
                contentWidth={contentWidth}
                autoGrowHeight={autoGrowHeight}
                maxAutoGrowHeight={maxAutoGrowHeight}
                width={width}
                inputStyle={inputStyle}
                inputPaddingLeft={inputPaddingLeft}
                autoGrow={autoGrow}
                isAutoGrowHeightMarkdown={isAutoGrowHeightMarkdown}
                onSetTextInputWidth={setTextInputWidth}
                onSetTextInputHeight={setTextInputHeight}
                isPrefixCharacterPaddingCalculated={isPrefixCharacterPaddingCalculated}
                autoGrowMeasurementStyles={autoGrowMeasurementStyles}
            />
        </>
    );
}

export default BaseTextInput;
