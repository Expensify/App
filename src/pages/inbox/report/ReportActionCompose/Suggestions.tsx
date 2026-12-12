import type {MeasureParentContainerAndCursorCallback} from '@components/AutoCompleteSuggestions/types';
import type {CustomSelectionChangeEvent, TextSelection} from '@components/Composer/types';
import {useDragAndDropState} from '@components/DragAndDrop/Provider';

import usePrevious from '@hooks/usePrevious';

import type {Dimensions} from '@src/types/utils/Layout';

import type {ForwardedRef} from 'react';

import React, {useEffect, useImperativeHandle, useRef} from 'react';
import {View} from 'react-native';

import type {SuggestionHotkeyEvent} from './ComposerContext';
import type {SuggestionsRef} from './ReportActionCompose';

import SuggestionEmoji from './SuggestionEmoji';
import SuggestionMention from './SuggestionMention';

type SuggestionProps = {
    /** The current input value */
    value: string;

    selection: TextSelection;
    setSelection: (newSelection: TextSelection) => void;

    /** Callback to update the comment draft */
    updateComment: (newComment: string, shouldDebounceSaveComment?: boolean) => void;

    /** Measures the parent container's position and dimensions. Also add cursor coordinates */
    measureParentContainerAndReportCursor: (callback: MeasureParentContainerAndCursorCallback) => void;

    /** Size of the composer the menu is anchored to, the menu is measured again when it changes */
    parentContainerSize?: Dimensions;

    /** Report composer focus state */
    isComposerFocused?: boolean;

    resetKeyboardInput?: () => void;
    isAutoSuggestionPickerLarge?: boolean;
    composerHeight?: number;

    /** If current composer is connected with report from group policy */
    isGroupPolicyReport: boolean;

    /** The policyID of the report connected to current composer */
    policyID?: string;

    ref?: ForwardedRef<SuggestionsRef>;
};

/**
 * This component contains the individual suggestion components.
 * If you want to add a new suggestion type, add it here.
 *
 */
function Suggestions({
    value,
    selection,
    setSelection,
    updateComment,
    resetKeyboardInput,
    measureParentContainerAndReportCursor,
    parentContainerSize,
    isAutoSuggestionPickerLarge = true,
    isComposerFocused,
    isGroupPolicyReport,
    policyID,
    ref,
}: SuggestionProps) {
    const suggestionEmojiRef = useRef<SuggestionsRef>(null);
    const suggestionMentionRef = useRef<SuggestionsRef>(null);
    const {isDraggingOver} = useDragAndDropState();
    const prevIsDraggingOver = usePrevious(isDraggingOver);

    const getSuggestions = () => {
        if (suggestionEmojiRef.current?.getSuggestions) {
            const emojiSuggestions = suggestionEmojiRef.current.getSuggestions();
            if (emojiSuggestions.length > 0) {
                return emojiSuggestions;
            }
        }

        if (suggestionMentionRef.current?.getSuggestions) {
            const mentionSuggestions = suggestionMentionRef.current.getSuggestions();
            if (mentionSuggestions.length > 0) {
                return mentionSuggestions;
            }
        }

        return [];
    };

    /**
     * Clean data related to EmojiSuggestions
     */
    const resetSuggestions = () => {
        suggestionEmojiRef.current?.resetSuggestions();
        suggestionMentionRef.current?.resetSuggestions();
    };

    /**
     * Listens for keyboard shortcuts and applies the action
     */
    const triggerHotkeyActions = (e: SuggestionHotkeyEvent) => {
        const emojiHandler = suggestionEmojiRef.current?.triggerHotkeyActions(e);
        const mentionHandler = suggestionMentionRef.current?.triggerHotkeyActions(e);
        return emojiHandler ?? mentionHandler;
    };

    const onSelectionChange = (e: CustomSelectionChangeEvent) => {
        const emojiHandler = suggestionEmojiRef.current?.onSelectionChange?.(e);
        suggestionMentionRef.current?.onSelectionChange?.(e);
        return emojiHandler;
    };

    const updateShouldShowSuggestionMenuToFalse = () => {
        suggestionEmojiRef.current?.updateShouldShowSuggestionMenuToFalse();
        suggestionMentionRef.current?.updateShouldShowSuggestionMenuToFalse();
    };

    const setShouldBlockSuggestionCalc = (shouldBlock: boolean) => {
        suggestionEmojiRef.current?.setShouldBlockSuggestionCalc(shouldBlock);
        suggestionMentionRef.current?.setShouldBlockSuggestionCalc(shouldBlock);
    };
    const getIsSuggestionsMenuVisible = (): boolean => {
        const isEmojiVisible = suggestionEmojiRef.current?.getIsSuggestionsMenuVisible() ?? false;
        const isSuggestionVisible = suggestionMentionRef.current?.getIsSuggestionsMenuVisible() ?? false;
        return isEmojiVisible || isSuggestionVisible;
    };

    useImperativeHandle(
        ref,
        () => ({
            resetSuggestions,
            onSelectionChange,
            triggerHotkeyActions,
            updateShouldShowSuggestionMenuToFalse,
            setShouldBlockSuggestionCalc,
            getSuggestions,
            getIsSuggestionsMenuVisible,
        }),
        [onSelectionChange, resetSuggestions, setShouldBlockSuggestionCalc, triggerHotkeyActions, updateShouldShowSuggestionMenuToFalse, getSuggestions, getIsSuggestionsMenuVisible],
    );

    useEffect(() => {
        if (!(!prevIsDraggingOver && isDraggingOver)) {
            return;
        }
        updateShouldShowSuggestionMenuToFalse();
    }, [isDraggingOver, prevIsDraggingOver, updateShouldShowSuggestionMenuToFalse]);

    const baseProps = {
        value,
        setSelection,
        selection,
        updateComment,
        isAutoSuggestionPickerLarge,
        measureParentContainerAndReportCursor,
        parentContainerSize,
        isComposerFocused,
        isGroupPolicyReport,
        policyID,
    };

    return (
        <View testID="suggestions">
            <SuggestionEmoji
                ref={suggestionEmojiRef}
                {...baseProps}
                resetKeyboardInput={resetKeyboardInput}
            />
            <SuggestionMention
                ref={suggestionMentionRef}
                {...baseProps}
            />
        </View>
    );
}

export default Suggestions;

export type {SuggestionProps};
