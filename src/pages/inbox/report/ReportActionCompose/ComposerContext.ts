import type {Emoji} from '@assets/emojis/types';

import type {CustomSelectionChangeEvent, TextSelection} from '@components/Composer/types';
import type Mention from '@components/MentionSuggestions/types';

import type {ReportActionEditMessageState} from '@pages/inbox/report/ReportActionEditMessageContext';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';
import type {WebElement} from '@src/types/utils/PlatformTypes';

import type {ComponentRef, KeyboardEvent, RefObject} from 'react';
import type {BlurEvent, TextInputKeyPressEvent, View} from 'react-native';

import {createContext, useContext} from 'react';

import type {ComposerWithSuggestionsRef} from './ComposerWithSuggestions';
import type {AIPlaceholderKey} from './useComposerPlaceholder';
import type useDebouncedCommentMaxLengthValidation from './useDebouncedCommentMaxLengthValidation';

/** The parts of a key press the suggestion lists read. On web the composer builds it from React's key event, which the React Native event type does not describe. */
type SuggestionHotkeyEvent = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'>;

/**
 * The key press the suggestions read, or undefined when the event has no string `key`.
 * On web the composer passes React's key event, which has `key`. The native event keeps its key in `nativeEvent`, so it gives undefined.
 * preventDefault acts on the original event, because the input checks it after the key press handler returns.
 */
function toSuggestionHotkeyEvent(event: TextInputKeyPressEvent | undefined): SuggestionHotkeyEvent | undefined {
    if (!event || !('key' in event) || typeof event.key !== 'string') {
        return undefined;
    }
    return {key: event.key, shiftKey: 'shiftKey' in event && !!event.shiftKey, preventDefault: () => event.preventDefault()};
}

type SuggestionsRef = {
    resetSuggestions: () => void;
    onSelectionChange?: (event: CustomSelectionChangeEvent) => void;
    triggerHotkeyActions: (event: SuggestionHotkeyEvent) => boolean | undefined;
    updateShouldShowSuggestionMenuToFalse: (shouldShowSuggestionMenu?: boolean) => void;
    setShouldBlockSuggestionCalc: (shouldBlock: boolean) => void;
    getSuggestions: () => Mention[] | Emoji[];
    getIsSuggestionsMenuVisible: () => boolean;
};

// Hot — changes on every keystroke
type ComposerText = string;

// Warm — changes on interaction
type ComposerState = {
    reportID: string;

    /** The AI prompt the input shows on a report that shows one, picked by the screen that draws the composer */
    aiPlaceholderKey?: AIPlaceholderKey;

    isFocused: boolean;
    isMenuVisible: boolean;
    isFullComposerAvailable: boolean;
};

type ComposerEditState = {
    editingState: ReportActionEditMessageState;
    isEditingInComposer: boolean;
    editingReportID: string | null;
    editingReportActionID: string | null;
    editingReportAction: ReportAction | null;
    editingMessage: string | null;
    draftComment: string | undefined;
    effectiveDraft: string | null | undefined;
    currentEditMessageSelection: TextSelection | null;
    didResetComposerHeightWhileEditing: boolean;
};

// Warm — changes based on content + policy
type ComposerSendState = {
    isSendDisabled: boolean;
    debouncedCommentMaxLengthValidation: ReturnType<typeof useDebouncedCommentMaxLengthValidation>['debouncedCommentMaxLengthValidation'] | null;
    isExceedingMaxLength: boolean;
    exceededMaxLength: number | null;
    isBlockedFromConcierge: boolean;
    isTaskTitle: boolean;
};

// Frozen — stable references, never changes after mount
type ComposerActions = {
    setText: (v: string) => void;
    setMenuVisibility: (v: boolean) => void;
    setIsFullComposerAvailable: (v: boolean) => void;
    setComposerRef: (ref: ComposerWithSuggestionsRef | null) => void;
    onBlur: (event: BlurEvent) => void;
    onFocus: () => void;
    onAddActionPressed: () => void;
    onItemSelected: () => void;
    onTriggerAttachmentPicker: () => void;
    clearComposer: () => void;
};

type ComposerEditActions = {
    publishDraft: (draftMessage: string) => void;
    deleteDraft: () => void;
    setDidResetComposerHeightWhileEditing: (v: boolean) => void;
};

// Frozen — stable refs, set once
type ComposerMeta = {
    containerRef: RefObject<ComponentRef<typeof View> | null>;
    composerRef: RefObject<ComposerWithSuggestionsRef | null>;
    suggestionsRef: RefObject<SuggestionsRef | null>;
    actionButtonRef: RefObject<ComponentRef<typeof View> | WebElement<HTMLDivElement> | null>;
    isNextModalWillOpenRef: RefObject<boolean>;
    attachmentFileRef: RefObject<FileObject | FileObject[] | null>;
    textRef: RefObject<string>;
};

const noop = () => {};

const ComposerTextContext = createContext<ComposerText>('');

const defaultState: ComposerState = {
    reportID: '',
    isFocused: false,
    isMenuVisible: false,
    isFullComposerAvailable: false,
};
const ComposerStateContext = createContext<ComposerState>(defaultState);

const defaultSendState: ComposerSendState = {
    isSendDisabled: true,
    debouncedCommentMaxLengthValidation: null,
    isExceedingMaxLength: false,
    exceededMaxLength: null,
    isBlockedFromConcierge: false,
    isTaskTitle: false,
};

const defaultEditState: ComposerEditState = {
    editingState: CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.OFF,
    isEditingInComposer: false,
    editingReportID: null,
    editingReportActionID: null,
    editingReportAction: null,
    editingMessage: null,
    draftComment: undefined,
    effectiveDraft: undefined,
    currentEditMessageSelection: null,
    didResetComposerHeightWhileEditing: false,
};
const ComposerEditStateContext = createContext<ComposerEditState>(defaultEditState);

const ComposerSendStateContext = createContext<ComposerSendState>(defaultSendState);

const defaultActions: ComposerActions = {
    setText: noop,
    setMenuVisibility: noop,
    setIsFullComposerAvailable: noop,
    setComposerRef: noop,
    onBlur: noop,
    onFocus: noop,
    onAddActionPressed: noop,
    onItemSelected: noop,
    onTriggerAttachmentPicker: noop,
    clearComposer: noop,
};
const ComposerActionsContext = createContext<ComposerActions>(defaultActions);

const defaultEditActions: ComposerEditActions = {
    publishDraft: noop,
    deleteDraft: noop,
    setDidResetComposerHeightWhileEditing: noop,
};
const ComposerEditActionsContext = createContext<ComposerEditActions>(defaultEditActions);

const ComposerMetaContext = createContext<ComposerMeta | null>(null);

function useComposerText() {
    return useContext(ComposerTextContext);
}

function useComposerState() {
    return useContext(ComposerStateContext);
}

function useComposerEditState() {
    return useContext(ComposerEditStateContext);
}

function useComposerSendState() {
    return useContext(ComposerSendStateContext);
}

function useComposerActions() {
    return useContext(ComposerActionsContext);
}

function useComposerEditActions() {
    return useContext(ComposerEditActionsContext);
}

function useComposerMeta() {
    const ctx = useContext(ComposerMetaContext);
    if (!ctx) {
        throw new Error('useComposerMeta must be used inside ComposerProvider');
    }
    return ctx;
}

export {
    ComposerTextContext,
    ComposerStateContext,
    ComposerEditStateContext,
    ComposerSendStateContext,
    ComposerActionsContext,
    ComposerEditActionsContext,
    ComposerMetaContext,
    useComposerText,
    useComposerState,
    useComposerEditState,
    useComposerSendState,
    useComposerActions,
    useComposerEditActions,
    useComposerMeta,
    toSuggestionHotkeyEvent,
};
export type {SuggestionsRef, SuggestionHotkeyEvent, ComposerEditState, ComposerActions};
