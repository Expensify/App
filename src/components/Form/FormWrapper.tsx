import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import FormElement from '@components/FormElement';
import FSClassView from '@components/FSClassView';
import ScrollView from '@components/ScrollView';
import ScrollViewWithContext from '@components/ScrollViewWithContext';
import Text from '@components/Text';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import getPlatform from '@libs/getPlatform';

import formSpacingStyles from '@styles/formSpacingStyles';

import CONST from '@src/CONST';
import type {ErrorFields} from '@src/types/onyx/OnyxCommon';
import type ChildrenProps from '@src/types/utils/ChildrenProps';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef, ForwardedRef, RefObject} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {NativeScrollEvent, NativeSyntheticEvent, ScrollView as RNScrollView, StyleProp, View, ViewStyle} from 'react-native';

import React, {useContext, useImperativeHandle, useRef} from 'react';
import {Keyboard} from 'react-native';

import type {FormInputErrors, FormProps, FormWrapperRef, InputRefs} from './types';

import FormContext from './FormContext';

type FormWrapperProps = ChildrenProps &
    FormProps & {
        submitButtonStyles?: StyleProp<ViewStyle>;

        /** Whether to apply flex to the submit button */
        submitFlexEnabled?: boolean;

        /** Server side errors keyed by microtime */
        errors: FormInputErrors;

        /** Assuming refs are React refs */
        inputRefs: RefObject<InputRefs>;

        /** Whether the submit button is disabled */
        isSubmitDisabled?: boolean;

        onSubmit: () => void;

        /** should render the extra button above submit button */
        shouldRenderFooterAboveSubmit?: boolean;

        /** Whether to render the footer above the alert, so the alert sits directly above the submit button */
        shouldRenderFooterAboveAlert?: boolean;

        isLoading?: boolean;

        /** Whether the fix errors alert should be visible */
        isAlertVisible?: boolean;

        /** Server side field errors keyed by field name */
        serverErrorFields?: ErrorFields | null;

        serverErrorMessage?: string;

        /** If enabled, the content will have a bottom padding equal to account for the safe bottom area inset. */
        addBottomSafeAreaPadding?: boolean;

        addOfflineIndicatorBottomSafeAreaPadding?: boolean;
        shouldSubmitButtonStickToBottom?: boolean;

        /** Fires at most once per frame during scrolling. */
        onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

        /** Prevents the submit button from triggering blur on mouse down. */
        shouldPreventDefaultFocusOnPressSubmit?: boolean;

        ref?: ForwardedRef<FormWrapperRef>;
        submitButtonAndFooterContainerStyles?: StyleProp<ViewStyle>;

        /** Styles for the submit button itself (`submitButtonStyles` targets the wrapping container) */
        submitButtonInnerStyles?: StyleProp<ViewStyle>;
    };

function FormWrapper({
    onSubmit,
    children,
    errors,
    inputRefs,
    submitButtonText,
    footerContent,
    isSubmitButtonVisible = true,
    style,
    submitButtonStyles,
    submitFlexEnabled = true,
    enabledWhenOffline,
    buttonVariant,
    isSubmitButtonNeutral = false,
    formID,
    shouldUseScrollView = true,
    shouldConstrainWebContentHeight = false,
    scrollContextEnabled = false,
    disablePressOnEnter = false,
    enterKeyEventListenerPriority = 1,
    isSubmitDisabled = false,
    shouldRenderFooterAboveSubmit = false,
    shouldRenderFooterAboveAlert = false,
    isLoading = false,
    isAlertVisible = false,
    serverErrorFields,
    serverErrorMessage,
    shouldScrollToEnd = false,
    shouldScrollChildToFocus = true,
    addBottomSafeAreaPadding,
    addOfflineIndicatorBottomSafeAreaPadding,
    shouldSubmitButtonStickToBottom: shouldSubmitButtonStickToBottomProp,
    shouldPreventDefaultFocusOnPressSubmit = false,
    onScroll = () => {},
    scrollViewRef,
    forwardedFSClass,
    sentryLabel = CONST.SENTRY_LABEL.FORM.SUBMIT_BUTTON,
    ref,
    submitButtonAndFooterContainerStyles,
    submitButtonInnerStyles,
}: FormWrapperProps) {
    const styles = useThemeStyles();
    const internalFormRef = useRef<ComponentRef<typeof RNScrollView>>(null);
    const formRef = scrollViewRef ?? internalFormRef;
    const formContentRef = useRef<ComponentRef<typeof View>>(null);
    const {getErrorAnnouncementKey, getFallbackAnnouncementMessage} = useContext(FormContext);
    const errorAnnouncementKey = getErrorAnnouncementKey();
    const fallbackAnnouncementMessage = getFallbackAnnouncementMessage();
    const isWeb = getPlatform() === CONST.PLATFORM.WEB;
    const shouldConstrainContentHeight = isWeb && shouldConstrainWebContentHeight;

    const onFixTheErrorsLinkPressed = () => {
        const errorFields = !isEmptyObject(errors) ? errors : (serverErrorFields ?? {});
        const focusKey = Object.keys(inputRefs.current ?? {}).find((key) => key in errorFields);

        if (!focusKey) {
            return;
        }

        const focusInput = inputRefs.current?.[focusKey]?.current;

        // Dismiss the keyboard for non-text fields by checking if the component has the isFocused method, as only TextInput has this method.
        if (typeof focusInput?.isFocused !== 'function') {
            Keyboard.dismiss();
        }

        // We subtract 10 to scroll slightly above the input
        if (formContentRef.current) {
            // We measure relative to the content root, not the scroll view, as that gives
            // consistent results across mobile and web
            focusInput?.measureLayout?.(formContentRef.current, (X: number, y: number) =>
                formRef.current?.scrollTo({
                    y: y - 10,
                    animated: false,
                }),
            );
        }

        Accessibility.moveAccessibilityFocus(focusInput?.getNativeRef?.());

        // Focus the input after scrolling, as on the Web it gives a slightly better visual result
        focusInput?.focus?.();
    };

    const scrollToEnd = () => {
        // We need to wait for the keyboard animation to complete before scrolling to the end
        setTimeout(() => {
            formRef.current?.scrollToEnd({animated: true});
        }, CONST.ANIMATED_TRANSITION);
    };

    // If either of `addBottomSafeAreaPadding` or `shouldSubmitButtonStickToBottom` is explicitly set,
    // we expect that the user wants to use the new edge-to-edge mode.
    // In this case, we want to get and apply the padding unconditionally.
    const isUsingEdgeToEdgeMode = addBottomSafeAreaPadding !== undefined || shouldSubmitButtonStickToBottomProp !== undefined;
    const shouldSubmitButtonStickToBottom = shouldSubmitButtonStickToBottomProp ?? false;
    const {paddingBottom} = useSafeAreaPaddings(isUsingEdgeToEdgeMode);

    // Same as above, if `addBottomSafeAreaPadding` is explicitly set true, we default to the new edge-to-edge bottom safe area padding handling.
    // If the paddingBottom is 0, it has already been applied to a parent component and we don't want to apply the padding again.
    const isLegacyBottomSafeAreaPaddingAlreadyApplied = paddingBottom === 0;
    const shouldApplyBottomSafeAreaPadding = addBottomSafeAreaPadding ?? !isLegacyBottomSafeAreaPaddingAlreadyApplied;

    // We need to add bottom safe area padding to the submit button when we don't use a scroll view or
    // when the submit button is sticking to the bottom.
    const addSubmitButtonBottomSafeAreaPadding = addBottomSafeAreaPadding && (!shouldUseScrollView || shouldSubmitButtonStickToBottom);
    const submitButtonStylesWithBottomSafeAreaPadding = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: addSubmitButtonBottomSafeAreaPadding,
        addOfflineIndicatorBottomSafeAreaPadding,
        styleProperty: shouldSubmitButtonStickToBottom ? 'bottom' : 'paddingBottom',
        additionalPaddingBottom: shouldSubmitButtonStickToBottom ? styles.pb5.paddingBottom : 0,
        style: submitButtonStyles,
    });

    useImperativeHandle(ref, () => ({
        scrollToEnd,
    }));

    const SubmitButton = isSubmitButtonVisible && (
        <FormAlertWithSubmitButton
            buttonText={submitButtonText}
            isDisabled={isSubmitDisabled}
            isAlertVisible={isAlertVisible}
            isLoading={isLoading}
            message={isEmptyObject(serverErrorFields) ? serverErrorMessage : undefined}
            // FormProvider drives the loading state, so opt out here to delay the spinner until after validations run.
            shouldShowLoadingImmediatelyOnPress={false}
            onSubmit={onSubmit}
            footerContent={footerContent}
            onFixTheErrorsLinkPressed={onFixTheErrorsLinkPressed}
            containerStyles={[
                styles.mh0,
                formSpacingStyles.submitButton,
                submitFlexEnabled && styles.flex1,
                submitButtonStylesWithBottomSafeAreaPadding,
                shouldSubmitButtonStickToBottom && [styles.stickToBottom, style],
            ]}
            enabledWhenOffline={enabledWhenOffline}
            buttonVariant={buttonVariant}
            isButtonNeutral={isSubmitButtonNeutral}
            disablePressOnEnter={disablePressOnEnter}
            enterKeyEventListenerPriority={enterKeyEventListenerPriority}
            shouldRenderFooterAboveSubmit={shouldRenderFooterAboveSubmit}
            shouldRenderFooterAboveAlert={shouldRenderFooterAboveAlert}
            shouldPreventDefaultFocusOnPress={shouldPreventDefaultFocusOnPressSubmit}
            sentryLabel={sentryLabel}
            buttonAndFooterContainerStyles={submitButtonAndFooterContainerStyles}
            buttonStyles={submitButtonInnerStyles}
        />
    );

    const scrollViewContent = () => (
        <FormElement
            key={formID}
            ref={formContentRef}
            style={[style, styles.pb5, shouldConstrainContentHeight && styles.flex1]}
            onLayout={() => {
                if (!shouldScrollToEnd) {
                    return;
                }
                formRef.current?.scrollToEnd({animated: true});
            }}
        >
            {children}
            {isWeb && !!fallbackAnnouncementMessage && errorAnnouncementKey > 1 && (
                <Text
                    key={`fallback-announce-${errorAnnouncementKey}`}
                    style={styles.hiddenElementOutsideOfWindow}
                    role={CONST.ROLE.ALERT}
                    accessibilityLiveRegion="assertive"
                >
                    {fallbackAnnouncementMessage}
                </Text>
            )}
            {!shouldSubmitButtonStickToBottom && SubmitButton}
        </FormElement>
    );

    if (!shouldUseScrollView) {
        const content = shouldSubmitButtonStickToBottom ? (
            <>
                {scrollViewContent()}
                {SubmitButton}
            </>
        ) : (
            scrollViewContent()
        );

        // Without the scroll view there's no FSClassView around the form, so one is added when a class is passed. Forms without a class keep their layout.
        if (!forwardedFSClass) {
            return content;
        }

        return (
            <FSClassView
                style={styles.flex1}
                forwardedFSClass={forwardedFSClass}
            >
                {content}
            </FSClassView>
        );
    }

    return (
        <FSClassView
            style={styles.flex1}
            forwardedFSClass={forwardedFSClass}
        >
            {scrollContextEnabled ? (
                <ScrollViewWithContext
                    style={[styles.w100, styles.flex1]}
                    contentContainerStyle={[styles.flexGrow1, shouldConstrainContentHeight && styles.flex1]}
                    keyboardShouldPersistTaps="handled"
                    scrollsChildToFocus={shouldScrollChildToFocus}
                    addBottomSafeAreaPadding={shouldApplyBottomSafeAreaPadding}
                    addOfflineIndicatorBottomSafeAreaPadding={addOfflineIndicatorBottomSafeAreaPadding}
                    ref={formRef}
                >
                    {scrollViewContent()}
                </ScrollViewWithContext>
            ) : (
                <ScrollView
                    style={[styles.w100, styles.flex1]}
                    contentContainerStyle={[styles.flexGrow1, shouldConstrainContentHeight && styles.flex1]}
                    keyboardShouldPersistTaps="handled"
                    scrollsChildToFocus={shouldScrollChildToFocus}
                    addBottomSafeAreaPadding={shouldApplyBottomSafeAreaPadding}
                    addOfflineIndicatorBottomSafeAreaPadding={addOfflineIndicatorBottomSafeAreaPadding}
                    ref={formRef}
                    onScroll={onScroll}
                >
                    {scrollViewContent()}
                </ScrollView>
            )}
            {shouldSubmitButtonStickToBottom && SubmitButton}
        </FSClassView>
    );
}

export default FormWrapper;
