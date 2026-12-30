import type {Emoji} from '@assets/emojis/types';

import Composer from '@components/Composer';
import type {ComposerRef, TextSelection} from '@components/Composer/types';
import EmojiPickerButton from '@components/EmojiPicker/EmojiPickerButton';
import ExceededCommentLength from '@components/ExceededCommentLength';
import {useBlockedFromConcierge} from '@components/OnyxListItemProvider';

import useKeyboardShownRef from '@hooks/useKeyboardShownRef';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportScrollManager from '@hooks/useReportScrollManager';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearActive, isActive as isEmojiPickerActive} from '@libs/actions/EmojiPickerAction';
import {composerFocusKeepFocusOn, inputFocusChange} from '@libs/actions/InputFocus';
import {clearAllReportActionDrafts} from '@libs/actions/Report';
import {isMobileChrome} from '@libs/Browser';
import {canSkipTriggerHotkeys, insertText} from '@libs/ComposerUtils';
import DomUtils from '@libs/DomUtils';
import {extractEmojis, getTextVSCursorOffset, insertTextVSBetweenDigitAndEmoji, replaceAndExtractEmojis} from '@libs/EmojiUtils';
import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import type {Selection} from '@libs/focusComposerWithDelay/types';
import getElementID from '@libs/getElementID';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';
import {isDeletedAction} from '@libs/ReportActionsUtils';
import {chatIncludesConcierge, isArchivedNonExpenseReport} from '@libs/ReportUtils';

import {isBlockedFromConcierge} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {TextInputKeyPressEvent} from 'react-native';

import React, {useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';

import * as ReportActionContextMenu from './ContextMenu/ReportActionContextMenu';
import {toSuggestionHotkeyEvent} from './ReportActionCompose/ComposerContext';
import MessageEditCancelButton from './ReportActionCompose/MessageEditCancelButton';
import SubmitDraftButton from './ReportActionCompose/SubmitDraftButton';
import Suggestions from './ReportActionCompose/Suggestions';
import useComposerSuggestions from './ReportActionCompose/useComposerSuggestions';
import useDebouncedCommentMaxLengthValidation from './ReportActionCompose/useDebouncedCommentMaxLengthValidation';
import useEditMessage from './ReportActionCompose/useEditMessage';
import {useReportActionActiveEdit, useReportActionActiveEditActions} from './ReportActionEditMessageContext';
import ReportActionIndexContext, {ReportActionScrollToNewestContext} from './ReportActionIndexContext';
import shouldUseEmojiPickerSelection from './shouldUseEmojiPickerSelection';
import useDebouncedSaveReportActionDraft from './useDebouncedSaveReportActionDraft';
import useDraftMessageVideoAttributeCache from './useDraftMessageVideoAttributeCache';

type ReportActionItemMessageEditProps = {
    action: OnyxTypes.ReportAction;

    /** ReportID that holds the comment we're editing */
    reportID: string | undefined;

    /** ID of the original report from which the given reportAction is first created */
    originalReportID?: string;

    /** PolicyID of the policy the report belongs to */
    policyID?: string;

    ref?: React.Ref<ComposerRef | undefined>;
};

const shouldUseForcedSelectionRange = shouldUseEmojiPickerSelection();

const DEFAULT_MODAL_VALUE = {
    willAlertModalBecomeVisible: false,
    isVisible: false,
};

function ReportActionItemMessageEdit({action, reportID, originalReportID, policyID, ref}: ReportActionItemMessageEditProps) {
    const {index, isNewest} = useContext(ReportActionIndexContext);
    const scrollToNewestAction = useContext(ReportActionScrollToNewestContext);
    const [preferredSkinTone = CONST.EMOJI_DEFAULT_SKIN_TONE] = useOnyx(ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`);
    const isOriginalReportArchived = useReportIsArchived(originalReportID);
    const [originalReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(originalReportID)}`);
    const blockedFromConcierge = useBlockedFromConcierge();
    const isGroupPolicyReport = !!policyID && policyID !== CONST.POLICY.ID_FAKE;
    const isArchivedRoom = isArchivedNonExpenseReport(originalReport, isOriginalReportArchived);
    const shouldDisableEmojiPicker = (chatIncludesConcierge(report) && isBlockedFromConcierge(blockedFromConcierge)) || isArchivedNonExpenseReport(report, isArchivedRoom);
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const containerRef = useRef<ComponentRef<typeof View>>(null);
    const reportScrollManager = useReportScrollManager();
    const {translate, preferredLocale} = useLocalize();
    const isKeyboardShownRef = useKeyboardShownRef();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const emojisPresentBefore = useRef<Emoji[]>([]);
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark']);

    const {currentEditMessageSelection, editingMessage} = useReportActionActiveEdit();
    const {setEditingMessage, setCurrentEditMessageSelection} = useReportActionActiveEditActions();
    const [draft, setDraft] = useState(() => {
        if (editingMessage) {
            emojisPresentBefore.current = extractEmojis(editingMessage);
        }
        return editingMessage ?? '';
    });

    const defaultSelection = useMemo(() => ({start: draft.length, end: draft.length, positionX: 0, positionY: 0}), [draft.length]);
    const [selection, setSelectionState] = useState<TextSelection>(() => currentEditMessageSelection ?? defaultSelection);

    const setSelection = useCallback(
        (newSelection: TextSelection) => {
            setSelectionState(newSelection);
            setCurrentEditMessageSelection((prevSelection) => ({...prevSelection, ...newSelection}));
        },
        [setSelectionState, setCurrentEditMessageSelection],
    );

    useEffect(() => {
        // When the current edit message selection changes, we need to update the selection state.
        // Keep the previous object when start and end are unchanged, so React can skip the extra render.
        const nextSelection = currentEditMessageSelection ?? defaultSelection;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectionState((prevSelection) => (prevSelection.start === nextSelection.start && prevSelection.end === nextSelection.end ? prevSelection : nextSelection));
    }, [currentEditMessageSelection, defaultSelection]);

    const [isFocused, setIsFocused] = useState<boolean>(false);
    const {debouncedCommentMaxLengthValidation, isExceedingMaxLength, exceededMaxLength} = useDebouncedCommentMaxLengthValidation({
        reportID,
        isEditing: true,
    });

    const [modal = DEFAULT_MODAL_VALUE] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL);
    const [onyxInputFocused = false] = useOnyx(ONYXKEYS.INPUT_FOCUSED);

    const composerRef = useRef<ComposerRef | null>(null);
    const draftRef = useRef(draft);
    const emojiPickerSelectionRef = useRef<Selection | undefined>(undefined);

    const {suggestionsRef, measureParentContainerAndReportCursor, hideSuggestionMenu, onSaveScrollAndHideSuggestionMenu, raiseIsScrollLayoutTriggered} = useComposerSuggestions({
        composerRef,
        selection,
        measureParentContainer: (callback) => containerRef.current?.measureInWindow(callback),
    });

    // Save the draft of the comment. This debounced so that we're not ceaselessly saving your edit. Saving the draft
    // allows one to navigate somewhere else and come back to the comment and still have it in edit mode.
    const {saveDraft, isSavePending: isDraftSavePending} = useDebouncedSaveReportActionDraft();

    useDraftMessageVideoAttributeCache({
        draftMessage: editingMessage ?? '',
        isEditing: true,
        editingReportAction: action,
        updateDraftMessage: setDraft,
        isEditInProgressRef: isDraftSavePending,
    });

    useEffect(() => {
        focusComposerWithDelay(composerRef.current)(true);
    }, []);

    // If the underlying action becomes deleted while the user has it open in
    // edit mode, clean up the draft so a stale draft does not linger.
    useEffect(() => {
        if (!isDeletedAction(action)) {
            return;
        }
        clearAllReportActionDrafts();
    }, [action, reportID]);

    useEffect(() => {
        composerFocusKeepFocusOn(composerRef.current, isFocused, modal, onyxInputFocused);
    }, [isFocused, modal, onyxInputFocused]);

    useEffect(
        // Remove focus callback on unmount to avoid stale callbacks
        () => {
            if (composerRef.current) {
                ReportActionComposeFocusManager.editComposerRef.current = composerRef.current;
            }
            return () => {
                inputFocusChange(false);
                // eslint-disable-next-line react-hooks/exhaustive-deps -- false positive: oxlint reports `.current` on any ref accessed through an object, like this module-level one
                if (ReportActionComposeFocusManager.editComposerRef.current !== composerRef.current) {
                    return;
                }
                ReportActionComposeFocusManager.clear(true);
            };
        },
        [],
    );

    /**
     * Focus the composer text input
     * @param shouldDelay - Impose delay before focusing the composer
     */
    const focus = useCallback((shouldDelay = false, forcedSelectionRange?: Selection) => {
        focusComposerWithDelay(composerRef.current)(shouldDelay, forcedSelectionRange);
    }, []);

    // Take over focus priority
    const setUpComposeFocusManager = useCallback(() => {
        ReportActionComposeFocusManager.onComposerFocus(() => {
            focus(true, emojiPickerSelectionRef.current ? {...emojiPickerSelectionRef.current} : undefined);
            emojiPickerSelectionRef.current = undefined;
        }, true);
    }, [focus]);

    /**
     * Update the value of the draft in Onyx
     *
     * @param {String} newDraftInput
     */
    const updateDraft = useCallback(
        (newDraftInput: string) => {
            raiseIsScrollLayoutTriggered();
            const {text: emojiConvertedText, emojis, cursorPosition} = replaceAndExtractEmojis(newDraftInput, preferredSkinTone, preferredLocale);
            const newDraft = insertTextVSBetweenDigitAndEmoji(emojiConvertedText);
            const textVSOffset = getTextVSCursorOffset(emojiConvertedText, cursorPosition);

            emojisPresentBefore.current = emojis;

            setDraft(newDraft);

            if (newDraftInput !== newDraft) {
                const adjustedCursorPosition = cursorPosition !== undefined && cursorPosition !== null ? cursorPosition + textVSOffset : undefined;
                const position = Math.max((selection?.end ?? 0) + (newDraft.length - draftRef.current.length), adjustedCursorPosition ?? 0);
                setSelection({
                    start: position,
                    end: position,
                    positionX: 0,
                    positionY: 0,
                });
            }

            draftRef.current = newDraft;

            setEditingMessage(newDraft);

            // We want to escape the draft message to differentiate the HTML from the report action and the HTML the user drafted.
            saveDraft(reportID, action, reportActions, newDraft);
        },
        [action, preferredLocale, preferredSkinTone, raiseIsScrollLayoutTriggered, reportID, reportActions, selection.end, setEditingMessage, setSelection, saveDraft],
    );

    useEffect(() => {
        updateDraft(draft);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- run this only when language is changed
    }, [action.reportActionID, preferredLocale]);

    const {publishDraft, deleteDraft} = useEditMessage({
        reportID,
        originalReportID,
        reportAction: action,
        shouldScrollToLastMessage: isNewest,
        scrollToLastMessage: scrollToNewestAction,
        debouncedCommentMaxLengthValidation,
        composerRef,
    });

    /**
     * @param emoji
     */
    const addEmojiToTextBox = (emoji: string) => {
        const newSelection = {
            start: selection.start + emoji.length + CONST.SPACE_LENGTH,
            end: selection.start + emoji.length + CONST.SPACE_LENGTH,
            positionX: 0,
            positionY: 0,
        };
        setSelection(newSelection);

        if (shouldUseForcedSelectionRange) {
            // On Android and Chrome mobile, focusing the input sets the cursor position back to the start.
            // To fix this, immediately set the selection again after focusing the input.
            emojiPickerSelectionRef.current = newSelection;
        }
        updateDraft(insertText(draft, selection, `${emoji} `));
    };

    /**
     * Key event handlers that short cut to saving/canceling.
     *
     * @param {Event} e
     */
    const triggerSaveOrCancel = useCallback(
        (e: TextInputKeyPressEvent) => {
            if (!e || canSkipTriggerHotkeys(shouldUseNarrowLayout, isKeyboardShownRef.current)) {
                return;
            }
            const keyEvent = toSuggestionHotkeyEvent(e);
            if (!keyEvent) {
                return;
            }
            const isSuggestionsMenuVisible = suggestionsRef.current?.getIsSuggestionsMenuVisible();

            if (isSuggestionsMenuVisible) {
                suggestionsRef.current?.triggerHotkeyActions(keyEvent);
                return;
            }
            if (keyEvent.key === CONST.KEYBOARD_SHORTCUTS.ESCAPE.shortcutKey && isSuggestionsMenuVisible) {
                e.preventDefault();
                hideSuggestionMenu();
                return;
            }
            if (keyEvent.key === CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey && !keyEvent.shiftKey) {
                e.preventDefault();
                publishDraft(draft);
            } else if (keyEvent.key === CONST.KEYBOARD_SHORTCUTS.ESCAPE.shortcutKey) {
                e.preventDefault();
                deleteDraft();
            }
        },
        [shouldUseNarrowLayout, isKeyboardShownRef, hideSuggestionMenu, publishDraft, draft, deleteDraft, suggestionsRef],
    );

    useEffect(() => {
        debouncedCommentMaxLengthValidation(draft);
    }, [draft, debouncedCommentMaxLengthValidation]);

    return (
        <>
            <View
                testID={CONST.COMPOSER.TEST_ID.REPORT_ACTION_ITEM_MESSAGE_EDIT}
                style={[styles.chatItemMessage, styles.flexRow]}
                ref={containerRef}
            >
                <View
                    style={[
                        isFocused ? styles.chatItemComposeBoxFocusedColor : styles.chatItemComposeBoxColor,
                        styles.flexRow,
                        styles.flex1,
                        styles.chatItemComposeBox,
                        isExceedingMaxLength && styles.borderColorDanger,
                    ]}
                >
                    <MessageEditCancelButton
                        testID={CONST.COMPOSER.TEST_ID.MESSAGE_EDIT_CANCEL_INLINE}
                        onCancel={deleteDraft}
                        style={styles.messageEditCancelButtonWrapper}
                    />
                    <View style={StyleUtils.getContainerComposeStyles()}>
                        <Composer
                            multiline
                            ref={(el) => {
                                composerRef.current = el;
                                if (typeof ref === 'function') {
                                    ref(el);
                                } else if (ref) {
                                    // eslint-disable-next-line no-param-reassign
                                    ref.current = el;
                                }
                            }}
                            autoFocus={!shouldUseNarrowLayout}
                            accessibilityLabel={translate('accessibilityHints.editMessage')}
                            onChangeText={updateDraft} // Debounced saveDraftComment
                            onKeyPress={triggerSaveOrCancel}
                            value={draft}
                            maxLines={shouldUseNarrowLayout ? CONST.COMPOSER.MAX_LINES_SMALL_SCREEN : CONST.COMPOSER.MAX_LINES} // This is the same that slack has
                            style={[styles.textInputCompose, styles.flex1, styles.bgTransparent, styles.textAlignLeft]}
                            onFocus={() => {
                                setIsFocused(true);
                                if (composerRef.current) {
                                    ReportActionComposeFocusManager.editComposerRef.current = composerRef.current;
                                }

                                if (isMobileChrome()) {
                                    reportScrollManager.scrollToIndex(index, {animated: false});
                                }

                                // Clear active report action when another action gets focused
                                if (!isEmojiPickerActive(action.reportActionID)) {
                                    clearActive();
                                }
                                if (!ReportActionContextMenu.isActiveReportAction(action.reportActionID)) {
                                    ReportActionContextMenu.clearActiveReportAction();
                                }
                            }}
                            onBlur={() => {
                                setIsFocused(false);
                                hideSuggestionMenu();
                            }}
                            selection={selection}
                            onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
                            isGroupPolicyReport={isGroupPolicyReport}
                            shouldCalculateCaretPosition
                            onScroll={onSaveScrollAndHideSuggestionMenu}
                            testID={CONST.COMPOSER.NATIVE_ID}
                        />
                    </View>

                    <Suggestions
                        ref={suggestionsRef}
                        isComposerFocused={composerRef.current?.isFocused()}
                        updateComment={updateDraft}
                        measureParentContainerAndReportCursor={measureParentContainerAndReportCursor}
                        isGroupPolicyReport={isGroupPolicyReport}
                        policyID={policyID}
                        value={draft}
                        selection={selection}
                        setSelection={setSelection}
                    />

                    <View style={styles.editChatItemEmojiWrapper}>
                        <EmojiPickerButton
                            isDisabled={shouldDisableEmojiPicker}
                            onModalHide={() => {
                                const activeElementId = getElementID(DomUtils.getActiveElement());
                                if (activeElementId === CONST.COMPOSER.NATIVE_ID || activeElementId === CONST.EMOJI_PICKER_BUTTON_NATIVE_ID) {
                                    return;
                                }
                                ReportActionComposeFocusManager.focus();
                            }}
                            onEmojiSelected={addEmojiToTextBox}
                            emojiPickerID={action.reportActionID}
                            onPress={setUpComposeFocusManager}
                        />
                    </View>

                    <View style={styles.alignSelfEnd}>
                        <SubmitDraftButton
                            isDisabled={isExceedingMaxLength}
                            icon={icons.Checkmark}
                            label={translate('common.saveChanges')}
                            sentryLabel={CONST.SENTRY_LABEL.REPORT.REPORT_ACTION_ITEM_MESSAGE_EDIT_SAVE_BUTTON}
                            onPress={() => publishDraft(draft)}
                            accessibilityLabel={translate('common.saveChanges')}
                            role={CONST.ROLE.BUTTON}
                            hoverDimmingValue={1}
                            pressDimmingValue={0.2}
                            onMouseDown={(e) => e.preventDefault()}
                        />
                    </View>
                </View>
            </View>
            {isExceedingMaxLength && !!exceededMaxLength && <ExceededCommentLength maxCommentLength={exceededMaxLength} />}
        </>
    );
}

export default ReportActionItemMessageEdit;
export type {ReportActionItemMessageEditProps};
