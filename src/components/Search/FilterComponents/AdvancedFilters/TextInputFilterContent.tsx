import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import Button from '@components/Button';
import ScrollView from '@components/ScrollView';
import NegatableFilter from '@components/Search/FilterComponents/NegatableFilter';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import useTextFilterValidation from '@components/Search/hooks/useTextFilterValidation';
import type {ReportFieldTextKey, SearchTextFilterKeys} from '@components/Search/types';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useThemeStyles from '@hooks/useThemeStyles';

import type {AppliedSearchResult} from '@libs/AppliedSearch/types';
import getPlatform from '@libs/getPlatform';
import {FILTER_VIEW_MAP} from '@libs/SearchUIUtils';
import StringUtils from '@libs/StringUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, ReactNode} from 'react';
import type {TextInput as RNTextInput, StyleProp, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

type TextInputFilterContentProps = WithRequiredSentryLabel & {
    baseFilterKey: Exclude<SearchTextFilterKeys, typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT | ReportFieldTextKey>;
    value: string | undefined;
    isNegated: boolean;
    size?: Exclude<ValueOf<typeof CONST.BUTTON_SIZE>, typeof CONST.BUTTON_SIZE.SMALL>;
    autoFocus?: boolean;
    style?: StyleProp<ViewStyle>;
    buttonText?: string;
    buttonStyles?: StyleProp<ViewStyle>;

    /** Renders extra controls under the input, inside the scrollable area. Receives the current negation state, so the content can change when the user negates the filter. */
    renderBelowInput?: (isNegated: boolean) => ReactNode;

    onChange: (value: string | undefined, isNegated: boolean) => Promise<AppliedSearchResult> | void;
};

type TextInputFilterContentFillHeightProps = TextInputFilterContentProps & {
    /** Uses web viewport deltas when a panel's resized allocation has not emitted onLayout yet. Disable for fixed-height popovers. */
    shouldUseWebViewportHeightFallback?: boolean;
};

type TextInputFilterStateProps = Pick<TextInputFilterContentProps, 'baseFilterKey' | 'value' | 'isNegated' | 'autoFocus' | 'onChange'> & {
    /** Skips a submit that would apply the same value and negation as the last one, for a variant whose input and Confirm button can both submit on one Enter */
    shouldSkipRepeatedSubmit?: boolean;
};

type TextInputFilterInputOptions = {
    autoGrowHeight?: boolean;
    maxAutoGrowHeight?: number;
    onSubmitEditing?: () => void;
    submitBehavior?: 'submit';
    textInputContainerStyles?: StyleProp<ViewStyle>;
};

function isTextInput(element: BaseTextInputRef | ComponentRef<typeof RNTextInput> | null): element is ComponentRef<typeof RNTextInput> {
    return !!element && 'isFocused' in element;
}

function shouldTextFilterGrow(baseFilterKey: TextInputFilterContentProps['baseFilterKey']) {
    return baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION || baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE;
}

function useTextInputFilterState({baseFilterKey, value: initialValue, isNegated: initialIsNegated, autoFocus, onChange, shouldSkipRepeatedSubmit = false}: TextInputFilterStateProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [value, setValue] = useFilterDraftState(initialValue);
    const [isNegated, setIsNegated] = useFilterDraftState(initialIsNegated);

    const label = translate(FILTER_VIEW_MAP[baseFilterKey].labelKey);
    const {inputCallbackRef} = useAutoFocusInput();
    // Search values wrap visually, but line breaks must not become query separators.
    const normalizedValue = value === undefined ? undefined : StringUtils.lineBreaksToSpaces(value);
    const error = useTextFilterValidation(baseFilterKey, normalizedValue);

    // On native, a hardware Enter in the growing input reaches both its submit handler and the Confirm button's Enter shortcut. Apply a value
    // only once, so a page that goes back on apply does not go back twice. A content that stays mounted can still apply after an edit.
    // Only the growing variant submits from its input. A compact content can apply state that lives outside this hook, such as the merchant
    // match type, so it must apply the same value again.
    const lastAppliedRef = useRef<{value: string | undefined; isNegated: boolean} | null>(null);

    // A content that stays mounted can see the applied filter removed elsewhere, such as by a Type change in the Filters popover. When the
    // filter no longer holds what was last applied, forget it, so confirming the same value applies it again.
    useEffect(() => {
        const lastApplied = lastAppliedRef.current;
        if (!lastApplied || (lastApplied.value === initialValue && lastApplied.isNegated === initialIsNegated)) {
            return;
        }
        lastAppliedRef.current = null;
    }, [initialValue, initialIsNegated]);

    const submit = () => {
        if (error) {
            return;
        }
        if (shouldSkipRepeatedSubmit) {
            const lastApplied = lastAppliedRef.current;
            if (lastApplied?.value === normalizedValue && lastApplied?.isNegated === isNegated) {
                return;
            }
            lastAppliedRef.current = {value: normalizedValue, isNegated};
        }
        const attempt = lastAppliedRef.current;
        const result = onChange(normalizedValue, isNegated);
        result?.then((outcome) => {
            if (outcome.status === 'applied' || lastAppliedRef.current !== attempt) {
                return;
            }
            lastAppliedRef.current = null;
        });
    };

    const renderTextInput = ({autoGrowHeight, maxAutoGrowHeight, onSubmitEditing, submitBehavior, textInputContainerStyles}: TextInputFilterInputOptions = {}) => (
        <TextInput
            ref={(ref) => {
                if (!autoFocus || !isTextInput(ref)) {
                    return;
                }
                inputCallbackRef(ref);
            }}
            placeholder={label}
            value={value}
            errorText={error}
            hasError={!!error}
            onChangeText={(next) => {
                lastAppliedRef.current = null;
                setValue(next);
            }}
            accessibilityLabel={label}
            role={CONST.ROLE.PRESENTATION}
            containerStyles={[styles.ph5]}
            textInputContainerStyles={textInputContainerStyles}
            autoGrowHeight={autoGrowHeight}
            maxAutoGrowHeight={maxAutoGrowHeight}
            submitBehavior={submitBehavior}
            onSubmitEditing={onSubmitEditing}
        />
    );

    return {
        isNegated,
        renderTextInput,
        setIsNegated: (next: boolean) => {
            lastAppliedRef.current = null;
            setIsNegated(next);
        },
        submit,
        value,
    };
}

type TextInputFilterLayoutProps = Pick<TextInputFilterContentProps, 'size' | 'style' | 'buttonText' | 'buttonStyles' | 'sentryLabel'> & {
    /** The filter's input and any controls under it, rendered inside the scrollable area */
    children: ReactNode;

    onSubmit: () => void;

    /** Bounds the web scroll content to its viewport, so an input that fills the remaining height cannot enlarge that height when its error appears. */
    shouldConstrainWebContentHeight?: boolean;
};

/** The scrollable layout and submit button shared by every text filter variant, so the variants differ only in what they render inside it. */
function TextInputFilterLayout({size, style, buttonText, buttonStyles, sentryLabel, children, onSubmit, shouldConstrainWebContentHeight = false}: TextInputFilterLayoutProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const shouldButtonBeInScrollView = useShouldFooterBeInsideList();
    const shouldConstrainContentHeight = shouldConstrainWebContentHeight && getPlatform() === CONST.PLATFORM.WEB;

    const button = (
        <Button
            style={[styles.ph5, styles.pb5, buttonStyles]}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            size={size}
            onPress={onSubmit}
            sentryLabel={sentryLabel}
        >
            <Button.KeyboardShortcut />
            <Button.Text>{buttonText ?? translate('common.confirm')}</Button.Text>
        </Button>
    );

    return (
        <View style={[styles.flex1, styles.justifyContentBetween, style]}>
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.flexGrow1, styles.gap3, shouldConstrainContentHeight && styles.flex1]}
            >
                {children}
                {shouldButtonBeInScrollView && button}
            </ScrollView>
            {!shouldButtonBeInScrollView && button}
        </View>
    );
}

function TextInputFilterContent({
    baseFilterKey,
    value: initialValue,
    isNegated: initialIsNegated,
    autoFocus,
    size,
    style,
    buttonText,
    buttonStyles,
    sentryLabel,
    renderBelowInput,
    onChange,
}: TextInputFilterContentProps) {
    const {isNegated, renderTextInput, setIsNegated, submit} = useTextInputFilterState({
        baseFilterKey,
        value: initialValue,
        isNegated: initialIsNegated,
        autoFocus,
        onChange,
    });

    return (
        <TextInputFilterLayout
            size={size}
            style={style}
            buttonText={buttonText}
            buttonStyles={buttonStyles}
            sentryLabel={sentryLabel}
            onSubmit={submit}
        >
            <NegatableFilter
                baseFilterKey={baseFilterKey}
                isNegated={isNegated}
                onNegationChange={setIsNegated}
            >
                {renderTextInput()}
            </NegatableFilter>
            {renderBelowInput?.(isNegated)}
        </TextInputFilterLayout>
    );
}

function TextInputFilterContentFillHeight({
    baseFilterKey,
    value: initialValue,
    isNegated: initialIsNegated,
    autoFocus,
    size,
    style,
    buttonText,
    buttonStyles,
    sentryLabel,
    renderBelowInput,
    shouldUseWebViewportHeightFallback,
    onChange,
}: TextInputFilterContentFillHeightProps) {
    const styles = useThemeStyles();
    const {isNegated, renderTextInput, setIsNegated, submit, value} = useTextInputFilterState({
        baseFilterKey,
        value: initialValue,
        isNegated: initialIsNegated,
        autoFocus,
        onChange,
        shouldSkipRepeatedSubmit: true,
    });

    return (
        <TextInputFilterLayout
            size={size}
            style={style}
            buttonText={buttonText}
            buttonStyles={buttonStyles}
            sentryLabel={sentryLabel}
            shouldConstrainWebContentHeight
            onSubmit={submit}
        >
            <NegatableFilter
                baseFilterKey={baseFilterKey}
                isNegated={isNegated}
                style={styles.flex1}
                onNegationChange={setIsNegated}
            >
                <AutoGrowHeightInputContainer
                    // Keeps the same space above Confirm as between the other rows when the input fills the height.
                    style={styles.mb3}
                    // The web scroll content is bounded to its viewport, so keep one input row when a very short window has no room left.
                    shouldKeepMinimumHeight
                    shouldUseWebViewportHeightFallback={shouldUseWebViewportHeightFallback}
                >
                    {(maxAutoGrowHeight) =>
                        renderTextInput({
                            autoGrowHeight: true,
                            maxAutoGrowHeight: !value ? variables.componentSizeLarge : maxAutoGrowHeight,
                            onSubmitEditing: submit,
                            submitBehavior: 'submit',
                            textInputContainerStyles: [styles.pt3],
                        })
                    }
                </AutoGrowHeightInputContainer>
            </NegatableFilter>
            {renderBelowInput?.(isNegated)}
        </TextInputFilterLayout>
    );
}

export default TextInputFilterContent;
export {TextInputFilterContentFillHeight, shouldTextFilterGrow};
export type {TextInputFilterContentProps};
