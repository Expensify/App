import Button from '@components/Button';
import ErrorMessageRow from '@components/ErrorMessageRow';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import Section from '@components/Section';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useFetchAfterAppLoaded from '@hooks/useFetchAfterAppLoaded';
import useKeyboardDrivenScroll from '@hooks/useKeyboardDrivenScroll';
import type {ScrollWithKeyboardOptions} from '@hooks/useKeyboardDrivenScroll/types';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useScrollOnKeyboardReopen from '@hooks/useScrollOnKeyboardReopen';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearAgentPromptUpdateError, openProfilePage, updateAgentPrompt} from '@libs/actions/Agent';
import getPlatform from '@libs/getPlatform';
import {containsHtmlTag} from '@libs/ValidationUtils';

import scrollToMultilineInput from '@pages/settings/Agents/scrollToMultilineInput';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView as RNScrollView, TextInputKeyPressEvent} from 'react-native';
import type {AnimatedRef} from 'react-native-reanimated';

import {Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {Keyboard, View} from 'react-native';

const MAX_VISIBLE_PROMPT_LINES = 15;
const SAVED_CONFIRMATION_DURATION_MS = 2000;

type AgentAIPromptSectionProps = {
    accountID: number;
    parentScrollViewRef: AnimatedRef<ComponentRef<typeof RNScrollView>>;
};

function AgentAIPromptSection({accountID, parentScrollViewRef}: AgentAIPromptSectionProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark']);
    const [agentPrompt] = useOnyx(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`);
    const [draftPrompt, setDraftPrompt] = useState('');
    const [showEmptyError, setShowEmptyError] = useState(false);
    const [showHtmlError, setShowHtmlError] = useState(false);
    const [showSavedConfirmation, setShowSavedConfirmation] = useState(false);
    const [isUserInitiatedSave, setIsUserInitiatedSave] = useState(false);
    const inputRef = useRef<AnimatedTextInputRef>(null);
    const scrollWithKeyboard = useKeyboardDrivenScroll(parentScrollViewRef);
    const wasSavingRef = useRef(false);
    const savedConfirmationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isSaving = agentPrompt?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
    const hasPromptErrors = !!agentPrompt?.promptErrors;

    // Mirrors FormProvider's HTML-tag validation so inputs like `<script>...</script>` are blocked
    // here the same way they are in EditPromptPage (which uses FormProvider).
    const hasHtmlTag = containsHtmlTag(draftPrompt);
    let errorText = '';
    if (showEmptyError) {
        errorText = translate('profilePage.aiPromptSection.promptCannotBeEmpty');
    } else if (showHtmlError && hasHtmlTag) {
        errorText = translate('common.error.invalidCharacter');
    }
    const storedPrompt = Str.htmlDecode(agentPrompt?.prompt ?? '');

    useFetchAfterAppLoaded(openProfilePage, accountID);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDraftPrompt(storedPrompt);
    }, [accountID, storedPrompt]);

    useEffect(() => {
        if (!agentPrompt?.promptErrors) {
            return;
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDraftPrompt(storedPrompt);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [agentPrompt?.promptErrors]);

    const triggerSavedConfirmation = () => {
        setShowSavedConfirmation(true);
        if (savedConfirmationTimerRef.current) {
            clearTimeout(savedConfirmationTimerRef.current);
        }
        savedConfirmationTimerRef.current = setTimeout(() => {
            setShowSavedConfirmation(false);
            savedConfirmationTimerRef.current = null;
        }, SAVED_CONFIRMATION_DURATION_MS);
    };

    useEffect(() => {
        if (wasSavingRef.current && !isSaving) {
            if (isUserInitiatedSave && !hasPromptErrors) {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                triggerSavedConfirmation();
            }
            setIsUserInitiatedSave(false);
        }
        wasSavingRef.current = isSaving;
    }, [isSaving, hasPromptErrors, isUserInitiatedSave, triggerSavedConfirmation]);

    // Network dropped mid-save: pendingAction stays 'update' until reconnect, so isSaving never flips
    // and the button loader would spin indefinitely. Match the offline-save UX from handleSave by
    // confirming the optimistic write; the queued request replays on reconnect.
    useEffect(() => {
        if (!isOffline || !isUserInitiatedSave) {
            return;
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect
        triggerSavedConfirmation();
        setIsUserInitiatedSave(false);
    }, [isOffline, isUserInitiatedSave, triggerSavedConfirmation]);

    useEffect(() => {
        return () => {
            if (!savedConfirmationTimerRef.current) {
                return;
            }
            clearTimeout(savedConfirmationTimerRef.current);
        };
    }, []);

    const dismissInput = () => {
        inputRef.current?.blur();
        Keyboard.dismiss();
    };

    const promptWrapperRef = useRef<ComponentRef<typeof View>>(null);
    // To the prompt's top, which the scroll view stops at its end where Save is. A window shorter than the prompt, e.g. landscape, is left to Android's own scroll to the caret. iOS has none to fall back on, so it keeps scrolling to the end.
    const scrollPromptIntoView = (options?: ScrollWithKeyboardOptions) => {
        const contentView = parentScrollViewRef.current?.getInnerViewRef?.();
        if (getPlatform() !== CONST.PLATFORM.ANDROID || !contentView) {
            scrollToMultilineInput(scrollWithKeyboard, true, Number.MAX_SAFE_INTEGER, options);
            return;
        }
        promptWrapperRef.current?.measureLayout(contentView, (_x, y, _width, height) => {
            scrollToMultilineInput(scrollWithKeyboard, true, y, {...options, minVisibleHeight: height});
        });
    };

    const isInputFocusedRef = useRef(false);
    // Android reopens the keyboard for a prompt that kept focus without a new focus event, so the page must scroll again
    const resetScrollOnKeyboardReopen = useScrollOnKeyboardReopen(inputRef, () => scrollPromptIntoView({shouldIgnoreEarlierDrag: true}), true);

    const scrollInputIntoView = () => {
        isInputFocusedRef.current = true;
        resetScrollOnKeyboardReopen();
        scrollPromptIntoView();
    };

    const handleSave = () => {
        if (isSaving && isUserInitiatedSave) {
            return;
        }

        const trimmed = draftPrompt.trim();
        if (!trimmed) {
            setShowEmptyError(true);
            inputRef.current?.focus();
            return;
        }
        if (containsHtmlTag(trimmed)) {
            setShowHtmlError(true);
            inputRef.current?.focus();
            return;
        }
        dismissInput();
        updateAgentPrompt(accountID, trimmed, agentPrompt?.prompt ?? '');

        // Offline: treat the optimistic write as the final state for UX purposes. The request will be
        // replayed on reconnect without save-button feedback since the user already saw "Saved".
        if (isOffline) {
            triggerSavedConfirmation();
        } else {
            setIsUserInitiatedSave(true);
        }
    };

    const handleChangeText = (text: string) => {
        setDraftPrompt(text);
        // Typing sends no focus, so the first change after a drag brings Save and the typed line back
        scrollPromptIntoView({shouldScrollOnlyAfterDrag: true});
        if (showEmptyError && text.trim()) {
            setShowEmptyError(false);
        }
        if (showHtmlError && !containsHtmlTag(text)) {
            setShowHtmlError(false);
        }
    };

    const handleKeyPress = (e: TextInputKeyPressEvent) => {
        const event = e as unknown as KeyboardEvent;
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            // The markdown input inserts a line break for any Enter keydown whose default is not already prevented, so the submit combo has to claim it first.
            event.preventDefault();
            handleSave();
        }
    };

    return (
        <Section
            title={translate('profilePage.aiPromptSection.title')}
            subtitle={translate('profilePage.aiPromptSection.subtitle')}
            isCentralPane
            subtitleMuted
            childrenStyles={styles.pt5}
            titleStyles={styles.accountSettingsSectionTitle}
        >
            <OfflineWithFeedback pendingAction={agentPrompt?.pendingAction}>
                <View
                    ref={promptWrapperRef}
                    // The prompt grows as the user types and changes height on rotation, which pushes the typed line and Save under the keyboard
                    onLayout={() => {
                        if (!isInputFocusedRef.current) {
                            return;
                        }
                        // Typing brings the typed line back into view even after the user dragged the page, as the native caret scroll would
                        scrollPromptIntoView({shouldIgnoreEarlierDrag: true});
                    }}
                >
                    <TextInput
                        ref={inputRef}
                        label={translate('profilePage.aiPromptSection.prompt')}
                        accessibilityLabel={translate('profilePage.aiPromptSection.prompt')}
                        type="markdown"
                        excludedMarkdownStyles={['mentionReport']}
                        value={draftPrompt}
                        onChangeText={handleChangeText}
                        onKeyPress={handleKeyPress}
                        maxLength={CONST.AGENT_PROMPT_MAX_LENGTH}
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.AI_PROMPT}
                        multiline
                        autoGrowHeight
                        maxAutoGrowHeight={variables.lineHeightNormal * MAX_VISIBLE_PROMPT_LINES}
                        errorText={errorText}
                        containerStyles={[styles.mb3]}
                        testID="ai-prompt-input"
                        onFocus={scrollInputIntoView}
                        onBlur={() => {
                            isInputFocusedRef.current = false;
                            resetScrollOnKeyboardReopen();
                        }}
                    />
                </View>
            </OfflineWithFeedback>
            <Text style={[styles.textMicroSupporting, styles.mt1, styles.mb5]}>{translate('workspace.rules.agentRules.disclaimer')}</Text>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.AI_PROMPT_SAVE}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={handleSave}
                isLoading={isSaving && isUserInitiatedSave}
                isDisabled={isSaving && isUserInitiatedSave}
                style={[styles.alignSelfStart]}
                testID="save-prompt-button"
            >
                {showSavedConfirmation && <Button.Icon src={icons.Checkmark} />}
                <Button.Text>{showSavedConfirmation ? translate('profilePage.aiPromptSection.saved') : translate('common.save')}</Button.Text>
            </Button>
            <ErrorMessageRow
                errors={agentPrompt?.promptErrors}
                errorRowStyles={[styles.mt3]}
                onDismiss={() => clearAgentPromptUpdateError(accountID)}
            />
        </Section>
    );
}

export default AgentAIPromptSection;
