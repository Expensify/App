type UseInlineEditDiscardPromptParams = {
    /** Whether leaving the input now would save something, which leaving the expense would lose */
    hasUnsavedEdit: boolean;

    /** Puts the saved value back in the input once the user discards the edit */
    discardEdit: () => void;

    /** Focuses the input once the user cancels, so they can carry on with the edit */
    focusInput: () => void;
};

type UseInlineEditDiscardPromptResult = {
    /** Whether the input's blur must keep the edit unsaved, because it is the blur behind the open prompt, which is asking about that edit */
    shouldKeepEditOnBlur: () => boolean;
};

type UseInlineEditDiscardPrompt = (params: UseInlineEditDiscardPromptParams) => UseInlineEditDiscardPromptResult;

export default UseInlineEditDiscardPrompt;
