import ActivityIndicator from '@components/ActivityIndicator';
import Checkbox from '@components/Checkbox';
import FormHelpMessage from '@components/FormHelpMessage';
import Icon from '@components/Icon';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import type {AnimatedMarkdownTextInputRef} from '@components/RNMarkdownTextInput';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import RNTextInput from '@components/RNTextInput';
import Text from '@components/Text';
import HtmlPasteHandler from '@components/TextInput/BaseTextInput/HtmlPasteHandler';
import InputComponentMap from '@components/TextInput/BaseTextInput/implementations';
import type {BaseTextInputProps, BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import * as styleConst from '@components/TextInput/styleConst';
import TextInputClearButton from '@components/TextInput/TextInputClearButton';
import TextInputLabel from '@components/TextInput/TextInputLabel';
import TextInputMeasurement from '@components/TextInput/TextInputMeasurement';

import useInputFSClass from '@hooks/useInputFSClass';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMarkdownStyle from '@hooks/useMarkdownStyle';
import useStyleUtils from '@hooks/useStyleUtils';
import useTextInputAccessibility from '@hooks/useTextInputAccessibility';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getSecretInputFSClass from '@libs/Fullstory/getSecretInputFSClass';
import getLandscapeTextInputRefProxy from '@libs/getLandscapeTextInputRefProxy';
import getPlatform from '@libs/getPlatform';
import isInputAutoFilled from '@libs/isInputAutoFilled';
import {recordTyping} from '@libs/telemetry/frameDrops/frameDropTimeline';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {BlurEvent, FocusEvent, GestureResponderEvent, LayoutChangeEvent, StyleProp, TextInput, TextInputSelectionChangeEvent, ViewStyle} from 'react-native';

import {Str} from 'expensify-common';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Easing, useSharedValue, withTiming} from 'react-native-reanimated';

type InputSelection = TextInputSelectionChangeEvent['nativeEvent']['selection'];

// On iOS, setting the current selection also scrolls it into view without moving the caret.
function revealSelection(input: ComponentRef<typeof TextInput> | null, selection: InputSelection | null) {
    if (!selection || !input?.isFocused()) {
        return;
    }
    input.setSelection(selection.start, selection.end);
}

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
    iconLeft = null,
    icon = null,
    onIconPress,
    iconAccessibilityLabel,
    iconSentryLabel = CONST.SENTRY_LABEL.TEXT_INPUT.ICON_BUTTON,
    textInputContainerStyles,
    shouldApplyPaddingToContainer = true,
    touchableInputWrapperStyle,
    containerStyles,
    inputStyle,
    shouldUseFullInputHeight = false,
    forceActiveLabel = false,
    disableKeyboard = false,
    autoGrow = false,
    autoGrowExtraSpace = 0,
    autoGrowMarginSide,
    autoGrowHeight = false,
    maxAutoGrowHeight,
    hideFocusedState = false,
    maxLength = undefined,
    hint = '',
    shouldRenderHintAsHTML = false,
    onInputChange = () => {},
    multiline = false,
    shouldLabelStayOnSingleLine = false,
    autoCorrect = true,
    prefixCharacter = '',
    suffixCharacter = '',
    inputID,
    type = 'default',
    excludedMarkdownStyles = [],
    shouldShowClearButton = false,
    shouldHideClearButton = true,
    prefixContainerStyle = [],
    prefixStyle = [],
    suffixContainerStyle = [],
    suffixStyle = [],
    contentWidth,
    loadingSpinnerStyle,
    uncontrolled,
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
    shouldAllowFocusInLandscapeMode = false,
    shouldIgnorePasswordManager: _shouldIgnorePasswordManager,
    ...props
}: BaseTextInputProps) {
    const InputComponent = InputComponentMap.get(type) ?? RNTextInput;
    const isMarkdownEnabled = type === 'markdown';
    const isAutoGrowHeightMarkdown = isMarkdownEnabled && autoGrowHeight;

    const inputProps = {shouldSaveDraft: false, shouldUseDefaultValue: false, ...props};
    const theme = useTheme();
    const styles = useThemeStyles();
    const markdownStyle = useMarkdownStyle(false, excludedMarkdownStyles);
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const isInLandscapeMode = useIsInLandscapeMode();

    const {hasError = false} = inputProps;
    // Disabling this line for safeness as nullish coalescing works only if the value is undefined or null
    const initialValue = value || defaultValue || '';
    const initialActiveLabel = !!forceActiveLabel || initialValue.length > 0 || !!prefixCharacter || !!suffixCharacter;
    const isMultiline = multiline || autoGrowHeight;

    const [isFocused, setIsFocused] = useState(false);
    const [passwordHidden, setPasswordHidden] = useState(inputProps.secureTextEntry);
    const [textInputWidth, setTextInputWidth] = useState(0);
    const [textInputHeight, setTextInputHeight] = useState(0);
    const [height, setHeight] = useState<number>(variables.componentSizeLarge);
    const [width, setWidth] = useState<number | null>(null);
    const [prefixCharacterPadding, setPrefixCharacterPadding] = useState<number>(CONST.CHARACTER_WIDTH);
    const [isPrefixCharacterPaddingCalculated, setIsPrefixCharacterPaddingCalculated] = useState(() => !prefixCharacter);
    const labelScale = useSharedValue<number>(initialActiveLabel ? styleConst.ACTIVE_LABEL_SCALE : styleConst.INACTIVE_LABEL_SCALE);
    const labelTranslateY = useSharedValue<number>(initialActiveLabel ? styleConst.ACTIVE_LABEL_TRANSLATE_Y : styleConst.INACTIVE_LABEL_TRANSLATE_Y);
    const input = useRef<ComponentRef<typeof TextInput> | null>(null);
    const selectionRef = useRef<InputSelection | null>(null);
    const layoutMaxAutoGrowHeightRef = useRef(maxAutoGrowHeight);
    const wasBelowMaxHeightRef = useRef(false);
    const pendingScrollSelectionRef = useRef<InputSelection | null>(null);
    const shouldTrackWrapper = autoGrowHeight && !isMarkdownEnabled && maxAutoGrowHeight !== undefined && getPlatform() === CONST.PLATFORM.IOS;
    const isLabelActive = useRef(initialActiveLabel);
    const hasLabel = !!label?.length;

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
        const inputValue = value ?? '';

        if (inputValue.length < 0 || isLabelActive.current) {
            return;
        }

        animateLabel(styleConst.ACTIVE_LABEL_TRANSLATE_Y, styleConst.ACTIVE_LABEL_SCALE);
        isLabelActive.current = true;
    }, [animateLabel, value]);

    const deactivateLabel = useCallback(() => {
        const inputValue = value ?? '';

        if (!!forceActiveLabel || inputValue.length !== 0 || prefixCharacter || suffixCharacter) {
            return;
        }

        animateLabel(styleConst.INACTIVE_LABEL_TRANSLATE_Y, styleConst.INACTIVE_LABEL_SCALE);
        isLabelActive.current = false;
    }, [animateLabel, forceActiveLabel, prefixCharacter, suffixCharacter, value]);

    const onFocus = (event: FocusEvent) => {
        inputProps.onFocus?.(event);
        setIsFocused(true);
    };

    const onBlur = (event: BlurEvent) => {
        pendingScrollSelectionRef.current = null;
        inputProps.onBlur?.(event);
        setIsFocused(false);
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

            // A paste can grow the wrapper to its limit while the inner input is already that tall. In that case
            // iOS leaves the caret offscreen and the inner input gets no layout event. Allow for pixel rounding.
            if (shouldTrackWrapper) {
                const isAtMaxHeight = Math.abs(layout.height - maxAutoGrowHeight) < 1;
                if (wasBelowMaxHeightRef.current && isAtMaxHeight && layoutMaxAutoGrowHeightRef.current === maxAutoGrowHeight) {
                    pendingScrollSelectionRef.current = selectionRef.current;
                    revealSelection(input.current, selectionRef.current);
                }
                wasBelowMaxHeightRef.current = !isAtMaxHeight;
            }

            // We need to increase the height for single line inputs to escape cursor jumping on ios
            const heightToFitEmojis = 1;

            setWidth((prevWidth: number | null) => (autoGrowHeight ? layout.width : prevWidth));
            const borderWidth = styles.textInputContainer.borderWidth * 2;
            const labelPadding = hasLabel ? styles.textInputContainer.padding : 0;
            setHeight((prevHeight: number) => (!multiline ? layout.height + heightToFitEmojis - (labelPadding + borderWidth) : prevHeight));
        },
        [autoGrowHeight, multiline, styles.textInputContainer, hasLabel, shouldTrackWrapper, maxAutoGrowHeight],
    );

    // The ref is needed when the component is uncontrolled and we don't have a value prop
    const hasValueRef = useRef(initialValue.length > 0);
    const icons = useMemoizedLazyExpensifyIcons(['Eye', 'EyeDisabled']);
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
        const formattedValue = isMultiline ? newValue : newValue.replaceAll('\n', ' ');

        onInputChange?.(formattedValue);

        if (inputProps.onChangeText) {
            Str.result(inputProps.onChangeText, formattedValue);
        }

        if (formattedValue && formattedValue.length > 0) {
            hasValueRef.current = true;
            // When the component is uncontrolled, we need to manually activate the label:
            if (value === undefined) {
                activateLabel();
            }
        } else {
            hasValueRef.current = false;
        }
    };

    const onChangeText = (newValue: string) => {
        recordTyping();
        setValue(newValue);
    };

    const onSelectionChange = (event: TextInputSelectionChangeEvent) => {
        pendingScrollSelectionRef.current = null;
        selectionRef.current = event.nativeEvent.selection;
        inputProps.onSelectionChange?.(event);
    };

    const cancelPendingSelectionRestore: NonNullable<BaseTextInputProps['onTouchStart']> = (event) => {
        pendingScrollSelectionRef.current = null;
        inputProps.onTouchStart?.(event);
    };

    const revealSelectionAtScrollEnd: NonNullable<BaseTextInputProps['onScroll']> = (event) => {
        inputProps.onScroll?.(event);
        const selection = pendingScrollSelectionRef.current;
        if (!selection) {
            return;
        }

        // iOS estimates the height of a long paste as it scrolls. The first scroll can stop at that estimate
        // with the caret still below the last visible line. Check the same selection once more at that edge.
        const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
        if (contentOffset.y <= 0 || contentOffset.y + layoutMeasurement.height < contentSize.height - 1) {
            return;
        }
        pendingScrollSelectionRef.current = null;
        revealSelection(input.current, selection);
    };

    const onInputLayout = (event: LayoutChangeEvent) => {
        inputProps.onLayout?.(event);
        if (getPlatform() !== CONST.PLATFORM.IOS || !autoGrowHeight || layoutMaxAutoGrowHeightRef.current === maxAutoGrowHeight) {
            return;
        }
        pendingScrollSelectionRef.current = null;
        layoutMaxAutoGrowHeightRef.current = maxAutoGrowHeight;
        revealSelection(input.current, selectionRef.current);
    };

    const togglePasswordVisibility = useCallback(() => {
        setPasswordHidden((prevPasswordHidden) => !prevPasswordHidden);
    }, []);

    const shouldAddPaddingBottom = isMultiline || (autoGrowHeight && !isAutoGrowHeightMarkdown && textInputHeight > variables.componentSizeLarge);
    const isReadOnly = inputProps.readOnly ?? inputProps.disabled;
    // Disabling this line for safeness as nullish coalescing works only if the value is undefined or null, and errorText can be an empty string

    const inputHelpText = errorText || hint;
    const placeholderValue = !!prefixCharacter || !!suffixCharacter || isFocused || !hasLabel || (hasLabel && forceActiveLabel) ? placeholder : undefined;
    const newTextInputContainerStyles: StyleProp<ViewStyle> =
        StyleSheet.flatten([
            styles.textInputContainer,
            !hasLabel && styles.pt0,
            textInputContainerStyles,
            !shouldApplyPaddingToContainer && styles.p0,
            !!contentWidth && StyleUtils.getWidthStyle(textInputWidth + (shouldApplyPaddingToContainer ? styles.textInputContainer.padding * 2 : 0)),
            autoGrow && StyleUtils.getAutoGrowWidthInputContainerStyles(textInputWidth, autoGrowExtraSpace, autoGrowMarginSide),
            !hideFocusedState && isFocused && styles.borderColorFocus,
            (!!hasError || !!errorText) && styles.borderColorDanger,
            autoGrowHeight && {scrollPaddingTop: typeof maxAutoGrowHeight === 'number' ? 2 * maxAutoGrowHeight : undefined},
            isAutoGrowHeightMarkdown && styles.pb2,
            inputProps.disabled && styles.textInputDisabledContainer,
            shouldAddPaddingBottom && styles.pb1,
        ]) ?? {};

    // TextInputMeasurement is absolutely positioned, so it doesn’t inherit padding/border.
    // We extract the horizontal padding/border from the input container to get an accurate width.
    // This is used by the TextInputMeasurement for autoGrow height calculation.
    const autoGrowMeasurementStyles = StyleUtils.getTextInputMeasurementStyles(newTextInputContainerStyles);

    const verticalPaddingDiff = StyleUtils.getVerticalPaddingDiffFromStyle(newTextInputContainerStyles);
    const autoGrowVerticalInset = StyleUtils.getAutoGrowHeightInputVerticalInset(newTextInputContainerStyles, isMultiline && hasLabel);
    const inputPaddingLeft = !!prefixCharacter && StyleUtils.getPaddingLeft(prefixCharacterPadding + styles.pl1.paddingLeft);
    const inputPaddingRight = !!suffixCharacter && StyleUtils.getPaddingRight(StyleUtils.getCharacterPadding(suffixCharacter) + styles.pr1.paddingRight);

    // Height fix is needed only for Text single line inputs
    const shouldApplyHeight = !shouldUseFullInputHeight && !isMultiline && !isMarkdownEnabled;
    const accessibilityLabel = [label, hint].filter(Boolean).join(', ');

    const isIconPressable = !!onIconPress && !isReadOnly;
    const iconContainerStyles = [
        StyleUtils.getTextInputIconContainerStyles(hasLabel, true, verticalPaddingDiff),
        !isReadOnly ? styles.cursorPointer : styles.pointerEventsNone,
        iconContainerStyle,
    ];
    const resolvedAccessibilityLabel = inputProps.accessibilityLabel ?? accessibilityLabel;
    const inputFSClass = useInputFSClass(getSecretInputFSClass(inputProps.forwardedFSClass, inputProps.secureTextEntry), inputProps);
    // A masked or secret input's value stays out of its accessibility value, which FullStory can record and which would make
    // VoiceOver read a password instead of its dots. VoiceOver then falls back to the field's own value handling.
    const shouldHideAccessibilityValue = inputFSClass === CONST.FULLSTORY.CLASS.MASK || !!inputProps.secureTextEntry;
    const {accessibilityValue, accessibilityLabelledBy, hiddenLabel} = useTextInputAccessibility(value, resolvedAccessibilityLabel, shouldHideAccessibilityValue);
    const isKeyboardType = props.keyboardType ? undefined : props.inputMode;

    return (
        <>
            {/* Scoped to markdown inputs so plain text fields never subscribe to reports. */}
            {isMarkdownEnabled && (
                <HtmlPasteHandler
                    inputRef={input}
                    maxLength={maxLength}
                />
            )}
            <View style={[containerStyles]}>
                <PressableWithoutFeedback
                    role={CONST.ROLE.PRESENTATION}
                    onPress={onPress}
                    tabIndex={-1}
                    accessible={false}
                    sentryLabel={sentryLabel}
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
                        isAutoGrowHeightMarkdown && {minHeight: variables.inputHeight},
                        !isMultiline && styles.componentHeightLarge,
                        touchableInputWrapperStyle,
                    ]}
                >
                    <View
                        style={[
                            newTextInputContainerStyles,

                            // When autoGrow is on and minWidth is not supplied, add a minWidth to allow the input to be focusable.
                            autoGrow && !newTextInputContainerStyles?.minWidth && styles.mnw2,
                        ]}
                    >
                        {hasLabel ? (
                            <TextInputLabel
                                label={label}
                                labelTranslateY={labelTranslateY}
                                labelScale={labelScale}
                                for={inputProps.nativeID}
                                isMultiline={isMultiline}
                                shouldLabelStayOnSingleLine={shouldLabelStayOnSingleLine}
                            />
                        ) : null}
                        {hiddenLabel}
                        <View style={[styles.textInputAndIconContainer, styles.flex1, isMultiline && hasLabel && styles.textInputMultilineContainer, styles.pointerEventsBoxNone]}>
                            {!!iconLeft && (
                                <View style={styles.textInputLeftIconContainer}>
                                    <Icon
                                        src={iconLeft}
                                        fill={theme.icon}
                                        height={20}
                                        width={20}
                                    />
                                </View>
                            )}
                            {!!prefixCharacter && (
                                <View style={[styles.textInputPrefixWrapper, isMultiline && styles.textInputPrefixWrapperMultiline, prefixContainerStyle, shouldApplyHeight && {height}]}>
                                    <Text
                                        onLayout={(event) => {
                                            if (event.nativeEvent.layout.width === 0 && event.nativeEvent.layout.height === 0) {
                                                return;
                                            }
                                            setPrefixCharacterPadding(event?.nativeEvent?.layout.width);
                                            setIsPrefixCharacterPaddingCalculated(true);
                                        }}
                                        tabIndex={-1}
                                        style={[styles.textInputPrefix, !hasLabel && styles.pv0, styles.pointerEventsNone, prefixStyle]}
                                        dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                                        shouldUseDefaultLineHeight={!!shouldUseDefaultLineHeightForPrefix && !shouldApplyHeight}
                                    >
                                        {prefixCharacter}
                                    </Text>
                                </View>
                            )}
                            <InputComponent
                                ref={(element: BaseTextInputRef | null): void => {
                                    const baseTextInputRef = isInLandscapeMode && !shouldAllowFocusInLandscapeMode ? getLandscapeTextInputRefProxy(element) : element;

                                    if (typeof ref === 'function') {
                                        ref(baseTextInputRef);
                                    } else if (ref && 'current' in ref) {
                                        // eslint-disable-next-line no-param-reassign
                                        ref.current = baseTextInputRef;
                                    }

                                    const elementRef = element as AnimatedTextInputRef | AnimatedMarkdownTextInputRef | null;
                                    input.current = elementRef;
                                }}
                                {...inputProps}
                                autoFocus={isInLandscapeMode && !shouldAllowFocusInLandscapeMode ? false : inputProps.autoFocus}
                                accessibilityLabel={resolvedAccessibilityLabel}
                                accessibilityLabelledBy={accessibilityLabelledBy}
                                accessibilityValue={accessibilityValue}
                                accessibilityHint={errorText || inputProps.accessibilityHint}
                                autoCorrect={inputProps.secureTextEntry ? false : autoCorrect}
                                placeholder={placeholderValue}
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

                                    // Explicitly remove `lineHeight` from single line inputs so that long text doesn't disappear
                                    // once it exceeds the input space on iOS (See https://github.com/Expensify/App/issues/13802)
                                    shouldApplyHeight && {height, lineHeight: undefined},

                                    // Stop scrollbar flashing when breaking lines with autoGrowHeight enabled.
                                    ...(autoGrowHeight && !isAutoGrowHeightMarkdown
                                        ? [
                                              StyleUtils.getAutoGrowHeightInputStyle(textInputHeight, typeof maxAutoGrowHeight === 'number' ? maxAutoGrowHeight : 0, autoGrowVerticalInset),
                                              styles.verticalAlignTop,
                                          ]
                                        : []),
                                    isAutoGrowHeightMarkdown ? [StyleUtils.getMarkdownMaxHeight(maxAutoGrowHeight), styles.verticalAlignTop] : undefined,
                                    // Add disabled color theme when field is not editable.
                                    inputProps.disabled && styles.textInputDisabled,
                                    styles.pointerEventsAuto,
                                ]}
                                multiline={isMultiline}
                                maxLength={maxLength}
                                onFocus={onFocus}
                                onBlur={onBlur}
                                onChangeText={onChangeText}
                                secureTextEntry={passwordHidden}
                                forwardedFSClass={inputFSClass}
                                onPressOut={inputProps.onPress}
                                showSoftInputOnFocus={!disableKeyboard}
                                keyboardType={inputProps.keyboardType}
                                inputMode={!disableKeyboard ? isKeyboardType : CONST.INPUT_MODE.NONE}
                                value={uncontrolled ? undefined : value}
                                readOnly={isReadOnly}
                                defaultValue={defaultValue}
                                markdownStyle={markdownStyle}
                                onSelectionChange={onSelectionChange}
                                onScroll={shouldTrackWrapper ? revealSelectionAtScrollEnd : inputProps.onScroll}
                                onTouchStart={shouldTrackWrapper ? cancelPendingSelectionRestore : inputProps.onTouchStart}
                                onLayout={onInputLayout}
                                disableFullscreenUI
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
                            {((isFocused && !isReadOnly && shouldShowClearButton) || !shouldHideClearButton) && !!value && !inputProps.isLoading && (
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
                                    onMouseDown={(event) => {
                                        event.preventDefault();
                                    }}
                                    accessibilityLabel={translate('common.visible')}
                                >
                                    <Icon
                                        src={passwordHidden ? icons.Eye : icons.EyeDisabled}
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
                {!!inputHelpText && (
                    <FormHelpMessage
                        isError={!!errorText}
                        message={inputHelpText}
                        shouldRenderMessageAsHTML={!errorText && shouldRenderHintAsHTML}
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
