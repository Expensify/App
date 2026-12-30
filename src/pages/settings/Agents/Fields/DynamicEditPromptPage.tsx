import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAgentAccountID from '@hooks/useAgentAccountID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useKeyboardState from '@hooks/useKeyboardState';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useScrollOnKeyboardReopen from '@hooks/useScrollOnKeyboardReopen';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateAgentPrompt} from '@libs/actions/Agent';
import isHTMLElement from '@libs/isHTMLElement';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import {PROMPT_MAX_AUTO_GROW_HEIGHT, PROMPT_MAX_HEIGHT_ON_KEYBOARD_OPEN_LANDSCAPE_MODE} from '@pages/settings/Agents/const';
import scrollToMultilineInput from '@pages/settings/Agents/scrollToMultilineInput';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/EditAgentPromptForm';

import {Str} from 'expensify-common';
import React, {useRef} from 'react';
import {Platform, View} from 'react-native';
import {useAnimatedRef} from 'react-native-reanimated';

type DynamicEditPromptPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_PROMPT>;

function DynamicEditPromptPage({route, navigation}: DynamicEditPromptPageProps) {
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {isKeyboardActive} = useKeyboardState();
    const isInLandscapeMode = useIsInLandscapeMode();
    // On native the prompt grows with its content up to a max height instead of filling the screen, so the open
    // keyboard can't squeeze it or hide the line being edited, and the form scrolls to fit it above the keyboard.
    const shouldAutoGrowPromptInput = Platform.OS !== 'web';
    const shouldUseScrollableLayout = shouldAutoGrowPromptInput || isInLandscapeMode;
    const shouldShrinkPromptInput = isInLandscapeMode && isKeyboardActive;
    const landscapePromptHeight = shouldShrinkPromptInput ? PROMPT_MAX_HEIGHT_ON_KEYBOARD_OPEN_LANDSCAPE_MODE : styles.h42.height;
    const {accountID, isSettling} = useAgentAccountID(route.params.accountID, navigation);
    const [agentPrompt] = useOnyx(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`);
    const storedPrompt = Str.htmlDecode(agentPrompt?.prompt ?? '');
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const scrollWithKeyboard = useKeyboardDrivenScroll(scrollViewRef);
    const promptTopOffsetRef = useRef(0);
    const promptHeightRef = useRef(0);
    const isPromptFocusedRef = useRef(false);
    const promptInputRef = useRef<AnimatedTextInputRef>(null);
    // Android reopens the keyboard for a prompt that kept focus without a new focus event, so the form must scroll again
    const resetScrollOnKeyboardReopen = useScrollOnKeyboardReopen(
        promptInputRef,
        () => scrollWithKeyboard(promptTopOffsetRef.current, {shouldIgnoreEarlierDrag: true, minVisibleHeight: promptHeightRef.current}),
        shouldUseScrollableLayout,
    );
    const scrollToInput = () => {
        isPromptFocusedRef.current = true;
        resetScrollOnKeyboardReopen();
        scrollToMultilineInput(scrollWithKeyboard, shouldUseScrollableLayout, promptTopOffsetRef.current, {minVisibleHeight: promptHeightRef.current});
    };
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.AGENT_EDIT_PROMPT.path);

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM> = {};
        if (!values[INPUT_IDS.PROMPT].trim()) {
            errors[INPUT_IDS.PROMPT] = translate('editAgentPromptPage.error.emptyPrompt');
        }
        return errors;
    };

    const handleSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM>) => {
        // A save while the agent is settling would write from an incomplete copy of its data.
        if (isSettling) {
            return;
        }
        const prompt = values[INPUT_IDS.PROMPT].trim();
        if (prompt !== storedPrompt.trim()) {
            updateAgentPrompt(accountID, prompt, agentPrompt?.prompt ?? '');
        }
        Navigation.goBack(backPath);
    };

    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER,
        (e) => {
            if (Platform.OS !== 'web') {
                return;
            }

            // The prompt editor keeps its text in `value`. Without a focused field like it there is no prompt to save, so the browser keeps the key.
            const field = e?.target;
            if (!isHTMLElement(field) || !('value' in field) || typeof field.value !== 'string') {
                return;
            }
            e?.preventDefault();

            const errors = validate({[INPUT_IDS.PROMPT]: field.value.trim()});
            if (Object.keys(errors).length > 0) {
                return;
            }

            handleSubmit({[INPUT_IDS.PROMPT]: field.value.trim()});
        },
        {shouldPreventDefault: false},
    );

    return (
        <ScreenWrapper
            testID={DynamicEditPromptPage.displayName}
            includeSafeAreaPaddingBottom
            offlineIndicatorStyle={styles.mtAuto}
            // The prompt shrinks with the page to keep Save above the keyboard, except the fixed height web prompt in landscape
            shouldEnableMaxHeight={shouldAutoGrowPromptInput || !isInLandscapeMode}
        >
            <CollapsibleHeaderOnKeyboard>
                <HeaderWithBackButtonAndTitle
                    title={translate('editAgentPromptPage.title')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
            </CollapsibleHeaderOnKeyboard>
            <FormProvider
                scrollViewRef={scrollViewRef}
                formID={ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM}
                validate={validate}
                onSubmit={handleSubmit}
                submitButtonText={translate('common.save')}
                sentryLabel={CONST.SENTRY_LABEL.EDIT_AGENT_PROMPT_PAGE.SAVE}
                style={[styles.flex1, styles.ph5]}
                shouldUseScrollView={shouldUseScrollableLayout}
                submitFlexEnabled={false}
                enabledWhenOffline
                isSubmitDisabled={isSettling}
                shouldHideFixErrorsAlert
                shouldValidateOnChange
                shouldValidateOnBlur
                keyboardSubmitBehavior={CONST.KEYBOARD_SUBMIT_BEHAVIOR.SUBMIT_ONLY}
            >
                <View style={[styles.flex1, styles.flexColumn, styles.gap5]}>
                    <View
                        style={[
                            !shouldAutoGrowPromptInput &&
                                (shouldShrinkPromptInput
                                    ? StyleUtils.getHeight(PROMPT_MAX_HEIGHT_ON_KEYBOARD_OPEN_LANDSCAPE_MODE)
                                    : [isInLandscapeMode && styles.h42, !isInLandscapeMode && styles.flex1]),
                        ]}
                        onLayout={(event) => {
                            promptTopOffsetRef.current = event.nativeEvent.layout.y;
                            promptHeightRef.current = event.nativeEvent.layout.height;
                            // Rotation and new lines keep focus, so reveal the prompt again after its new layout is measured, also after a drag, as the native caret scroll would.
                            if (isPromptFocusedRef.current) {
                                scrollToMultilineInput(scrollWithKeyboard, shouldUseScrollableLayout, promptTopOffsetRef.current, {
                                    shouldIgnoreEarlierDrag: true,
                                    minVisibleHeight: promptHeightRef.current,
                                });
                            }
                        }}
                    >
                        <InputWrapper
                            InputComponent={TextInput}
                            ref={promptInputRef}
                            inputID={INPUT_IDS.PROMPT}
                            label={translate('editAgentPage.instructions')}
                            accessibilityLabel={translate('editAgentPage.instructions')}
                            role={CONST.ROLE.PRESENTATION}
                            type="markdown"
                            excludedMarkdownStyles={['mentionReport']}
                            defaultValue={storedPrompt}
                            shouldFollowStoredValue
                            maxLength={CONST.AGENT_PROMPT_MAX_LENGTH}
                            sentryLabel={CONST.SENTRY_LABEL.EDIT_AGENT_PROMPT_PAGE.INSTRUCTIONS}
                            multiline
                            // Keep native markdown sizing enabled across rotation so the input retains focus while its height limit changes.
                            autoGrowHeight={shouldAutoGrowPromptInput}
                            maxAutoGrowHeight={isInLandscapeMode ? landscapePromptHeight : PROMPT_MAX_AUTO_GROW_HEIGHT}
                            containerStyles={shouldAutoGrowPromptInput ? undefined : [styles.h100]}
                            touchableInputWrapperStyle={shouldAutoGrowPromptInput ? undefined : [styles.flex1]}
                            inputStyle={[!shouldAutoGrowPromptInput && styles.flex1, styles.textAlignVerticalTop]}
                            // Typing sends no focus, so the first change after a drag brings the prompt back
                            onValueChange={() =>
                                scrollToMultilineInput(scrollWithKeyboard, shouldUseScrollableLayout, promptTopOffsetRef.current, {
                                    shouldScrollOnlyAfterDrag: true,
                                    minVisibleHeight: promptHeightRef.current,
                                })
                            }
                            onFocus={scrollToInput}
                            onBlur={() => {
                                isPromptFocusedRef.current = false;
                                resetScrollOnKeyboardReopen();
                            }}
                        />
                    </View>
                    <Text style={[styles.textMicroSupporting, styles.textAlignCenter]}>{translate('workspace.rules.agentRules.disclaimer')}</Text>
                </View>
            </FormProvider>
        </ScreenWrapper>
    );
}

DynamicEditPromptPage.displayName = 'DynamicEditPromptPage';

export default DynamicEditPromptPage;
